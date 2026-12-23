import {router, useLocalSearchParams} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {ScrollView, StyleSheet, Text, View} from "react-native";
import {irParaProcessos, NaoEncontrado} from "@/src/componentes/NaoEncontrado";
import {Botao, Cabecalho, Cartao, Coluna, Rodape, Texto} from "@/src/componentes/ui";
import {useProcesso} from "@/src/contexto/Sessao";
import {ETAPAS} from "@/src/dados/tipos";
import {areas, cores, fontes, marcas} from "@/src/tema";
import {dataRelativa, dia, diaDaSemana, mesCurto} from "@/src/utils/datas";

export default function Andamento() {
    const {idProcesso} = useLocalSearchParams<{idProcesso: string}>();
    const encontrado = useProcesso(idProcesso);
    if (!encontrado) return <NaoEncontrado/>;

    const {processo, escritorio} = encontrado;
    const {cor} = marcas[escritorio.marca];
    const {compromisso} = processo;
    const andamentos = [...processo.andamentos].sort((a, b) => b.data.localeCompare(a.data));
    const params = {idProcesso: processo.id};

    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style="dark"/>
            <Cabecalho titulo={processo.titulo} fundo={areas[processo.area].cor} aoVoltarSemHistorico={irParaProcessos}>
                <View style={estilos.resumo}>
                    <Texto style={{fontSize: 14}}>{processo.numero}</Texto>
                    <View accessible accessibilityLabel={`Etapa atual: ${ETAPAS[processo.etapa]}`} style={estilos.etapas}>
                        {ETAPAS.map((etapa, i) => (
                            <View key={etapa} style={{flex: 1, gap: 5}}>
                                <View style={[estilos.barra, {backgroundColor: i <= processo.etapa ? cores.tinta : cores.branco}]}/>
                                <Text style={[estilos.etapa, i === processo.etapa && {fontFamily: fontes.forte}]}>{etapa}</Text>
                            </View>
                        ))}
                    </View>
                </View>
            </Cabecalho>
            <ScrollView style={{flex: 1}}>
                <Coluna style={estilos.conteudo}>
                    {compromisso ? (
                        <Cartao style={estilos.compromisso}>
                            <View style={[estilos.data, {backgroundColor: cor}]}>
                                <Text style={estilos.dia}>{dia(compromisso.data)}</Text>
                                <Text style={estilos.mes}>{mesCurto(compromisso.data)}</Text>
                            </View>
                            <View style={{flex: 1, gap: 4}}>
                                <Texto tipo="subtitulo">{compromisso.titulo}</Texto>
                                <Texto style={{fontSize: 15}}>{diaDaSemana(compromisso.data)}, às {compromisso.hora}. {compromisso.orientacao}</Texto>
                            </View>
                        </Cartao>
                    ) : (
                        <Cartao><Texto tipo="subtitulo">{processo.situacao}</Texto></Cartao>
                    )}
                    <Texto tipo="subtitulo">O que já aconteceu</Texto>
                    <View>
                        {andamentos.map((a, i) => (
                            <View key={a.id} style={{flexDirection: "row", gap: 14}}>
                                <View style={{alignItems: "center"}}>
                                    <View style={[estilos.ponto, i === 0 && {backgroundColor: cor, borderColor: cor}]}/>
                                    {i < andamentos.length - 1 && <View style={estilos.fio}/>}
                                </View>
                                <View style={{flex: 1, paddingBottom: 18}}>
                                    <Texto tipo="apoio">{dataRelativa(a.data)}</Texto>
                                    <Texto tipo="forte" style={{fontSize: 17}}>{a.titulo}</Texto>
                                    <Texto style={{fontSize: 15, marginTop: 2}}>{a.explicacao}</Texto>
                                </View>
                            </View>
                        ))}
                        {andamentos.length === 0 && <Texto>O escritório ainda não registrou andamentos.</Texto>}
                    </View>
                </Coluna>
            </ScrollView>
            <Rodape>
                <View style={{flexDirection: "row", gap: 10}}>
                    {processo.documentos.length > 0 && (
                        <Botao titulo="Documentos" icone="mail-outline" variante="contorno" cor={cor} style={{flex: 1}} onPress={() => router.push({pathname: "/cliente/andamento/documentos", params})}/>
                    )}
                    <Botao titulo="Conversar" icone="chatbox-outline" cor={cor} style={{flex: 1}} onPress={() => router.push({pathname: "/cliente/andamento/duvidas", params})}/>
                </View>
            </Rodape>
        </View>
    );
}

const estilos = StyleSheet.create({
    resumo: {paddingHorizontal: 20, paddingBottom: 18, gap: 12},
    etapas: {flexDirection: "row", gap: 6},
    barra: {height: 8, borderRadius: 4},
    etapa: {fontFamily: fontes.media, fontSize: 13, color: cores.tinta},
    conteudo: {padding: 20, gap: 16},
    compromisso: {flexDirection: "row", gap: 14},
    data: {width: 62, borderRadius: 12, paddingVertical: 8, alignItems: "center", alignSelf: "flex-start"},
    dia: {fontFamily: fontes.titulo, fontSize: 28, lineHeight: 32, color: cores.branco},
    mes: {fontFamily: fontes.media, fontSize: 14, color: cores.branco},
    ponto: {width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: cores.bordaCampo, backgroundColor: cores.branco, marginTop: 3},
    fio: {width: 2, flex: 1, backgroundColor: "#C9C3CE"},
});
