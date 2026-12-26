import {Redirect} from "expo-router";
import {EsperaSessao} from "@/src/componentes/EsperaSessao";
import {IrParaEntrar} from "@/src/componentes/IrParaEntrar";
import {MenuDoSistema, TelasComMenu} from "@/src/componentes/MenuLateral";
import {useSessao} from "@/src/contexto/Sessao";

export default function SistemaLayout() {
    const {estado, daAdministracao, saiu} = useSessao();
    if (estado === "carregando" || estado === "falhou") return <EsperaSessao/>;
    if (estado === "fora") return <IrParaEntrar saiu={saiu}/>;
    if (!daAdministracao) return <Redirect href="/"/>;
    return <TelasComMenu menu={<MenuDoSistema/>}/>;
}
