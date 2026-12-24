import {createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState} from "react";
import {AppState, Platform} from "react-native";
import {ErroApi, mensagemDeErro} from "@/src/servicos/api";
import {Evento, ligarAoVivo} from "@/src/servicos/aoVivo";
import {novoId} from "@/src/servicos/arquivos";
import {contarAvisos} from "@/src/servicos/avisos";
import {
    apagarMensagem, avisarLida, avisarRecebida, buscarMensagens, Conversa, conversasDoCliente, conversasDoEscritorio,
    enviarMensagem, Mensagem, NovaMensagem, Pendente,
} from "@/src/servicos/conversas";
import {useSessao} from "./Sessao";

interface Conversas {
    /** Das mais recentes às mais antigas. Só entram as que têm mensagem. */
    conversas: Conversa[];
    avisosNovos: number;
    pendentes: Pendente[];
    enviar: (conversaId: number, nova: NovaMensagem) => void;
    reenviar: (pendente: Pendente) => void;
    descartar: (pendente: Pendente) => void;
    marcarLida: (conversaId: number, mensagemId: number) => void;
    /** Busca de novo a lista de conversas e a contagem de avisos. */
    recarregar: () => void;
    /** Devolve como parar de ouvir. */
    ouvir: (ouvinte: (evento: Evento) => void) => () => void;
}

const Contexto = createContext<Conversas | null>(null);

/** Vários avisos seguidos viram uma busca só. */
const JUNTAR_MS = 400;

/** Um escritório fora do ar não impede ver as conversas dos outros. */
const semBloqueados = (lista: Promise<Conversa[]>) => lista.catch((e) => {
    if (e instanceof ErroApi && (e.status === 402 || e.status === 403)) return [];
    throw e;
});

