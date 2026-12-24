import {router} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {ReactNode} from "react";
import {ActivityIndicator, ScrollView, StyleSheet, View} from "react-native";
import {cores} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";
import {Pagina} from "./largas";
import {Botao, Cabecalho, Coluna, Rodape, Texto, voltar} from "./ui";
import type {useAssinatura} from "./useAssinatura";

const irParaPainel = () => router.replace("/advogado");
export const irParaAssinatura = () => router.replace("/assinatura");

/** Moldura das telas de assinatura: cabeçalho, espera e falha ao carregar. */
export function TelaAssinatura({titulo, tela, aoVoltar, de = "Minha assinatura", acoes, inteira, children, rodape}: {
    titulo: string; tela: ReturnType<typeof useAssinatura>; aoVoltar?: () => void; children?: ReactNode; rodape?: ReactNode;
    /** Só na tela larga: de onde a pessoa veio, os botões do topo e o conteúdo na largura toda. */
    de?: string; acoes?: ReactNode; inteira?: boolean;
}) {
    const {dados, erro, carregar, cor} = tela;
    const conteudo = dados ? children : erro ? (
        <>
            <Texto accessibilityLiveRegion="polite">{erro}</Texto>
            <Botao titulo="Tentar de novo" onPress={() => void carregar()}/>
        </>
    ) : <ActivityIndicator accessibilityLabel="Carregando" size="large" color={cor} style={{marginTop: 40}}/>;

    if (useLargo()) {
        return (
            <Pagina titulo={titulo} apoio={dados?.escritorio.nome} voltarPara={{nome: de, onPress: aoVoltar ?? (() => voltar(irParaPainel))}} acoes={acoes}>
                <View style={inteira ? {gap: 24} : {gap: 16, width: "100%", maxWidth: 640}}>
                    {conteudo}
                    {!!dados && rodape}
                </View>
            </Pagina>
        );
    }

    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style="dark"/>
            <Cabecalho titulo={titulo} apoio={dados?.escritorio.nome} aoVoltar={aoVoltar} aoVoltarSemHistorico={irParaPainel}/>
            <ScrollView style={{flex: 1}} keyboardShouldPersistTaps="handled">
                <Coluna style={estilos.conteudo}>
                    {conteudo}
                </Coluna>
            </ScrollView>
            {!!dados && !!rodape && <Rodape>{rodape}</Rodape>}
        </View>
    );
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 28, gap: 14},
});
