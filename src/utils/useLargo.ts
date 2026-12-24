import {useSyncExternalStore} from "react";
import {useWindowDimensions} from "react-native";

const semAviso = () => () => undefined;

/** Largura da janela. A página publicada é montada sem saber qual é, então a primeira montagem vem com 0. */
export function useLargura(): number {
    const {width} = useWindowDimensions();
    const noAparelho = useSyncExternalStore(semAviso, () => true, () => false);
    return noAparelho ? width : 0;
}

/** Tela larga, de computador ou tablet deitado: as telas ganham menu lateral e colunas. */
export const useLargo = () => useLargura() >= 1000;
