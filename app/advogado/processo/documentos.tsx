import {useLocalSearchParams} from "expo-router";
import {useCallback} from "react";
import {View} from "react-native";
import {Espera, irParaInicio} from "@/src/componentes/equipe";
import {DocumentosEscritorio} from "@/src/componentes/DocumentosEscritorio";
import {Cabecalho, Coluna} from "@/src/componentes/ui";
import {useEquipe} from "@/src/contexto/Equipe";
import {buscarProcesso} from "@/src/servicos/equipe";
import {cores, marcas} from "@/src/tema";
import {useDados} from "@/src/utils/useDados";

export default function DocumentosDoProcesso() {
    const params = useLocalSearchParams<{id: string; aba?: string}>();
    const id = Number(params.id);
    const {escritorio} = useEquipe();
    const {dados, erro, recarregar} = useDados(useCallback(() => buscarProcesso(id), [id]));
    if (dados) return <DocumentosEscritorio processo={dados} cor={marcas[escritorio.marca].cor} abaInicial={params.aba === "enviar" ? "enviar" : "pedidos"}/>;
    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <Cabecalho titulo="Documentos" aoVoltarSemHistorico={irParaInicio}/>
            <Coluna style={{padding: 20}}><Espera erro={erro} recarregar={recarregar}/></Coluna>
        </View>
    );
}
