import {Ionicons} from "@expo/vector-icons";
import {Pressable, StyleSheet, Text, View} from "react-native";
import type {Processo} from "@/src/dados/tipos";
import {areas, cores, fontes} from "@/src/tema";
import {diaEMes, horaCurta} from "@/src/utils/datas";
import {faltam} from "@/src/utils/texto";
import {Icone, Texto} from "./ui";

function Faixa({icone, texto}: {icone: Icone; texto: string}) {
    return (
        <View style={estilos.faixa}>
            <Ionicons name={icone} size={20} color={cores.tinta}/>
            <Text style={estilos.faixaTexto}>{texto}</Text>
            <Ionicons name="chevron-forward" size={18} color={cores.tinta}/>
        </View>
    );
}

/** Cada processo é uma pasta: a cor diz a área e a faixa branca diz o próximo passo. */
export function PastaProcesso({processo, naoLidas, onPress}: {processo: Processo; naoLidas: number; onPress: () => void}) {
    const {cor} = areas[processo.area];
    const {compromisso} = processo;
    return (
        <Pressable accessibilityRole="button" onPress={onPress} style={({pressed}) => ({opacity: pressed ? 0.85 : 1})}>
            <View style={[estilos.aba, {backgroundColor: cor}]}>
                <Text style={estilos.area}>{processo.areaNome}</Text>
            </View>
            <View style={[estilos.corpo, {backgroundColor: cor}]}>
                <View>
                    <Text style={estilos.titulo}>{processo.titulo}</Text>
                    <Text style={estilos.numero}>{processo.numero}</Text>
                </View>
                {compromisso
                    ? <Faixa icone="calendar-outline" texto={`${compromisso.titulo} em ${diaEMes(compromisso.data)}, às ${horaCurta(compromisso.hora)}`}/>
                    : <Faixa icone="folder-open-outline" texto={processo.situacao}/>}
                {processo.documentosPendentes > 0 && <Faixa icone="document-outline" texto={faltam(processo.documentosPendentes)}/>}
                {processo.novidade && <Faixa icone="sparkles-outline" texto="Novo andamento"/>}
                {naoLidas > 0 && <Faixa icone="chatbox-outline" texto={naoLidas === 1 ? "Nova mensagem do escritório" : `${naoLidas} novas mensagens do escritório`}/>}
            </View>
        </Pressable>
    );
}

export function SemProcessos() {
    return (
        <View style={estilos.vazio}>
            <Texto tipo="subtitulo">Nenhum processo por aqui ainda</Texto>
            <Texto>Assim que o escritório cadastrar seu processo, ele aparece nesta tela.</Texto>
        </View>
    );
}

const estilos = StyleSheet.create({
    // A margem negativa evita um risco entre a aba e a pasta em algumas telas.
    aba: {alignSelf: "flex-start", borderTopLeftRadius: 12, borderTopRightRadius: 12, paddingHorizontal: 16, paddingTop: 7, paddingBottom: 4, marginBottom: -1},
    area: {fontFamily: fontes.forte, fontSize: 14, lineHeight: 20, color: cores.tinta},
    corpo: {borderRadius: 16, borderTopLeftRadius: 0, padding: 12, paddingLeft: 16, gap: 10},
    titulo: {fontFamily: fontes.titulo, fontSize: 21, lineHeight: 26, color: cores.tinta},
    numero: {fontFamily: fontes.normal, fontSize: 13, lineHeight: 19, color: cores.tinta},
    faixa: {backgroundColor: cores.branco, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, minHeight: 42, flexDirection: "row", alignItems: "center", gap: 10},
    faixaTexto: {flex: 1, fontFamily: fontes.media, fontSize: 15, lineHeight: 20, color: cores.tinta},
    vazio: {backgroundColor: cores.branco, borderRadius: 16, padding: 20, gap: 6},
});
