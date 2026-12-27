import {AcessoPorConvite, Carregando, useCadastroAberto} from "@/src/componentes/AcessoPorConvite";
import {CadastroEscritorio} from "@/src/componentes/CadastroEscritorio";

export default function Escritorio() {
    const aberto = useCadastroAberto();
    if (aberto === null) return <Carregando/>;
    return aberto ? <CadastroEscritorio/> : <AcessoPorConvite/>;
}
