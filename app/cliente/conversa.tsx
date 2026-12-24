import {router, useLocalSearchParams} from "expo-router";
import {useCallback, useEffect} from "react";
import {ScrollView, StyleSheet, View} from "react-native";
import {Espera} from "@/src/componentes/equipe";
import {Pagina} from "@/src/componentes/largas";
import {ListaConversas} from "@/src/componentes/ListaConversas";
import {irParaProcessos, NaoEncontrado} from "@/src/componentes/NaoEncontrado";
import {SemProcessos} from "@/src/componentes/PastaProcesso";
import {TelaConversa} from "@/src/componentes/TelaConversa";
import {Botao, Texto} from "@/src/componentes/ui";
import {useConversas} from "@/src/contexto/Conversas";
import {useProcesso, useSessao} from "@/src/contexto/Sessao";
import {abrirConversa, buscarConversa, conversasDoCliente} from "@/src/servicos/conversas";
import {areas, cores, marcaPadrao, marcas} from "@/src/tema";
import {diaEMes, horaCurta} from "@/src/utils/datas";
import {faltam} from "@/src/utils/texto";
import {useDados} from "@/src/utils/useDados";
import {useLargo, useLargura} from "@/src/utils/useLargo";

/** Largura em que ainda sobra espaço para o resumo do processo. */
const COM_PAINEL = 1280;

/** Aberta pelo menu: vai para a conversa mais recente ou para a do primeiro processo. */
function UltimaConversa() {
    const {escritorios, processos} = useSessao();
    const processo = processos.at(0);
    const processoId = processo?.id;
    const clienteId = escritorios.find((e) => e.id === processo?.escritorioId)?.clienteId;
    const {dados, erro, recarregar} = useDados(useCallback(async () => {
        const [ultima] = (await conversasDoCliente()).sort((a, b) => (b.ultima_mensagem_em ?? "").localeCompare(a.ultima_mensagem_em ?? ""));
        if (ultima) return {id: ultima.id};
        return {id: clienteId && processoId ? (await abrirConversa(clienteId, processoId)).id : undefined};
    }, [clienteId, processoId]));
    const id = dados?.id;
    useEffect(() => {
        if (id) router.setParams({id: String(id)});
    }, [id]);
    return <Pagina titulo="Conversa">{dados && !id ? <SemProcessos/> : <Espera erro={erro} recarregar={recarregar}/>}</Pagina>;
}

function PainelDoCliente({processoId, cor}: {processoId: number; cor: string}) {
    const processo = useProcesso(String(processoId))?.processo;
    if (!processo) return null;
    const params = {idProcesso: processo.id};
    return (
        <ScrollView style={estilos.painel}>
            <View style={[estilos.topo, {backgroundColor: areas[processo.area].cor}]}>
                <Texto style={{fontSize: 14}}>{processo.areaNome}</Texto>
                <Texto tipo="subtitulo" style={{fontSize: 21}}>{processo.titulo}</Texto>
                <Texto selectable style={{fontSize: 14}}>{processo.numero}</Texto>
            </View>
            <View style={{padding: 20, gap: 18}}>
                <View><Texto tipo="apoio">Situação</Texto><Texto tipo="forte">{processo.situacao}</Texto></View>
                {processo.compromisso && (
                    <View>
                        <Texto tipo="apoio">{processo.compromisso.titulo}</Texto>
                        <Texto tipo="forte">{diaEMes(processo.compromisso.data)}, às {horaCurta(processo.compromisso.hora)}</Texto>
                    </View>
                )}
                <View>
                    <Texto tipo="apoio">Documentos</Texto>
                    <Texto tipo="forte">{processo.documentosPendentes > 0 ? faltam(processo.documentosPendentes) : "Nada pendente"}</Texto>
                </View>
                <View style={{gap: 10}}>
                    <Botao compacto titulo="Ver processo" variante="contorno" cor={cor} onPress={() => router.push({pathname: "/cliente/andamento/andamento", params})}/>
                    <Botao compacto titulo="Enviar documentos" icone="mail-outline" variante="contorno" cor={cor} onPress={() => router.push({pathname: "/cliente/andamento/documentos", params})}/>
                </View>
            </View>
        </ScrollView>
    );
}

/** Abre pelo `id` da conversa, pelo `processo` ou, sem nenhum dos dois, na mais recente. */
export default function ConversaDoCliente() {
    const {id, processo} = useLocalSearchParams<{id?: string; processo?: string}>();
    const {escritorios, processos} = useSessao();
    const {conversas} = useConversas();
    const largo = useLargo();
    const comPainel = useLargura() >= COM_PAINEL;
    const escritorioId = processos.find((p) => String(p.id) === processo)?.escritorioId;
    const clienteId = escritorios.find((e) => e.id === escritorioId)?.clienteId;
    const buscar = useCallback(() => (id ? buscarConversa(Number(id)) : abrirConversa(clienteId!, Number(processo))), [id, clienteId, processo]);
    if (!id && !processo) return <UltimaConversa/>;
    if (!id && !clienteId) return <NaoEncontrado/>;

    const marcaDe = (escritorio = escritorioId) => {
        const encontrado = escritorios.find((e) => e.id === escritorio);
        return encontrado ? marcas[encontrado.marca] : marcaPadrao;
    };
    // Quem também é da equipe de um escritório não vê aqui as conversas dos clientes dele.
    const minhas = conversas.filter((c) => escritorios.some((e) => e.clienteId === c.cliente_id));
    const aberta = id ? Number(id) : minhas.find((c) => c.processo_id === Number(processo))?.id;
    return (
        <View style={{flex: 1, flexDirection: "row"}}>
            {largo && minhas.length > 1 && <ListaConversas conversas={minhas} souCliente marcaDe={marcaDe} aberta={aberta} abrir={(nova) => router.setParams({id: String(nova), processo: undefined})}/>}
            {/* A chave zera a tela ao trocar de conversa. */}
            <View key={id ?? processo} style={{flex: 1}}>
                <TelaConversa
                    souCliente
                    buscar={buscar}
                    marcaDe={marcaDe}
                    aoVoltarSemHistorico={irParaProcessos}
                    aoLado={largo ? (c) => comPainel && !!c.processo_id && <PainelDoCliente processoId={c.processo_id} cor={marcaDe(c.escritorio_id).cor}/> : undefined}
                />
            </View>
        </View>
    );
}

const estilos = StyleSheet.create({
    painel: {width: 290, flexGrow: 0, flexShrink: 0, backgroundColor: cores.branco, borderLeftWidth: 1, borderLeftColor: cores.linha},
    topo: {paddingHorizontal: 20, paddingVertical: 18, gap: 2},
});
