import {Ionicons} from "@expo/vector-icons";
import {useLocalSearchParams} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useState} from "react";
import {Pressable, ScrollView, StyleSheet, View} from "react-native";
import {irParaProcessos, NaoEncontrado} from "@/src/componentes/NaoEncontrado";
import {Botao, Cabecalho, Coluna, Rodape, Texto} from "@/src/componentes/ui";
import {useProcesso, useSessao} from "@/src/contexto/Sessao";
import {abrirEmail, montarEmail} from "@/src/servicos/emailDocumentos";
import {areas, cores, marcas} from "@/src/tema";

export default function Documentos() {
    const {idProcesso} = useLocalSearchParams<{idProcesso: string}>();
    const {cliente, marcarEnviados} = useSessao();
    const encontrado = useProcesso(idProcesso);
    const [fora, setFora] = useState<number[]>([]);
    const [passo, setPasso] = useState<"escolher" | "confirmar">("escolher");
    const [erro, setErro] = useState("");
    if (!encontrado || !cliente) return <NaoEncontrado/>;

    const {processo, escritorio} = encontrado;
    const {cor} = marcas[escritorio.marca];
    const faltam = processo.documentos.filter((d) => d.situacao === "falta");
    const entregues = processo.documentos.filter((d) => d.situacao !== "falta");
    const escolhidos = faltam.filter((d) => !fora.includes(d.id));
    const para = escritorio.emailDocumentos;
    const {assunto, corpo} = montarEmail(processo, cliente.nome, escolhidos);

    const alternar = (id: number) => {
        setFora((lista) => (lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id]));
        setPasso("escolher");
    };

    const abrir = async () => {
        if (!para) return;
        setErro("");
        try {
            await abrirEmail(para, assunto, corpo);
            setPasso("confirmar");
        } catch {
            setErro(`Não conseguimos abrir seu e-mail. Envie os arquivos para ${para}.`);
        }
    };

    const confirmar = () => {
        marcarEnviados(processo.id, escolhidos.map((d) => d.id));
        setFora([]);
        setPasso("escolher");
    };

    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style="dark"/>
            <Cabecalho titulo="Documentos" apoio={processo.titulo} aoVoltarSemHistorico={irParaProcessos}/>
            <ScrollView style={{flex: 1}}>
                <Coluna style={estilos.conteudo}>
                    <Texto tipo="titulo" style={{fontSize: 26, lineHeight: 31}}>
                        {faltam.length > 0 ? "Escolha o que vai enviar" : "Nada para enviar agora"}
                    </Texto>
                    {faltam.map((d) => {
                        const marcado = !fora.includes(d.id);
                        return (
                            <Pressable
                                key={d.id}
                                accessibilityRole="checkbox"
                                accessibilityState={{checked: marcado}}
                                aria-checked={marcado}
                                onPress={() => alternar(d.id)}
                                style={estilos.documento}
                            >
                                <View style={[estilos.caixa, {borderColor: cor, backgroundColor: marcado ? cor : cores.branco}]}>
                                    {marcado && <Ionicons name="checkmark" size={18} color={cores.branco}/>}
                                </View>
                                <Texto tipo="forte" style={{flex: 1}}>{d.nome}</Texto>
                            </Pressable>
                        );
                    })}
                    {entregues.map((d) => (
                        <View key={d.id} style={estilos.entregue}>
                            <Ionicons name={d.situacao === "recebido" ? "checkmark" : "time-outline"} size={24} color={d.situacao === "recebido" ? cores.sucesso : cores.cinza}/>
                            <Texto tipo="forte" style={{flex: 1, color: d.situacao === "recebido" ? cores.sucesso : cores.cinza}}>
                                {d.nome}: {d.situacao === "recebido" ? "recebido" : "aguardando o escritório conferir"}
                            </Texto>
                        </View>
                    ))}
                    {escolhidos.length > 0 && para && (
                        <View style={estilos.email}>
                            <View style={[estilos.emailTopo, {backgroundColor: areas[processo.area].cor}]}>
                                <Ionicons name="mail-outline" size={22} color={cores.tinta}/>
                                <Texto tipo="forte">O e-mail já vai preenchido</Texto>
                            </View>
                            <View style={{padding: 16, gap: 10}}>
                                {[["Para", para], ["Assunto", assunto], ["Mensagem", corpo.replace(/\r/g, "")]].map(([rotulo, valor]) => (
                                    <View key={rotulo}>
                                        <Texto tipo="apoio">{rotulo}</Texto>
                                        <Texto selectable style={{fontSize: 15}}>{valor}</Texto>
                                    </View>
                                ))}
                            </View>
                        </View>
                    )}
                </Coluna>
            </ScrollView>
            {faltam.length > 0 && (
                <Rodape>
                    {!para ? (
                        <Texto>O escritório ainda não cadastrou o e-mail para documentos. Pergunte pela conversa.</Texto>
                    ) : passo === "confirmar" ? (
                        <>
                            <Texto tipo="forte">Conseguiu enviar o e-mail?</Texto>
                            <View style={{flexDirection: "row", gap: 10}}>
                                <Botao titulo="Ainda não" variante="contorno" cor={cor} style={{flex: 1}} onPress={() => setPasso("escolher")}/>
                                <Botao titulo="Já enviei" cor={cor} style={{flex: 1}} onPress={confirmar}/>
                            </View>
                        </>
                    ) : (
                        <>
                            <Texto tipo="apoio" style={!!erro && {color: cores.erro}}>{erro || "Anexe os arquivos no seu e-mail e envie."}</Texto>
                            <Botao titulo="Abrir meu e-mail" cor={cor} disabled={escolhidos.length === 0} onPress={abrir}/>
                        </>
                    )}
                </Rodape>
            )}
        </View>
    );
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 20, gap: 10},
    documento: {backgroundColor: cores.branco, borderRadius: 14, minHeight: 60, paddingHorizontal: 14, paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 12},
    caixa: {width: 26, height: 26, borderRadius: 8, borderWidth: 2, alignItems: "center", justifyContent: "center"},
    entregue: {flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 8},
    email: {backgroundColor: cores.branco, borderRadius: 16, overflow: "hidden", marginTop: 4},
    emailTopo: {flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 10},
});
