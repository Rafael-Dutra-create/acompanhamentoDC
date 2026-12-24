import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {ComponentProps, createContext, ReactNode, useContext, useId} from "react";
import {Pressable, StyleProp, StyleSheet, Text, TextInput, TextInputProps, TextProps, View, ViewStyle} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {cores, fontes, marcaPadrao} from "@/src/tema";

export type Icone = ComponentProps<typeof Ionicons>["name"];

const tipos = StyleSheet.create({
    titulo: {fontFamily: fontes.titulo, fontSize: 30, lineHeight: 34},
    subtitulo: {fontFamily: fontes.titulo, fontSize: 19, lineHeight: 24},
    corpo: {fontFamily: fontes.normal, fontSize: 16, lineHeight: 23},
    forte: {fontFamily: fontes.forte, fontSize: 16, lineHeight: 22},
    apoio: {fontFamily: fontes.normal, fontSize: 14, lineHeight: 20, color: cores.cinza},
});

export function Texto({tipo = "corpo", style, ...resto}: TextProps & {tipo?: keyof typeof tipos}) {
    const titulo = tipo === "titulo" || tipo === "subtitulo";
    return <Text accessibilityRole={titulo ? "header" : undefined} {...resto} style={[{color: cores.tinta}, tipos[tipo], style]}/>;
}

/** Onde a tela está. menu: ao lado do menu lateral, encostada à esquerda. colunas: entre outras colunas, usando a largura toda. */
export const Lugar = createContext<"sozinha" | "menu" | "colunas">("sozinha");

/** Limita a largura em tablets e na web. */
export function Coluna({children, style}: {children: ReactNode; style?: StyleProp<ViewStyle>}) {
    const lugar = useContext(Lugar);
    return <View style={[estilos.coluna, lugar === "menu" && estilos.colunaMenu, lugar === "colunas" && {maxWidth: "100%"}, style]}>{children}</View>;
}

interface BotaoProps {
    titulo: string;
    /** Nome para leitores de tela, quando o título se repete na mesma tela. */
    rotulo?: string;
    onPress: () => void;
    icone?: Icone;
    cor?: string;
    variante?: "cheio" | "contorno";
    disabled?: boolean;
    compacto?: boolean;
    style?: StyleProp<ViewStyle>;
}

export function Botao({titulo, rotulo, onPress, icone, cor = marcaPadrao.cor, variante = "cheio", disabled, compacto, style}: BotaoProps) {
    const cheio = variante === "cheio";
    const corTexto = cheio ? cores.branco : cor;
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={rotulo}
            accessibilityState={{disabled: !!disabled}}
            disabled={disabled}
            onPress={onPress}
            style={({pressed}) => [
                estilos.botao,
                compacto && estilos.botaoCompacto,
                {backgroundColor: cheio ? cor : cores.branco, borderColor: cor, opacity: disabled ? 0.5 : pressed ? 0.8 : 1},
                style,
            ]}
        >
            {icone && <Ionicons name={icone} size={compacto ? 19 : 21} color={corTexto}/>}
            <Text numberOfLines={1} style={[estilos.botaoTexto, compacto && {fontSize: 15}, {color: corTexto}]}>{titulo}</Text>
        </Pressable>
    );
}

export function BotaoIcone({icone, rotulo, onPress, cor = cores.tinta, fundo = "transparent", tamanho = 44}: {
    icone: Icone; rotulo: string; onPress: () => void; cor?: string; fundo?: string; tamanho?: number;
}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityLabel={rotulo}
            onPress={onPress}
            style={({pressed}) => [estilos.botaoIcone, {width: tamanho, height: tamanho, borderRadius: tamanho / 2, backgroundColor: fundo, opacity: pressed ? 0.7 : 1}]}
        >
            <Ionicons name={icone} size={22} color={cor}/>
        </Pressable>
    );
}

export function Campo({rotulo, erro, corRotulo = cores.tinta, style, ...resto}: TextInputProps & {rotulo: string; erro?: string; corRotulo?: string}) {
    const id = useId();
    return (
        <View style={{gap: 6}}>
            <Text nativeID={id} style={[estilos.rotulo, {color: corRotulo}]}>{rotulo}</Text>
            <TextInput
                accessibilityLabel={rotulo}
                accessibilityLabelledBy={id}
                placeholderTextColor={cores.cinza}
                {...resto}
                style={[estilos.campo, resto.multiline && estilos.campoLongo, !!erro && {borderColor: cores.erro}, style]}
            />
            {!!erro && <Text accessibilityLiveRegion="polite" style={estilos.erro}>{erro}</Text>}
        </View>
    );
}

