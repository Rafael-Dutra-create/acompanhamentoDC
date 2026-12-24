import {router, useFocusEffect, useLocalSearchParams} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useCallback, useEffect, useState} from "react";
import {ActivityIndicator, ScrollView, StyleSheet, Text, View} from "react-native";
import {Etapas} from "@/src/componentes/compromissos";
import {Capa, Colunas, Pagina, Secao} from "@/src/componentes/largas";
import {irParaProcessos, NaoEncontrado} from "@/src/componentes/NaoEncontrado";
import {Botao, Cabecalho, Cartao, Coluna, Rodape, Texto, voltar} from "@/src/componentes/ui";
import {useConversas} from "@/src/contexto/Conversas";
import {useProcesso, useSessao} from "@/src/contexto/Sessao";
import type {Andamento as ItemAndamento} from "@/src/dados/tipos";
import {mensagemDeErro} from "@/src/servicos/api";
import {buscarAndamentos} from "@/src/servicos/processos";
import {areas, cores, fontes, marcas} from "@/src/tema";
import {dataRelativa, dia, diaDaSemana, horaCurta, mesCurto} from "@/src/utils/datas";
import {faltam} from "@/src/utils/texto";
import {useLargo} from "@/src/utils/useLargo";

export default function Andamento() {
    const {idProcesso} = useLocalSearchParams<{idProcesso: string}>();
    const encontrado = useProcesso(idProcesso);
    const {marcarVisto, atualizarProcessos} = useSessao();
    const {ouvir} = useConversas();
    const [andamentos, setAndamentos] = useState<ItemAndamento[] | null>(null);
    const [erro, setErro] = useState("");
    const largo = useLargo();
    const id = encontrado?.processo.id;

    const carregar = useCallback(async () => {
        if (id === undefined) return;
        setErro("");
        try {
            setAndamentos(await buscarAndamentos(id));
            // Só apaga o selo "Novo andamento" depois que a lista chegou.
            marcarVisto(id);
        } catch (e) {
            setErro(mensagemDeErro(e));
        }
    }, [id, marcarVisto]);

    // O escritório pode ter mudado a situação ou o resumo.
    useFocusEffect(atualizarProcessos);

    useEffect(() => {
        void carregar();
        return ouvir((evento) => {
            if (evento.tipo === "andamento.novo" && evento.processo_id === id) void carregar();
        });
    }, [carregar, ouvir, id]);

    if (!encontrado) return <NaoEncontrado/>;

    const {processo, escritorio} = encontrado;
    const {cor} = marcas[escritorio.marca];
    const {compromisso, etapa} = processo;

    const verDocumentos = () => router.push({pathname: "/cliente/andamento/documentos", params: {idProcesso: processo.id}});
    const conversar = () => router.push({pathname: "/cliente/conversa", params: {processo: processo.id}});
    const etapas = etapa && <Etapas etapa={etapa}/>;
    const agora = compromisso ? (
        <Cartao style={estilos.compromisso}>
            <View style={[estilos.data, {backgroundColor: cor}]}>
                <Text style={estilos.dia}>{dia(compromisso.data)}</Text>
                <Text style={estilos.mes}>{mesCurto(compromisso.data)}</Text>
            </View>
            <View style={{flex: 1, gap: 4}}>
                <Texto tipo="subtitulo">{compromisso.titulo}</Texto>
                <Texto style={{fontSize: 15}}>{diaDaSemana(compromisso.data)}, às {horaCurta(compromisso.hora)}. {compromisso.orientacao}</Texto>
            </View>
        </Cartao>
    ) : (
        <Cartao style={{gap: 4}}>
            <Texto tipo="subtitulo">{processo.situacao}</Texto>
            {!!processo.descricao && <Texto>{processo.descricao}</Texto>}
            <Texto tipo="apoio">Responsável: {processo.responsavel}</Texto>
        </Cartao>
    );
    const historico = (
        <>
            {!!erro && (
            <Cartao style={{gap: 12}}>
                <Texto accessibilityLiveRegion="polite">{erro}</Texto>
                <Botao titulo="Tentar de novo" cor={cor} onPress={() => void carregar()}/>
            </Cartao>
        )}
        {!andamentos && !erro && <ActivityIndicator accessibilityLabel="Carregando" color={cor}/>}
        {andamentos && <View>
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
        </View>}
        </>
    );

    if (largo) {
        const falta = processo.documentosPendentes;
        return (
            <Pagina>
                <Capa
                    cor={areas[processo.area].cor}
                    voltarPara={{nome: "Meus processos", onPress: () => voltar(irParaProcessos)}}
                    titulo={processo.titulo}
                    apoio={`${processo.areaNome}, ${processo.numero.replace("Ainda", "ainda")}`}
                >
                    {etapas}
                </Capa>
                <Colunas
                    lado={(
                        <>
                            {agora}
                            <Secao titulo="Fale com o escritório">
                                <Botao titulo="Conversar" icone="chatbox-outline" cor={cor} onPress={conversar}/>
                                <Botao titulo="Enviar documentos" icone="mail-outline" variante="contorno" cor={cor} onPress={verDocumentos}/>
                                {falta > 0 && <Texto tipo="apoio">{faltam(falta)} da lista.</Texto>}
                            </Secao>
                        </>
                    )}
                >
                    <Secao titulo="O que já aconteceu">{historico}</Secao>
                </Colunas>
            </Pagina>
        );
    }

    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style="dark"/>
            <Cabecalho titulo={processo.titulo} fundo={areas[processo.area].cor} aoVoltarSemHistorico={irParaProcessos}>
                <View style={estilos.resumo}>
                    <Texto style={{fontSize: 14}}>{processo.numero}</Texto>
                    {etapas}
                </View>
            </Cabecalho>
            <ScrollView style={{flex: 1}}>
                <Coluna style={estilos.conteudo}>
                    {agora}
                    {processo.documentosPendentes > 0 && (
                        <Cartao style={{gap: 12}}>
                            <Texto tipo="subtitulo">{faltam(processo.documentosPendentes)}</Texto>
                            <Botao compacto titulo="Ver a lista e enviar" icone="document-outline" cor={cor} onPress={verDocumentos}/>
                        </Cartao>
                    )}
                    <Texto tipo="subtitulo">O que já aconteceu</Texto>
                    {historico}
                </Coluna>
            </ScrollView>
            <Rodape>
                <View style={{flexDirection: "row", gap: 10}}>
                    <Botao titulo="Documentos" icone="mail-outline" variante="contorno" cor={cor} style={{flex: 1}} onPress={verDocumentos}/>
                    <Botao titulo="Conversar" icone="chatbox-outline" cor={cor} style={{flex: 1}} onPress={conversar}/>
                </View>
            </Rodape>
        </View>
    );
}

const estilos = StyleSheet.create({
    resumo: {paddingHorizontal: 20, paddingBottom: 18, gap: 12},
    conteudo: {padding: 20, gap: 16},
    compromisso: {flexDirection: "row", gap: 14},
    data: {width: 62, borderRadius: 12, paddingVertical: 8, alignItems: "center", alignSelf: "flex-start"},
    dia: {fontFamily: fontes.titulo, fontSize: 28, lineHeight: 32, color: cores.branco},
    mes: {fontFamily: fontes.media, fontSize: 14, color: cores.branco},
    ponto: {width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: cores.bordaCampo, backgroundColor: cores.branco, marginTop: 3},
    fio: {width: 2, flex: 1, backgroundColor: "#C9C3CE"},
});
