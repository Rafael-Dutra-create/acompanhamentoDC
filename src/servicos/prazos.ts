import type {AreaId} from "@/src/tema";
import {chamarLogado, listarTudo} from "./conta";
import {lerArea} from "./processos";

// O que a equipe precisa fazer até uma data. O cliente nunca vê. Data e hora são sempre de São Paulo.

export interface Prazo {
    id: number;
    processo_id: number;
    titulo: string;
    /** AAAA-MM-DD */
    data: string;
    /** HH:MM. Nula: vale o dia inteiro. */
    hora: string | null;
    /** Aberto e vencido. */
    atrasado: boolean;
    cumprido_em: string | null;
}

interface DoProcesso {
    processo: string;
    area: AreaId;
    clientes: string[];
    /** Id do membro, e não o da conta. */
    responsavel_id: number;
    responsavel: string;
}

export type PrazoDoEscritorio = Prazo & DoProcesso;
export type TipoDeItem = "prazo" | "audiencia" | "reuniao" | "outro";
/** Prazo ou compromisso. O id só não se repete junto com o tipo. */
export type ItemDoCalendario = PrazoDoEscritorio & {tipo: TipoDeItem};

export interface DadosPrazo {
    titulo: string;
    data: string;
    /** Vazia tira a hora. */
    hora: string;
}

const comArea = <T extends {area: string | null}>(itens: T[]) => itens.map((i) => ({...i, area: lerArea(i.area).area}));
type Cru<T> = Omit<T, "area"> & {area: string | null};

/** Os que faltam cumprir, com os atrasados primeiro. */
export const prazosAbertos = async (escritorioId: number): Promise<PrazoDoEscritorio[]> =>
    comArea(await listarTudo<Cru<PrazoDoEscritorio>>(`/escritorios/${escritorioId}/prazos`));

/** Tudo o que está marcado entre dois dias, incluindo o que já passou. */
export const buscarCalendario = async (escritorioId: number, de: string, ate: string): Promise<ItemDoCalendario[]> =>
    comArea((await chamarLogado<{itens: Cru<ItemDoCalendario>[]}>("GET", `/escritorios/${escritorioId}/calendario?de=${de}&ate=${ate}`)).itens);

export async function buscarPrazo(processoId: number, id: number): Promise<Prazo | undefined> {
    return (await listarTudo<Prazo>(`/processos/${processoId}/prazos`)).find((p) => p.id === id);
}

export const criarPrazo = (processoId: number, dados: DadosPrazo) => chamarLogado<void>("POST", `/processos/${processoId}/prazos`, dados);
export const mudarPrazo = (id: number, dados: DadosPrazo) => chamarLogado<void>("PATCH", `/prazos/${id}`, dados);
export const apagarPrazo = (id: number) => chamarLogado<void>("DELETE", `/prazos/${id}`);
export const cumprirPrazo = (id: number) => chamarLogado<void>("POST", `/prazos/${id}/cumprir`);
export const reabrirPrazo = (id: number) => chamarLogado<void>("POST", `/prazos/${id}/reabrir`);
