import {router} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {ScrollView, StyleSheet, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {Botao, Coluna, Texto} from "@/src/componentes/ui";
import {cores} from "@/src/tema";

/** Endereço que não existe. O início leva cada pessoa ao lugar dela, ou à entrada. */
export default function PaginaNaoEncontrada() {
    const {top} = useSafeAreaInsets();
    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style="dark"/>
            <ScrollView contentContainerStyle={[estilos.conteudo, {paddingTop: top + 40}]}>
                <Coluna style={{gap: 16}}>
                    <Texto tipo="titulo">Página não encontrada</Texto>
                    <Texto>O endereço pode estar incompleto ou ter mudado. Se veio de um e-mail, abra o link de novo por lá.</Texto>
                    <Botao titulo="Ir para o início" onPress={() => router.replace("/")}/>
                </Coluna>
            </ScrollView>
        </View>
    );
}

const estilos = StyleSheet.create({
    conteudo: {flexGrow: 1, justifyContent: "center", paddingHorizontal: 24, paddingBottom: 40},
});
