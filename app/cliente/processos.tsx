import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {Pressable, ScrollView, StyleSheet, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {LogoEscritorio} from "@/src/componentes/LogoEscritorio";
import {PastaProcesso, SemProcessos} from "@/src/componentes/PastaProcesso";
import {Coluna, Iniciais, Texto} from "@/src/componentes/ui";
import {useSessao} from "@/src/contexto/Sessao";
import type {Processo} from "@/src/dados/tipos";
import {cores, marcas} from "@/src/tema";
import {diaEMes} from "@/src/utils/datas";

/** Atalho para o processo que ainda espera documentos do cliente. */
function AvisoDocumentos({processo, cor}: {processo: Processo; cor: string}) {
    const quantos = processo.documentos.filter((d) => d.situacao === "falta").length;
    return (
        <Pressable
            accessibilityRole="button"
            onPress={() => router.push({pathname: "/cliente/andamento/documentos", params: {idProcesso: processo.id}})}
            style={({pressed}) => [estilos.aviso, {opacity: pressed ? 0.8 : 1}]}
        >
            <View style={[estilos.avisoIcone, {backgroundColor: cor}]}>
                <Ionicons name="mail-outline" size={24} color={cores.branco}/>
            </View>
            <View style={{flex: 1}}>
                <Texto tipo="forte" style={{fontSize: 17}}>{quantos === 1 ? "Falta 1 documento" : `Faltam ${quantos} documentos`}</Texto>
                <Texto style={{fontSize: 14, lineHeight: 20}}>
                    {processo.prazoDocumentos ? `Envie por e-mail até ${diaEMes(processo.prazoDocumentos)}` : "Envie por e-mail"}
                </Texto>
            </View>
            <Ionicons name="chevron-forward" size={20} color={cores.tinta}/>
        </Pressable>
    );
}

export default function Processos() {
    const {cliente, escritorios, processos, mensagens} = useSessao();
    const {top, bottom} = useSafeAreaInsets();
    if (!cliente) return null;

    const unico = escritorios.length === 1 ? escritorios[0] : null;
    const saudacao = `Olá, ${cliente.nome.split(" ")[0]}`;
    const perfil = (fundo: string) => (
        <Pressable accessibilityRole="button" accessibilityLabel="Meu perfil" onPress={() => router.push("/cliente/perfil")}>
            <Iniciais nome={cliente.nome} fundo={fundo}/>
        </Pressable>
    );

    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style={unico ? "light" : "dark"}/>
            {unico ? (
                <View style={{backgroundColor: marcas[unico.marca].cor, paddingTop: top}}>
                    <Coluna style={estilos.topo}>
                        <View style={estilos.linhaTopo}>
                            <LogoEscritorio escritorio={unico}/>
                            {perfil(marcas[unico.marca].suave)}
                        </View>
                        <Texto tipo="titulo" style={{color: cores.branco}}>{saudacao}</Texto>
                    </Coluna>
                </View>
            ) : (
                <View style={{paddingTop: top}}>
                    <Coluna style={[estilos.topo, estilos.linhaTopo]}>
                        <View style={{flex: 1}}>
                            <Texto tipo="titulo">{saudacao}</Texto>
                            <Texto tipo="apoio">Você é atendido por {escritorios.length} escritórios</Texto>
                        </View>
                        {perfil(cores.neutro)}
                    </Coluna>
                </View>
            )}
            <ScrollView contentContainerStyle={{paddingBottom: bottom + 24}}>
                <Coluna style={estilos.lista}>
                    {escritorios.map((escritorio) => {
                        const doEscritorio = processos.filter((p) => p.escritorioId === escritorio.id);
                        const {cor} = marcas[escritorio.marca];
                        return (
                            <View key={escritorio.id} style={{gap: 14}}>
                                {!unico && <View style={[estilos.faixaEscritorio, {backgroundColor: cor}]}><LogoEscritorio escritorio={escritorio}/></View>}
                                {doEscritorio.filter((p) => p.documentos.some((d) => d.situacao === "falta")).map((p) => (
                                    <AvisoDocumentos key={p.id} processo={p} cor={cor}/>
                                ))}
                                {doEscritorio.map((p) => (
                                    <PastaProcesso
                                        key={p.id}
                                        processo={p}
                                        naoLidas={mensagens.filter((m) => m.processoId === p.id && m.autor === "escritorio" && !m.lida).length}
                                        onPress={() => router.push({pathname: "/cliente/andamento/andamento", params: {idProcesso: p.id}})}
                                    />
                                ))}
                                {doEscritorio.length === 0 && <SemProcessos/>}
                            </View>
                        );
                    })}
                </Coluna>
            </ScrollView>
        </View>
    );
}

const estilos = StyleSheet.create({
    topo: {paddingHorizontal: 20, paddingTop: 16, paddingBottom: 18, gap: 14},
    linhaTopo: {flexDirection: "row", alignItems: "center", justifyContent: "space-between"},
    lista: {paddingHorizontal: 20, paddingTop: 16, gap: 28},
    aviso: {backgroundColor: cores.branco, borderRadius: 16, paddingVertical: 14, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 14},
    avisoIcone: {width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center"},
    faixaEscritorio: {borderRadius: 14, paddingVertical: 12, paddingHorizontal: 16},
});
