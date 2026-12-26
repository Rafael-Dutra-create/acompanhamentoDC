import {Ionicons} from "@expo/vector-icons";
import {Tabs} from "expo-router";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import type {Icone} from "@/src/componentes/ui";
import {useConversas} from "@/src/contexto/Conversas";
import {useEquipe} from "@/src/contexto/Equipe";
import {usePrazos} from "@/src/contexto/Prazos";
import {cores, fontes, marcas} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";

const ABAS: {nome: string; titulo: string; icone: Icone}[] = [
    {nome: "index", titulo: "Início", icone: "home-outline"},
    {nome: "calendario", titulo: "Calendário", icone: "calendar-outline"},
    {nome: "clientes", titulo: "Clientes", icone: "people-outline"},
    {nome: "escritorio", titulo: "Escritório", icone: "business-outline"},
];

export default function AbasLayout() {
    const {escritorio} = useEquipe();
    const {conversas} = useConversas();
    const naoLidas = conversas.filter((c) => c.escritorio_id === escritorio.id).reduce((soma, c) => soma + c.nao_lidas, 0);
    const {atrasados} = usePrazos();
    const numeros: Record<string, number> = {index: naoLidas, calendario: atrasados};
    const largo = useLargo();
    const {bottom} = useSafeAreaInsets();
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: marcas[escritorio.marca].cor,
                tabBarInactiveTintColor: cores.cinza,
                tabBarLabelStyle: {fontFamily: fontes.semi, fontSize: 13, lineHeight: 18},
                // Em tela larga, o menu lateral faz este papel.
                tabBarStyle: largo ? {display: "none"} : {height: 62 + bottom, paddingTop: 4, paddingBottom: bottom + 4, backgroundColor: cores.branco, borderTopColor: cores.linha},
            }}
        >
            {ABAS.map(({nome, titulo, icone}) => (
                <Tabs.Screen key={nome} name={nome} options={{
                    title: titulo,
                    tabBarBadge: numeros[nome] || undefined,
                    tabBarBadgeStyle: {backgroundColor: marcas[escritorio.marca].cor, fontFamily: fontes.forte},
                    tabBarIcon: ({color}) => <Ionicons name={icone} size={23} color={color}/>,
                }}/>
            ))}
        </Tabs>
    );
}
