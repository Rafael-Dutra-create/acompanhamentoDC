import {useFocusEffect} from "expo-router";
import {useCallback, useRef, useState} from "react";
import {mensagemDeErro} from "@/src/servicos/api";

/** Busca ao abrir a tela e de novo sempre que ela volta a aparecer. `buscar` precisa vir de useCallback. */
export function useDados<T>(buscar: () => Promise<T>) {
    const [dados, setDados] = useState<T | null>(null);
    const [erro, setErro] = useState("");
    // Descarta a resposta de um pedido que já foi substituído por outro.
    const vez = useRef(0);

    const recarregar = useCallback(async () => {
        const minha = ++vez.current;
        setErro("");
        try {
            const novos = await buscar();
            if (minha === vez.current) setDados(novos);
        } catch (e) {
            if (minha === vez.current) setErro(mensagemDeErro(e));
        }
    }, [buscar]);

    useFocusEffect(useCallback(() => {
        void recarregar();
    }, [recarregar]));

    return {dados, erro, recarregar};
}
