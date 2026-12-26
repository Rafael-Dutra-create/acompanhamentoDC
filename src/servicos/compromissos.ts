import type {Compromisso, TipoDeCompromisso} from "@/src/dados/tipos";
import {agoraEmSaoPaulo} from "@/src/utils/datas";
import {chamarLogado, listarTudo} from "./conta";
import type {AreaId} from "@/src/tema";
import {lerArea} from "./processos";

/** Audiências, perícias e reuniões. Data e hora são sempre de São Paulo. */
export interface CompromissoDoEscritorio extends Compromisso {
    processo_id: number;
    processo: string;
    area: AreaId;
    clientes: string[];
}

export interface DadosCompromisso {
    data: string;
    hora: string;
    titulo: string;
    tipo: TipoDeCompromisso;
    orientacao: string;
}

/** Ainda não chegou a hora. */
export const futuro = ({data, hora}: Pick<Compromisso, "data" | "hora">) => `${data} ${hora}` > agoraEmSaoPaulo();

/** Os próximos de todos os processos, do mais perto ao mais distante. */
export async function proximosDoEscritorio(escritorioId: number): Promise<CompromissoDoEscritorio[]> {
    const itens = await listarTudo<Omit<CompromissoDoEscritorio, "area"> & {area: string | null}>(`/escritorios/${escritorioId}/compromissos`);
    return itens.map((c) => ({...c, area: lerArea(c.area).area}));
}

/** Os próximos do processo, do mais perto ao mais distante. */
export async function proximosDoProcesso(processoId: number): Promise<Compromisso[]> {
    const itens = await listarTudo<Compromisso>(`/processos/${processoId}/compromissos`);
    return itens.filter(futuro).reverse();
}

export const criarCompromisso = (processoId: number, dados: DadosCompromisso) => chamarLogado<void>("POST", `/processos/${processoId}/compromissos`, dados);
export const mudarCompromisso = (id: number, dados: DadosCompromisso) => chamarLogado<void>("PATCH", `/compromissos/${id}`, dados);
export const apagarCompromisso = (id: number) => chamarLogado<void>("DELETE", `/compromissos/${id}`);
