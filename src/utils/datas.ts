const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SEMANA = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];

/** Lê AAAA-MM-DD no fuso do aparelho. `new Date("AAAA-MM-DD")` usaria UTC e mostraria o dia anterior. */
function lerData(data: string): Date {
    const [ano, mes, dia] = data.slice(0, 10).split("-").map(Number);
    return new Date(ano, mes - 1, dia);
}

export function diaEMes(data: string): string {
    const d = lerData(data);
    return `${d.getDate()} de ${MESES[d.getMonth()]}`;
}

export function dataCompleta(data: string): string {
    return `${diaEMes(data)} de ${lerData(data).getFullYear()}`;
}

/** "Hoje, 10 de dezembro", "10 de dezembro" ou, em outro ano, "10 de dezembro de 2025". */
export function dataRelativa(data: string, agora = new Date()): string {
    const d = lerData(data);
    if (d.toDateString() === agora.toDateString()) return `Hoje, ${diaEMes(data)}`;
    return d.getFullYear() === agora.getFullYear() ? diaEMes(data) : dataCompleta(data);
}

export const diaDaSemana = (data: string) => SEMANA[lerData(data).getDay()];
export const dia = (data: string) => String(lerData(data).getDate());
export const mesCurto = (data: string) => MESES[lerData(data).getMonth()].slice(0, 3);

export function hora(iso: string): string {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** "14h" ou "14h30", a partir de HH:MM. */
export const horaCurta = (hhmm: string) => `${Number(hhmm.slice(0, 2))}h${hhmm.slice(3) === "00" ? "" : hhmm.slice(3)}`;

/** AAAA-MM-DD HH:MM. O formato sueco já vem nessa ordem. */
export const agoraEmSaoPaulo = () => new Date().toLocaleString("sv-SE", {timeZone: "America/Sao_Paulo"}).slice(0, 16);

/** Data local (AAAA-MM-DD) de um instante ISO. */
export function diaLocal(iso: string): string {
    const d = new Date(iso);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** AAAA-MM-DD para DD/MM/AAAA. */
export const paraCampo = (data: string) => data.slice(0, 10).split("-").reverse().join("/");

/** DD/MM/AAAA para AAAA-MM-DD, ou null se a data não existir. */
export function lerCampo(texto: string): string | null {
    const partes = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(texto.trim());
    if (!partes) return null;
    const [, d, m, a] = partes.map(Number);
    const data = new Date(a, m - 1, d);
    if (data.getMonth() !== m - 1 || data.getDate() !== d) return null;
    return `${partes[3]}-${partes[2].padStart(2, "0")}-${partes[1].padStart(2, "0")}`;
}

/** Aceita 14:30, 14h30, 14h e 14, e devolve HH:MM. */
export function lerHora(texto: string): string | null {
    const partes = /^(\d{1,2})(?:[:h](\d{2})?)?$/i.exec(texto.trim());
    const [h, m] = [Number(partes?.[1]), Number(partes?.[2] ?? 0)];
    return partes && h < 24 && m < 60 ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}` : null;
}

/** "Dezembro de 2026", a partir de AAAA-MM. */
export const mesEAno = (mes: string) => `${MESES[Number(mes.slice(5)) - 1].replace(/^./, (l) => l.toUpperCase())} de ${mes.slice(0, 4)}`;

/** Soma meses a AAAA-MM. */
export function somarMeses(mes: string, n: number): string {
    const d = new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5)) - 1 + n, 1));
    return d.toISOString().slice(0, 7);
}

/** Os dias de AAAA-MM, em AAAA-MM-DD, e quantas casas ficam vazias antes do primeiro, com a semana a partir do domingo. */
export function diasDoMes(mes: string): {vazios: number; dias: string[]} {
    const [ano, m] = mes.split("-").map(Number);
    const quantos = new Date(Date.UTC(ano, m, 0)).getUTCDate();
    return {vazios: new Date(Date.UTC(ano, m - 1, 1)).getUTCDay(), dias: Array.from({length: quantos}, (_, i) => `${mes}-${String(i + 1).padStart(2, "0")}`)};
}

/** Quantos dias faltam de uma data até a outra. Negativo se já passou. */
export const diasEntre = (de: string, ate: string) => Math.round((Date.parse(ate) - Date.parse(de)) / 86_400_000);

export function duracao(segundos: number): string {
    const s = Math.max(0, Math.floor(segundos));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
