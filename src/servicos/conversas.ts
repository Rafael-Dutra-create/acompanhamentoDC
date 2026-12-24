import {anexar} from "./arquivos";
import {enderecoApi} from "./api";
import {chamarLogado, listarTudo, tokenAtual} from "./conta";

export type TipoMensagem = "texto" | "imagem" | "audio";

/** Resumo de uma mensagem. */
export interface Citada {
    id: number;
    autor: string;
    do_cliente: boolean;
    tipo: TipoMensagem;
    /** Só o começo. */
    texto: string | null;
    apagada: boolean;
}

export interface Conversa {
    id: number;
    escritorio_id: number;
    escritorio: string;
    cliente_id: number;
    cliente: string;
    /** Nulo na conversa geral, que não é sobre um processo. */
    processo_id: number | null;
    processo: string | null;
    /** Falso: dá para ler, mas não escrever. */
    ativa: boolean;
    nao_lidas: number;
    ultima_mensagem_em: string | null;
    ultima_mensagem: Citada | null;
}

export interface Mensagem {
    id: number;
    conversa_id: number;
    client_msg_id: string;
    autor_id: number;
    autor: string;
    do_cliente: boolean;
    tipo: TipoMensagem;
    texto: string | null;
    apagada: boolean;
    midia: {duracao_seg: number | null; largura: number | null; altura: number | null} | null;
    responde_a: Citada | null;
    created_at: string;
}

export interface NovaMensagem {
    tipo: TipoMensagem;
    texto?: string;
    /** Foto ou áudio no aparelho. */
    uri?: string;
    /** Do áudio, em segundos. */
    duracao?: number;
    responde_a?: Citada;
}

/** Mensagem que ainda não chegou à API. */
export interface Pendente extends NovaMensagem {
    client_msg_id: string;
    conversa_id: number;
    created_at: string;
    /** Por que não foi enviada. */
    erro?: string;
}

export interface PaginaMensagens {
    /** Da mais nova à mais antiga. */
    itens: Mensagem[];
    tem_mais: boolean;
    /** Até qual mensagem o outro lado recebeu e leu. */
    recebida_ate: number;
    lida_ate: number;
}

/** Endereço de foto ou áudio. Os da API exigem o cabeçalho de acesso. */
export interface Fonte {
    uri: string;
    headers?: Record<string, string>;
}

export const conversasDoCliente = () => listarTudo<Conversa>("/me/conversas");
export const conversasDoEscritorio = (escritorioId: number) => listarTudo<Conversa>(`/escritorios/${escritorioId}/conversas`);
export const buscarConversa = (id: number) => chamarLogado<Conversa>("GET", `/conversas/${id}`);
/** Devolve a conversa que já existir. */
export const abrirConversa = (clienteId: number, processoId?: number) =>
    chamarLogado<Conversa>("POST", "/conversas", {cliente_id: clienteId, ...(processoId && {processo_id: processoId})});

export const buscarMensagens = (conversaId: number, antesDe?: number) =>
    chamarLogado<PaginaMensagens>("GET", `/conversas/${conversaId}/mensagens?limite=50${antesDe ? `&antes_de=${antesDe}` : ""}`);

export async function enviarMensagem({conversa_id, client_msg_id, tipo, texto, uri, duracao, responde_a}: Pendente): Promise<Mensagem> {
    const rota = `/conversas/${conversa_id}/mensagens`;
    if (tipo === "texto" || !uri) return chamarLogado("POST", rota, {client_msg_id, tipo, texto, ...(responde_a && {responde_a_id: responde_a.id})});
    const form = new FormData();
    form.append("client_msg_id", client_msg_id);
    form.append("tipo", tipo);
    if (texto) form.append("texto", texto);
    if (responde_a) form.append("responde_a_id", String(responde_a.id));
    if (duracao) form.append("duracao_seg", String(duracao));
    // A API reconhece o formato pelo conteúdo.
    await anexar(form, "arquivo", tipo === "imagem" ? {uri, nome: "foto.jpg", mime: "image/jpeg"} : {uri, nome: "audio.m4a", mime: "audio/mp4"});
    return chamarLogado("POST", rota, form);
}

export const avisarRecebida = (conversaId: number, mensagemId: number) => chamarLogado<void>("PUT", `/conversas/${conversaId}/recebimento`, {mensagem_id: mensagemId});
export const avisarLida = (conversaId: number, mensagemId: number) => chamarLogado<void>("PUT", `/conversas/${conversaId}/leitura`, {mensagem_id: mensagemId});
export const apagarMensagem = (id: number) => chamarLogado<void>("DELETE", `/mensagens/${id}`);

export const fonteDaMidia = (mensagemId: number): Fonte =>
    ({uri: `${enderecoApi()}/mensagens/${mensagemId}/midia`, headers: {Authorization: `Bearer ${tokenAtual()}`}});

export function resumo({tipo, texto, apagada}: Pick<Citada, "tipo" | "texto" | "apagada">): string {
    if (apagada) return "Mensagem apagada";
    return texto || {texto: "", imagem: "Foto", audio: "Áudio"}[tipo];
}
