import {createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState} from "react";
import {AppState} from "react-native";
import type {Processo} from "@/src/dados/tipos";
import {ErroApi} from "@/src/servicos/api";
import {buscarConta, Conta, guardarTokens, lerTokens, ouvirEncerramento, ouvirFaltaConfirmar, sairDaConta, Tokens} from "@/src/servicos/conta";
import {avisarVisto, buscarProcessos} from "@/src/servicos/processos";

/** falhou: há sessão guardada, mas a API não respondeu. confirmar: entrou, mas falta confirmar o e-mail da conta. */
type Estado = "carregando" | "fora" | "dentro" | "confirmar" | "falhou";

interface Sessao extends Omit<Conta, "usuario"> {
    estado: Estado;
    usuario: Conta["usuario"] | null;
    processos: Processo[];
    /** Abre a sessão guardada no aparelho. */
    abrir: () => Promise<void>;
    /** Lança ErroApi se não conseguir. */
    entrar: (tokens: Tokens) => Promise<Conta>;
    sair: () => Promise<void>;
    /** Saiu pelo botão, e não porque a sessão venceu. */
    saiu: boolean;
    /** Busca tudo de novo. Lança ErroApi se não conseguir. */
    atualizar: () => Promise<void>;
    /** Busca só os processos. Se falhar, ficam os que já estavam. */
    atualizarProcessos: () => void;
    marcarVisto: (processoId: number) => void;
}

const Contexto = createContext<Sessao | null>(null);

export function SessaoProvider({children}: {children: ReactNode}) {
    const [estado, setEstado] = useState<Estado>("carregando");
    const [saiu, setSaiu] = useState(false);
    const [conta, setConta] = useState<Conta | null>(null);
    const [processos, setProcessos] = useState<Processo[]>([]);
    // Muda a cada entrada e saída. Uma resposta atrasada de outra sessão é descartada.
    const vez = useRef(0);

    const limpar = useCallback(() => {
        vez.current++;
        setConta(null);
        setProcessos([]);
        setEstado("fora");
    }, []);

    const carregar = useCallback(async (): Promise<Conta> => {
        const minha = vez.current;
        const pedido = buscarProcessos();
        // Sem o e-mail confirmado, a API recusa os processos, e isso não é falha.
        pedido.catch(() => undefined);
        const novaConta = await buscarConta();
        const {emailConfirmado} = novaConta.usuario;
        const novosProcessos = emailConfirmado ? await pedido : [];
        if (minha !== vez.current) throw new ErroApi("A sessão mudou. Tente de novo.", "sessao_trocada", 0);
        setConta(novaConta);
        setProcessos(novosProcessos);
        setEstado(emailConfirmado ? "dentro" : "confirmar");
        setSaiu(false);
        return novaConta;
    }, []);

    const atualizar = useCallback(async () => {
        await carregar();
    }, [carregar]);

    const abrir = useCallback(async () => {
        setEstado("carregando");
        if (!(await lerTokens())) return limpar();
        try {
            await carregar();
        } catch (e) {
            // Sessão recusada já passou por limpar(). O resto é falta de resposta: mantém guardada.
            if (!(e instanceof ErroApi && e.status === 401)) setEstado("falhou");
        }
    }, [carregar, limpar]);

    const entrar = useCallback(async (tokens: Tokens) => {
        vez.current++;
        await guardarTokens(tokens);
        try {
            return await carregar();
        } catch (e) {
            await sairDaConta();
            limpar();
            throw e;
        }
    }, [carregar, limpar]);

    const sair = useCallback(async () => {
        setSaiu(true);
        limpar();
        await sairDaConta();
    }, [limpar]);

    useEffect(() => {
        ouvirEncerramento(limpar);
        ouvirFaltaConfirmar(() => setEstado((e) => (e === "dentro" ? "confirmar" : e)));
        void abrir();
    }, [abrir, limpar]);

    // Quem volta ao aplicativo vê o que mudou enquanto ele estava fechado, como o e-mail confirmado em outra aba.
    useEffect(() => {
        if (estado !== "dentro" && estado !== "confirmar") return;
        const ouvinte = AppState.addEventListener("change", (novo) => {
            if (novo === "active") atualizar().catch(() => undefined);
        });
        return () => ouvinte.remove();
    }, [estado, atualizar]);

    const atualizarProcessos = useCallback(() => {
        const minha = vez.current;
        buscarProcessos().then((novos) => minha === vez.current && setProcessos(novos), () => undefined);
    }, []);

    const marcarVisto = useCallback((processoId: number) => {
        avisarVisto(processoId).then(
            () => setProcessos((lista) => lista.map((p) => (p.id === processoId && p.novidade ? {...p, novidade: false} : p))),
            () => undefined,
        );
    }, []);

    const valor = useMemo<Sessao>(() => ({
        estado,
        usuario: conta?.usuario ?? null,
        escritorios: conta?.escritorios ?? [],
        equipe: conta?.equipe ?? [],
        daEquipe: conta?.daEquipe ?? false,
        daAdministracao: conta?.daAdministracao ?? false,
        processos, saiu,
        abrir, entrar, sair, atualizar, atualizarProcessos, marcarVisto,
    }), [estado, conta, processos, saiu, abrir, entrar, sair, atualizar, atualizarProcessos, marcarVisto]);

    return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useSessao(): Sessao {
    const sessao = useContext(Contexto);
    if (!sessao) throw new Error("useSessao precisa estar dentro de SessaoProvider");
    return sessao;
}

/** Processo da rota, com o escritório dele. Só devolve processos que a API entregou a quem entrou. */
export function useProcesso(idProcesso?: string | string[]) {
    const {processos, escritorios} = useSessao();
    const processo = processos.find((p) => String(p.id) === String(idProcesso));
    const escritorio = escritorios.find((e) => e.id === processo?.escritorioId);
    return processo && escritorio ? {processo, escritorio} : null;
}
