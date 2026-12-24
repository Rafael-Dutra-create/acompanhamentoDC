import {StyleSheet, Text} from "react-native";
import type {Assinatura} from "@/src/servicos/escritorio";
import {areas, cores, fontes} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";

const SITUACOES: Record<Assinatura["situacao"] | "bloqueada", {nome: string; cor: string; clara: string}> = {
    em_teste: {nome: "Em teste", cor: cores.cinza, clara: cores.neutro},
    ativo: {nome: "Ativo", cor: cores.sucesso, clara: areas.familia.cor},
    atrasado: {nome: "Atrasado", cor: cores.erro, clara: "#F9DEDC"},
    cancelado: {nome: "Cancelado", cor: cores.cinza, clara: cores.neutro},
    bloqueada: {nome: "Bloqueado", cor: cores.erro, clara: "#F9DEDC"},
};

export function SeloAssinatura({assinatura: a}: {assinatura: Assinatura}) {
    const {nome, cor, clara} = SITUACOES[a.bloqueada ? "bloqueada" : a.situacao];
    const largo = useLargo();
    return <Text style={[estilos.selo, largo ? {backgroundColor: clara, color: cores.tinta} : {backgroundColor: cor}]}>{nome}</Text>;
}

const estilos = StyleSheet.create({
    selo: {overflow: "hidden", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, color: cores.branco, fontFamily: fontes.semi, fontSize: 14},
});
