import {router} from "expo-router";
import {View} from "react-native";
import {cores} from "@/src/tema";
import {Botao, Cabecalho, Coluna, Texto} from "./ui";

export const irParaProcessos = () => router.replace("/cliente/processos");

export function NaoEncontrado() {
    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <Cabecalho titulo="Processo não encontrado" aoVoltarSemHistorico={irParaProcessos}/>
            <Coluna style={{padding: 20, gap: 16}}>
                <Texto>Esse processo não está na sua conta.</Texto>
                <Botao titulo="Ver meus processos" onPress={irParaProcessos}/>
            </Coluna>
        </View>
    );
}
