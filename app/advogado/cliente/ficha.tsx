import {useLocalSearchParams} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useCallback} from "react";
import {KeyboardAvoidingView, Platform} from "react-native";
import {FormularioCliente} from "@/src/componentes/cliente";
import {ClientesLargo} from "@/src/componentes/ClientesLargo";
import {Espera, irParaInicio} from "@/src/componentes/equipe";
import {Cabecalho, Coluna} from "@/src/componentes/ui";
import {useEquipe} from "@/src/contexto/Equipe";
import {buscarCliente} from "@/src/servicos/equipe";
import {cores} from "@/src/tema";
import {useDados} from "@/src/utils/useDados";
import {useLargo} from "@/src/utils/useLargo";

function Edicao({id}: {id: number}) {
    const {escritorio} = useEquipe();
    const {dados, erro, recarregar} = useDados(useCallback(() => buscarCliente(escritorio.id, id), [escritorio.id, id]));
    return dados ? <FormularioCliente cliente={dados}/> : <Coluna style={{padding: 20}}><Espera erro={erro} recarregar={recarregar}/></Coluna>;
}

export default function FichaCliente() {
    const {id} = useLocalSearchParams<{id?: string}>();
    if (useLargo()) return <ClientesLargo ficha aberto={id ? Number(id) : undefined}/>;
    return (
        <KeyboardAvoidingView style={{flex: 1, backgroundColor: cores.fundo}} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <StatusBar style="dark"/>
            <Cabecalho titulo={id ? "Editar cliente" : "Novo cliente"} aoVoltarSemHistorico={irParaInicio}/>
            {id ? <Edicao id={Number(id)}/> : <FormularioCliente/>}
        </KeyboardAvoidingView>
    );
}
