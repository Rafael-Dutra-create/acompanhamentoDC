import {Redirect} from "expo-router";
import {EsperaSessao} from "@/src/componentes/EsperaSessao";
import {IrParaEntrar} from "@/src/componentes/IrParaEntrar";
import {MenuDoCliente, TelasComMenu} from "@/src/componentes/MenuLateral";
import {usePush} from "@/src/componentes/usePush";
import {useSessao} from "@/src/contexto/Sessao";

function ClienteLogado() {
    usePush();
    return <TelasComMenu menu={<MenuDoCliente/>}/>;
}

export default function ClienteLayout() {
    const {estado, daAdministracao, saiu} = useSessao();

    if (estado !== "dentro" && estado !== "fora") return <EsperaSessao/>;
    // Sem login (ou depois de sair), volta para a entrada.
    if (estado === "fora") return <IrParaEntrar saiu={saiu}/>;

    // Só se sabe que a conta é da administração depois de confirmar o e-mail.
    if (daAdministracao) return <Redirect href="/sistema"/>;
    return <ClienteLogado/>;
}
