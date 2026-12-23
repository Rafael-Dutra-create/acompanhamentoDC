import {createContext, ReactNode, useCallback, useContext, useMemo, useState} from "react";
import {CLIENTES_MOCK, ESCRITORIOS_MOCK, MENSAGENS_MOCK, PROCESSOS_MOCK} from "@/src/dados/mock";
import type {Cliente, Escritorio, Mensagem, Processo} from "@/src/dados/tipos";
import {enviarMensagem} from "@/src/servicos/mensagens";

export interface Avisos {
    andamentos: boolean;
    mensagens: boolean;
    audiencias: boolean;
}

type NovaMensagem = Pick<Mensagem, "tipo" | "texto" | "uri" | "duracao">;

interface Sessao {
    cliente: Cliente | null;
    escritorios: Escritorio[];
    processos: Processo[];
    mensagens: Mensagem[];
    avisos: Avisos;
    entrar: (cliente: Cliente) => void;
    sair: () => void;
    enviar: (processoId: number, nova: NovaMensagem) => void;
    reenviar: (mensagem: Mensagem) => void;
    marcarLidas: (processoId: number) => void;
    marcarEnviados: (processoId: number, documentoIds: number[]) => void;
    trocarAviso: (aviso: keyof Avisos) => void;
}

const Contexto = createContext<Sessao | null>(null);

const AVISOS_INICIAIS: Avisos = {andamentos: true, mensagens: true, audiencias: true};

// TODO: Trocar os mocks por chamadas à API. O servidor precisa filtrar por escritório e por cliente:
// o filtro feito aqui só organiza a tela, não protege os dados.
export function SessaoProvider({children}: {children: ReactNode}) {
    const [cliente, setCliente] = useState<Cliente | null>(null);
    const [todosProcessos, setProcessos] = useState(PROCESSOS_MOCK);
    const [todasMensagens, setMensagens] = useState(MENSAGENS_MOCK);
    const [avisos, setAvisos] = useState(AVISOS_INICIAIS);

    const entrar = useCallback((novo: Cliente) => {
        setAvisos(AVISOS_INICIAIS);
        setCliente(novo);
    }, []);

    const sair = useCallback(() => setCliente(null), []);

    const transmitir = useCallback(async (mensagem: Mensagem) => {
        const mudarEnvio = (envio: Mensagem["envio"]) =>
            setMensagens((lista) => lista.map((m) => (m.id === mensagem.id ? {...m, envio} : m)));
        mudarEnvio("enviando");
        try {
            await enviarMensagem(mensagem);
            mudarEnvio(undefined);
        } catch {
            mudarEnvio("erro");
        }
    }, []);

    const enviar = useCallback((processoId: number, nova: NovaMensagem) => {
        const mensagem: Mensagem = {
            ...nova,
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            processoId,
            autor: "cliente",
            enviadaEm: new Date().toISOString(),
            lida: false,
            envio: "enviando",
        };
        setMensagens((lista) => [...lista, mensagem]);
        void transmitir(mensagem);
    }, [transmitir]);

    const marcarLidas = useCallback((processoId: number) => {
        // TODO: Avisar a API que o cliente leu.
        const pendente = (m: Mensagem) => m.processoId === processoId && m.autor === "escritorio" && !m.lida;
        setMensagens((lista) => (lista.some(pendente) ? lista.map((m) => (pendente(m) ? {...m, lida: true} : m)) : lista));
    }, []);

    const marcarEnviados = useCallback((processoId: number, documentoIds: number[]) => {
        // TODO: Avisar a API, para o escritório conferir a caixa de entrada.
        setProcessos((lista) => lista.map((p) => p.id !== processoId ? p : {
            ...p,
            documentos: p.documentos.map((d) => (documentoIds.includes(d.id) ? {...d, situacao: "enviado" as const} : d)),
        }));
    }, []);

    const trocarAviso = useCallback((aviso: keyof Avisos) => setAvisos((a) => ({...a, [aviso]: !a[aviso]})), []);

    const valor = useMemo<Sessao>(() => {
        const processos = cliente ? todosProcessos.filter((p) => p.clienteId === cliente.id) : [];
        return {
            cliente,
            escritorios: cliente ? ESCRITORIOS_MOCK.filter((e) => cliente.escritorioIds.includes(e.id)) : [],
            processos,
            mensagens: todasMensagens.filter((m) => processos.some((p) => p.id === m.processoId)),
            avisos,
            entrar, sair, enviar, reenviar: transmitir, marcarLidas, marcarEnviados, trocarAviso,
        };
    }, [cliente, todosProcessos, todasMensagens, avisos, entrar, sair, enviar, transmitir, marcarLidas, marcarEnviados, trocarAviso]);

    return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao(): Sessao {
    const sessao = useContext(Contexto);
    if (!sessao) throw new Error("useSessao precisa estar dentro de SessaoProvider");
    return sessao;
}

/** Processo da rota, com o escritório dele. Só devolve processos do cliente que entrou. */
export function useProcesso(idProcesso?: string | string[]) {
    const {processos, escritorios} = useSessao();
    const processo = processos.find((p) => String(p.id) === String(idProcesso));
    const escritorio = escritorios.find((e) => e.id === processo?.escritorioId);
    return processo && escritorio ? {processo, escritorio} : null;
}

export function buscarClientePorEmail(email: string): Cliente | undefined {
    return CLIENTES_MOCK.find((c) => c.email === email.trim().toLowerCase());
}

export function buscarEscritorioPorConvite(codigo: string): Escritorio | undefined {
    return ESCRITORIOS_MOCK.find((e) => e.codigoConvite === codigo.trim().toUpperCase());
}
