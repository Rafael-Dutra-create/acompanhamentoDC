import {Ionicons} from "@expo/vector-icons";
import {router, useFocusEffect} from "expo-router";
import {ReactNode, useCallback, useState} from "react";
import {ActivityIndicator, Pressable, StyleSheet, Text, View} from "react-native";
import {useEquipe, useMarcaDaEquipe} from "@/src/contexto/Equipe";
import {buscarAssinatura, horaDeRenovar} from "@/src/servicos/escritorio";
import {AreaId, areas, cores, fontes, marcas} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";
import {Botao, Cartao, Texto} from "./ui";

// Peças usadas só nas telas do escritório.

export const irParaInicio = () => router.replace("/advogado");

/** Fica no lugar do conteúdo até ele chegar. */
export function Espera({erro, recarregar}: {erro: string; recarregar: () => Promise<void>}) {
    const {cor} = marcas[useMarcaDaEquipe() ?? "rubi"];
    if (!erro) return <ActivityIndicator accessibilityLabel="Carregando" size="large" color={cor} style={{marginTop: 40}}/>;
    return (
        <Cartao style={{gap: 12}}>
            <Texto accessibilityLiveRegion="polite">{erro}</Texto>
            <Botao titulo="Tentar de novo" cor={cor} onPress={() => void recarregar()}/>
        </Cartao>
    );
}

export function Erro({children}: {children: string}) {
    return children ? <Texto accessibilityLiveRegion="polite" style={{color: cores.erro}}>{children}</Texto> : null;
}

/** Aparece quando a assinatura venceu, quando o ano está acabando ou quando não dá para cadastrar nada novo. */
export function AvisoAssinatura() {
    const {escritorio} = useEquipe();
    const [aviso, setAviso] = useState<"" | "atraso" | "renovar">("");
    useFocusEffect(useCallback(() => {
        let vale = true;
        // Sem resposta, só não avisa antes da hora.
        buscarAssinatura(escritorio.id).then((a) => vale && setAviso(a.cortesia ? "" : a.situacao === "atrasado" ? "atraso" : horaDeRenovar(a) ? "renovar" : ""), () => undefined);
        return () => {
            vale = false;
        };
    }, [escritorio.id]));
    if (escritorio.podeCadastrar && !aviso) return null;
    const [titulo, texto] = escritorio.podeCadastrar && aviso === "renovar"
        ? ["O plano anual está acabando", "Ele não se renova sozinho. Veja a data e renove na assinatura."]
        : escritorio.podeCadastrar ? ["A assinatura venceu", "Pague até 7 dias depois do vencimento para não parar os novos cadastros."]
        : ["Novos cadastros estão pausados", "Seus clientes continuam acompanhando os processos. Veja o motivo na assinatura."];
    return (
        <View style={[estilos.aviso, {backgroundColor: areas.trabalhista.cor}]}>
            <Texto tipo="subtitulo">{titulo}</Texto>
            <Texto>{texto}</Texto>
            <Botao compacto titulo="Ver assinatura" cor={cores.tinta} onPress={() => router.push({pathname: "/assinatura", params: {escritorio: escritorio.id}})}/>
        </View>
    );
}

/** Escolha de uma opção entre poucas. */
export function Opcoes<T extends string | number>({rotulo, opcoes, valor, mudar}: {
    rotulo: string; opcoes: {id: T; nome: string}[]; valor: T | undefined; mudar: (id: T) => void;
}) {
    return (
        <View style={{gap: 6}}>
            <Text style={estilos.rotulo}>{rotulo}</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel={rotulo} style={estilos.opcoes}>
                {opcoes.map(({id, nome}) => {
                    const marcada = id === valor;
                    return (
                        <Pressable
                            key={id}
                            accessibilityRole="radio"
                            accessibilityState={{checked: marcada}}
                            aria-checked={marcada}
                            onPress={() => mudar(id)}
                            style={[estilos.opcao, marcada && {backgroundColor: cores.tinta, borderColor: cores.tinta}]}
                        >
                            <Text style={[estilos.opcaoTexto, marcada && {color: cores.branco}]}>{nome}</Text>
                        </Pressable>
                    );
                })}
            </View>
        </View>
    );
}

/** A cor escolhida aqui é a da pasta que o cliente vê. */
export function SeletorArea({valor, mudar}: {valor: AreaId; mudar: (id: AreaId) => void}) {
    const largo = useLargo();
    return (
        <View style={{gap: 6}}>
            <Text style={estilos.rotulo}>Área</Text>
            <View accessibilityRole="radiogroup" accessibilityLabel="Área" style={estilos.opcoes}>
                {(Object.keys(areas) as AreaId[]).map((id) => (
                    <Pressable
                        key={id}
                        accessibilityRole="radio"
                        accessibilityState={{checked: id === valor}}
                        aria-checked={id === valor}
                        onPress={() => mudar(id)}
                        style={[estilos.area, largo && {flexBasis: "22%"}, {backgroundColor: areas[id].cor, borderColor: id === valor ? cores.tinta : areas[id].cor}]}
                    >
                        <Text style={estilos.areaTexto}>{areas[id].nome}</Text>
                    </Pressable>
                ))}
            </View>
        </View>
    );
}

export function Etiqueta({children, fundo}: {children: string; fundo: string}) {
    return <Text style={[estilos.etiqueta, {backgroundColor: fundo}]}>{children}</Text>;
}

/** Linha que abre outra tela, dentro de um cartão. */
export function Linha({titulo, apoio, inicio, fim, onPress}: {titulo: string; apoio: string; inicio?: ReactNode; fim?: ReactNode; onPress?: () => void}) {
    return (
        <Pressable accessibilityRole={onPress ? "button" : undefined} disabled={!onPress} onPress={onPress} style={({pressed}) => [estilos.linha, pressed && {opacity: 0.7}]}>
            {inicio}
            <View style={{flex: 1}}>
                <Texto tipo="forte">{titulo}</Texto>
                <Texto tipo="apoio" numberOfLines={2}>{apoio}</Texto>
            </View>
            {fim}
            {onPress && !fim && <Ionicons name="chevron-forward" size={20} color={cores.tinta}/>}
        </Pressable>
    );
}

const estilos = StyleSheet.create({
    aviso: {borderRadius: 16, padding: 16, gap: 8},
    rotulo: {fontFamily: fontes.semi, fontSize: 14, color: cores.tinta},
    opcoes: {flexDirection: "row", flexWrap: "wrap", gap: 8},
    opcao: {flexGrow: 1, minHeight: 48, paddingHorizontal: 14, borderRadius: 12, borderWidth: 1.5, borderColor: cores.bordaCampo, backgroundColor: cores.branco, alignItems: "center", justifyContent: "center"},
    opcaoTexto: {fontFamily: fontes.semi, fontSize: 15, color: cores.tinta},
    area: {flexGrow: 1, flexBasis: "30%", minHeight: 48, paddingHorizontal: 6, borderWidth: 3, borderRadius: 14, borderTopLeftRadius: 4, alignItems: "center", justifyContent: "center"},
    areaTexto: {fontFamily: fontes.forte, fontSize: 15, color: cores.tinta},
    etiqueta: {alignSelf: "flex-start", overflow: "hidden", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 3, fontFamily: fontes.semi, fontSize: 14, lineHeight: 20, color: cores.tinta},
    linha: {flexDirection: "row", alignItems: "center", gap: 12, minHeight: 68, paddingVertical: 8},
});
