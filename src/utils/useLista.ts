import {useCallback, useEffect, useState} from "react";
import {mensagemDeErro} from "@/src/servicos/api";
import type {Pagina} from "@/src/servicos/conta";
import {buscarPagina} from "@/src/servicos/sistema";
import {useDados} from "./useDados";

/** Lista que vem aos poucos. Trocar a rota, como numa busca, recomeça da primeira página. */
export function useLista<T>(rota: string) {
    const {dados: primeira, erro, recarregar} = useDados(useCallback(() => buscarPagina<T>(rota), [rota]));
    // As páginas seguintes só valem para a primeira de onde saíram.
    const [resto, setResto] = useState<{de: Pagina<T>; ate: Pagina<T>} | null>(null);
    const [buscando, setBuscando] = useState(false);
    const [erroMais, setErroMais] = useState("");
    const seguintes = resto && resto.de === primeira ? resto.ate : null;
    const cursor = (seguintes ?? primeira)?.proximo_cursor;

    const verMais = async () => {
        if (!primeira || !cursor) return;
        setBuscando(true);
        setErroMais("");
        try {
            const nova = await buscarPagina<T>(rota, cursor);
            setResto({de: primeira, ate: {itens: [...seguintes?.itens ?? [], ...nova.itens], proximo_cursor: nova.proximo_cursor}});
        } catch (e) {
            setErroMais(mensagemDeErro(e));
        }
        setBuscando(false);
    };

    return {itens: primeira && [...primeira.itens, ...seguintes?.itens ?? []], erro, erroMais, recarregar, temMais: !!cursor, buscando, verMais};
}

/** O texto só depois que a pessoa para de digitar, para não buscar a cada letra. */
export function useCalmo(texto: string): string {
    const [calmo, setCalmo] = useState(texto);
    useEffect(() => {
        const espera = setTimeout(() => setCalmo(texto.trim()), 300);
        return () => clearTimeout(espera);
    }, [texto]);
    return calmo;
}
