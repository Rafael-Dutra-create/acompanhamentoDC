import {StyleSheet, Text} from "react-native";
import type {Assinatura, Cobranca} from "@/src/servicos/escritorio";
import {areas, cores, fontes} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";

const SITUACOES: Record<Assinatura["situacao"] | "bloqueada", {nome: string; cor: string; clara: string}> = {
    em_teste: {nome: "Em teste", cor: cores.cinza, clara: cores.neutro},
    ativo: {nome: "Ativo", cor: cores.sucesso, clara: areas.familia.cor},
    atrasado: {nome: "Atrasado", cor: cores.erro, clara: "#F9DEDC"},
    cancelado: {nome: "Cancelado", cor: cores.cinza, clara: cores.neutro},
    bloqueada: {nome: "Bloqueado", cor: cores.erro, clara: "#F9DEDC"},
};

export const COBRANCAS: Record<Cobranca["situacao"], string> = {
    pendente: "A pagar", em_analise: "Em análise", paga: "Paga", atrasada: "Atrasada",
    estornada: "Estornada", contestada: "Contestada", removida: "Cancelada",
};
export const TIPOS: Record<Cobranca["tipo"], string> = {mensalidade: "Mensalidade", troca: "Mudança para o", anual: "Plano anual"};
export const FORMAS = {pix: "Pix", boleto: "Boleto", cartao: "Cartão", outro: "Outra forma"};

export function SeloAssinatura({assinatura: a}: {assinatura: Pick<Assinatura, "situacao" | "bloqueada">}) {
    const {nome, cor, clara} = SITUACOES[a.bloqueada ? "bloqueada" : a.situacao];
    const largo = useLargo();
    return <Text style={[estilos.selo, largo ? {backgroundColor: clara, color: cores.tinta} : {backgroundColor: cor}]}>{nome}</Text>;
}

const estilos = StyleSheet.create({
    selo: {overflow: "hidden", borderRadius: 10, paddingHorizontal: 10, paddingVertical: 4, color: cores.branco, fontFamily: fontes.semi, fontSize: 14},
});
