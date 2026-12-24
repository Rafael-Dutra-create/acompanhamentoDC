import Constants from "expo-constants";
import {Platform} from "react-native";

/** Em desenvolvimento, a API roda no mesmo computador que serve o aplicativo. */
function enderecoPadrao(): string {
    const servidor = Platform.OS === "web"
        ? (typeof window === "undefined" ? undefined : window.location.hostname)
        : Constants.expoConfig?.hostUri?.split(":")[0];
    return `http://${servidor ?? "localhost"}:8080/api/v1`;
}

const LIMITE_MS = 15000;
const LIMITE_ARQUIVOS_MS = 120000;

export class ErroApi extends Error {
    constructor(mensagem: string, readonly codigo: string, readonly status: number) {
        // A API escreve as mensagens em minúsculas.
        super(mensagem.charAt(0).toUpperCase() + mensagem.slice(1));
    }
}

export const enderecoApi = () => process.env.EXPO_PUBLIC_API_URL || enderecoPadrao();

export async function chamarApi<T>(metodo: string, rota: string, opcoes: {corpo?: unknown; token?: string} = {}): Promise<T> {
    // Arquivos vão em FormData. O fetch escolhe o Content-Type deles.
    const arquivos = opcoes.corpo instanceof FormData;
    const controle = new AbortController();
    const limite = setTimeout(() => controle.abort(), arquivos ? LIMITE_ARQUIVOS_MS : LIMITE_MS);
    try {
        const resposta = await fetch(enderecoApi() + rota, {
            method: metodo,
            headers: {
                ...(opcoes.corpo !== undefined && !arquivos && {"Content-Type": "application/json"}),
                ...(opcoes.token && {Authorization: `Bearer ${opcoes.token}`}),
            },
            body: opcoes.corpo === undefined ? undefined : arquivos ? opcoes.corpo as FormData : JSON.stringify(opcoes.corpo),
            signal: controle.signal,
        });
        const texto = await resposta.text();
        const dados = texto ? JSON.parse(texto) : undefined;
        if (!resposta.ok) throw new ErroApi(dados?.error ?? "Algo deu errado.", dados?.codigo ?? "", resposta.status);
        return dados as T;
    } catch (e) {
        if (e instanceof ErroApi) throw e;
        throw new ErroApi("Não conseguimos falar com o servidor. Confira sua internet e tente de novo.", "sem_conexao", 0);
    } finally {
        clearTimeout(limite);
    }
}

export const mensagemDeErro = (e: unknown) => (e instanceof ErroApi ? e.message : "Algo deu errado. Tente de novo.");
