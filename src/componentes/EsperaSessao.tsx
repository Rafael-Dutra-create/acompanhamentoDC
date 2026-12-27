import {ActivityIndicator, View} from "react-native";
import {useSessao} from "@/src/contexto/Sessao";
import {cores, marcaPadrao} from "@/src/tema";
import {ConfirmarConta} from "./ConfirmarConta";
import {Botao, Coluna, Texto} from "./ui";

/** Enquanto a sessão guardada no aparelho é conferida, se a API não respondeu ou se falta confirmar o e-mail. */
export function EsperaSessao() {
    const {estado, abrir, sair} = useSessao();
    if (estado === "confirmar") return <ConfirmarConta/>;
    return (
        <View style={{flex: 1, justifyContent: "center", backgroundColor: cores.fundo}}>
            {estado === "falhou" ? (
                <Coluna style={{padding: 24, gap: 16}}>
                    <Texto tipo="titulo">Não conseguimos abrir sua conta</Texto>
                    <Texto>Confira sua internet e tente de novo.</Texto>
                    <Botao titulo="Tentar de novo" onPress={() => void abrir()}/>
                    <Botao titulo="Sair" variante="contorno" onPress={() => void sair()}/>
                </Coluna>
            ) : <ActivityIndicator accessibilityLabel="Carregando" size="large" color={marcaPadrao.cor}/>}
        </View>
    );
}
