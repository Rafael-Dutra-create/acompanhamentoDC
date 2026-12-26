import {Redirect} from "expo-router";
import {EsperaSessao} from "@/src/componentes/EsperaSessao";
import {useSessao} from "@/src/contexto/Sessao";

export default function Index() {
    const {estado, escritorios, daEquipe, daAdministracao} = useSessao();
    if (estado === "carregando" || estado === "falhou") return <EsperaSessao/>;
    if (estado === "fora") return <Redirect href="/(auth)/login"/>;
    if (daAdministracao) return <Redirect href="/sistema"/>;
    return <Redirect href={daEquipe && escritorios.length === 0 ? "/advogado" : "/cliente/processos"}/>;
}
