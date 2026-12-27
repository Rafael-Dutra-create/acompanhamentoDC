import {createContext, ReactNode, useContext, useMemo, useState} from "react";
import type {VinculoEquipe} from "@/src/dados/tipos";
import {useSessao} from "./Sessao";

type Previa = Pick<VinculoEquipe, "marca" | "logo">;

interface Equipe {
    /** Escritório em uso agora. */
    escritorio: VinculoEquipe;
    trocar: (id: number) => void;
    /** Cor e logo em teste na tela da marca, ainda não salvos. O menu lateral os mostra na hora. */
    previa: Previa | null;
    mostrarPrevia: (previa: Previa | null) => void;
}

const Contexto = createContext<Equipe | null>(null);
const Trocar = createContext<(id: number) => void>(() => undefined);

/** Fica por fora de todas as telas, para o escritório em uso ser o mesmo no painel e na assinatura. */
export function EquipeProvider({children}: {children: ReactNode}) {
    const {equipe} = useSessao();
    const [id, trocar] = useState<number>();
    const [previa, mostrarPrevia] = useState<Previa | null>(null);
    const escritorio = equipe.find((e) => e.id === id) ?? equipe.at(0);
    const valor = useMemo(() => escritorio && {escritorio, trocar, previa, mostrarPrevia}, [escritorio, previa]);
    return <Trocar.Provider value={trocar}><Contexto.Provider value={valor ?? null}>{children}</Contexto.Provider></Trocar.Provider>;
}

/** Só nas telas de quem trabalha em algum escritório. */
export function useEquipe(): Equipe {
    const equipe = useContext(Contexto);
    if (!equipe) throw new Error("useEquipe só serve para quem trabalha em algum escritório");
    return equipe;
}

/** Para quem ainda não está em nenhum e acabou de criar o seu. */
export const useTrocarEscritorio = () => useContext(Trocar);

/** Cor do escritório em uso. O cliente não tem um. */
export const useMarcaDaEquipe = () => useContext(Contexto)?.escritorio.marca;

/** Assistente não cria processos nem decide o que o cliente vê. A API também recusa. */
export const podePublicar = ({papel}: VinculoEquipe) => papel !== "assistente";
