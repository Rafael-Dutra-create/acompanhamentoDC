import {Ionicons} from "@expo/vector-icons";
import {Tabs} from "expo-router";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import type {Icone} from "@/src/componentes/ui";
import {cores, fontes, marcaPadrao} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";

const ABAS: {nome: string; titulo: string; icone: Icone}[] = [
    {nome: "index", titulo: "Início", icone: "home-outline"},
    {nome: "escritorios", titulo: "Escritórios", icone: "business-outline"},
    {nome: "contas", titulo: "Contas", icone: "people-outline"},
    {nome: "cadastro", titulo: "Cadastro", icone: "mail-outline"},
];

export default function AbasDoSistema() {
    const largo = useLargo();
    const {bottom} = useSafeAreaInsets();
    return (
        <Tabs
            screenOptions={{
                headerShown: false,
                tabBarActiveTintColor: marcaPadrao.cor,
                tabBarInactiveTintColor: cores.cinza,
                tabBarLabelStyle: {fontFamily: fontes.semi, fontSize: 13, lineHeight: 18},
                // Em tela larga, o menu lateral faz este papel.
                tabBarStyle: largo ? {display: "none"} : {height: 62 + bottom, paddingTop: 4, paddingBottom: bottom + 4, backgroundColor: cores.branco, borderTopColor: cores.linha},
            }}
        >
            {ABAS.map(({nome, titulo, icone}) => (
                <Tabs.Screen key={nome} name={nome} options={{title: titulo, tabBarIcon: ({color}) => <Ionicons name={icone} size={23} color={color}/>}}/>
            ))}
        </Tabs>
    );
}
