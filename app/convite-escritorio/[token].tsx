import {Ionicons} from "@expo/vector-icons";
import {useLocalSearchParams} from "expo-router";
import {ReactNode, useCallback, useEffect, useState} from "react";
import {Carregando, irParaLogin} from "@/src/componentes/AcessoPorConvite";
import {CadastroEscritorio} from "@/src/componentes/CadastroEscritorio";
import {TelaEntrada} from "@/src/componentes/TelaEntrada";
import {Botao, Texto} from "@/src/componentes/ui";
import {useSessao} from "@/src/contexto/Sessao";
import {ErroApi, mensagemDeErro} from "@/src/servicos/api";
import {buscarConviteEscritorio, ConviteEscritorio} from "@/src/servicos/cadastro";
import {cores} from "@/src/tema";

/** Aberta pelo link do e-mail em que a administração do sistema convida um escritório. */
export default function ConviteDoEscritorio() {
    const {token} = useLocalSearchParams<{token: string}>();
    const {estado, usuario, sair} = useSessao();
    const [convite, setConvite] = useState<ConviteEscritorio | null>(null);
    const [recusado, setRecusado] = useState(false);
    const [falha, setFalha] = useState("");

    const buscar = useCallback(async () => {
        setFalha("");
        try {
            setConvite(await buscarConviteEscritorio(token));
        } catch (e) {
            if (e instanceof ErroApi && (e.status === 404 || e.status === 410)) setRecusado(true);
            else setFalha(mensagemDeErro(e));
        }
    }, [token]);
    useEffect(() => {
        void buscar();
    }, [buscar]);

    if (recusado) {
        return (
            <Aviso titulo="Este convite não vale mais" rodape={<Botao titulo="Ir para a entrada" onPress={irParaLogin}/>}>
                <Texto>Ele já foi usado, venceu ou foi trocado por outro. Peça um novo convite a quem convidou você.</Texto>
                <Texto>Se você já criou seu escritório por este convite, é só entrar.</Texto>
            </Aviso>
        );
    }
    if (falha) {
        return (
            <Aviso titulo="Não conseguimos abrir o convite" rodape={<Botao titulo="Tentar de novo" onPress={() => void buscar()}/>}>
                <Texto>{falha}</Texto>
            </Aviso>
        );
    }
    if (!convite || estado === "carregando") return <Carregando/>;
    if (usuario && usuario.email.toLowerCase() !== convite.email.toLowerCase()) {
        return (
            <Aviso titulo="Este convite é de outro e-mail" rodape={<Botao titulo="Sair desta conta e continuar" onPress={() => void sair()}/>}>
                <Texto>O convite foi enviado para {convite.email}, mas você está na conta {usuario.email}.</Texto>
            </Aviso>
        );
    }
    return <CadastroEscritorio convite={convite} aoRecusar={() => setRecusado(true)}/>;
}

function Aviso({titulo, rodape, children}: {titulo: string; rodape: ReactNode; children: ReactNode}) {
    return (
        <TelaEntrada titulo="Convite" lado={{titulo: "Convite para o seu escritório", apoio: "Escritório e clientes no mesmo lugar."}} irParaEntrar={irParaLogin} rodape={rodape}>
            <Ionicons name="alert-circle" size={56} color={cores.erro}/>
            <Texto tipo="titulo" accessibilityLiveRegion="polite">{titulo}</Texto>
            {children}
        </TelaEntrada>
    );
}
