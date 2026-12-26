import {router, useFocusEffect} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useState} from "react";
import {Pressable, RefreshControl, ScrollView, StyleSheet, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {BotaoSair} from "@/src/componentes/BotaoSair";
import {LinhaConversa} from "@/src/componentes/LinhaConversa";
import {Pagina, Secao} from "@/src/componentes/largas";
import {LogoEscritorio} from "@/src/componentes/LogoEscritorio";
import {PastaProcesso, SemProcessos} from "@/src/componentes/PastaProcesso";
import {Sino} from "@/src/componentes/TelaAvisos";
import {Botao, Cartao, Coluna, Iniciais, Texto} from "@/src/componentes/ui";
import {useConversas} from "@/src/contexto/Conversas";
import {useSessao} from "@/src/contexto/Sessao";
import {mensagemDeErro} from "@/src/servicos/api";
import {cores, marcaPadrao, marcas} from "@/src/tema";
import {faltam} from "@/src/utils/texto";
import {useLargo} from "@/src/utils/useLargo";

export default function Processos() {
    const {usuario, escritorios, processos, atualizar, atualizarProcessos} = useSessao();
    useFocusEffect(atualizarProcessos);
    const {conversas} = useConversas();
    const [atualizando, setAtualizando] = useState(false);
    const [erro, setErro] = useState("");
    const {top, bottom} = useSafeAreaInsets();
    const largo = useLargo();
    if (!usuario) return null;

    const puxar = async () => {
        setAtualizando(true);
        setErro("");
        try {
            await atualizar();
        } catch (e) {
            setErro(mensagemDeErro(e));
        }
        setAtualizando(false);
    };

    const unico = escritorios.length === 1 ? escritorios[0] : null;
    const saudacao = `Olá, ${usuario.nome.split(" ")[0]}`;
    const perfil = (cor: string, fundo: string) => (
        <View style={{flexDirection: "row", alignItems: "center", gap: 10}}>
            <Sino rota="/cliente/avisos" cor={cor} fundo={cores.branco}/>
            <Pressable accessibilityRole="button" accessibilityLabel="Meu perfil" onPress={() => router.push("/cliente/perfil")}>
                <Iniciais nome={usuario.nome} fundo={fundo}/>
            </Pressable>
        </View>
    );

    const conteudo = (
        <>
            {!!erro && <Texto accessibilityLiveRegion="polite" style={{color: cores.erro}}>{erro}</Texto>}
        {escritorios.length === 0 && (
            <Cartao style={{gap: 12}}>
                <Texto>Peça ao escritório um convite para o seu e-mail. Com ele, seus processos aparecem aqui.</Texto>
                <Botao titulo="Usar um convite" onPress={() => router.push("/(auth)/register")}/>
            </Cartao>
        )}
        {escritorios.map((escritorio) => {
            const doEscritorio = processos.filter((p) => p.escritorioId === escritorio.id);
            const {cor} = marcas[escritorio.marca];
            return (
                <View key={escritorio.id} style={{gap: 14}}>
                    {!unico && <View style={[estilos.faixaEscritorio, {backgroundColor: cor}]}><LogoEscritorio escritorio={escritorio}/></View>}
                    {conversas.filter((c) => c.cliente_id === escritorio.clienteId && !c.processo_id).map((c) => (
                        <Cartao key={c.id} style={{paddingVertical: 2}}>
                            <LinhaConversa souCliente conversa={c} marca={marcas[escritorio.marca]} onPress={() => router.push({pathname: "/cliente/conversa", params: {id: c.id}})}/>
                        </Cartao>
                    ))}
                    <View style={largo ? estilos.grade : {gap: 14}}>
                        {doEscritorio.map((p) => (
                            <View key={p.id} style={largo && estilos.pasta}>
                                <PastaProcesso
                                    processo={p}
                                    naoLidas={conversas.find((c) => c.processo_id === p.id && c.cliente_id === escritorio.clienteId)?.nao_lidas ?? 0}
                                    onPress={() => router.push({pathname: "/cliente/andamento/andamento", params: {idProcesso: p.id}})}
                                />
                            </View>
                        ))}
                    </View>
                    {doEscritorio.length === 0 && (escritorio.liberado
                        ? <SemProcessos/>
                        : <Cartao><Texto>O acesso deste escritório está fora do ar. Fale com o escritório.</Texto></Cartao>)}
                </View>
            );
        })}
        </>
    );

    if (largo) {
        const falta = processos.reduce((soma, p) => soma + p.documentosPendentes, 0);
        return (
            <Pagina
                titulo={saudacao}
                apoio={unico ? `Seus processos no escritório ${unico.nome}` : escritorios.length > 0 ? `Você é atendido por ${escritorios.length} escritórios` : "Falta ligar sua conta a um escritório"}
            >
                {falta > 0 && (
                    <Secao>
                        <View style={estilos.falta}>
                            <Texto tipo="subtitulo" style={{flex: 1}}>{faltam(falta)}</Texto>
                            <Botao compacto titulo="Ver a lista e enviar" icone="document-outline" cor={unico ? marcas[unico.marca].cor : marcaPadrao.cor} onPress={() => router.push("/cliente/andamento/documentos")}/>
                        </View>
                    </Secao>
                )}
                {conteudo}
            </Pagina>
        );
    }

    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style={unico ? "light" : "dark"}/>
            {unico ? (
                <View style={{backgroundColor: marcas[unico.marca].cor, paddingTop: top}}>
                    <Coluna style={estilos.topo}>
                        <View style={estilos.linhaTopo}>
                            <LogoEscritorio escritorio={unico}/>
                            {perfil(marcas[unico.marca].cor, marcas[unico.marca].suave)}
                        </View>
                        <View style={estilos.linhaTopo}>
                            <Texto tipo="titulo" style={{flex: 1, color: cores.branco}}>{saudacao}</Texto>
                            <BotaoSair cor={cores.branco}/>
                        </View>
                    </Coluna>
                </View>
            ) : (
                <View style={{paddingTop: top}}>
                    <Coluna style={estilos.topo}>
                        <View style={estilos.linhaTopo}>
                            <Texto tipo="titulo" style={{flex: 1}}>{saudacao}</Texto>
                            {perfil(marcaPadrao.cor, cores.neutro)}
                        </View>
                        <View style={estilos.linhaTopo}>
                            <Texto tipo="apoio" style={{flex: 1}}>{escritorios.length > 0 ? `Você é atendido por ${escritorios.length} escritórios` : "Falta ligar sua conta a um escritório"}</Texto>
                            <BotaoSair cor={marcaPadrao.cor}/>
                        </View>
                    </Coluna>
                </View>
            )}
            <ScrollView contentContainerStyle={{paddingBottom: bottom + 24}} refreshControl={<RefreshControl refreshing={atualizando} onRefresh={puxar}/>}>
                <Coluna style={estilos.lista}>
                    {conteudo}
                </Coluna>
            </ScrollView>
        </View>
    );
}

const estilos = StyleSheet.create({
    topo: {paddingHorizontal: 20, paddingTop: 16, paddingBottom: 18, gap: 14},
    linhaTopo: {flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12},
    lista: {paddingHorizontal: 20, paddingTop: 16, gap: 28},
    grade: {flexDirection: "row", flexWrap: "wrap", gap: 20},
    pasta: {width: "31.5%", minWidth: 290, flexGrow: 1, maxWidth: 430},
    falta: {flexDirection: "row", alignItems: "center", gap: 14},
    faixaEscritorio: {borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16},
});
