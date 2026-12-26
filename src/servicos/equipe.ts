import type {Andamento, EtapaId, Papel, Processo} from "@/src/dados/tipos";
import type {MarcaId} from "@/src/tema";
import {anexar, ArquivoLocal} from "./arquivos";
import {chamarLogado, listarTudo} from "./conta";
import {AndamentoApi, lerAndamento, lerProcesso, ProcessoApi} from "./processos";

// O que a equipe do escritório lê e muda. A API confere o papel de quem chama em cada rota.

export interface ClienteDoEscritorio {
    id: number;
    nome: string;
    documento: string | null;
    email: string;
    telefone: string | null;
    ativo: boolean;
    /** Já aceitou o convite e consegue entrar. */
    tem_acesso: boolean;
    total_processos: number;
    /** Faltam o cliente enviar, ou enviar de novo. */
    documentos_pendentes: number;
    /** Enviados que a equipe ainda não marcou como recebidos. */
    documentos_a_conferir: number;
}

export type DadosCliente = {nome: string; email: string; telefone: string; documento: string};

const clientes = (escritorioId: number) => `/escritorios/${escritorioId}/clientes`;
export const listarClientes = (escritorioId: number) => listarTudo<ClienteDoEscritorio>(clientes(escritorioId));
export const buscarCliente = (escritorioId: number, id: number) => chamarLogado<ClienteDoEscritorio>("GET", `${clientes(escritorioId)}/${id}`);
export const criarCliente = (escritorioId: number, dados: DadosCliente) => chamarLogado<ClienteDoEscritorio>("POST", clientes(escritorioId), dados);
export const mudarCliente = (escritorioId: number, id: number, dados: Partial<DadosCliente> & {ativo?: boolean}) =>
    chamarLogado<ClienteDoEscritorio>("PATCH", `${clientes(escritorioId)}/${id}`, dados);

export interface ConviteEnviado {
    id: number;
    email: string;
    papel: Papel | null;
    cliente_id: number | null;
    expira_em: string;
    aceito_em: string | null;
}

const convites = (escritorioId: number) => `/escritorios/${escritorioId}/convites`;
/** Só os que ainda podem ser aceitos. */
export async function listarConvites(escritorioId: number): Promise<ConviteEnviado[]> {
    const {itens} = await chamarLogado<{itens: ConviteEnviado[]}>("GET", convites(escritorioId));
    return itens.filter((c) => !c.aceito_em && new Date(c.expira_em) > new Date());
}
/** Convidar de novo substitui o convite anterior. `email_enviado` falso: o e-mail não saiu. */
export const convidar = (escritorioId: number, destino: {cliente_id: number} | {email: string; papel: Papel}) =>
    chamarLogado<ConviteEnviado & {email_enviado: boolean}>("POST", convites(escritorioId), destino);
export const cancelarConvite = (escritorioId: number, id: number) => chamarLogado<void>("DELETE", `${convites(escritorioId)}/${id}`);

export interface ProcessoDaEquipe extends Processo {
    status: string;
    responsavelId: number;
    atualizadoEm: string;
    /** Só vem ao abrir um processo. */
    clientes: {id: number; nome: string; tem_acesso: boolean}[];
}

type ProcessoDaEquipeApi = ProcessoApi & {responsavel_id: number; ultima_atualizacao: string; clientes?: ProcessoDaEquipe["clientes"]};

const lerDaEquipe = (p: ProcessoDaEquipeApi): ProcessoDaEquipe =>
    ({...lerProcesso(p), status: p.status, responsavelId: p.responsavel_id, atualizadoEm: p.ultima_atualizacao, clientes: p.clientes ?? []});

export interface DadosProcesso {
    titulo: string;
    numero_cnj: string;
    area?: string;
    descricao: string;
    status: string;
    /** Vazio tira a etapa da tela do cliente. */
    etapa?: EtapaId | "";
    responsavel_id?: number;
}

const processos = (escritorioId: number) => `/escritorios/${escritorioId}/processos`;
export const listarProcessos = async (escritorioId: number, clienteId?: number) =>
    (await listarTudo<ProcessoDaEquipeApi>(`${processos(escritorioId)}${clienteId ? `?cliente_id=${clienteId}` : ""}`)).map(lerDaEquipe);
