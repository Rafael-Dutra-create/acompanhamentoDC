import {Ionicons} from "@expo/vector-icons";
import {Href, router, Stack, usePathname} from "expo-router";
import {ReactNode} from "react";
import {Pressable, ScrollView, StyleSheet, Text, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {useConversas} from "@/src/contexto/Conversas";
import {useEquipe} from "@/src/contexto/Equipe";
import {usePrazos} from "@/src/contexto/Prazos";
import {useSessao} from "@/src/contexto/Sessao";
import type {Escritorio} from "@/src/dados/tipos";
import {PAPEIS} from "@/src/servicos/equipe";
import {cores, fontes, marcaPadrao, marcas} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";
import {LogoEscritorio} from "./LogoEscritorio";
import {Icone, Lugar} from "./ui";

interface Item {
    titulo: string;
    icone: Icone;
    rota: Href;
    /** Partes do endereço que deixam o item marcado. */
    telas: string[];
}

const DO_ESCRITORIO: Item[] = [
    {titulo: "Início", icone: "home-outline", rota: "/advogado", telas: ["advogado"]},
    {titulo: "Calendário", icone: "calendar-outline", rota: "/advogado/calendario", telas: ["calendario", "prazo"]},
    {titulo: "Conversas", icone: "chatbox-outline", rota: "/advogado/conversas", telas: ["conversas", "conversa"]},
    {titulo: "Clientes", icone: "people-outline", rota: "/advogado/clientes", telas: ["clientes", "cliente", "processo"]},
    {titulo: "Avisos", icone: "notifications-outline", rota: "/advogado/avisos", telas: ["avisos"]},
    {titulo: "Escritório", icone: "business-outline", rota: "/advogado/escritorio", telas: ["escritorio", "marca", "equipe", "assinatura"]},
];

const DO_CLIENTE: Item[] = [
    {titulo: "Meus processos", icone: "folder-outline", rota: "/cliente/processos", telas: ["processos", "andamento"]},
    {titulo: "Conversa", icone: "chatbox-outline", rota: "/cliente/conversa", telas: ["conversa"]},
    {titulo: "Documentos", icone: "mail-outline", rota: "/cliente/andamento/documentos", telas: ["documentos"]},
    {titulo: "Avisos", icone: "notifications-outline", rota: "/cliente/avisos", telas: ["avisos"]},
    {titulo: "Meu perfil", icone: "person-outline", rota: "/cliente/perfil", telas: ["perfil"]},
];

const DO_SISTEMA: Item[] = [
    {titulo: "Início", icone: "home-outline", rota: "/sistema", telas: ["sistema"]},
    {titulo: "Escritórios", icone: "business-outline", rota: "/sistema/escritorios", telas: ["escritorios", "escritorio"]},
    {titulo: "Contas", icone: "people-outline", rota: "/sistema/contas", telas: ["contas"]},
    {titulo: "Cadastro", icone: "mail-outline", rota: "/sistema/cadastro", telas: ["cadastro"]},
];

/** Telas que ficam sempre abertas embaixo das outras. */
const RAIZES = ["/advogado", "/advogado/calendario", "/advogado/clientes", "/advogado/escritorio", "/cliente/processos", "/sistema", "/sistema/escritorios", "/sistema/contas", "/sistema/cadastro"];

/** A parte do endereço que diz em que tela a pessoa está. */
function telaDe(caminho: string): string {
    const [, area, tela, dentro] = caminho.split("/");
    return dentro === "documentos" && area === "cliente" ? dentro : area === "assinatura" ? area : tela ?? area;
}

function Menu({itens, escritorio, cor, papel, naoLidas, atrasados = 0}: {itens: Item[]; escritorio: Pick<Escritorio, "nome" | "logo">; cor: string; papel: string; naoLidas: number; atrasados?: number}) {
    const {usuario, sair} = useSessao();
    const {avisosNovos} = useConversas();
    const {top, bottom} = useSafeAreaInsets();
    const caminho = usePathname();
    const tela = telaDe(caminho);
    // Volta para a tela que já está aberta em vez de empilhar outra igual.
    const abrir = (rota: Href) => (RAIZES.includes(caminho) ? router.navigate(rota) : router.dismissTo(rota));

    return (
        <View style={[estilos.menu, {backgroundColor: cor, paddingTop: top + 22, paddingBottom: bottom + 16}]}>
            <View style={estilos.logo}><LogoEscritorio escritorio={escritorio}/></View>
            <ScrollView role="navigation" aria-label="Principal" contentContainerStyle={{gap: 4}}>
                {itens.map(({titulo, icone, rota, telas}) => {
                    const atual = telas.includes(tela);
                    const [numero, doQue] = titulo.startsWith("Conversa") ? [naoLidas, "não lidas"]
                        : titulo === "Avisos" ? [avisosNovos, "novos"]
                        : titulo === "Calendário" ? [atrasados, atrasados === 1 ? "prazo atrasado" : "prazos atrasados"] : [0, ""];
                    const corDoItem = atual ? cores.tinta : cores.branco;
                    return (
                        <Pressable
                            key={titulo}
                            accessibilityRole="link"
                            accessibilityLabel={numero > 0 ? `${titulo}, ${numero} ${doQue}` : titulo}
                            aria-current={atual ? "page" : undefined}
                            onPress={() => abrir(rota)}
                            style={({pressed}) => [estilos.item, atual && {backgroundColor: cores.branco}, pressed && {opacity: 0.7}]}
                        >
                            <Ionicons name={icone} size={21} color={corDoItem}/>
                            <Text style={[estilos.itemTexto, {color: corDoItem}]}>{titulo}</Text>
                            {numero > 0 && <Text style={estilos.numero}>{numero > 99 ? "99+" : numero}</Text>}
                        </Pressable>
                    );
                })}
            </ScrollView>
            <View style={estilos.pessoa}>
                <View style={{paddingLeft: 14}}>
                    <Text numberOfLines={1} style={[estilos.itemTexto, {flex: undefined, color: cores.branco}]}>{usuario?.nome}</Text>
                    <Text style={estilos.papel}>{papel}</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel="Sair" onPress={() => void sair()} style={({pressed}) => [estilos.item, pressed && {opacity: 0.7}]}>
                    <Ionicons name="log-out-outline" size={21} color={cores.branco}/>
                    <Text style={[estilos.itemTexto, {color: cores.branco}]}>Sair</Text>
                </Pressable>
            </View>
        </View>
    );
}

/** Menu das telas largas, na cor do escritório. */
export function MenuDoEscritorio() {
    const {escritorio, previa} = useEquipe();
    const {conversas} = useConversas();
    const {atrasados} = usePrazos();
    const naoLidas = conversas.filter((c) => c.escritorio_id === escritorio.id).reduce((soma, c) => soma + c.nao_lidas, 0);
    return <Menu itens={DO_ESCRITORIO} escritorio={{...escritorio, ...previa}} cor={marcas[(previa ?? escritorio).marca].cor} papel={PAPEIS[escritorio.papel].nome} naoLidas={naoLidas} atrasados={atrasados}/>;
}

/** Quem é atendido por mais de um escritório vê a marca do produto. */
export function MenuDoCliente() {
    const {escritorios} = useSessao();
    const {conversas} = useConversas();
    const unico = escritorios.length === 1 ? escritorios[0] : null;
    const naoLidas = conversas.filter((c) => escritorios.some((e) => e.clienteId === c.cliente_id)).reduce((soma, c) => soma + c.nao_lidas, 0);
    return <Menu itens={DO_CLIENTE} escritorio={unico ?? {nome: "Acompanhamento DC", logo: null}} cor={unico ? marcas[unico.marca].cor : marcaPadrao.cor} papel="Cliente" naoLidas={naoLidas}/>;
}

export const MenuDoSistema = () =>
    <Menu itens={DO_SISTEMA} escritorio={{nome: "Acompanhamento DC", logo: null}} cor={marcaPadrao.cor} papel="Administração do sistema" naoLidas={0}/>;

/** Telas de uma área, com o menu ao lado quando a janela é larga. */
export function TelasComMenu({menu}: {menu: ReactNode}) {
    const largo = useLargo();
    return (
        <View style={{flex: 1, flexDirection: "row"}}>
            {largo && menu}
            <View style={{flex: 1}}>
                <Lugar.Provider value={largo ? "menu" : "sozinha"}>
                    <Stack screenOptions={{headerShown: false}}/>
                </Lugar.Provider>
            </View>
        </View>
    );
}

const estilos = StyleSheet.create({
    menu: {width: 240, paddingHorizontal: 14, gap: 22},
    logo: {paddingHorizontal: 14},
    item: {minHeight: 48, borderRadius: 12, paddingHorizontal: 14, flexDirection: "row", alignItems: "center", gap: 12},
    itemTexto: {flex: 1, fontFamily: fontes.semi, fontSize: 16, lineHeight: 22},
    numero: {overflow: "hidden", minWidth: 24, borderRadius: 12, paddingHorizontal: 6, textAlign: "center", backgroundColor: "#F4CB74", fontFamily: fontes.forte, fontSize: 13, lineHeight: 24, color: cores.tinta},
    pessoa: {gap: 6, paddingTop: 12, borderTopWidth: 1, borderTopColor: "rgba(255, 255, 255, 0.35)"},
    papel: {fontFamily: fontes.normal, fontSize: 14, lineHeight: 19, color: cores.branco},
});
