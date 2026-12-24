import {router, useLocalSearchParams} from "expo-router";
import {useCallback} from "react";
import {View} from "react-native";
import {irParaInicio} from "@/src/componentes/equipe";
import {ListaConversas} from "@/src/componentes/ListaConversas";
import {PainelProcesso} from "@/src/componentes/PainelProcesso";
import {TelaConversa} from "@/src/componentes/TelaConversa";
import {useConversas} from "@/src/contexto/Conversas";
import {useEquipe} from "@/src/contexto/Equipe";
import {useSessao} from "@/src/contexto/Sessao";
import {abrirConversa, buscarConversa} from "@/src/servicos/conversas";
import {marcas} from "@/src/tema";
import {useLargo, useLargura} from "@/src/utils/useLargo";

/** Largura em que ainda sobra espaço para o resumo do processo. */
const COM_PAINEL = 1280;

/** Abre pelo `id` da conversa ou por `cliente`, com ou sem `processo`. */
export default function ConversaDaEquipe() {
    const {id, cliente, processo} = useLocalSearchParams<{id?: string; cliente?: string; processo?: string}>();
    const {equipe} = useSessao();
    const {escritorio} = useEquipe();
    const {conversas} = useConversas();
    const largo = useLargo();
    const comPainel = useLargura() >= COM_PAINEL;
    const buscar = useCallback(
        () => (id ? buscarConversa(Number(id)) : abrirConversa(Number(cliente), processo ? Number(processo) : undefined)),
        [id, cliente, processo],
    );
    const marcaDe = (escritorioId?: number) => marcas[(equipe.find((e) => e.id === escritorioId) ?? escritorio).marca];
    const aberta = id ? Number(id) : conversas.find((c) => c.cliente_id === Number(cliente) && c.processo_id === (processo ? Number(processo) : null))?.id;
    return (
        <View style={{flex: 1, flexDirection: "row"}}>
            {largo && <ListaConversas conversas={conversas.filter((c) => c.escritorio_id === escritorio.id)} souCliente={false} marcaDe={marcaDe} aberta={aberta} abrir={(nova) => router.setParams({id: String(nova), cliente: undefined, processo: undefined})}/>}
            {/* A chave zera a tela ao trocar de conversa: a resposta nunca sai para o cliente anterior. */}
            <View key={id ?? `${cliente}-${processo}`} style={{flex: 1}}>
                <TelaConversa
                    souCliente={false}
                    buscar={buscar}
                    marcaDe={marcaDe}
                    aoVoltarSemHistorico={irParaInicio}
                    aoLado={largo ? (c) => comPainel && !!c.processo_id && <PainelProcesso id={c.processo_id} cor={marcaDe(c.escritorio_id).cor}/> : undefined}
                />
            </View>
        </View>
    );
}
