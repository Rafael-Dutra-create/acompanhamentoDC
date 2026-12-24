import {irParaInicio} from "@/src/componentes/equipe";
import {TelaAvisos} from "@/src/componentes/TelaAvisos";
import {useEquipe} from "@/src/contexto/Equipe";
import {marcas} from "@/src/tema";

export default function Avisos() {
    return <TelaAvisos marca={marcas[useEquipe().escritorio.marca]} aoVoltarSemHistorico={irParaInicio}/>;
}
