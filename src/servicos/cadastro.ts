import {chamarApi} from "./api";
import {chamarLogado, Tokens} from "./conta";
import type {CadastroEscritorio, EscritorioCriado} from "./escritorio";

// Quem pode criar um escritório: qualquer pessoa, ou só quem recebeu um convite da administração do sistema.

/** Sem resposta clara, vale como fechado: a tela não oferece o que a API pode recusar. */
export const cadastroAberto = () => chamarApi<{aberto: boolean}>("GET", "/cadastro").then((r) => r?.aberto === true, () => false);

export interface ConviteEscritorio {
    token: string;
    email: string;
    /** Usa o sistema sem pagar. */
    cortesia: boolean;
    expira_em: string;
}

export const buscarConviteEscritorio = async (token: string): Promise<ConviteEscritorio> =>
    ({...await chamarApi<Omit<ConviteEscritorio, "token">>("GET", `/cadastro/convites/${encodeURIComponent(token)}`), token});

/** Cria só o escritório, para quem já tem conta. `tokens`: quem acabou de digitar a senha, antes de entrar. */
export const criarEscritorio = (escritorio: CadastroEscritorio["escritorio"], convite: string | undefined, tokens: Tokens | null) => {
    const corpo = {...escritorio, convite};
    return tokens
        ? chamarApi<EscritorioCriado["escritorio"]>("POST", "/escritorios", {corpo, token: tokens.token})
        : chamarLogado<EscritorioCriado["escritorio"]>("POST", "/escritorios", corpo);
};
