import {Ionicons} from "@expo/vector-icons";
import {useLocalSearchParams} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useCallback, useState} from "react";
import {KeyboardAvoidingView, Platform, StyleSheet, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {Espera, irParaInicio} from "@/src/componentes/equipe";
import {FormularioAndamento} from "@/src/componentes/FormularioAndamento";
import {Botao, Cabecalho, Coluna, Texto, voltar} from "@/src/componentes/ui";
import {useEquipe} from "@/src/contexto/Equipe";
import {buscarProcesso, listarAndamentos, ProcessoDaEquipe} from "@/src/servicos/equipe";
import {areas, cores, marcas} from "@/src/tema";
import {useDados} from "@/src/utils/useDados";

function Publicado({processo}: {processo: ProcessoDaEquipe}) {
    const {bottom} = useSafeAreaInsets();
    const {cor} = marcas[useEquipe().escritorio.marca];
    const semAcesso = processo.clientes.some((c) => !c.tem_acesso);
    return (
        <View style={[estilos.publicado, {paddingBottom: Math.max(bottom, 24)}]}>
            <Coluna style={{gap: 12}}>
                <View style={estilos.selo}><Ionicons name="checkmark" size={52} color={cores.sucesso}/></View>
                <Texto tipo="titulo" style={{fontSize: 36, lineHeight: 40}}>Andamento publicado</Texto>
                <Texto style={{fontSize: 17, marginBottom: 20}}>
                    {semAcesso ? "O cliente vai ver assim que entrar no aplicativo. Confira se ele já recebeu o convite." : "O cliente já pode ver no aplicativo."}
                </Texto>
                <Botao titulo="Voltar ao processo" cor={cor} onPress={() => voltar(irParaInicio)}/>
            </Coluna>
        </View>
    );
}

export default function FichaAndamento() {
    const params = useLocalSearchParams<{processo: string; id?: string}>();
    const processoId = Number(params.processo);
    const id = params.id ? Number(params.id) : undefined;
    const buscar = useCallback(async () => {
        const [processo, andamentos] = await Promise.all([buscarProcesso(processoId), id ? listarAndamentos(processoId) : []]);
        return {processo, andamento: andamentos.find((a) => a.id === id)};
    }, [processoId, id]);
    const {dados, erro, recarregar} = useDados(buscar);
    const [publicado, setPublicado] = useState(false);

    if (dados && publicado) return <Publicado processo={dados.processo}/>;

    return (
        <KeyboardAvoidingView style={{flex: 1, backgroundColor: cores.fundo}} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <StatusBar style="dark"/>
            <Cabecalho titulo={id ? "Editar andamento" : "Novo andamento"} apoio={dados?.processo.titulo} aoVoltarSemHistorico={irParaInicio}/>
            {dados && id && !dados.andamento ? <Coluna style={estilos.conteudo}><Texto>Este andamento não existe mais.</Texto></Coluna>
                : dados ? <FormularioAndamento processo={dados.processo} andamento={dados.andamento} aoPublicar={() => setPublicado(true)}/>
                    : <Coluna style={estilos.conteudo}><Espera erro={erro} recarregar={recarregar}/></Coluna>}
        </KeyboardAvoidingView>
    );
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24, gap: 14},
    publicado: {flex: 1, justifyContent: "flex-end", backgroundColor: areas.familia.cor, padding: 24},
    selo: {width: 92, height: 92, borderRadius: 46, backgroundColor: cores.branco, alignItems: "center", justifyContent: "center"},
});