export function voltar(alternativa: ComponentProps<typeof BotaoIcone>["onPress"]) {
    if (router.canGoBack()) router.back();
    else alternativa();
}

/** Topo das telas internas. `aoVoltarSemHistorico` cobre quem abriu a tela direto por um link; `aoVoltar` troca o que a seta faz. */
export function Cabecalho({titulo, apoio, direita, fundo, aoVoltar, aoVoltarSemHistorico, semVoltar, children}: {
    titulo: string; apoio?: string; direita?: ReactNode; fundo?: string; aoVoltar?: () => void; aoVoltarSemHistorico: () => void; semVoltar?: boolean; children?: ReactNode;
}) {
    const {top} = useSafeAreaInsets();
    const noMenu = useContext(Lugar) === "menu";
    return (
        <View style={{paddingTop: noMenu ? 18 : top, backgroundColor: fundo}}>
            <Coluna>
                <View style={[estilos.cabecalho, semVoltar && {paddingLeft: 20}]}>
                    {!semVoltar && <BotaoIcone icone="chevron-back" rotulo="Voltar" onPress={aoVoltar ?? (() => voltar(aoVoltarSemHistorico))}/>}
                    <View style={{flex: 1}}>
                        <Texto tipo={noMenu ? "titulo" : "subtitulo"} numberOfLines={2} style={!noMenu && {fontSize: 20}}>{titulo}</Texto>
                        {!!apoio && <Texto tipo="apoio" numberOfLines={1}>{apoio}</Texto>}
                    </View>
                    {direita}
                </View>
                {children}
            </Coluna>
        </View>
    );
}

export function Rodape({children}: {children: ReactNode}) {
    const {bottom} = useSafeAreaInsets();
    const noMenu = useContext(Lugar) === "menu";
    return (
        <View style={[estilos.rodape, {paddingBottom: Math.max(bottom, 16)}, noMenu && {backgroundColor: cores.fundo}]}>
            <Coluna style={{paddingHorizontal: 20, gap: 10}}>{children}</Coluna>
        </View>
    );
}

export function Cartao({children, style}: {children: ReactNode; style?: StyleProp<ViewStyle>}) {
    return <View style={[estilos.cartao, style]}>{children}</View>;
}

export function Iniciais({nome, fundo}: {nome: string; fundo: string}) {
    const partes = nome.trim().split(/\s+/);
    const letras = (partes[0]?.[0] ?? "") + (partes.length > 1 ? partes[partes.length - 1][0] : "");
    return (
        <View style={[estilos.iniciais, {backgroundColor: fundo}]}>
            <Text style={{fontFamily: fontes.forte, fontSize: 15, color: cores.tinta}}>{letras.toUpperCase()}</Text>
        </View>
    );
}

const estilos = StyleSheet.create({
    coluna: {width: "100%", maxWidth: 600, alignSelf: "center"},
    colunaMenu: {maxWidth: 680, alignSelf: "flex-start", marginLeft: 16},
    botao: {minHeight: 52, paddingHorizontal: 18, borderRadius: 14, borderWidth: 1.5, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10},
    botaoCompacto: {minHeight: 44, paddingHorizontal: 14},
    botaoTexto: {fontFamily: fontes.semi, fontSize: 17, flexShrink: 1},
    botaoIcone: {alignItems: "center", justifyContent: "center"},
    rotulo: {fontFamily: fontes.semi, fontSize: 14},
    campo: {minHeight: 50, paddingHorizontal: 14, borderWidth: 1.5, borderColor: cores.bordaCampo, borderRadius: 12, backgroundColor: cores.branco, color: cores.tinta, fontFamily: fontes.normal, fontSize: 16},
    campoLongo: {minHeight: 104, paddingTop: 12, paddingBottom: 12, lineHeight: 23, textAlignVertical: "top"},
    erro: {fontFamily: fontes.media, fontSize: 14, color: cores.erro},
    cabecalho: {flexDirection: "row", alignItems: "center", gap: 4, paddingTop: 10, paddingBottom: 10, paddingLeft: 8, paddingRight: 14, minHeight: 64},
    rodape: {backgroundColor: cores.branco, borderTopWidth: 1, borderTopColor: cores.linha, paddingTop: 12},
    cartao: {backgroundColor: cores.branco, borderRadius: 14, padding: 16},
    iniciais: {width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center"},
});
