import {enderecoApi} from "./api";
import {chamarLogado, tokenAtual} from "./conta";
import type {Mensagem} from "./conversas";

export type Evento =
    /** A conexão abriu ou voltou. O que mudou antes disso precisa ser buscado. */
    | {tipo: "conectado"}
    | {tipo: "mensagem.nova"; mensagem: Mensagem}
    | {tipo: "mensagem.apagada" | "conversa.recebida" | "conversa.lida"; conversa_id: number; mensagem_id: number; do_cliente: boolean}
    | {tipo: "andamento.novo"; processo_id: number}
    | {tipo: "pedido.mudou"; processo_id: number}
    | {tipo: "documento.status"; documento_id: number; processo_id: number; status: string};

// A API manda um sinal a cada 30 s. Sem nada por este tempo, a conexão morreu.
const SILENCIO_MS = 75000;
const ESPERA_MAXIMA_MS = 30000;

/** Recebe avisos da API enquanto o aplicativo está aberto e reconecta sozinho. Devolve como desligar. */
export function ligarAoVivo(aoReceber: (evento: Evento) => void): () => void {
    let desligado = false;
    let tentativas = 0;
    let recusado = false;
    let atual: WebSocket | undefined;
    let silencio: ReturnType<typeof setTimeout>;
    let espera: ReturnType<typeof setTimeout>;

    const conectar = async () => {
        if (recusado) {
            recusado = false;
            // Uma chamada qualquer renova o acesso vencido.
            await chamarLogado("GET", "/me/notificacoes?limite=1").catch(() => undefined);
        }
        const token = tokenAtual();
        if (desligado || !token) return;
        const ws = new WebSocket(`${enderecoApi().replace(/^http/, "ws")}/ws`);
        atual = ws;
        const vigiar = () => {
            clearTimeout(silencio);
            silencio = setTimeout(() => ws.close(), SILENCIO_MS);
        };
        vigiar();
        ws.onopen = () => ws.send(JSON.stringify({token}));
        ws.onmessage = ({data}) => {
            if (desligado) return;
            vigiar();
            const evento = JSON.parse(data as string);
            if (evento.tipo === "ping") return;
            if (evento.tipo === "erro") {
                recusado = true;
                return;
            }
            if (evento.tipo === "conectado") tentativas = 0;
            aoReceber(evento);
        };
        ws.onclose = () => {
            clearTimeout(silencio);
            if (desligado) return;
            const demora = Math.min(ESPERA_MAXIMA_MS, 1000 * 2 ** tentativas++);
            espera = setTimeout(() => void conectar(), demora * (0.75 + Math.random() / 2));
        };
    };
    void conectar();

    return () => {
        desligado = true;
        clearTimeout(silencio);
        clearTimeout(espera);
        atual?.close();
    };
}
