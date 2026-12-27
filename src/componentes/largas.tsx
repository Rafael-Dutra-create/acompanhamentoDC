import {Ionicons} from "@expo/vector-icons";
import {ReactNode} from "react";
import {Pressable, ScrollView, StyleProp, StyleSheet, Text, View, ViewStyle} from "react-native";
import {cores, fontes} from "@/src/tema";
import {Cartao, Texto} from "./ui";

// Peças das telas largas, ao lado do menu lateral.

/** Seta com o nome da tela de onde a pessoa veio. */
export function VoltarPara({nome, rotulo = `Voltar para ${nome}`, onPress}: {nome: string; rotulo?: string; onPress: () => void}) {
    return (
        <Pressable accessibilityRole="button" accessibilityLabel={rotulo} onPress={onPress} style={({pressed}) => [estilos.voltar, pressed && {opacity: 0.7}]}>
            <Ionicons name="chevron-back" size={18} color={cores.tinta}/>
            <Text style={estilos.voltarTexto}>{nome}</Text>
        </Pressable>
    );
}

export function Pagina({titulo, apoio, voltarPara, acoes, children}: {
    titulo?: string; apoio?: string; voltarPara?: {nome: string; onPress: () => void}; acoes?: ReactNode; children: ReactNode;
}) {
    return (
        <ScrollView style={{flex: 1, backgroundColor: cores.fundo}} contentContainerStyle={estilos.pagina} keyboardShouldPersistTaps="handled">
            {!!titulo && (
                <View style={estilos.topo}>
                    <View style={{flex: 1}}>
                        {voltarPara && <VoltarPara {...voltarPara}/>}
                        <Texto tipo="titulo" style={{fontSize: 32, lineHeight: 37}}>{titulo}</Texto>
                        {!!apoio && <Texto style={{color: cores.cinza}}>{apoio}</Texto>}
                    </View>
                    {acoes}
                </View>
            )}
            {children}
        </ScrollView>
    );
}

/** Topo de um processo, na cor da área. */
export function Capa({cor, voltarPara, titulo, apoio, acoes, children}: {
    cor: string; voltarPara: {nome: string; onPress: () => void}; titulo: string; apoio: string; acoes?: ReactNode; children?: ReactNode;
}) {
    return (
        <View style={[estilos.capa, {backgroundColor: cor}]}>
            <View style={estilos.capaTopo}>
                <View style={{flexGrow: 1, flexShrink: 1, flexBasis: 240}}>
                    <VoltarPara {...voltarPara}/>
                    <Texto tipo="titulo" style={{fontSize: 32, lineHeight: 37}}>{titulo}</Texto>
                    <Texto selectable style={{fontSize: 15}}>{apoio}</Texto>
                </View>
                {acoes}
            </View>
            {children}
        </View>
    );
}

/** Conteúdo e coluna ao lado. Se não couberem, a coluna desce. */
export function Colunas({children, lado, larguraDoLado = 370}: {children: ReactNode; lado: ReactNode; larguraDoLado?: number}) {
    return (
        <View style={estilos.colunas}>
            <View style={estilos.principal}>{children}</View>
            <View style={[estilos.lado, {flexBasis: larguraDoLado}]}>{lado}</View>
        </View>
    );
}

export function Secao({titulo, acao, children, style}: {titulo?: string; acao?: ReactNode; children: ReactNode; style?: StyleProp<ViewStyle>}) {
    return (
        <Cartao style={[estilos.secao, style]}>
            {!!titulo && <View style={estilos.secaoTopo}><Texto tipo="subtitulo" style={{flex: 1}}>{titulo}</Texto>{acao}</View>}
            {children}
        </Cartao>
    );
}

/** Dois campos lado a lado na tela larga, um embaixo do outro no celular. */
export function Par({lado, children}: {lado: boolean; children: ReactNode[]}) {
    return <View style={{flexDirection: lado ? "row" : "column", gap: 14}}>{children.map((c, i) => <View key={i} style={lado && {flex: 1, minWidth: 0}}>{c}</View>)}</View>;
}

export interface LinhaTabela {
    id: number;
    celulas: ReactNode[];
    marcada?: boolean;
    onPress?: () => void;
}

