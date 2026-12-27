import type {MarcaId} from "@/src/tema";
import {diaLocal} from "@/src/utils/datas";
import {chamarApi} from "./api";
import {chamarLogado, listarTudo} from "./conta";

export interface CadastroEscritorio {
    /** Do link que a administração do sistema mandou. Com o cadastro fechado, só ele permite criar. */
    convite?: string;
    escritorio: {nome: string; documento: string; telefone: string; email_documentos: string; marca: MarcaId};
    responsavel: {name: string; email: string; password: string; telefone: string; oab: string};
}

export interface EscritorioCriado {
    token: string;
    refresh_token: string;
    user?: {email_confirmado?: boolean};
    escritorio: {id: number; nome: string; marca: MarcaId};
}

export const cadastrarEscritorio = (corpo: CadastroEscritorio) =>
    chamarApi<EscritorioCriado>("POST", "/cadastro/escritorio", {corpo});

/** Escritório em que a pessoa trabalha. */
export interface MeuEscritorio {
    escritorio_id: number;
    nome: string;
    marca: string;
    papel: string;
}

export const meusEscritorios = async () => (await chamarLogado<{escritorios: MeuEscritorio[]}>("GET", "/me")).escritorios;

export type Forma = "pix" | "boleto" | "cartao";
export type Ciclo = "mensal" | "anual";

export interface Plano {
    codigo: string;
    nome: string;
    /** Nulo: sem limite. */
    limite_processos: number | null;
    valor_centavos: number;
    /** Doze meses. */
    anual_centavos: number;
    /** Do ano, no cartão. */
    parcelas_max: number;
}

export interface Cobranca {
    id: number;
    tipo: "mensalidade" | "troca" | "anual";
    plano: string;
    situacao: "pendente" | "em_analise" | "paga" | "atrasada" | "estornada" | "contestada" | "removida";
    valor_centavos: number;
    estornado_centavos: number;
    metodo: Forma | "outro";
    /** De 1 a 12. O valor é o total. */
    parcelas: number;
    /** O que ela paga. */
    periodo_de: string | null;
    periodo_ate: string | null;
    vencimento: string;
    link: string | null;
    recusada_em: string | null;
}

export interface Assinatura {
    situacao: "em_teste" | "ativo" | "atrasado" | "cancelado";
    /** Pela administração do aplicativo. */
    bloqueada: boolean;
    cortesia: boolean;
    pode_cadastrar: boolean;
    /** Vale hoje. Nulo: nunca pagou. */
    plano: string | null;
    /** O da próxima cobrança, quando for outro. */
    plano_seguinte: string | null;
    processos: number;
    limite: number | null;
    teste_ate: string;
    pago_ate: string | null;
    forma: Forma | null;
    /** Nulo: nunca contratou. O ano não se renova sozinho. */
    ciclo: Ciclo | null;
    /** Gera cobrança todo mês. */
    contratada: boolean;
    a_pagar: Cobranca[];
    checkout_link: string | null;
    checkout_plano: string | null;
    checkout_ciclo: Ciclo | null;
    /** No anual, só nos últimos 30 dias ou depois de vencer. */
    pode_contratar_anual: boolean;
}

const rota = (escritorioId: number) => `/escritorios/${escritorioId}/assinatura`;

export const buscarPlanos = async () => (await chamarApi<{itens: Plano[]}>("GET", "/planos")).itens;
export const buscarAssinatura = (id: number) => chamarLogado<Assinatura>("GET", rota(id));
export const contratarPlano = (id: number, plano: string, forma: Forma, ciclo: Ciclo) => chamarLogado<Assinatura>("POST", rota(id), {plano, forma, ciclo});
export const mudarPlano = (id: number, plano: string) => chamarLogado<Assinatura>("PUT", `${rota(id)}/plano`, {plano});
export const cancelarAssinatura = (id: number) => chamarLogado<Assinatura>("DELETE", rota(id));
/** Pede à API que consulte o sistema de pagamento agora. */
export const conferirPagamento = (id: number) => chamarLogado<Assinatura>("POST", `${rota(id)}/conferir`);
export const listarCobrancas = (id: number) => listarTudo<Cobranca>(`/escritorios/${id}/cobrancas`);

export interface CodigoPix {
    /** PNG em base64. */
    imagem: string;
    /** O "copia e cola". */
    codigo: string;
}
export const buscarPix = (id: number, cobrancaId: number) => chamarLogado<CodigoPix>("GET", `/escritorios/${id}/cobrancas/${cobrancaId}/pix`);

export const reais = (centavos: number) =>
    `R$\u00a0${(centavos / 100).toFixed(2).replace(".", ",").replace(/\B(?=(\d{3})+,)/g, ".")}`;

/** O ano está acabando ou já acabou. */
export const horaDeRenovar = (a: Assinatura) => a.ciclo === "anual" && !!a.pago_ate && a.pode_contratar_anual;

/** O cartão está guardado no Asaas, que cobra sozinho no vencimento. */
const agendada = (c: Cobranca) =>
    c.tipo === "mensalidade" && c.metodo === "cartao" && c.situacao === "pendente" && !c.recusada_em && c.vencimento > diaLocal(new Date().toISOString());

/** O que falta pagar agora. A mensalidade seguinte de quem está em dia não conta. */
export function pagamentoPendente(a: Assinatura): Cobranca | null {
    return a.a_pagar.find((c) => !agendada(c) && (c.tipo !== "mensalidade" || c.situacao === "atrasada" || a.situacao !== "ativo")) ?? null;
}
