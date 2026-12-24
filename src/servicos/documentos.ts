import {anexar, ArquivoLocal} from "./arquivos";
import {chamarLogado, listarTudo} from "./conta";

/** Arquivos que a API mandou por e-mail. Eles não ficam no aplicativo. */
export interface EnvioDocumentos {
    id: number;
    cliente: string;
    direcao: "para_escritorio" | "para_cliente";
    autor: string;
    destinatario: string;
    observacao: string | null;
    /** enviado: o servidor de e-mail aceitou. Não quer dizer que alguém leu. */
    status: "pendente" | "enviado" | "falhou";
    created_at: string;
    arquivos: {nome: string; tamanho_bytes: number}[];
}

export const MAX_ARQUIVOS = 10;
export const MAX_BYTES = 15 * 1024 * 1024;

const rota = (processoId: number) => `/processos/${processoId}/documentos`;
export const listarDocumentos = (processoId: number) => listarTudo<EnvioDocumentos>(rota(processoId));

/** Arquivo escolhido para sair por e-mail. `pedidoId` 0: não estava na lista do escritório. */
export type Escolhido = ArquivoLocal & {tamanho: number; pedidoId: number};

/** Repetir com o mesmo id não envia duas vezes. `clienteId` só vai quando quem envia é a equipe. */
export async function enviarDocumentos(processoId: number, envio: {id: string; arquivos: Escolhido[]; observacao: string; clienteId?: number}): Promise<void> {
    const form = new FormData();
    form.append("client_envio_id", envio.id);
    if (envio.observacao) form.append("observacao", envio.observacao);
    if (envio.clienteId) form.append("cliente_id", String(envio.clienteId));
    for (const arquivo of envio.arquivos) await anexar(form, "arquivos", arquivo);
    // Um por arquivo, na mesma ordem.
    if (envio.arquivos.some((a) => a.pedidoId)) envio.arquivos.forEach((a) => form.append("pedido_ids", String(a.pedidoId)));
    await chamarLogado("POST", rota(processoId), form);
}

export const reenviarDocumentos = (envioId: number) => chamarLogado<void>("POST", `/documentos/${envioId}/reenviar`);

/** Documento que o escritório pediu ao cliente. */
export interface PedidoDocumento {
    id: number;
    cliente_id: number;
    cliente: string;
    nome: string;
    /** refazer: o escritório pediu de novo. */
    status: "pendente" | "enviado" | "recebido" | "refazer" | "nao_tem";
    recado: string | null;
    /** O que o cliente precisa corrigir. Só em refazer. */
    motivo: string | null;
    /** O que o cliente explicou. Só em nao_tem. */
    resposta: string | null;
    pedido_por: string;
    created_at: string;
    atualizado_em: string;
    recebido_por: string | null;
    recebido_em: string | null;
    /** O último envio, só com os arquivos deste documento. */
    envio: Pick<EnvioDocumentos, "id" | "status" | "created_at" | "arquivos"> | null;
}

export const MAX_PEDIDOS = 20;
/** O cliente ainda precisa enviar. */
export const emAberto = ({status}: PedidoDocumento) => status === "pendente" || status === "refazer";

const rotaPedidos = (processoId: number) => `/processos/${processoId}/pedidos-documentos`;
export const listarPedidos = (processoId: number) => listarTudo<PedidoDocumento>(rotaPedidos(processoId));

/** De todos os processos do escritório, do mais antigo ao mais novo. */
export const listarPedidosDoEscritorio = (escritorioId: number, ...status: PedidoDocumento["status"][]) =>
    listarTudo<PedidoDocumento & {processo_id: number; processo: string}>(`/escritorios/${escritorioId}/pedidos-documentos?status=${status.join(",")}`);

/** Repetir com o mesmo id não pede duas vezes. */
export const pedirDocumentos = (processoId: number, {id, clienteId, nomes, recado}: {id: string; clienteId: number; nomes: string[]; recado: string}) =>
    chamarLogado<void>("POST", rotaPedidos(processoId), {client_pedido_id: id, cliente_id: clienteId, nomes, ...(recado && {recado})});

const acao = (nome: string) => (id: number) => chamarLogado<void>("POST", `/pedidos-documentos/${id}/${nome}`);
export const marcarRecebido = acao("receber");
export const desfazerRecebido = acao("desfazer");
export const encontrei = acao("encontrei");
export const pedirDeNovo = (id: number, motivo: string) => chamarLogado<void>("POST", `/pedidos-documentos/${id}/refazer`, {motivo});
export const naoTenho = (id: number, resposta: string) => chamarLogado<void>("POST", `/pedidos-documentos/${id}/nao-tenho`, {resposta});
export const tirarPedido = (id: number) => chamarLogado<void>("DELETE", `/pedidos-documentos/${id}`);
