import {useState} from "react";
import {FlatList, StyleSheet, View} from "react-native";
import type {Conversa} from "@/src/servicos/conversas";
import {cores, Marca} from "@/src/tema";
import {simples} from "@/src/utils/texto";
import {LinhaConversa} from "./LinhaConversa";
import {Campo, Texto} from "./ui";

/** Coluna de conversas ao lado da que está aberta, nas telas largas. */
export function ListaConversas({conversas: todas, souCliente, marcaDe, aberta, abrir}: {
    conversas: Conversa[]; souCliente: boolean; marcaDe: (escritorioId: number) => Marca; aberta?: number; abrir: (id: number) => void;
}) {
    const [busca, setBusca] = useState("");
    const achadas = todas.filter((c) => simples(`${souCliente ? c.escritorio : c.cliente} ${c.processo ?? ""}`).includes(simples(busca)));
    return (
        <View style={estilos.lista}>
            <View style={estilos.topo}>
                <Texto tipo="titulo" style={{fontSize: 26, lineHeight: 31}}>Conversas</Texto>
                <Campo rotulo="Buscar conversa" value={busca} onChangeText={setBusca} placeholder={souCliente ? "Escritório ou processo" : "Cliente ou processo"}/>
            </View>
            <FlatList
                data={achadas}
                extraData={aberta}
                keyExtractor={(c) => String(c.id)}
                contentContainerStyle={{paddingHorizontal: 10, paddingBottom: 10}}
                ListEmptyComponent={<Texto style={{padding: 10}}>{todas.length ? "Nenhuma conversa com esse nome." : "Nenhuma conversa ainda. Abra um cliente e toque em \"Conversar\"."}</Texto>}
                renderItem={({item}) => {
                    const marca = marcaDe(item.escritorio_id);
                    const estaAberta = item.id === aberta;
                    return (
                        <View style={[estilos.item, estaAberta && {backgroundColor: marca.suave}]}>
                            <LinhaConversa conversa={item} souCliente={souCliente} marca={marca} fundo={estaAberta ? cores.branco : marca.suave} onPress={() => abrir(item.id)}/>
                        </View>
                    );
                }}
            />
        </View>
    );
}

const estilos = StyleSheet.create({
    lista: {width: 310, backgroundColor: cores.branco, borderRightWidth: 1, borderRightColor: cores.linha},
    topo: {paddingHorizontal: 20, paddingTop: 22, paddingBottom: 10, gap: 12},
    item: {borderRadius: 14, paddingHorizontal: 10},
});
