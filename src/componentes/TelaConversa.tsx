import {Ionicons} from "@expo/vector-icons";
import {Image} from "expo-image";
import {router, useFocusEffect} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {ReactNode, useCallback, useState} from "react";
import {ActivityIndicator, AppState, FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {useConversas, useMensagens} from "@/src/contexto/Conversas";
import {useSessao} from "@/src/contexto/Sessao";
import {mensagemDeErro} from "@/src/servicos/api";
import {Citada, Conversa, Fonte, fonteDaMidia, Mensagem, Pendente, resumo} from "@/src/servicos/conversas";
import {cores, fontes, Marca} from "@/src/tema";
import {avisar} from "@/src/utils/avisar";
import {dataRelativa, diaLocal, hora} from "@/src/utils/datas";
import {useDados} from "@/src/utils/useDados";
import {AudioMensagem} from "./AudioMensagem";
import {Compositor} from "./Compositor";
import {conversaNaTela} from "./usePush";
import {Botao, BotaoIcone, Cabecalho, Coluna, Lugar, Rodape, Texto} from "./ui";

const LARGURA_FOTO = 220;

function Foto({fonte, proporcao, cor}: {fonte: Fonte; proporcao: number; cor: string}) {
    const [aberta, setAberta] = useState(false);
    const [falhou, setFalhou] = useState(false);
    const {top} = useSafeAreaInsets();
    const altura = Math.min(300, Math.max(120, LARGURA_FOTO * proporcao));
    if (falhou) return <Texto style={{color: cor}}>Não conseguimos abrir a foto.</Texto>;
    return (
        <>
            <Pressable accessibilityRole="button" accessibilityLabel="Abrir foto" onPress={() => setAberta(true)}>
                <Image source={fonte} contentFit="cover" onError={() => setFalhou(true)} style={{width: LARGURA_FOTO, height: altura, borderRadius: 10, backgroundColor: cores.neutro}}/>
            </Pressable>
            <Modal visible={aberta} animationType="fade" onRequestClose={() => setAberta(false)}>
                <View style={{flex: 1, backgroundColor: cores.tinta, paddingTop: top}}>
                    <View style={{alignItems: "flex-end", padding: 12}}>
                        <BotaoIcone icone="close" rotulo="Fechar foto" fundo={cores.branco} onPress={() => setAberta(false)}/>
                    </View>
                    <Image source={fonte} accessibilityLabel="Foto da conversa" contentFit="contain" style={{flex: 1}}/>
                </View>
            </Modal>
        </>
    );
}

/** Mensagem pronta para a tela, já na API ou ainda saindo do aparelho. */
interface Item {
    chave: string;
    id?: number;
    minha: boolean;
    /** Nome a mostrar, quando não é óbvio quem escreveu. */
    autor?: string;
    tipo: Mensagem["tipo"];
    texto: string | null;
    apagada: boolean;
    citada: Citada | null;
    fonte?: Fonte;
    duracao: number;
    proporcao: number;
    quando: string;
    pendente?: Pendente;
    original?: Mensagem;
}

function Situacao({item, recebidaAte, lidaAte, cor}: {item: Item; recebidaAte: number; lidaAte: number; cor: string}) {
    if (!item.id) return <Ionicons accessibilityLabel="Enviando" name="time-outline" size={16} color={cor}/>;
    const lida = item.id <= lidaAte;
    const recebida = lida || item.id <= recebidaAte;
    return (
        <>
            {lida && <Text style={[estilos.hora, {color: cor}]}>Lida</Text>}
            <Ionicons accessibilityLabel={lida ? undefined : recebida ? "Recebida" : "Enviada"} name={recebida ? "checkmark-done" : "checkmark"} size={16} color={cor}/>
        </>
    );
}

function Bolha({item, marca, recebidaAte, lidaAte, escolher}: {item: Item; marca: Marca; recebidaAte: number; lidaAte: number; escolher: () => void}) {
    const {reenviar, descartar} = useConversas();
    // Quem acabou de enviar continua vendo o arquivo do próprio aparelho, sem baixar de novo.
    const [fonte] = useState(item.fonte);
    const {minha, pendente} = item;
    const cor = minha ? cores.branco : cores.tinta;

    return (
        <View style={{alignSelf: minha ? "flex-end" : "flex-start", maxWidth: "82%"}}>
            <Pressable
                accessibilityHint={item.id && !item.apagada ? "Segure para responder ou apagar" : undefined}
                onLongPress={item.id && !item.apagada ? escolher : undefined}
                style={[estilos.bolha, minha ? {backgroundColor: marca.cor, borderBottomRightRadius: 4} : {backgroundColor: cores.branco, borderBottomLeftRadius: 4}]}
            >
                {item.autor && <Text style={[estilos.autor, {color: minha ? cores.branco : marca.cor}]}>{item.autor}</Text>}
                {item.citada && !item.apagada && (
                    <View style={[estilos.citada, {borderLeftColor: cor}]}>
                        <Text style={[estilos.autor, {color: cor}]}>{item.citada.autor}</Text>
                        <Text numberOfLines={2} style={[estilos.hora, {color: cor}]}>{resumo(item.citada)}</Text>
                    </View>
                )}
                {item.apagada ? <Texto style={{color: cor, fontStyle: "italic"}}>Mensagem apagada</Texto> : (
                    <>
                        {item.tipo === "imagem" && fonte && <Foto fonte={fonte} proporcao={item.proporcao} cor={cor}/>}
                        {item.tipo === "audio" && fonte && (
                            <AudioMensagem fonte={fonte} duracao={item.duracao} cor={cor} corBotao={minha ? cores.branco : marca.cor} corIcone={minha ? marca.cor : cores.branco}/>
                        )}
                        {!!item.texto && <Texto selectable={Platform.OS === "web"} style={{color: cor}}>{item.texto}</Texto>}
                    </>
                )}
                <View style={estilos.pe}>
                    <Text style={[estilos.hora, {color: cor}]}>{hora(item.quando)}</Text>
                    {minha && !item.apagada && !pendente?.erro && <Situacao item={item} recebidaAte={recebidaAte} lidaAte={lidaAte} cor={cor}/>}
                </View>
            </Pressable>
            {pendente?.erro && (
                <View style={{alignItems: "flex-end"}}>
                    <Text accessibilityLiveRegion="polite" style={estilos.erroTexto}>Não enviada. {pendente.erro}</Text>
                    <View style={{flexDirection: "row", gap: 20}}>
                        <Pressable accessibilityRole="button" onPress={() => descartar(pendente)} style={estilos.erro}><Text style={estilos.erroTexto}>Descartar</Text></Pressable>
                        <Pressable accessibilityRole="button" onPress={() => reenviar(pendente)} style={estilos.erro}><Text style={estilos.erroTexto}>Tentar de novo</Text></Pressable>
                    </View>
                </View>
            )}
        </View>
    );
}

function Mensagens({conversa, souCliente, marca, abrirDocumentos}: {conversa: Conversa; souCliente: boolean; marca: Marca; abrirDocumentos?: () => void}) {
    const {usuario} = useSessao();
    const {pendentes, enviar, marcarLida} = useConversas();
    const {historico, erro, recarregar, buscarAntigas, apagar} = useMensagens(conversa.id, souCliente);
    const [escolhida, setEscolhida] = useState<Mensagem | null>(null);
    const [resposta, setResposta] = useState<Citada | null>(null);
    const ultima = historico?.itens[0]?.id;

    // Só conta como lida com a conversa na frente da pessoa.
    useFocusEffect(useCallback(() => {
        conversaNaTela.id = conversa.id;
        const ler = () => {
            if (ultima && AppState.currentState === "active") marcarLida(conversa.id, ultima);
        };
        ler();
        const ouvinte = AppState.addEventListener("change", ler);
        return () => {
            conversaNaTela.id = undefined;
            ouvinte.remove();
        };
    }, [conversa.id, ultima, marcarLida]));

    if (!historico) {
        return (
            <Coluna style={{flex: 1, padding: 20, gap: 12}}>
                {erro ? (
                    <>
                        <Texto accessibilityLiveRegion="polite">{erro}</Texto>
                        <Botao titulo="Tentar de novo" cor={marca.cor} onPress={() => void recarregar()}/>
                    </>
                ) : <ActivityIndicator accessibilityLabel="Carregando" size="large" color={marca.cor} style={{marginTop: 30}}/>}
            </Coluna>
        );
    }

    const enviadas = new Set(historico.itens.map((m) => m.client_msg_id));
    const itens: Item[] = [
        ...pendentes.filter((p) => p.conversa_id === conversa.id && !enviadas.has(p.client_msg_id)).reverse().map((p): Item => ({
            chave: p.client_msg_id, minha: true, tipo: p.tipo, texto: p.texto ?? null, apagada: false, citada: p.responde_a ?? null,
            fonte: p.uri ? {uri: p.uri} : undefined, duracao: p.duracao ?? 0, proporcao: 1, quando: p.created_at, pendente: p,
        })),
        ...historico.itens.map((m): Item => ({
            chave: m.client_msg_id,
            id: m.id,
            // Do lado de quem vê: a equipe responde como um só escritório.
            minha: m.do_cliente === souCliente,
            autor: m.autor_id === usuario?.id || (m.do_cliente && !souCliente) ? undefined : m.autor,
            tipo: m.tipo,
            texto: m.texto,
            apagada: m.apagada,
            citada: m.responde_a,
            fonte: m.midia ? fonteDaMidia(m.id) : undefined,
            duracao: m.midia?.duracao_seg ?? 0,
            proporcao: m.midia?.largura && m.midia.altura ? m.midia.altura / m.midia.largura : 1,
            quando: m.created_at,
            original: m,
        })),
    ];

    const apagarEscolhida = async (id: number) => {
        setEscolhida(null);
        try {
            await apagar(id);
        } catch (e) {
            avisar("Mensagem", mensagemDeErro(e));
        }
    };

    return (
        <>
            {!!erro && <Coluna style={{paddingHorizontal: 20, paddingBottom: 8}}><Texto accessibilityLiveRegion="polite" style={estilos.erroTexto}>{erro}</Texto></Coluna>}
            {itens.length === 0 ? (
                <View style={[estilos.lista, {padding: 24}]}>
                    <Texto style={{textAlign: "center"}}>
                        {souCliente ? "Escreva sua dúvida. O escritório responde por aqui." : `Comece a conversa. ${conversa.cliente} recebe a mensagem no aplicativo.`}
                    </Texto>
                </View>
            ) : (
                <FlatList
                    inverted
                    data={itens}
                    keyExtractor={(m) => m.chave}
                    style={estilos.lista}
                    contentContainerStyle={estilos.conteudo}
                    keyboardShouldPersistTaps="handled"
                    onEndReached={() => void buscarAntigas()}
                    onEndReachedThreshold={0.5}
                    ListFooterComponent={historico.temMais ? <ActivityIndicator accessibilityLabel="Buscando mensagens antigas" color={marca.cor}/> : null}
                    renderItem={({item, index}) => {
                        const anterior = itens[index + 1];
                        const novoDia = anterior ? diaLocal(anterior.quando) !== diaLocal(item.quando) : !historico.temMais;
                        return (
                            <Coluna style={{gap: 8}}>
                                {novoDia && <Texto tipo="apoio" style={{alignSelf: "center"}}>{dataRelativa(diaLocal(item.quando))}</Texto>}
                                <Bolha item={item} marca={marca} recebidaAte={historico.recebidaAte} lidaAte={historico.lidaAte} escolher={() => setEscolhida(item.original ?? null)}/>
                            </Coluna>
                        );
                    }}
                />
            )}
            {!conversa.ativa ? (
                <Rodape><Texto>Esta conversa foi encerrada. Dá para ler, mas não escrever.</Texto></Rodape>
            ) : escolhida ? (
                <Rodape>
                    <Texto tipo="apoio" numberOfLines={1}>{resumo(escolhida)}</Texto>
                    <View style={{flexDirection: "row", gap: 8}}>
                        <Botao compacto titulo="Voltar" variante="contorno" cor={marca.cor} style={{flex: 1}} onPress={() => setEscolhida(null)}/>
                        {escolhida.autor_id === usuario?.id && <Botao compacto titulo="Apagar" variante="contorno" cor={cores.erro} style={{flex: 1}} onPress={() => void apagarEscolhida(escolhida.id)}/>}
                        <Botao
                            compacto
                            titulo="Responder"
                            cor={marca.cor}
                            style={{flex: 1}}
                            onPress={() => {
                                setResposta(escolhida);
                                setEscolhida(null);
                            }}
                        />
                    </View>
                </Rodape>
            ) : (
                <>
                    {resposta && (
                        <View style={{backgroundColor: cores.branco}}>
                            <Coluna style={estilos.resposta}>
                                <View style={[estilos.citada, {flex: 1, borderLeftColor: marca.cor}]}>
                                    <Texto tipo="forte">Resposta a {resposta.autor}</Texto>
                                    <Texto tipo="apoio" numberOfLines={1}>{resumo(resposta)}</Texto>
                                </View>
                                <BotaoIcone icone="close" rotulo="Não responder a esta mensagem" fundo={cores.fundo} onPress={() => setResposta(null)}/>
                            </Coluna>
                        </View>
                    )}
                    <Compositor
                        marca={marca}
                        abrirDocumentos={abrirDocumentos}
                        enviar={(nova) => {
                            enviar(conversa.id, {...nova, responde_a: resposta ?? undefined});
                            setResposta(null);
                        }}
                    />
                </>
            )}
        </>
    );
}

/** Conversa entre cliente e escritório. `buscar` abre a que já existe ou uma nova, e precisa vir de useCallback. */
export function TelaConversa({buscar, souCliente, marcaDe, aoVoltarSemHistorico, aoLado}: {
    buscar: () => Promise<Conversa>; souCliente: boolean; marcaDe: (escritorioId?: number) => Marca; aoVoltarSemHistorico: () => void;
    /** Nas telas largas: a conversa fica entre colunas, sem a seta de voltar, e isto aparece à direita. */
    aoLado?: (conversa: Conversa) => ReactNode;
}) {
    const {dados: conversa, erro, recarregar} = useDados(buscar);
    const marca = marcaDe(conversa?.escritorio_id);
    const processoId = conversa?.processo_id;

    const abrirProcesso = () => (souCliente
        ? router.navigate({pathname: "/cliente/andamento/andamento", params: {idProcesso: processoId!}})
        : router.navigate({pathname: "/advogado/processo/[id]", params: {id: processoId!}}));
    const abrirDocumentos = () => (souCliente
        ? router.push({pathname: "/cliente/andamento/documentos", params: {idProcesso: processoId!}})
        : router.push({pathname: "/advogado/processo/documentos", params: {id: processoId!}}));

    const tela = (
        <KeyboardAvoidingView style={{flex: 1, backgroundColor: cores.fundo}} behavior={Platform.OS === "ios" ? "padding" : "height"}>
            <StatusBar style="dark"/>
            <Cabecalho
                titulo={conversa ? (souCliente ? conversa.escritorio : conversa.cliente) : "Conversa"}
                apoio={conversa ? conversa.processo ?? "Conversa geral" : undefined}
                aoVoltarSemHistorico={aoVoltarSemHistorico}
                semVoltar={!!aoLado}
                direita={processoId ? <BotaoIcone icone="folder-outline" rotulo="Ver processo" fundo={marca.suave} onPress={abrirProcesso}/> : undefined}
            />
            {conversa ? <Mensagens key={conversa.id} conversa={conversa} souCliente={souCliente} marca={marca} abrirDocumentos={processoId ? abrirDocumentos : undefined}/> : (
                <Coluna style={{padding: 20, gap: 12}}>
                    {erro ? (
                        <>
                            <Texto accessibilityLiveRegion="polite">{erro}</Texto>
                            <Botao titulo="Tentar de novo" cor={marca.cor} onPress={() => void recarregar()}/>
                        </>
                    ) : <ActivityIndicator accessibilityLabel="Carregando" size="large" color={marca.cor} style={{marginTop: 30}}/>}
                </Coluna>
            )}
        </KeyboardAvoidingView>
    );
    if (!aoLado) return tela;
    return (
        <Lugar.Provider value="colunas">
            <View style={{flex: 1, flexDirection: "row"}}>{tela}{conversa && aoLado(conversa)}</View>
        </Lugar.Provider>
    );
}

const estilos = StyleSheet.create({
    lista: {flex: 1, borderTopWidth: 1, borderTopColor: cores.linha},
    conteudo: {paddingHorizontal: 16, paddingVertical: 12, gap: 8},
    bolha: {borderRadius: 16, paddingHorizontal: 12, paddingVertical: 10, gap: 6},
    autor: {fontFamily: fontes.semi, fontSize: 13},
    citada: {borderLeftWidth: 3, paddingLeft: 8},
    pe: {flexDirection: "row", alignItems: "center", justifyContent: "flex-end", gap: 4},
    hora: {fontFamily: fontes.normal, fontSize: 13},
    erro: {minHeight: 44, justifyContent: "center"},
    erroTexto: {fontFamily: fontes.semi, fontSize: 14, color: cores.erro},
    resposta: {flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingTop: 10},
});
