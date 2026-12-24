import {Ionicons} from "@expo/vector-icons";
import {Redirect} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {Pressable, ScrollView, StyleSheet, Text, View} from "react-native";
import {Erro, irParaInicio} from "@/src/componentes/equipe";
import {LogoEscritorio} from "@/src/componentes/LogoEscritorio";
import {Botao, Cabecalho, Coluna, Rodape, Texto, voltar} from "@/src/componentes/ui";
import {useMarca} from "@/src/componentes/useMarca";
import {useEquipe} from "@/src/contexto/Equipe";
import {areas, cores, fontes, MarcaId, marcas} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";

function Estreito() {
    const {escritorio} = useEquipe();
    const {marca: escolhida, logo, ocupado, erro, mudou, escolherCor, escolherLogo, tirarLogo, salvar} = useMarca();
    const {cor} = marcas[escolhida];

    const previa = (
        <>
            <View style={estilos.previa}>
                <View style={[estilos.previaTopo, {backgroundColor: cor}]}>
                    <LogoEscritorio escritorio={{nome: escritorio.nome, logo}}/>
                    <Text style={estilos.previaTitulo}>Olá, João</Text>
                </View>
                <View style={{padding: 16, gap: 10}}>
                    <View style={[estilos.previaPasta, {backgroundColor: areas.trabalhista.cor}]}><Texto tipo="forte">Reclamação trabalhista</Texto></View>
                    <View style={[estilos.previaBotao, {backgroundColor: cor}]}><Text style={estilos.previaBotaoTexto}>Ver andamentos</Text></View>
                </View>
            </View>
            <Texto tipo="apoio">É assim que o cliente vê.</Texto>
        </>
    );
    const escolha = (
        <>
            <View>
                <Texto tipo="subtitulo">Logo</Texto>
                <Texto tipo="apoio">{logo ? "PNG com fundo transparente, até 2 MB." : "Sem logo, aparece o nome em branco. Envie um PNG com fundo transparente, até 2 MB."}</Texto>
            </View>
            <View style={estilos.botoesLogo}>
                <Botao titulo={logo ? "Trocar logo" : "Enviar PNG"} icone="image-outline" variante="contorno" compacto cor={cor} disabled={ocupado} onPress={() => void escolherLogo()}/>
                {!!logo && <Botao titulo="Tirar logo" variante="contorno" compacto cor={cor} disabled={ocupado} onPress={tirarLogo}/>}
            </View>
            <Texto tipo="subtitulo">Cor principal</Texto>
            <View accessibilityRole="radiogroup" accessibilityLabel="Cor principal" style={estilos.cores}>
                {(Object.keys(marcas) as MarcaId[]).map((id) => (
                    <Pressable
                        key={id}
                        accessibilityRole="radio"
                        accessibilityLabel={marcas[id].nome}
                        accessibilityState={{checked: id === escolhida}}
                        aria-checked={id === escolhida}
                        onPress={() => escolherCor(id)}
                        style={estilos.opcao}
                    >
                        <View style={[estilos.amostra, {backgroundColor: marcas[id].cor}]}>
                            {id === escolhida && <Ionicons name="checkmark" size={26} color={cores.branco}/>}
                        </View>
                        <Text style={[estilos.nome, id === escolhida && {fontFamily: fontes.forte}]}>{marcas[id].nome}</Text>
                    </Pressable>
                ))}
            </View>
        </>
    );
    const botao = <Botao titulo={ocupado ? "Salvando…" : "Salvar marca"} cor={cor} disabled={ocupado || !mudou} onPress={() => void salvar().then((salvou) => salvou && voltar(irParaInicio))}/>;

    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style="dark"/>
            <Cabecalho titulo="Marca do escritório" aoVoltarSemHistorico={irParaInicio}/>
            <ScrollView style={{flex: 1}}>
                <Coluna style={estilos.conteudo}>
                    {previa}
                    {escolha}
                </Coluna>
            </ScrollView>
            <Rodape>
                <Erro>{erro}</Erro>
                {botao}
            </Rodape>
        </View>
    );
}

export default function Marca() {
    const {escritorio} = useEquipe();
    const largo = useLargo();
    if (escritorio.papel !== "admin") return <Redirect href="/advogado"/>;
    return largo ? <Redirect href="/advogado/escritorio"/> : <Estreito/>;
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 4, paddingBottom: 24, gap: 14},
    previa: {borderRadius: 20, overflow: "hidden", backgroundColor: cores.branco},
    previaTopo: {padding: 16, gap: 12},
    previaTitulo: {fontFamily: fontes.titulo, fontSize: 24, lineHeight: 28, color: cores.branco},
    previaPasta: {borderRadius: 12, borderTopLeftRadius: 4, paddingHorizontal: 14, paddingVertical: 10},
    previaBotao: {borderRadius: 12, padding: 12, alignItems: "center"},
    previaBotaoTexto: {fontFamily: fontes.semi, fontSize: 16, color: cores.branco},
    botoesLogo: {flexDirection: "row", flexWrap: "wrap", gap: 10},
    cores: {flexDirection: "row", flexWrap: "wrap", rowGap: 12, marginHorizontal: -4},
    opcao: {width: "25%", paddingHorizontal: 4, gap: 5, alignItems: "center"},
    amostra: {width: "100%", height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center"},
    nome: {fontFamily: fontes.media, fontSize: 14, color: cores.tinta},
});
