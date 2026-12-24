import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useCallback} from "react";
import {ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View} from "react-native";
import {useConversas} from "@/src/contexto/Conversas";
import {useSessao} from "@/src/contexto/Sessao";
import {Aviso, buscarAvisos, marcarAvisosLidos} from "@/src/servicos/avisos";
import {cores, fontes, Marca} from "@/src/tema";
import {dataRelativa, diaLocal, hora} from "@/src/utils/datas";
import {useDados} from "@/src/utils/useDados";
import {useLargo} from "@/src/utils/useLargo";
import {Pagina, Secao} from "./largas";
import {useAbrirAviso} from "./usePush";
import {Botao, BotaoIcone, Cabecalho, Cartao, Coluna, Icone, Texto} from "./ui";

const ICONES: Record<Aviso["tipo"], Icone> = {andamento: "sparkles-outline", mensagem: "chatbox-outline", documento: "mail-outline"};

/** Botão que leva aos avisos e mostra quantos são novos. */
export function Sino({rota, cor, fundo}: {rota: "/cliente/avisos" | "/advogado/avisos"; cor: string; fundo: string}) {
    const {avisosNovos} = useConversas();
    return (
        <View>
            <BotaoIcone icone="notifications-outline" rotulo={avisosNovos > 0 ? `Avisos, ${avisosNovos} novos` : "Avisos"} fundo={fundo} cor={cores.tinta} onPress={() => router.push(rota)}/>
            {avisosNovos > 0 && (
                <View pointerEvents="none" style={[estilos.numero, {backgroundColor: cor}]}>
                    <Text style={estilos.numeroTexto}>{avisosNovos > 99 ? "99+" : avisosNovos}</Text>
                </View>
            )}
        </View>
    );
}

export function TelaAvisos({marca, aoVoltarSemHistorico}: {marca: Marca; aoVoltarSemHistorico: () => void}) {
    const {atualizar} = useSessao();
    const {recarregar: recontar} = useConversas();
    const abrir = useAbrirAviso();
    const {dados, erro, recarregar} = useDados(useCallback(async () => {
        const {itens} = await buscarAvisos();
        // A lista fica com o destaque de novo até a próxima visita.
        if (itens.some((a) => !a.lida_em)) {
            marcarAvisosLidos(itens[0].id).then(() => {
                recontar();
                return atualizar();
            }).catch(() => undefined);
        }
        return itens;
    }, [recontar, atualizar]));

    const largo = useLargo();
    const antes = (
        <>
            {!dados && !erro && <ActivityIndicator accessibilityLabel="Carregando" size="large" color={marca.cor}/>}
            {!!erro && (
                <Cartao style={{gap: 12}}>
                    <Texto accessibilityLiveRegion="polite">{erro}</Texto>
                    <Botao titulo="Tentar de novo" cor={marca.cor} onPress={() => void recarregar()}/>
                </Cartao>
            )}
            {dados?.length === 0 && <Texto>Nenhum aviso ainda. Andamentos, mensagens e documentos novos aparecem aqui.</Texto>}
        </>
    );

    if (largo) {
        const novos = dados?.filter((a) => !a.lida_em).length ?? 0;
        return (
            <Pagina titulo="Avisos" apoio={novos === 0 ? "Nenhum aviso novo" : novos === 1 ? "1 aviso novo" : `${novos} avisos novos`}>
                {antes}
                {!!dados?.length && (
                    <Secao style={{maxWidth: 940, paddingVertical: 6, gap: 0}}>
                        {dados.map((a, i) => (
                            <Pressable key={a.id} accessibilityRole="button" onPress={() => void abrir(a)} style={({pressed}) => [estilos.linha, i > 0 && estilos.comBorda, pressed && {opacity: 0.7}]}>
                                <View style={[estilos.ponto, !a.lida_em && {backgroundColor: marca.cor}]}/>
                                <Texto tipo={a.lida_em ? "corpo" : "forte"} style={{flex: 1}}>{a.titulo}</Texto>
                                <Texto tipo="apoio">{dataRelativa(diaLocal(a.created_at))}, às {hora(a.created_at)}</Texto>
                                <Ionicons name="chevron-forward" size={20} color={cores.tinta}/>
                            </Pressable>
                        ))}
                    </Secao>
                )}
            </Pagina>
        );
    }

    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style="dark"/>
            <Cabecalho titulo="Avisos" aoVoltarSemHistorico={aoVoltarSemHistorico}/>
            <ScrollView>
                <Coluna style={{paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24, gap: 8}}>
                    {antes}
                    {dados?.map((a) => (
                        <Pressable key={a.id} accessibilityRole="button" onPress={() => void abrir(a)} style={({pressed}) => [estilos.aviso, pressed && {opacity: 0.7}]}>
                            <View style={[estilos.icone, {backgroundColor: a.lida_em ? cores.fundo : marca.suave}]}>
                                <Ionicons name={ICONES[a.tipo]} size={20} color={cores.tinta}/>
                            </View>
                            <View style={{flex: 1}}>
                                <Texto tipo={a.lida_em ? "corpo" : "forte"}>{a.titulo}</Texto>
                                <Texto tipo="apoio">{dataRelativa(diaLocal(a.created_at))}, às {hora(a.created_at)}</Texto>
                            </View>
                            <Ionicons name="chevron-forward" size={20} color={cores.tinta}/>
                        </Pressable>
                    ))}
                </Coluna>
            </ScrollView>
        </View>
    );
}

const estilos = StyleSheet.create({
    numero: {position: "absolute", top: -3, right: -3, minWidth: 20, height: 20, borderRadius: 10, borderWidth: 1, borderColor: cores.branco, paddingHorizontal: 4, alignItems: "center", justifyContent: "center"},
    numeroTexto: {fontFamily: fontes.forte, fontSize: 12, lineHeight: 15, color: cores.branco},
    aviso: {flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: cores.branco, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14},
    linha: {flexDirection: "row", alignItems: "center", gap: 14, minHeight: 52, paddingVertical: 8},
    comBorda: {borderTopWidth: 1, borderTopColor: cores.linha},
    ponto: {width: 12, height: 12, borderRadius: 6},
    icone: {width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center"},
});
