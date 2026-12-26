import {ReactNode, useState} from "react";
import {ScrollView, StyleSheet, View} from "react-native";
import {mensagemDeErro} from "@/src/servicos/api";
import type {Assinante} from "@/src/servicos/sistema";
import {cores, marcaPadrao} from "@/src/tema";
import {dataCompleta, diaLocal} from "@/src/utils/datas";
import {useLargo} from "@/src/utils/useLargo";
import {Erro} from "./equipe";
import {Pagina} from "./largas";
import {Botao, Cabecalho, Campo, Cartao, Coluna, Texto} from "./ui";

// Peças das telas da administração do sistema.

export function TelaSistema({titulo, apoio, voltarPara, acoes, children}: {
    titulo: string; apoio?: string; voltarPara?: {nome: string; onPress: () => void}; acoes?: ReactNode; children: ReactNode;
}) {
    if (useLargo()) return <Pagina titulo={titulo} apoio={apoio} voltarPara={voltarPara} acoes={acoes}>{children}</Pagina>;
    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <Cabecalho titulo={titulo} apoio={apoio} semVoltar={!voltarPara} aoVoltar={voltarPara?.onPress} aoVoltarSemHistorico={() => undefined} direita={acoes}/>
            <ScrollView keyboardShouldPersistTaps="handled">
                <Coluna style={estilos.conteudo}>{children}</Coluna>
            </ScrollView>
        </View>
    );
}

/** Confirma uma decisão que muda o acesso de alguém. O motivo é obrigatório e fica guardado. */
export function ComMotivo({titulo, texto, acao, grave, confirmar, fechar}: {
    titulo: string; texto: string; acao: string; grave?: boolean; confirmar: (motivo: string) => Promise<void>; fechar: () => void;
}) {
    const [motivo, setMotivo] = useState("");
    const [erro, setErro] = useState("");
    const [falha, setFalha] = useState("");
    const [ocupado, setOcupado] = useState(false);

    const enviar = async () => {
        if (motivo.trim().length < 3) return setErro("Escreva o motivo.");
        setFalha("");
        setOcupado(true);
        try {
            await confirmar(motivo.trim());
            fechar();
        } catch (e) {
            setFalha(mensagemDeErro(e));
            setOcupado(false);
        }
    };

    return (
        <Cartao style={{gap: 12}}>
            <Texto tipo="subtitulo">{titulo}</Texto>
            <Texto>{texto}</Texto>
            <Campo rotulo="Motivo" placeholder="Só a administração vê" maxLength={500} value={motivo} erro={erro} onChangeText={(v) => {
                setMotivo(v);
                setErro("");
            }}/>
            <Erro>{falha}</Erro>
            <View style={estilos.botoes}>
                <Botao compacto titulo="Voltar" variante="contorno" style={{flex: 1}} disabled={ocupado} onPress={fechar}/>
                <Botao compacto titulo={ocupado ? "Salvando…" : acao} cor={grave ? cores.erro : marcaPadrao.cor} style={{flex: 1}} disabled={ocupado} onPress={() => void enviar()}/>
            </View>
        </Cartao>
    );
}

export function VerMais({temMais, buscando, erroMais, verMais}: {temMais: boolean; buscando: boolean; erroMais: string; verMais: () => Promise<void>}) {
    return (
        <>
            <Erro>{erroMais}</Erro>
            {temMais && <Botao compacto titulo={buscando ? "Buscando…" : "Ver mais"} variante="contorno" disabled={buscando} onPress={() => void verMais()}/>}
        </>
    );
}

const nomePlano = (codigo: string) => codigo[0].toUpperCase() + codigo.slice(1);
export const planoDe = (e: Assinante) => (e.cortesia ? "Cortesia" : e.plano ? nomePlano(e.plano) + (e.ciclo === "anual" ? ", anual" : "") : "Teste grátis");

/** Até quando o escritório usa sem pagar de novo. */
export function prazoDe(e: Assinante): string {
    if (e.cortesia) return "Sem prazo";
    const ate = e.pago_ate ?? e.teste_ate;
    return `${new Date(ate) < new Date() ? "Venceu em" : "Até"} ${dataCompleta(diaLocal(ate))}`;
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24, gap: 16},
    botoes: {flexDirection: "row", gap: 10},
});
