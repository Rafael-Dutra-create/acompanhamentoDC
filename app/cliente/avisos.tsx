import {irParaProcessos} from "@/src/componentes/NaoEncontrado";
import {TelaAvisos} from "@/src/componentes/TelaAvisos";
import {useSessao} from "@/src/contexto/Sessao";
import {marcaPadrao, marcas} from "@/src/tema";

export default function Avisos() {
    const {escritorios} = useSessao();
    return <TelaAvisos marca={escritorios.length === 1 ? marcas[escritorios[0].marca] : marcaPadrao} aoVoltarSemHistorico={irParaProcessos}/>;
}
