import {useLocalSearchParams} from "expo-router";
import {useCallback, useEffect, useState} from "react";
import {useEquipe} from "@/src/contexto/Equipe";
import {mensagemDeErro} from "@/src/servicos/api";
import {Assinatura, buscarAssinatura, buscarPlanos, meusEscritorios, MeuEscritorio, Plano} from "@/src/servicos/escritorio";
import {MarcaId, marcas} from "@/src/tema";

export interface DadosAssinatura {
    escritorio: MeuEscritorio;
    /** Todos em que a pessoa trabalha. */
    escritorios: MeuEscritorio[];
    planos: Plano[];
    assinatura: Assinatura;
}

/** Assinatura do escritório da rota (?escritorio=) ou do que está em uso. */
export function useAssinatura() {
    const {escritorio: daRota} = useLocalSearchParams<{escritorio?: string}>();
    const {escritorio: emUso, trocar} = useEquipe();
    const pedido = daRota ?? String(emUso.id);
    const [dados, setDados] = useState<DadosAssinatura | null>(null);
    const [erro, setErro] = useState("");

    const carregar = useCallback(async () => {
        setErro("");
        try {
            const [escritorios, planos] = await Promise.all([meusEscritorios(), buscarPlanos()]);
            const escritorio = escritorios.find((e) => String(e.escritorio_id) === pedido) ?? escritorios[0];
            if (!escritorio) return setErro("Esta conta não faz parte da equipe de um escritório.");
            setDados({escritorio, escritorios, planos, assinatura: await buscarAssinatura(escritorio.escritorio_id)});
        } catch (e) {
            setErro(mensagemDeErro(e));
        }
    }, [pedido]);

    useEffect(() => {
        void carregar();
    }, [carregar]);

    // O menu ao lado mostra o mesmo escritório da tela.
    const aberto = dados?.escritorio.escritorio_id;
    useEffect(() => {
        if (aberto) trocar(aberto);
    }, [aberto]); // eslint-disable-line react-hooks/exhaustive-deps

    const mudar = useCallback((assinatura: Assinatura) => setDados((d) => d && {...d, assinatura}), []);
    const marca = dados?.escritorio.marca;
    return {dados, erro, carregar, mudar, cor: marcas[marca && marca in marcas ? marca as MarcaId : "rubi"].cor};
}
