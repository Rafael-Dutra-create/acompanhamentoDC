import {Ionicons} from "@expo/vector-icons";
import {Image} from "expo-image";
import {router, useLocalSearchParams} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useEffect, useRef} from "react";
import {FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, View} from "react-native";
import {AudioMensagem} from "@/src/componentes/AudioMensagem";
import {Compositor} from "@/src/componentes/Compositor";
import {irParaProcessos, NaoEncontrado} from "@/src/componentes/NaoEncontrado";
import {Botao, BotaoIcone, Cabecalho, Coluna, Texto} from "@/src/componentes/ui";
import {useProcesso, useSessao} from "@/src/contexto/Sessao";
import type {Mensagem, Processo} from "@/src/dados/tipos";
import {areas, cores, fontes, Marca, marcas} from "@/src/tema";
import {dataRelativa, diaLocal, hora} from "@/src/utils/datas";

function Bolha({mensagem, marca, processo, abrirDocumentos, reenviar}: {
    mensagem: Mensagem; marca: Marca; processo: Processo; abrirDocumentos: () => void; reenviar: () => void;
}) {
    const minha = mensagem.autor === "cliente";
    const cor = minha ? cores.branco : cores.tinta;
    const faltam = processo.documentos.filter((d) => d.situacao === "falta");

    return (
        <View style={{alignSelf: minha ? "flex-end" : "flex-start", maxWidth: "82%"}}>
            <View style={[estilos.bolha, minha ? {backgroundColor: marca.cor, borderBottomRightRadius: 4} : {backgroundColor: cores.branco, borderBottomLeftRadius: 4}]}>
                {mensagem.tipo === "foto" && <Image source={{uri: mensagem.uri}} accessibilityLabel="Foto enviada" contentFit="cover" style={estilos.foto}/>}
                {mensagem.tipo === "audio" && !!mensagem.uri && (
                    <AudioMensagem uri={mensagem.uri} duracao={mensagem.duracao ?? 0} cor={cor} corBotao={minha ? cores.branco : marca.cor} corIcone={minha ? marca.cor : cores.branco}/>
                )}
                {mensagem.tipo === "pedido" && (
                    <View style={{gap: 8}}>
                        <Texto tipo="forte">{faltam.length > 0 ? "Preciso destes documentos" : "Documentos enviados. Obrigado!"}</Texto>
                        {faltam.map((d) => <Texto key={d.id} style={{fontSize: 15}}>{d.nome}</Texto>)}
                        {faltam.length > 0 && <Botao compacto titulo="Enviar por e-mail" icone="mail-outline" cor={marca.cor} onPress={abrirDocumentos}/>}
                    </View>
                )}
                {!!mensagem.texto && <Texto style={{color: cor}}>{mensagem.texto}</Texto>}
                <View style={estilos.pe}>
                    <Text style={[estilos.hora, {color: cor}]}>{hora(mensagem.enviadaEm)}</Text>
                    {minha && mensagem.envio !== "erro" && (
                        <Ionicons
                            accessibilityLabel={mensagem.envio ? "Enviando" : mensagem.lida ? "Lida" : "Enviada"}
                            name={mensagem.envio ? "time-outline" : mensagem.lida ? "checkmark-done" : "checkmark"}
                            size={16}
                            color={cor}
                        />
                    )}
                </View>
            </View>
            {mensagem.envio === "erro" && (
                <Pressable accessibilityRole="button" onPress={reenviar} style={estilos.erro}>
                    <Text style={estilos.erroTexto}>Não enviada. Tentar de novo</Text>
                </Pressable>
            )}
        </View>
    );
}

export default function Duvidas() {
    const {idProcesso} = useLocalSearchParams<{idProcesso: string}>();
    const {mensagens, enviar, reenviar, marcarLidas} = useSessao();
    const encontrado = useProcesso(idProcesso);
    const lista = useRef<FlatList<Mensagem>>(null);
    const idEncontrado = encontrado?.processo.id;
    const conversa = mensagens.filter((m) => m.processoId === idEncontrado);

    // Quem está com a conversa aberta já leu, inclusive o que chegar depois.
    useEffect(() => {
        if (idEncontrado !== undefined) marcarLidas(idEncontrado);
    }, [idEncontrado, mensagens, marcarLidas]);

    if (!encontrado) return <NaoEncontrado/>;
    const {processo, escritorio} = encontrado;
    const marca = marcas[escritorio.marca];
    const params = {idProcesso: processo.id};
    const abrirDocumentos = () => router.push({pathname: "/cliente/andamento/documentos", params});

    return (
        <KeyboardAvoidingView style={{flex: 1, backgroundColor: cores.fundo}} behavior={Platform.OS === "ios" ? "padding" : "height"}>
            <StatusBar style="dark"/>
            <Cabecalho
                titulo={processo.responsavel}
                apoio={processo.titulo}
                aoVoltarSemHistorico={irParaProcessos}
                direita={<BotaoIcone icone="folder-outline" rotulo="Ver processo" fundo={areas[processo.area].cor} onPress={() => router.navigate({pathname: "/cliente/andamento/andamento", params})}/>}
            />
            <FlatList
                ref={lista}
                data={conversa}
                keyExtractor={(m) => m.id}
                style={estilos.lista}
                contentContainerStyle={estilos.conteudo}
                keyboardShouldPersistTaps="handled"
                onContentSizeChange={() => lista.current?.scrollToEnd({animated: false})}
                onLayout={() => lista.current?.scrollToEnd({animated: false})}
                ListEmptyComponent={<Coluna><Texto style={{textAlign: "center"}}>Escreva sua dúvida. O escritório responde por aqui.</Texto></Coluna>}
                renderItem={({item, index}) => {
                    const novoDia = index === 0 || diaLocal(conversa[index - 1].enviadaEm) !== diaLocal(item.enviadaEm);
                    return (
                        <Coluna style={{gap: 8}}>
                            {novoDia && <Texto tipo="apoio" style={{alignSelf: "center"}}>{dataRelativa(diaLocal(item.enviadaEm))}</Texto>}
                            <Bolha mensagem={item} marca={marca} processo={processo} abrirDocumentos={abrirDocumentos} reenviar={() => reenviar(item)}/>
                        </Coluna>
                    );
                }}
            />
            <Compositor marca={marca} enviar={(nova) => enviar(processo.id, nova)} abrirDocumentos={processo.documentos.length > 0 ? abrirDocumentos : undefined}/>
        </KeyboardAvoidingView>
    );
}

const estilos = StyleSheet.create({
    lista: {flex: 1, borderTopWidth: 1, borderTopColor: cores.linha},
    conteudo: {paddingHorizontal: 16, paddingVertical: 12, gap: 8},
    bolha: {borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, gap: 6},
    foto: {width: 220, height: 220, borderRadius: 10},
    pe: {flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 4},
    hora: {fontFamily: fontes.normal, fontSize: 13},
    erro: {minHeight: 44, justifyContent: "center", alignItems: "flex-end"},
    erroTexto: {fontFamily: fontes.semi, fontSize: 14, color: cores.erro},
});
