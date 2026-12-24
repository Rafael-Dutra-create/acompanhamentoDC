import {Redirect} from "expo-router";
import {EsperaSessao} from "@/src/componentes/EsperaSessao";
import {IrParaEntrar} from "@/src/componentes/IrParaEntrar";
import {MenuDoEscritorio, TelasComMenu} from "@/src/componentes/MenuLateral";
import {usePush} from "@/src/componentes/usePush";
import {useSessao} from "@/src/contexto/Sessao";

function EquipeLogada() {
    usePush();
    return <TelasComMenu menu={<MenuDoEscritorio/>}/>;
}

export default function AdvogadoLayout() {
    const {estado, daEquipe, saiu} = useSessao();
    if (estado === "carregando" || estado === "falhou") return <EsperaSessao/>;
    if (estado === "fora") return <IrParaEntrar saiu={saiu}/>;
    if (!daEquipe) return <Redirect href="/cliente/processos"/>;

    return <EquipeLogada/>;
}