export const buscarProcesso = async (id: number) => lerDaEquipe(await chamarLogado<ProcessoDaEquipeApi>("GET", `/processos/${id}`));
export const criarProcesso = async (escritorioId: number, clienteIds: number[], dados: DadosProcesso) =>
    lerDaEquipe(await chamarLogado<ProcessoDaEquipeApi>("POST", processos(escritorioId), {...dados, cliente_ids: clienteIds}));
export const mudarProcesso = (id: number, dados: DadosProcesso) => chamarLogado<void>("PATCH", `/processos/${id}`, dados);

const vinculo = (id: number, clienteId: number) => `/processos/${id}/clientes/${clienteId}`;
export const incluirCliente = (id: number, clienteId: number) => chamarLogado<void>("PUT", vinculo(id, clienteId));
export const tirarCliente = (id: number, clienteId: number) => chamarLogado<void>("DELETE", vinculo(id, clienteId));

export interface AndamentoDaEquipe extends Andamento {
    autor: string;
    /** Falso: só a equipe vê. */
    visivel: boolean;
}

export interface DadosAndamento {
    titulo: string;
    descricao: string;
    /** ISO. Vazio ao criar quer dizer agora. */
    ocorrido_em?: string;
    visivel_cliente: boolean;
}

export async function listarAndamentos(processoId: number): Promise<AndamentoDaEquipe[]> {
    const itens = await listarTudo<AndamentoApi & {autor: string; visivel_cliente: boolean}>(`/processos/${processoId}/andamentos`);
    return itens.map((a) => ({...lerAndamento(a), autor: a.autor, visivel: a.visivel_cliente}));
}
export const criarAndamento = (processoId: number, dados: DadosAndamento) => chamarLogado<void>("POST", `/processos/${processoId}/andamentos`, dados);
export const mudarAndamento = (id: number, dados: Partial<DadosAndamento>) => chamarLogado<void>("PATCH", `/andamentos/${id}`, dados);

export interface DadosDoEscritorio {
    nome: string;
    telefone: string | null;
    email_documentos: string;
    horario_atendimento?: string | null;
}

export const buscarEscritorio = (id: number) => chamarLogado<DadosDoEscritorio>("GET", `/escritorios/${id}`);
export const mudarEscritorio = (id: number, dados: {marca?: MarcaId; nome?: string; telefone?: string; email_documentos?: string; horario_atendimento?: string}) => chamarLogado<void>("PATCH", `/escritorios/${id}`, dados);

export const MAX_LOGO = 2 * 1024 * 1024;

/** Troca o logo. Com null, volta a aparecer o nome. */
export async function mudarLogo(id: number, arquivo: ArquivoLocal | null): Promise<void> {
    const rota = `/escritorios/${id}/logo`;
    if (!arquivo) return chamarLogado("DELETE", rota);
    const form = new FormData();
    await anexar(form, "arquivo", arquivo);
    await chamarLogado("PUT", rota, form);
}

export interface Membro {
    id: number;
    user_id: number;
    nome: string;
    email: string;
    papel: Papel;
    oab: string | null;
    ativo: boolean;
}

/** Só quem está ativo. */
export const listarMembros = async (escritorioId: number) =>
    (await chamarLogado<{itens: Membro[]}>("GET", `/escritorios/${escritorioId}/membros`)).itens.filter((m) => m.ativo);
export const mudarPapel = (escritorioId: number, id: number, papel: Papel) => chamarLogado<Membro>("PATCH", `/escritorios/${escritorioId}/membros/${id}`, {papel});
export const removerMembro = (escritorioId: number, id: number) => chamarLogado<void>("DELETE", `/escritorios/${escritorioId}/membros/${id}`);

export const PAPEIS: Record<Papel, {nome: string; pode: string}> = {
    admin: {nome: "Administrador", pode: "Faz tudo, inclusive equipe, marca e assinatura"},
    advogado: {nome: "Advogado", pode: "Cria processos e publica andamentos para o cliente"},
    assistente: {nome: "Assistente", pode: "Cadastra clientes e registra andamentos internos"},
};
