import {router, useFocusEffect} from "expo-router";
import {useCallback, useState} from "react";
import {Pressable, StyleSheet, Text, View} from "react-native";
import {usePrazos} from "@/src/contexto/Prazos";
import {mensagemDeErro} from "@/src/servicos/api";
import {cumprirPrazo, ItemDoCalendario, PrazoDoEscritorio, reabrirPrazo, TipoDeItem} from "@/src/servicos/prazos";
import {areas, cores, fontes} from "@/src/tema";
import {agoraEmSaoPaulo, diasEntre, horaCurta} from "@/src/utils/datas";
import {Erro, Espera, Etiqueta, Linha} from "./equipe";
import {Secao} from "./largas";
import {Botao, Texto} from "./ui";

export const TIPOS: Record<TipoDeItem, {nome: string; varios: string}> = {
    prazo: {nome: "Prazo", varios: "Prazos"},
    audiencia: {nome: "Audiência", varios: "Audiências"},
    reuniao: {nome: "Reunião", varios: "Reuniões"},
    outro: {nome: "Compromisso", varios: "Outros"},
};

export const hojeEmSaoPaulo = () => agoraEmSaoPaulo().slice(0, 10);

/** Cada tipo tem cor e forma próprias, para não depender só da cor. */
export function Marcador({tipo, cor, tamanho = 10}: {tipo: TipoDeItem; cor: string; tamanho?: number}) {
    const cheio = tipo === "prazo" || tipo === "audiencia";
    return (
        <View style={{
            width: tamanho, height: tamanho, borderRadius: tipo === "prazo" || tipo === "reuniao" ? tamanho / 2 : 2,
            backgroundColor: cheio ? (tipo === "prazo" ? cor : cores.tinta) : cores.branco,
            borderWidth: cheio ? 0 : 2.5, borderColor: cores.tinta,
        }}/>
    );
}

/** "Vence amanhã", "Venceu há 2 dias". */
export function vencimento({data, hora, atrasado}: Pick<PrazoDoEscritorio, "data" | "hora" | "atrasado">): string {
    const dias = diasEntre(hojeEmSaoPaulo(), data);
    const as = hora ? `, às ${horaCurta(hora)}` : "";
    if (atrasado) return dias === 0 ? `Venceu hoje${as}` : dias === -1 ? "Venceu ontem" : `Venceu há ${-dias} dias`;
    return dias === 0 ? `Vence hoje${as}` : dias === 1 ? `Vence amanhã${as}` : `Vence em ${data.slice(8)}/${data.slice(5, 7)}`;
}

const abrirProcesso = (id: number) => router.push({pathname: "/advogado/processo/[id]", params: {id}});

