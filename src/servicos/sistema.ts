import {ErroApi} from "./api";
import {chamarLogado, listarTudo, Pagina} from "./conta";
import type {Assinatura, Cobranca} from "./escritorio";

// O que só a administração do sistema vê e faz. A API confere a permissão em cada pedido.

export interface Resumo {
    por_situacao: Partial<Record<Assinatura["situacao"], number>>;
    bloqueados: number;
    cortesias: number;
    recebido_mes_centavos: number;
    /** Mensalidades de quem está em dia ou atrasado. O anual entra dividido por doze. */
    mensal_centavos: number;
}

export interface Assinante extends Pick<Assinatura, "situacao" | "bloqueada" | "cortesia" | "pode_cadastrar" | "plano" | "ciclo" | "processos" | "limite" | "teste_ate" | "pago_ate"> {
    id: number;
    nome: string;
    documento: string | null;
    telefone: string | null;
    responsavel: string | null;
    responsavel_email: string | null;
    /** Da última liberação ou bloqueio. */
    motivo: string | null;
    created_at: string;
}

export interface ContaDoSistema {
    id: number;
    nome: string;
    email: string;
    ativo: boolean;
    motivo: string | null;
    /** Onde trabalha, em uma frase só. */
    escritorios: string | null;
    total_como_cliente: number;
}

export interface Decisao {
    id: number;
    autor: string | null;
    entidade: string;
    depois: {bloqueada?: boolean; cortesia?: boolean; motivo?: string} | null;
    created_at: string;
}

export interface PagamentoPorFora {
    plano: string;
    metodo: Cobranca["metodo"];
    referencia: string;
    /** Sem valor, vale o preço do plano. */
    valor_centavos?: number;
    observacao: string;
}

export const buscarResumo = () => chamarLogado<Resumo>("GET", "/plataforma/resumo");

export const buscarPagina = <T>(rota: string, cursor?: string) =>
    chamarLogado<Pagina<T>>("GET", rota + (cursor ? `${rota.includes("?") ? "&" : "?"}cursor=${encodeURIComponent(cursor)}` : ""));

/** A API não busca um escritório sozinho, então procura na lista. */
export async function buscarAssinante(id: number): Promise<Assinante> {
    let cursor: string | undefined;
    do {
        const pagina: Pagina<Assinante> = await buscarPagina("/plataforma/escritorios?limite=100", cursor);
        const achado = pagina.itens.find((e) => e.id === id);
        if (achado) return achado;
        cursor = pagina.proximo_cursor ?? undefined;
    } while (cursor);
    throw new ErroApi("Escritório não encontrado.", "nao_encontrado", 404);
}

export const mudarAssinante = (id: number, mudanca: {bloqueada?: boolean; cortesia?: boolean}, motivo: string) =>
    chamarLogado<Assinante>("PATCH", `/plataforma/escritorios/${id}/assinatura`, {...mudanca, motivo});
export const pagamentosDoAssinante = (id: number) => listarTudo<Cobranca>(`/plataforma/escritorios/${id}/pagamentos`);
export const registrarPagamento = (id: number, pagamento: PagamentoPorFora) =>
    chamarLogado<Cobranca>("POST", `/plataforma/escritorios/${id}/pagamentos`, pagamento);

/** Só bloqueios e cortesias. Os pagamentos já têm a lista deles. */
export const decisoesDoAssinante = async (id: number) => (await listarTudo<Decisao>(`/plataforma/historico?escritorio_id=${id}`))
    .filter(({entidade, depois}) => entidade === "assinaturas" && !!depois?.motivo && (depois.bloqueada !== undefined || depois.cortesia !== undefined));

export const mudarConta = (id: number, ativo: boolean, motivo: string) =>
    chamarLogado<ContaDoSistema>("PATCH", `/plataforma/usuarios/${id}`, {ativo, motivo});

/** Convite para criar um escritório. */
export interface ConviteDoSistema {
    id: number;
    email: string;
    cortesia: boolean;
    situacao: "esperando" | "aceito" | "vencido";
    expira_em: string;
    created_at: string;
}
/** `email_enviado` falso: o convite existe, mas o e-mail não saiu. */
type ConviteFeito = ConviteDoSistema & {email_enviado: boolean};

const CONVITES = "/plataforma/convites";
export const buscarCadastro = () => chamarLogado<{aberto: boolean}>("GET", "/plataforma/cadastro");
export const mudarCadastro = (aberto: boolean) => chamarLogado<{aberto: boolean}>("PATCH", "/plataforma/cadastro", {aberto});
export const convidarEscritorio = (email: string, cortesia: boolean) => chamarLogado<ConviteFeito>("POST", CONVITES, {email, cortesia});
export const reenviarConvite = (id: number) => chamarLogado<ConviteFeito>("POST", `${CONVITES}/${id}/reenviar`);
export const cancelarConviteDoSistema = (id: number) => chamarLogado<void>("DELETE", `${CONVITES}/${id}`);