/** `larguras` divide o espaço entre as colunas. Texto simples vira célula; o primeiro sai em destaque. */
export function Tabela({colunas, larguras, linhas, suave}: {colunas: string[]; larguras: number[]; linhas: LinhaTabela[]; suave?: string}) {
    return (
        <View role="table">
            <View role="row" style={estilos.linha}>
                {colunas.map((c, i) => <View key={c} role="columnheader" style={{flex: larguras[i], minWidth: 0}}><Text style={estilos.coluna}>{c}</Text></View>)}
            </View>
            {linhas.map(({id, celulas, marcada, onPress}) => {
                const dentro = celulas.map((c, i) => (
                    <View key={i} role={onPress ? undefined : "cell"} style={{flex: larguras[i], minWidth: 0}}>
                        {typeof c === "string" ? <Texto tipo={i === 0 ? "forte" : "corpo"} numberOfLines={2}>{c}</Texto> : c}
                    </View>
                ));
                return onPress ? (
                    <Pressable key={id} accessibilityRole="button" aria-current={marcada || undefined} onPress={onPress}
                               style={({pressed}) => [estilos.linha, estilos.comBorda, marcada && {backgroundColor: suave}, pressed && {opacity: 0.7}]}>
                        {dentro}
                    </Pressable>
                ) : <View key={id} role="row" style={[estilos.linha, estilos.comBorda]}>{dentro}</View>;
            })}
        </View>
    );
}

/** Opção em forma de cartão, com contorno na cor do escritório quando marcada. */
export function CartaoOpcao({titulo, apoio, preco, marcada, impedida, cor, onPress, style}: {
    titulo: string; apoio: string; preco?: string; marcada: boolean; impedida?: boolean; cor: string; onPress: () => void; style?: StyleProp<ViewStyle>;
}) {
    return (
        <Pressable
            accessibilityRole="radio" accessibilityState={{checked: marcada, disabled: impedida}} aria-checked={marcada}
            disabled={impedida} onPress={onPress}
            style={[estilos.opcao, marcada && {borderColor: cor}, impedida && {opacity: 0.55}, style]}
        >
            <Texto tipo="forte">{titulo}</Texto>
            <Texto tipo="apoio">{apoio}</Texto>
            {!!preco && <Texto tipo="forte" style={{fontSize: 19, lineHeight: 26}}>{preco}</Texto>}
        </Pressable>
    );
}

/** Escolha entre poucas opções, em uma faixa só. */
export function Faixa<T extends string>({rotulo, opcoes, valor, mudar, papel = "radio", style}: {
    rotulo?: string; opcoes: readonly (readonly [T, string])[]; valor: T; mudar: (valor: T) => void; papel?: "radio" | "tab"; style?: StyleProp<ViewStyle>;
}) {
    return (
        <View accessibilityRole={papel === "tab" ? "tablist" : "radiogroup"} accessibilityLabel={rotulo} style={[estilos.faixa, style]}>
            {opcoes.map(([id, nome]) => {
                const marcada = id === valor;
                return (
                    <Pressable key={id} accessibilityRole={papel} {...(papel === "tab" ? {"aria-selected": marcada} : {"aria-checked": marcada})}
                               onPress={() => mudar(id)} style={[estilos.parte, marcada && {backgroundColor: cores.branco}]}>
                        <Text style={estilos.parteTexto}>{nome}</Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

const estilos = StyleSheet.create({
    pagina: {width: "100%", maxWidth: 1360, paddingHorizontal: 36, paddingTop: 28, paddingBottom: 36, gap: 22},
    topo: {flexDirection: "row", alignItems: "center", gap: 12},
    voltar: {alignSelf: "flex-start", minHeight: 32, flexDirection: "row", alignItems: "center", gap: 4},
    voltarTexto: {fontFamily: fontes.semi, fontSize: 16, color: cores.tinta},
    capa: {borderRadius: 18, paddingHorizontal: 24, paddingVertical: 20, gap: 16},
    capaTopo: {flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 10},
    colunas: {flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: 24},
    principal: {flexGrow: 999, flexShrink: 1, flexBasis: 440, minWidth: 0, gap: 24},
    lado: {flexGrow: 1, flexShrink: 1, minWidth: 0, gap: 24},
    secao: {borderRadius: 16, paddingHorizontal: 20, paddingVertical: 18, gap: 12},
    secaoTopo: {flexDirection: "row", alignItems: "center", gap: 12, minHeight: 36},
    linha: {flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 10, paddingVertical: 10, minHeight: 44},
    comBorda: {borderTopWidth: 1, borderTopColor: cores.linha, minHeight: 52},
    coluna: {fontFamily: fontes.semi, fontSize: 14, color: cores.cinza},
    opcao: {borderRadius: 14, borderWidth: 2, borderColor: "#C9C3CE", backgroundColor: cores.branco, paddingHorizontal: 14, paddingVertical: 12, gap: 1},
    faixa: {flexDirection: "row", gap: 4, padding: 4, borderRadius: 14, backgroundColor: cores.neutro},
    parte: {flexGrow: 1, flexBasis: 0, minHeight: 44, borderRadius: 11, paddingHorizontal: 6, alignItems: "center", justifyContent: "center"},
    parteTexto: {fontFamily: fontes.semi, fontSize: 15, color: cores.tinta, textAlign: "center"},
});
