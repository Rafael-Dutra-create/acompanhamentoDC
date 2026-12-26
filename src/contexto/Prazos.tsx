import {createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState} from "react";
import {mensagemDeErro} from "@/src/servicos/api";
import {listarMembros, Membro} from "@/src/servicos/equipe";
import {PrazoDoEscritorio, prazosAbertos} from "@/src/servicos/prazos";
import {useEquipe} from "./Equipe";
import {useSessao} from "./Sessao";

interface Prazos {
    /** Os que faltam cumprir no escritório inteiro. Nulo enquanto não chegam. */
    abertos: PrazoDoEscritorio[] | null;
    membros: Membro[];
    /** Quem está usando, como membro deste escritório. */
    eu?: Membro;
    /** O advogado começa vendo os processos dele; os outros, o escritório todo. */
    comecaNosMeus: boolean;
    /** Atrasados do que a pessoa vê primeiro. */
    atrasados: number;
    erro: string;
    atualizar: () => Promise<void>;
}

const Contexto = createContext<Prazos | null>(null);

/** Os prazos aparecem no menu, no Início e no calendário, então ficam em um lugar só. */
export function PrazosProvider({children}: {children: ReactNode}) {
    const {escritorio: {id, papel}} = useEquipe();
    const {usuario} = useSessao();
    const [dados, setDados] = useState<{id: number; abertos: PrazoDoEscritorio[]; membros: Membro[]} | null>(null);
    const [erro, setErro] = useState("");
    // Descarta a resposta de um pedido que já foi substituído por outro.
    const vez = useRef(0);

    const atualizar = useCallback(async () => {
        const minha = ++vez.current;
        try {
            const [abertos, membros] = await Promise.all([prazosAbertos(id), listarMembros(id)]);
            if (minha !== vez.current) return;
            setDados({id, abertos, membros});
            setErro("");
        } catch (e) {
            if (minha === vez.current) setErro(mensagemDeErro(e));
        }
    }, [id]);
    useEffect(() => {
        void atualizar();
    }, [atualizar]);

    const valor = useMemo(() => {
        // Ao trocar de escritório, não mostra os prazos do anterior.
        const {abertos, membros} = dados?.id === id ? dados : {abertos: null, membros: []};
        const eu = membros.find((m) => m.user_id === usuario?.id);
        const comecaNosMeus = papel === "advogado";
        const atrasados = (abertos ?? []).filter((p) => p.atrasado && (!comecaNosMeus || p.responsavel_id === eu?.id)).length;
        return {abertos, membros, eu, comecaNosMeus, atrasados, erro, atualizar};
    }, [dados, id, papel, usuario?.id, erro, atualizar]);
    return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function usePrazos(): Prazos {
    const prazos = useContext(Contexto);
    if (!prazos) throw new Error("usePrazos só serve nas telas do escritório");
    return prazos;
}
