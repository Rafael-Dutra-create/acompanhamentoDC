import {router} from "expo-router";
import {useCallback} from "react";
import {ScrollView, StyleSheet, View} from "react-native";
import {buscarProcesso, listarAndamentos} from "@/src/servicos/equipe";
import {areas, cores} from "@/src/tema";
import {useDados} from "@/src/utils/useDados";
import {Selo, useDocumentos} from "./documentos";
import {Espera} from "./equipe";
import {Botao, Texto} from "./ui";

/** Resumo do processo ao lado da conversa, para responder sem sair dela. */
export function PainelProcesso({id, cor}: {id: number; cor: string}) {
    const {dados, erro, recarregar} = useDados(useCallback(async () => {
        const [processo, andamentos] = await Promise.all([buscarProcesso(id), listarAndamentos(id)]);
        return {processo, ultimo: andamentos[0]};
    }, [id]));
    const {dados: documentos} = useDocumentos(id);
    if (!dados) return <View style={[estilos.painel, {padding: 20}]}><Espera erro={erro} recarregar={recarregar}/></View>;
    const {processo, ultimo} = dados;
    return (
        <ScrollView style={estilos.painel}>
            <View style={[estilos.topo, {backgroundColor: areas[processo.area].cor}]}>
                <Texto style={{fontSize: 14}}>{processo.areaNome}</Texto>
                <Texto tipo="subtitulo" style={{fontSize: 21}}>{processo.titulo}</Texto>
                {!!processo.numero && <Texto selectable style={{fontSize: 14}}>{processo.numero}</Texto>}
            </View>
            <View style={{padding: 20, gap: 18}}>
                <View>
                    <Texto tipo="apoio">Último andamento</Texto>
                    <Texto tipo="forte">{ultimo ? ultimo.titulo : "Nenhum andamento ainda."}</Texto>
                </View>
                <View style={{gap: 10}}>
                    <Texto tipo="apoio">Documentos pedidos</Texto>
                    {documentos?.pedidos.map((p) => (
                        <View key={p.id} style={{flexDirection: "row", alignItems: "center", gap: 10}}>
                            <Texto style={{flex: 1, fontSize: 15, lineHeight: 20}}>{p.nome}</Texto>
                            <Selo status={p.status}/>
                        </View>
                    ))}
                    {documentos?.pedidos.length === 0 && <Texto tipo="forte">Nenhum</Texto>}
                </View>
                <Botao compacto titulo="Abrir processo" variante="contorno" cor={cor} onPress={() => router.push({pathname: "/advogado/processo/[id]", params: {id}})}/>
            </View>
        </ScrollView>
    );
}

const estilos = StyleSheet.create({
    painel: {width: 290, flexGrow: 0, flexShrink: 0, backgroundColor: cores.branco, borderLeftWidth: 1, borderLeftColor: cores.linha},
    topo: {paddingHorizontal: 20, paddingVertical: 18, gap: 2},
});
