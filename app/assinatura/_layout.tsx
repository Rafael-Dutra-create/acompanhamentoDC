import {Redirect} from "expo-router";
import {EsperaSessao} from "@/src/componentes/EsperaSessao";
import {IrParaEntrar} from "@/src/componentes/IrParaEntrar";
import {MenuDoEscritorio, TelasComMenu} from "@/src/componentes/MenuLateral";
import {PrazosProvider} from "@/src/contexto/Prazos";
import {useSessao} from "@/src/contexto/Sessao";

export default function AssinaturaLayout() {
    const {estado, daEquipe, saiu} = useSessao();
    if (estado === "carregando" || estado === "falhou") return <EsperaSessao/>;
    if (estado === "fora") return <IrParaEntrar saiu={saiu}/>;
    if (!daEquipe) return <Redirect href="/cliente/processos"/>;
    return <PrazosProvider><TelasComMenu menu={<MenuDoEscritorio/>}/></PrazosProvider>;
}