export function ConversasProvider({children}: {children: ReactNode}) {
    const {estado, usuario, equipe, escritorios, atualizar} = useSessao();
    const [conversas, setConversas] = useState<Conversa[]>([]);
    const [avisosNovos, setAvisosNovos] = useState(0);
    const [pendentes, setPendentes] = useState<Pendente[]>([]);
    const ouvintes = useRef(new Set<(evento: Evento) => void>());
    const recebidas = useRef(new Map<number, number>());
    const vez = useRef(0);
    const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
    const fila = useRef(Promise.resolve());

    const pessoa = estado === "dentro" ? usuario?.id : undefined;
    const idsEquipe = equipe.map((e) => e.id).join();
    const ehCliente = escritorios.length > 0;

    const buscar = useCallback(async () => {
        const minha = ++vez.current;
        try {
            const [novos, ...listas] = await Promise.all([
                contarAvisos(),
                ...(ehCliente ? [semBloqueados(conversasDoCliente())] : []),
                ...idsEquipe.split(",").filter(Boolean).map((id) => semBloqueados(conversasDoEscritorio(Number(id)))),
            ]);
            if (minha !== vez.current) return;
            const lista = [...new Map(listas.flat().map((c) => [c.id, c])).values()]
                .sort((a, b) => (b.ultima_mensagem_em ?? "").localeCompare(a.ultima_mensagem_em ?? ""));
            setAvisosNovos(novos);
            setConversas(lista);
            for (const {id, nao_lidas, ultima_mensagem} of lista) {
                if (!nao_lidas || !ultima_mensagem || recebidas.current.get(id) === ultima_mensagem.id) continue;
                recebidas.current.set(id, ultima_mensagem.id);
                avisarRecebida(id, ultima_mensagem.id).catch(() => recebidas.current.delete(id));
            }
        } catch {
            // Mantém o que já estava na tela. A próxima conexão busca de novo.
        }
    }, [ehCliente, idsEquipe]);

    const recarregar = useCallback(() => {
        clearTimeout(espera.current);
        espera.current = setTimeout(() => void buscar(), JUNTAR_MS);
    }, [buscar]);

    const cancelarBusca = useCallback(() => {
        vez.current++;
        clearTimeout(espera.current);
    }, []);

    const emitir = useCallback((evento: Evento) => {
        ouvintes.current.forEach((ouvinte) => ouvinte(evento));
        if (evento.tipo === "andamento.novo" || evento.tipo === "pedido.mudou") atualizar().catch(() => undefined);
        recarregar();
    }, [atualizar, recarregar]);

    useEffect(() => {
        if (pessoa === undefined) return;
        let desligar = ligarAoVivo(emitir);
        // O celular congela a conexão em segundo plano. Ao voltar, abre outra.
        const estadoDoApp = Platform.OS === "web" ? null : AppState.addEventListener("change", (novo) => {
            if (novo === "inactive") return;
            desligar();
            desligar = novo === "active" ? ligarAoVivo(emitir) : () => {};
        });
        return () => {
            desligar();
            estadoDoApp?.remove();
        };
    }, [pessoa, emitir]);

    // Quem sai não deixa nada para a próxima pessoa a entrar neste aparelho.
    useEffect(() => {
        const jaRecebidas = recebidas.current;
        return () => {
            cancelarBusca();
            jaRecebidas.clear();
            setConversas([]);
            setAvisosNovos(0);
            setPendentes([]);
        };
    }, [pessoa, cancelarBusca]);

    const descartar = useCallback(({client_msg_id}: Pendente) => {
        setPendentes((lista) => lista.filter((p) => p.client_msg_id !== client_msg_id));
    }, []);

    const reenviar = useCallback((pendente: Pendente) => {
        const mudarErro = (erro?: string) =>
            setPendentes((lista) => lista.map((p) => (p.client_msg_id === pendente.client_msg_id ? {...p, erro} : p)));
        mudarErro();
        // Uma de cada vez, para chegarem na ordem em que foram escritas.
        fila.current = fila.current.then(async () => {
            try {
                const mensagem = await enviarMensagem(pendente);
                descartar(pendente);
                emitir({tipo: "mensagem.nova", mensagem});
            } catch (e) {
                mudarErro(mensagemDeErro(e));
            }
        });
    }, [descartar, emitir]);

    const enviar = useCallback((conversaId: number, nova: NovaMensagem) => {
        const pendente: Pendente = {...nova, client_msg_id: novoId(), conversa_id: conversaId, created_at: new Date().toISOString()};
        setPendentes((lista) => [...lista, pendente]);
        reenviar(pendente);
    }, [reenviar]);

    const marcarLida = useCallback((conversaId: number, mensagemId: number) => {
        avisarLida(conversaId, mensagemId).then(recarregar, () => undefined);
    }, [recarregar]);

    const ouvir = useCallback((ouvinte: (evento: Evento) => void) => {
        ouvintes.current.add(ouvinte);
        return () => {
            ouvintes.current.delete(ouvinte);
        };
    }, []);

    const valor = useMemo(() => ({conversas, avisosNovos, pendentes, enviar, reenviar, descartar, marcarLida, recarregar, ouvir}),
        [conversas, avisosNovos, pendentes, enviar, reenviar, descartar, marcarLida, recarregar, ouvir]);
    return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useConversas(): Conversas {
    const conversas = useContext(Contexto);
    if (!conversas) throw new Error("useConversas precisa estar dentro de ConversasProvider");
    return conversas;
}

interface Historico {
    /** Da mais nova à mais antiga. */
    itens: Mensagem[];
    temMais: boolean;
    recebidaAte: number;
    lidaAte: number;
}

/** Mensagens de uma conversa, atualizadas enquanto ela está aberta. */
export function useMensagens(conversaId: number, souCliente: boolean) {
    const {ouvir} = useConversas();
    const [historico, setHistorico] = useState<Historico | null>(null);
    const [erro, setErro] = useState("");
    const carregou = useRef(false);
    const buscandoAntigas = useRef(false);

    const recarregar = useCallback(async () => {
        setErro("");
        try {
            const pagina = await buscarMensagens(conversaId);
            carregou.current = true;
            setHistorico((h) => {
                const novas = new Set(pagina.itens.map((m) => m.id));
                const marcas = {recebidaAte: pagina.recebida_ate, lidaAte: pagina.lida_ate};
                // Se a página não encosta no que já havia, faltaria um pedaço no meio: recomeça dela.
                if (!h?.itens.some((m) => novas.has(m.id))) return {itens: pagina.itens, temMais: pagina.tem_mais, ...marcas};
                const itens = [...pagina.itens, ...h.itens.filter((m) => !novas.has(m.id))].sort((a, b) => b.id - a.id);
                return {itens, temMais: h.temMais, ...marcas};
            });
        } catch (e) {
            setErro(mensagemDeErro(e));
        }
    }, [conversaId]);

    const buscarAntigas = async () => {
        if (!historico?.temMais || buscandoAntigas.current) return;
        buscandoAntigas.current = true;
        try {
            const pagina = await buscarMensagens(conversaId, historico.itens[historico.itens.length - 1].id);
            setHistorico((h) => {
                if (!h) return h;
                const ja = new Set(h.itens.map((m) => m.id));
                return {...h, itens: [...h.itens, ...pagina.itens.filter((m) => !ja.has(m.id))], temMais: pagina.tem_mais};
            });
        } catch {
            // Rolar de novo até o fim tenta outra vez.
        }
        buscandoAntigas.current = false;
    };

    const marcarApagada = useCallback((id: number) => {
        const apagar = (m: Mensagem) => ({
            ...m,
            ...(m.id === id && {apagada: true, texto: null, midia: null}),
            ...(m.responde_a?.id === id && {responde_a: {...m.responde_a, apagada: true, texto: null}}),
        });
        setHistorico((h) => h && {...h, itens: h.itens.map(apagar)});
    }, []);

    const apagar = async (id: number) => {
        await apagarMensagem(id);
        marcarApagada(id);
    };

    useEffect(() => {
        void recarregar();
        return ouvir((evento) => {
            if (evento.tipo === "conectado") return void recarregar();
            if (evento.tipo === "mensagem.nova") {
                const {mensagem} = evento;
                if (mensagem.conversa_id !== conversaId) return;
                if (!carregou.current) return void recarregar();
                setHistorico((h) => (!h || h.itens.some((m) => m.id === mensagem.id) ? h
                    : {...h, itens: [mensagem, ...h.itens].sort((a, b) => b.id - a.id)}));
            } else if ("conversa_id" in evento && evento.conversa_id === conversaId) {
                if (evento.tipo === "mensagem.apagada") return marcarApagada(evento.mensagem_id);
                // Só interessa o que o outro lado recebeu ou leu.
                if (evento.do_cliente === souCliente) return;
                setHistorico((h) => h && {
                    ...h,
                    recebidaAte: Math.max(h.recebidaAte, evento.mensagem_id),
                    lidaAte: evento.tipo === "conversa.lida" ? Math.max(h.lidaAte, evento.mensagem_id) : h.lidaAte,
                });
            }
        });
    }, [conversaId, souCliente, ouvir, recarregar, marcarApagada]);

    return {historico, erro, recarregar, buscarAntigas, apagar};
}