/** Um prazo ou compromisso, com o que dá para fazer nele. */
export function ItemMarcado({item, cor, aoMudar}: {item: ItemDoCalendario; cor: string; aoMudar: () => Promise<void>}) {
    const [ocupado, setOcupado] = useState(false);
    const [aviso, setAviso] = useState("");
    const {tipo, titulo, hora, atrasado, cumprido_em: cumprido} = item;
    const quando = hora ? `${TIPOS[tipo].nome}, ${tipo === "prazo" ? "até" : "às"} ${horaCurta(hora)}` : TIPOS[tipo].nome;
    const fazer = async (acao: (id: number) => Promise<void>) => {
        setAviso("");
        setOcupado(true);
        try {
            await acao(item.id);
            await aoMudar();
        } catch (e) {
            setAviso(mensagemDeErro(e));
        }
        setOcupado(false);
    };
    return (
        <View style={estilos.item}>
            <Pressable accessibilityRole="button" accessibilityHint="Abre o processo" onPress={() => abrirProcesso(item.processo_id)} style={({pressed}) => pressed && {opacity: 0.7}}>
                <View style={estilos.tipo}>
                    <Marcador tipo={tipo} cor={cor}/>
                    <Text style={estilos.quando}>{quando}</Text>
                    {atrasado && <Text style={[estilos.quando, {color: cores.erro}]}>{vencimento(item)}</Text>}
                </View>
                <Texto tipo="subtitulo" accessibilityRole="text" style={!!cumprido && {textDecorationLine: "line-through"}}>{titulo}</Texto>
                <Texto>{[item.clientes.join(", "), item.processo].filter(Boolean).join(", ")}</Texto>
                <Texto tipo="apoio">{item.responsavel}</Texto>
            </Pressable>
            {tipo === "prazo" && (
                <View style={estilos.acoes}>
                    {cumprido ? (
                        <>
                            <Etiqueta fundo={areas.familia.cor}>Cumprido</Etiqueta>
                            <Botao compacto titulo="Desfazer" rotulo={`Desfazer: ${titulo}`} variante="contorno" cor={cor} disabled={ocupado} onPress={() => void fazer(reabrirPrazo)}/>
                        </>
                    ) : (
                        <>
                            <Botao compacto titulo="Marcar cumprido" rotulo={`Marcar cumprido: ${titulo}`} cor={cor} disabled={ocupado} onPress={() => void fazer(cumprirPrazo)}/>
                            <Botao compacto titulo="Editar" rotulo={`Editar: ${titulo}`} variante="contorno" cor={cor} disabled={ocupado} onPress={() => router.push({pathname: "/advogado/prazo", params: {processo: item.processo_id, id: item.id}})}/>
                        </>
                    )}
                </View>
            )}
            <Erro>{aviso}</Erro>
        </View>
    );
}

const QUANTOS = 5;
const DIAS = 7;

/** No Início: os atrasados e os que vencem nos próximos dias. */
export function PrazosDoInicio({cor}: {cor: string}) {
    const {abertos, eu, comecaNosMeus, erro, atualizar} = usePrazos();
    useFocusEffect(useCallback(() => {
        void atualizar();
    }, [atualizar]));
    if (erro && !abertos) return <Espera erro={`Não deu para ver os prazos. ${erro}`} recarregar={atualizar}/>;
    const hoje = hojeEmSaoPaulo();
    const perto = (abertos ?? []).filter((p) => (!comecaNosMeus || p.responsavel_id === eu?.id) && (p.atrasado || diasEntre(hoje, p.data) <= DIAS));
    if (perto.length === 0) return null;
    return (
        <Secao titulo="Prazos" style={{gap: 0}} acao={(
            <Pressable accessibilityRole="link" onPress={() => router.navigate("/advogado/calendario")} style={estilos.ver}><Text style={[estilos.verTexto, {color: cor}]}>Ver calendário</Text></Pressable>
        )}>
            {perto.slice(0, QUANTOS).map((p) => (
                <View key={p.id} style={estilos.borda}>
                    <Linha
                        titulo={p.titulo}
                        apoio={p.clientes.join(", ") || p.processo}
                        fim={<Text style={[estilos.selo, p.atrasado ? {backgroundColor: cores.erro, color: cores.branco} : {backgroundColor: p.data === hoje ? areas.trabalhista.cor : cores.neutro}]}>{vencimento(p)}</Text>}
                        onPress={() => abrirProcesso(p.processo_id)}
                    />
                </View>
            ))}
            {perto.length > QUANTOS && <Texto tipo="apoio">E mais {perto.length - QUANTOS} no calendário.</Texto>}
        </Secao>
    );
}

const estilos = StyleSheet.create({
    item: {gap: 10, paddingVertical: 14, borderTopWidth: 1, borderTopColor: cores.linha},
    tipo: {flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8, marginBottom: 3},
    quando: {fontFamily: fontes.semi, fontSize: 14, lineHeight: 20, color: cores.tinta},
    acoes: {flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 8},
    borda: {borderTopWidth: 1, borderTopColor: cores.linha},
    ver: {minHeight: 44, justifyContent: "center"},
    verTexto: {fontFamily: fontes.semi, fontSize: 16},
    selo: {overflow: "hidden", maxWidth: "50%", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 3, fontFamily: fontes.semi, fontSize: 14, lineHeight: 20, color: cores.tinta},
});
