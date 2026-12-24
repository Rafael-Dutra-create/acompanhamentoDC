import {chamarLogado} from "./conta";

export interface Aviso {
    id: number;
    tipo: "andamento" | "mensagem" | "documento";
    titulo: string;
    processo_id: number | null;
    conversa_id: number | null;
    lida_em: string | null;
    created_at: string;
}

/** Os 50 mais novos. */
export const buscarAvisos = () => chamarLogado<{itens: Aviso[]; nao_lidas: number}>("GET", "/me/notificacoes?limite=50");
export const contarAvisos = async () => (await chamarLogado<{nao_lidas: number}>("GET", "/me/notificacoes?limite=1")).nao_lidas;
export const marcarAvisosLidos = (ateId: number) => chamarLogado<void>("PUT", "/me/notificacoes/lidas", {ate_id: ateId});

/** Quais avisos a pessoa quer receber. */
export interface Preferencias {
    andamentos: boolean;
    mensagens: boolean;
    compromissos: boolean;
}

export const buscarPreferencias = () => chamarLogado<Preferencias>("GET", "/me/notificacoes/preferencias");
export const mudarPreferencias = (mudancas: Partial<Preferencias>) => chamarLogado<void>("PATCH", "/me/notificacoes/preferencias", mudancas);
