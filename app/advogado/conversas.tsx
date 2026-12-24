import {router} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {FlatList, View} from "react-native";
import {irParaInicio} from "@/src/componentes/equipe";
import {LinhaConversa} from "@/src/componentes/LinhaConversa";
import {ListaConversas} from "@/src/componentes/ListaConversas";
import {Cabecalho, Cartao, Coluna, Texto} from "@/src/componentes/ui";
import {useConversas} from "@/src/contexto/Conversas";
import {useEquipe} from "@/src/contexto/Equipe";
import {cores, marcas} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";

export default function ConversasDoEscritorio() {
    const {escritorio} = useEquipe();
    const {conversas} = useConversas();
    const doEscritorio = conversas.filter((c) => c.escritorio_id === escritorio.id);
    const marca = marcas[escritorio.marca];
    const abrir = (id: number) => router.push({pathname: "/advogado/conversa", params: {id}});
    if (useLargo()) {
        return (
            <View style={{flex: 1, flexDirection: "row", backgroundColor: cores.fundo}}>
                <ListaConversas conversas={doEscritorio} souCliente={false} marcaDe={() => marca} abrir={abrir}/>
                <View style={{flex: 1, alignItems: "center", justifyContent: "center", padding: 24}}>
                    <Texto>Escolha uma conversa para ler e responder.</Texto>
                </View>
            </View>
        );
    }
    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style="dark"/>
            <Cabecalho titulo="Conversas" apoio={escritorio.nome} aoVoltarSemHistorico={irParaInicio}/>
            <FlatList
                data={doEscritorio}
                keyExtractor={(c) => String(c.id)}
                contentContainerStyle={{paddingBottom: 24}}
                ListEmptyComponent={<Coluna style={{paddingHorizontal: 20}}><Texto>Nenhuma conversa ainda. Abra um cliente e toque em &quot;Conversar&quot;.</Texto></Coluna>}
                renderItem={({item}) => (
                    <Coluna style={{paddingHorizontal: 20, paddingBottom: 8}}>
                        <Cartao style={{paddingVertical: 2}}>
                            <LinhaConversa conversa={item} souCliente={false} marca={marca} onPress={() => abrir(item.id)}/>
                        </Cartao>
                    </Coluna>
                )}
            />
        </View>
    );
}
