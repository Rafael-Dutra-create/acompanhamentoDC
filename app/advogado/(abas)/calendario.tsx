import {router, useFocusEffect} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useCallback, useState} from "react";
import {Pressable, ScrollView, StyleSheet, Text, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {Erro, Espera} from "@/src/componentes/equipe";
import {Colunas, Faixa, Pagina, Secao} from "@/src/componentes/largas";
import {Mes} from "@/src/componentes/Mes";
import {hojeEmSaoPaulo, ItemMarcado, Marcador, TIPOS} from "@/src/componentes/prazos";
import {Seletor} from "@/src/componentes/Seletor";
import {Botao, Coluna, Texto} from "@/src/componentes/ui";
import {useEquipe} from "@/src/contexto/Equipe";
import {usePrazos} from "@/src/contexto/Prazos";
import {buscarCalendario, ItemDoCalendario, TipoDeItem} from "@/src/servicos/prazos";
import {cores, fontes, marcas} from "@/src/tema";
import {diaDaSemana, diaEMes, diasDoMes} from "@/src/utils/datas";
import {useDados} from "@/src/utils/useDados";
import {useLargo} from "@/src/utils/useLargo";

const TODOS = 0;
const QUANTOS_ATRASADOS = 3;

function Tipos({tipos, escondidos, mudar, cor}: {tipos: TipoDeItem[]; escondidos: TipoDeItem[]; mudar: (tipos: TipoDeItem[]) => void; cor: string}) {
    return (
        <View role="group" aria-label="O que mostrar" style={estilos.tipos}>
            {tipos.map((t) => {
                const mostra = !escondidos.includes(t);
                return (
                    <Pressable key={t} accessibilityRole="button" aria-pressed={mostra} onPress={() => mudar(mostra ? [...escondidos, t] : escondidos.filter((x) => x !== t))}
                               style={[estilos.tipo, mostra && {borderColor: cores.tinta, backgroundColor: cores.branco}]}>
                        <Marcador tipo={t} cor={cor}/>
                        <Text style={[estilos.tipoTexto, !mostra && {color: cores.cinza}]}>{TIPOS[t].varios}</Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

function Calendario() {
    const {escritorio} = useEquipe();
    const {cor} = marcas[escritorio.marca];
    const {abertos, membros, eu, comecaNosMeus, erro: erroPrazos, atualizar} = usePrazos();
    const largo = useLargo();
    const {top} = useSafeAreaInsets();
    const [dia, setDia] = useState(hojeEmSaoPaulo);
    const [deQuem, setDeQuem] = useState<"meus" | "todos">(comecaNosMeus ? "meus" : "todos");
    const [membro, setMembro] = useState(TODOS);
    const [escondidos, setEscondidos] = useState<TipoDeItem[]>([]);
    const [verTodos, setVerTodos] = useState(false);
    const mes = dia.slice(0, 7);

    const {dados, erro, recarregar} = useDados(useCallback(async () => {
        const {dias} = diasDoMes(mes);
        return {mes, itens: await buscarCalendario(escritorio.id, dias[0], dias[dias.length - 1])};
    }, [escritorio.id, mes]));
    useFocusEffect(useCallback(() => {
        void atualizar();
    }, [atualizar]));
    const aoMudar = async () => {
        await Promise.all([recarregar(), atualizar()]);
    };

    const responsavel = deQuem === "meus" ? eu?.id : membro || undefined;
    const passa = (x: {tipo: TipoDeItem; responsavel_id: number}) =>
        !escondidos.includes(x.tipo) && (deQuem === "todos" && !responsavel ? true : x.responsavel_id === responsavel);
    const chegou = dados?.mes === mes;
    const doMes = chegou ? dados.itens : [];
    const itens = doMes.filter(passa);
    const doDia = itens.filter((x) => x.data === dia);
    const atrasados: ItemDoCalendario[] = (abertos ?? []).filter((p) => p.atrasado).map((p) => ({...p, tipo: "prazo" as const})).filter(passa);
    const naLista = verTodos ? atrasados : atrasados.slice(0, QUANTOS_ATRASADOS);
    const resto = atrasados.length - naLista.length;
    const tipos: TipoDeItem[] = ["prazo", "audiencia", "reuniao", ...(doMes.some((x) => x.tipo === "outro") || escondidos.includes("outro") ? ["outro" as const] : [])];

    // O primeiro dia do mês escolhido, ou hoje quando a pessoa volta para o mês atual.
    const mudarMes = (novo: string) => {
        const hoje = hojeEmSaoPaulo();
        setDia(hoje.startsWith(novo) ? hoje : `${novo}-01`);
    };
    // Só um dia futuro já vai preenchido: hoje é o dia aberto por padrão, e seria fácil salvar sem perceber.
    const novo = <Botao compacto titulo="Novo prazo" icone="add" cor={cor} onPress={() => router.push({pathname: "/advogado/prazo", params: dia > hojeEmSaoPaulo() ? {dia} : {}})}/>;
    const faixa = (
        <Faixa rotulo="De quem são os processos" opcoes={[["meus", "Meus processos"], ["todos", "Todo o escritório"]]} valor={deQuem} mudar={setDeQuem} style={largo && {width: 310}}/>
    );
    const pessoas = deQuem === "todos" && membros.length > 1 && (
        <Seletor rotulo="Responsável" opcoes={[{id: TODOS, nome: "Todos os responsáveis"}, ...membros]} valor={membro} mudar={setMembro} style={largo && {width: 240}}/>
    );
    const filtroTipos = <Tipos tipos={tipos} escondidos={escondidos} mudar={setEscondidos} cor={cor}/>;
    const vencidos = atrasados.length > 0 && (
        <Secao style={estilos.atrasados}>
            <Texto tipo="subtitulo" style={{color: cores.erro, paddingBottom: 12}}>{atrasados.length === 1 ? "1 prazo atrasado" : `${atrasados.length} prazos atrasados`}</Texto>
            {naLista.map((p) => <ItemMarcado key={p.id} item={p} cor={cor} aoMudar={aoMudar}/>)}
            {(resto > 0 || verTodos) && atrasados.length > QUANTOS_ATRASADOS && (
                <Botao compacto titulo={verTodos ? "Ver menos" : resto === 1 ? "Ver mais 1" : `Ver mais ${resto}`} variante="contorno" cor={cor} style={{marginBottom: 14}} onPress={() => setVerTodos(!verTodos)}/>
            )}
        </Secao>
    );
    const calendario = <Mes mes={mes} dia={dia} itens={itens} cor={cor} largo={largo} mudarMes={mudarMes} escolher={setDia}/>;
    const lista = (
        <Secao style={{gap: 0, paddingBottom: 4}}>
            <Texto tipo="subtitulo" style={{paddingBottom: 12}}>{diaDaSemana(dia)}, {diaEMes(dia)}</Texto>
            {doDia.map((x) => <ItemMarcado key={x.tipo + x.id} item={x} cor={cor} aoMudar={aoMudar}/>)}
            {doDia.length === 0 && (erro ? <Espera erro={erro} recarregar={aoMudar}/>
                : <Texto style={estilos.vazio}>{chegou ? "Nada marcado neste dia." : "Carregando…"}</Texto>)}
        </Secao>
    );
    const falha = <Erro>{erroPrazos && `Os prazos atrasados podem estar desatualizados. ${erroPrazos}`}</Erro>;

    if (largo) {
        return (
            <Pagina titulo="Calendário" apoio="Prazos, audiências e reuniões dos processos" acoes={novo}>
                <View style={estilos.filtros}>{faixa}{pessoas}<View style={{flex: 1}}/>{filtroTipos}</View>
                {falha}
                <Colunas larguraDoLado={320} lado={<>{vencidos}{lista}</>}>{calendario}</Colunas>
            </Pagina>
        );
    }
    return (
        <ScrollView style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style="dark"/>
            <Coluna style={[estilos.conteudo, {paddingTop: top + 14}]}>
                <View style={estilos.topo}><Texto tipo="titulo" style={{flex: 1}}>Calendário</Texto>{novo}</View>
                {faixa}
                {pessoas}
                {filtroTipos}
                {falha}
                {vencidos}
                {calendario}
                {lista}
            </Coluna>
        </ScrollView>
    );
}

/** Trocar de escritório recomeça a tela, com os filtros daquele papel. */
export default function CalendarioDoEscritorio() {
    return <Calendario key={useEquipe().escritorio.id}/>;
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 16, paddingBottom: 24, gap: 12},
    topo: {flexDirection: "row", alignItems: "center", gap: 10, paddingLeft: 4},
    filtros: {flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12, zIndex: 1},
    tipos: {flexDirection: "row", flexWrap: "wrap", gap: 8},
    tipo: {flexGrow: 1, minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, paddingHorizontal: 10, borderWidth: 2, borderColor: "#C9C3CE", borderRadius: 12},
    tipoTexto: {fontFamily: fontes.semi, fontSize: 15, color: cores.tinta},
    atrasados: {gap: 0, paddingBottom: 4, borderWidth: 2, borderColor: cores.erro},
    vazio: {paddingVertical: 14, borderTopWidth: 1, borderTopColor: cores.linha, color: cores.cinza},
});
