import {Pressable, StyleSheet, Text, View} from "react-native";
import type {ItemDoCalendario} from "@/src/servicos/prazos";
import {cores, fontes} from "@/src/tema";
import {diaEMes, diasDoMes, mesEAno, somarMeses} from "@/src/utils/datas";
import {hojeEmSaoPaulo, Marcador, TIPOS} from "./prazos";
import {BotaoIcone, Texto} from "./ui";

const SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const CABEM = 2;

/** O mês inteiro. Largo, mostra os nomes em cada dia; no celular, só os marcadores. */
export function Mes({mes, dia, itens, cor, largo, mudarMes, escolher}: {
    mes: string; dia: string; itens: ItemDoCalendario[]; cor: string; largo: boolean; mudarMes: (mes: string) => void; escolher: (dia: string) => void;
}) {
    const hoje = hojeEmSaoPaulo();
    const {vazios, dias} = diasDoMes(mes);
    const casas = [...Array<null>(vazios).fill(null), ...dias];
    while (casas.length % 7) casas.push(null);
    const semanas = Array.from({length: casas.length / 7}, (_, i) => casas.slice(i * 7, i * 7 + 7));

    return (
        <View role="group" aria-label="Mês" style={[estilos.cartao, largo && {padding: 14, borderRadius: 16}]}>
            <View style={estilos.topo}>
                <Texto tipo="subtitulo" accessibilityLiveRegion="polite" style={{flex: 1, fontSize: 21, lineHeight: 26}}>{mesEAno(mes)}</Texto>
                <Pressable accessibilityRole="button" onPress={() => escolher(hoje)} style={estilos.hoje}><Text style={[estilos.hojeTexto, {color: cor}]}>Hoje</Text></Pressable>
                <BotaoIcone icone="chevron-back" rotulo="Mês anterior" onPress={() => mudarMes(somarMeses(mes, -1))}/>
                <BotaoIcone icone="chevron-forward" rotulo="Próximo mês" onPress={() => mudarMes(somarMeses(mes, 1))}/>
            </View>
            <View style={{flexDirection: "row"}}>{SEMANA.map((n) => <Text key={n} style={estilos.semana}>{n}</Text>)}</View>
            {semanas.map((semana, i) => (
                <View key={i} style={{flexDirection: "row"}}>
                    {semana.map((data, j) => {
                        if (!data) return <View key={j} style={[estilos.casa, largo && estilos.casaLarga]}/>;
                        const doDia = itens.filter((x) => x.data === data);
                        const atrasado = doDia.some((x) => x.atrasado);
                        const eHoje = data === hoje;
                        const escolhido = data === dia;
                        const resumo = doDia.map((x) => `${TIPOS[x.tipo].nome}: ${x.titulo}${x.atrasado ? ", atrasado" : x.cumprido_em ? ", cumprido" : ""}`).join("; ");
                        return (
                            <Pressable
                                key={j}
                                accessibilityRole="button"
                                accessibilityLabel={`${diaEMes(data)}${eHoje ? ", hoje" : ""}. ${resumo || "Nada marcado"}`}
                                aria-pressed={escolhido}
                                onPress={() => escolher(data)}
                                style={({pressed}) => [estilos.casa, largo ? estilos.casaLarga : atrasado && {backgroundColor: "#FBE3E1"}, escolhido && {borderColor: cor, borderTopColor: cor}, pressed && {opacity: 0.7}]}
                            >
                                <View style={[estilos.numero, eHoje && {backgroundColor: cor}]}>
                                    <Text style={[estilos.numeroTexto, doDia.length > 0 && {fontFamily: fontes.forte}, atrasado && {color: cores.erro}, eHoje && {fontFamily: fontes.forte, color: cores.branco}]}>{Number(data.slice(8))}</Text>
                                </View>
                                {largo ? (
                                    <>
                                        {doDia.slice(0, CABEM).map((x) => (
                                            <View key={x.tipo + x.id} style={[estilos.item, x.atrasado && {backgroundColor: cores.erro}]}>
                                                <Marcador tipo={x.tipo} cor={x.atrasado ? cores.branco : cor} tamanho={8}/>
                                                <Text numberOfLines={2} style={[estilos.itemTexto, x.atrasado && {color: cores.branco}, !!x.cumprido_em && estilos.cumprido]}>{x.titulo}</Text>
                                            </View>
                                        ))}
                                        {doDia.length > CABEM && <Text style={estilos.mais}>mais {doDia.length - CABEM}</Text>}
                                    </>
                                ) : (
                                    <View style={estilos.marcadores}>{doDia.slice(0, 3).map((x) => <Marcador key={x.tipo + x.id} tipo={x.tipo} cor={x.atrasado ? cores.erro : cor} tamanho={8}/>)}</View>
                                )}
                            </Pressable>
                        );
                    })}
                </View>
            ))}
        </View>
    );
}

const estilos = StyleSheet.create({
    cartao: {backgroundColor: cores.branco, borderRadius: 14, paddingHorizontal: 8, paddingTop: 6, paddingBottom: 10},
    topo: {flexDirection: "row", alignItems: "center", paddingLeft: 8},
    hoje: {minHeight: 44, paddingHorizontal: 12, justifyContent: "center"},
    hojeTexto: {fontFamily: fontes.semi, fontSize: 15},
    semana: {flex: 1, textAlign: "center", paddingVertical: 6, fontFamily: fontes.semi, fontSize: 13, color: cores.cinza},
    casa: {flex: 1, minWidth: 0, minHeight: 50, paddingTop: 2, gap: 3, alignItems: "center", borderWidth: 2, borderColor: "transparent", borderRadius: 12},
    casaLarga: {minHeight: 108, padding: 2, gap: 4, alignItems: "stretch", borderRadius: 0, borderTopColor: cores.linha},
    numero: {width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center"},
    numeroTexto: {fontFamily: fontes.media, fontSize: 16, lineHeight: 20, color: cores.tinta},
    marcadores: {flexDirection: "row", gap: 3, height: 8},
    item: {flexDirection: "row", alignItems: "center", gap: 5, minHeight: 24, borderRadius: 6, paddingHorizontal: 4, paddingVertical: 3, backgroundColor: cores.fundo},
    itemTexto: {flex: 1, minWidth: 0, fontFamily: fontes.media, fontSize: 13, lineHeight: 16, color: cores.tinta},
    cumprido: {textDecorationLine: "line-through", color: cores.cinza},
    mais: {paddingLeft: 5, fontFamily: fontes.media, fontSize: 13, color: cores.cinza},
});
