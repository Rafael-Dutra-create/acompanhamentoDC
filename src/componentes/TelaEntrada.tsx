import {StatusBar} from "expo-status-bar";
import {ReactNode, Ref} from "react";
import {KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View} from "react-native";
import {cores, fontes, marcaPadrao} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";
import {VoltarPara} from "./largas";
import {Cabecalho, Coluna, Rodape, Texto} from "./ui";

interface Lado {
    titulo: string;
    apoio: string;
    /** No lugar do nome do produto. */
    logo?: ReactNode;
    extra?: ReactNode;
}

/** Tela larga dividida: a apresentação na cor da marca e o formulário ao lado. */
export function EntradaLarga({lado, cor = marcaPadrao.cor, link, maior, rolagem, children}: {
    lado: Lado; cor?: string; link?: {texto: string; onPress: () => void}; maior?: boolean; rolagem?: Ref<ScrollView>; children: ReactNode;
}) {
    return (
        <View style={{flex: 1, flexDirection: "row", backgroundColor: cores.fundo}}>
            <StatusBar style="light"/>
            <View style={[estilos.lado, {backgroundColor: cor, flex: maior ? 52 : 41}]}>
                {lado.logo ?? <Text style={estilos.produto}>Acompanhamento DC</Text>}
                <View style={{gap: 12, maxWidth: 520}}>
                    <Text accessibilityRole="header" aria-level={maior ? 1 : 2} style={[estilos.titulo, maior && {fontSize: 60, lineHeight: 62}]}>{lado.titulo}</Text>
                    <Text style={estilos.apoio}>{lado.apoio}</Text>
                    {lado.extra}
                </View>
                {link ? <Pressable accessibilityRole="link" onPress={link.onPress} style={estilos.link}><Text style={estilos.linkTexto}>{link.texto}</Text></Pressable> : <View/>}
            </View>
            <ScrollView ref={rolagem} style={{flex: maior ? 48 : 59}} contentContainerStyle={estilos.direita} keyboardShouldPersistTaps="handled">
                <View style={[estilos.formulario, maior && {maxWidth: 400}]}>{children}</View>
            </ScrollView>
        </View>
    );
}

/** Moldura das telas abertas antes do login. No celular, cabeçalho em cima e botões presos embaixo. */
export function TelaEntrada({titulo, lado, cor, irParaEntrar, aoVoltarPasso, aoVoltar = aoVoltarPasso, passos, apoio, rolagem, rodape, children}: {
    titulo: string; lado: Lado; cor?: string;
    /** Sem ele, a tela não tem para onde voltar. */
    irParaEntrar?: () => void;
    aoVoltarPasso?: () => void;
    /** Seta do celular, quando não é a do passo anterior. */
    aoVoltar?: () => void;
    /** Barra de progresso do cadastro. */
    passos?: ReactNode; apoio?: string; rolagem?: Ref<ScrollView>; rodape: ReactNode; children: ReactNode;
}) {
    if (useLargo()) {
        return (
            <EntradaLarga lado={lado} cor={cor} link={irParaEntrar && {texto: "Voltar para entrar", onPress: irParaEntrar}} rolagem={rolagem}>
                {aoVoltarPasso && <VoltarPara nome="o passo anterior" onPress={aoVoltarPasso}/>}
                {passos ? <View style={{gap: 6}}><Texto tipo="apoio">{apoio}</Texto>{passos}</View> : <Texto tipo="titulo">{titulo}</Texto>}
                {children}
                {rodape}
            </EntradaLarga>
        );
    }
    return (
        <KeyboardAvoidingView style={{flex: 1, backgroundColor: cores.fundo}} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <StatusBar style="dark"/>
            <Cabecalho titulo={titulo} apoio={apoio} aoVoltar={aoVoltar} aoVoltarSemHistorico={irParaEntrar ?? (() => undefined)} semVoltar={!irParaEntrar && !aoVoltar}>
                {passos && <View style={{paddingHorizontal: 24, paddingBottom: 10}}>{passos}</View>}
            </Cabecalho>
            <ScrollView ref={rolagem} style={{flex: 1}} keyboardShouldPersistTaps="handled">
                <Coluna style={{paddingHorizontal: 24, paddingTop: 6, paddingBottom: 24, gap: 14}}>{children}</Coluna>
            </ScrollView>
            <Rodape>{rodape}</Rodape>
        </KeyboardAvoidingView>
    );
}

const estilos = StyleSheet.create({
    lado: {padding: 56, justifyContent: "space-between", gap: 32},
    produto: {fontFamily: fontes.semi, fontSize: 18, lineHeight: 26, color: cores.branco},
    titulo: {fontFamily: fontes.titulo, fontSize: 48, lineHeight: 51, color: cores.branco},
    apoio: {fontFamily: fontes.normal, fontSize: 19, lineHeight: 27, color: cores.branco},
    link: {alignSelf: "flex-start", minHeight: 44, justifyContent: "center"},
    linkTexto: {fontFamily: fontes.semi, fontSize: 16, color: cores.branco, textDecorationLine: "underline"},
    direita: {flexGrow: 1, justifyContent: "center", alignItems: "center", padding: 40},
    formulario: {width: "100%", maxWidth: 560, gap: 16},
});
