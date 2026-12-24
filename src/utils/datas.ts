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

export function duracao(segundos: number): string {
    const s = Math.max(0, Math.floor(segundos));
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
