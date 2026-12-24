import {Andamento, Compromisso, ETAPAS, Processo} from "@/src/dados/tipos";
import {AreaId, areas} from "@/src/tema";
import {diaLocal} from "@/src/utils/datas";
import {simples} from "@/src/utils/texto";
import {chamarLogado, listarTudo} from "./conta";

export interface ProcessoApi {
    id: number;
    escritorio_id: number;
    numero_cnj: string | null;
    titulo: string;
    descricao: string | null;
    area: string | null;
    status: string;
    responsavel: string;
    etapa?: string | null;
    proximo_compromisso?: Compromisso | null;
    /** Só vem para o cliente. */
    novidade?: boolean;
    /** Só vem para o cliente. */
    documentos_pendentes?: number;
}

export interface AndamentoApi {
    id: number;
    titulo: string;
    descricao: string | null;
    ocorrido_em: string;
}

export const SITUACOES: Record<string, string> = {
    preparacao: "Em preparação",
    ativo: "Em andamento",
    suspenso: "Suspenso",
    encerrado: "Encerrado",
};

/** A área é texto livre na API. As conhecidas ganham cor própria; as outras, a cor neutra. */
export function lerArea(texto: string | null): Pick<Processo, "area" | "areaNome"> {
    const area = (Object.keys(areas) as AreaId[]).find((id) => id === simples(texto ?? ""));
    return area ? {area, areaNome: areas[area].nome} : {area: "outra", areaNome: texto?.trim() || areas.outra.nome};
}

/** NNNNNNN-DD.AAAA.J.TR.OOOO */
const formatarNumero = (n: string) => n.replace(/^(\d{7})(\d{2})(\d{4})(\d)(\d{2})(\d{4})$/, "$1-$2.$3.$4.$5.$6");

export function lerProcesso(p: ProcessoApi): Processo {
    return {
        id: p.id,
        escritorioId: p.escritorio_id,
        numero: p.numero_cnj ? formatarNumero(p.numero_cnj) : "Ainda sem número",
        ...lerArea(p.area),
        titulo: p.titulo,
        responsavel: p.responsavel,
        situacao: SITUACOES[p.status] ?? p.status,
        descricao: p.descricao,
        novidade: p.novidade ?? false,
        documentosPendentes: p.documentos_pendentes ?? 0,
        etapa: ETAPAS.find(({id}) => id === p.etapa)?.id,
        compromisso: p.proximo_compromisso ?? undefined,
    };
}

export async function buscarProcessos(): Promise<Processo[]> {
    return (await listarTudo<ProcessoApi>("/me/processos")).map(lerProcesso);
}

export const lerAndamento = (a: AndamentoApi): Andamento =>
    ({id: a.id, data: diaLocal(a.ocorrido_em), titulo: a.titulo, explicacao: a.descricao ?? ""});

/** Do mais recente ao mais antigo. */
export async function buscarAndamentos(processoId: number): Promise<Andamento[]> {
    const itens = await listarTudo<AndamentoApi>(`/processos/${processoId}/andamentos`);
    return itens.map(lerAndamento);
}

export const avisarVisto = (processoId: number) => chamarLogado<void>("PUT", `/processos/${processoId}/visto`);
