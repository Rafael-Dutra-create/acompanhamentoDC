import {Link, router} from "expo-router";
import Head from "expo-router/head";
import {StatusBar} from "expo-status-bar";
import {Platform, ScrollView, StyleSheet, Text, View} from "react-native";
import {Quadro} from "@/src/componentes/documentos";
import {areas, cores, fontes, marcaPadrao} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";
import {Faixa, Secao, VoltarPara} from "./largas";
import {Cabecalho, Coluna, Texto, voltar} from "./ui";

type Documento = "privacidade" | "termos";

// O que está entre colchetes ainda precisa ser definido. O texto todo falta passar por um advogado.
const TEXTOS: Record<Documento, {nome: string; partes: [string, string][]}> = {
    privacidade: {
        nome: "Privacidade",
        partes: [
            ["Quem cuida dos seus dados", "O escritório que atende você decide como usar os dados do seu caso. O Acompanhamento DC guarda esses dados em nome dele. Dos dados da sua conta, quem cuida é o Acompanhamento DC, de [empresa e CNPJ a definir]."],
            ["O que guardamos", "Nome, e-mail, celular e, se o escritório informar, CPF ou CNPJ. Também processos, andamentos, mensagens, fotos e áudios. Os documentos vão por e-mail para o escritório ou para você. A cada acesso, registramos data, hora e o endereço de internet (IP) usado."],
            ["Para que usamos", "Para mostrar seus processos, levar suas mensagens ao escritório, avisar você por e-mail e proteger sua conta. Não vendemos dados nem mostramos anúncios."],
            ["Com quem compartilhamos", "Com o escritório que atende você, com o serviço de e-mail [a definir] e com a empresa de hospedagem [a definir]. O Asaas recebe os dados do escritório para cobrar a assinatura."],
            ["Por quanto tempo", "Registros de acesso: 6 meses, como pede o Marco Civil da Internet. Arquivos de um envio que falhou: 30 dias depois da última tentativa. Convites não aceitos: 90 dias depois de vencer. Conta, processos e conversas: [prazo a definir]. As cópias de segurança podem guardar esses dados por até 12 meses."],
            ["Mensagens apagadas", "Uma mensagem apagada some da conversa, mas o conteúdo pode continuar guardado no sistema."],
            ["Seus direitos", "Você pode corrigir nome, celular, e-mail e senha no seu perfil. Para corrigir outro dado, ou pedir cópia ou exclusão, fale com o escritório que atende você. Você também pode reclamar à Autoridade Nacional de Proteção de Dados (ANPD)."],
            ["Fale com a gente", "Contato para assuntos de privacidade: [a definir]."],
        ],
    },
    termos: {
        nome: "Termos de uso",
        partes: [
            ["O que é o serviço", "O Acompanhamento DC reúne escritório e cliente para acompanhar processos. Quem presta o serviço jurídico é o escritório."],
            ["Sua conta", "Use dados verdadeiros e não divida sua senha. Se alguém entrar sem sua permissão, troque a senha e avise o escritório."],
            ["Para escritórios", "O escritório cadastra só os clientes que atende e avisa cada um deles. Tratamos esses dados em nome do escritório, para prestar o serviço. As regras completas: [a definir]."],
            ["Assinatura", "O teste grátis dura 14 dias. Depois, vale o plano escolhido pelo escritório. Cancelamento e devolução: [a definir]."],
            ["Mudanças", "Como avisamos quando estes termos mudarem: [a definir]."],
            ["Lei aplicável", "Lei brasileira. Foro: [a definir]."],
        ],
    },
};
const ABAS = [["privacidade", TEXTOS.privacidade.nome], ["termos", TEXTOS.termos.nome]] as const;

/** Página pública: abre com ou sem conta. */
export function TelaLegal({documento}: {documento: Documento}) {
    const largo = useLargo();
    const {nome, partes} = TEXTOS[documento];
    const inicio = () => router.replace("/");
    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            {Platform.OS === "web" && <Head><title>{`${nome} | Acompanhamento DC`}</title></Head>}
            <StatusBar style={largo ? "light" : "dark"}/>
            {largo
                ? <View style={estilos.barra}><Text style={estilos.produto}>Acompanhamento DC</Text></View>
                : <Cabecalho titulo="Privacidade e termos" aoVoltarSemHistorico={inicio}/>}
            <ScrollView style={{flex: 1}}>
                <Coluna style={[estilos.conteudo, largo && estilos.largo]}>
                    {largo && (
                        <View style={{gap: 4}}>
                            <VoltarPara nome="Voltar" rotulo="Voltar" onPress={() => voltar(inicio)}/>
                            <Texto tipo="titulo" style={{fontSize: 40, lineHeight: 46}}>Privacidade e termos</Texto>
                        </View>
                    )}
                    <Faixa rotulo="Documento" papel="tab" opcoes={ABAS} valor={documento} mudar={(novo) => router.replace(`/${novo}`)} style={largo && {width: 400}}/>
                    <Quadro fundo={areas.trabalhista.cor}><Texto tipo="forte" style={{fontSize: 15}}>Rascunho. </Texto>Este texto ainda vai ser revisado por um advogado. O que está entre colchetes falta definir.</Quadro>
                    {partes.map(([titulo, texto]) => (
                        <View key={titulo} style={{gap: 4}}>
                            <Texto tipo="subtitulo">{titulo}</Texto>
                            <Texto>{texto}</Texto>
                        </View>
                    ))}
                </Coluna>
            </ScrollView>
        </View>
    );
}

/** Embaixo da entrada. */
export function RodapeLegal() {
    return <Link href="/privacidade" style={estilos.rodape}>Privacidade e termos de uso</Link>;
}

/** Antes de criar a conta. Ainda não pede aceite: o texto é rascunho e a API não registra. */
export function AvisoLegal() {
    return (
        <Texto tipo="apoio">
            Veja como cuidamos dos seus dados no <Link href="/privacidade" style={estilos.link}>aviso de privacidade</Link> e as regras nos <Link href="/termos" style={estilos.link}>termos de uso</Link>.
        </Texto>
    );
}

/** No perfil de quem já entrou. */
export function SecaoPrivacidade() {
    return (
        <Secao titulo="Privacidade">
            <Texto>Veja o que guardamos sobre você, por quanto tempo e quais são seus direitos.</Texto>
            <View style={{flexDirection: "row", flexWrap: "wrap", columnGap: 24}}>
                <Link href="/privacidade" style={[estilos.link, estilos.toque]}>Aviso de privacidade</Link>
                <Link href="/termos" style={[estilos.link, estilos.toque]}>Termos de uso</Link>
            </View>
        </Secao>
    );
}

const estilos = StyleSheet.create({
    barra: {backgroundColor: marcaPadrao.cor, paddingHorizontal: 36, paddingVertical: 20},
    produto: {fontFamily: fontes.semi, fontSize: 18, lineHeight: 26, color: cores.branco},
    conteudo: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 32, gap: 18},
    largo: {maxWidth: 720, paddingTop: 32, paddingBottom: 48, gap: 22},
    link: {fontFamily: fontes.semi, color: cores.tinta, textDecorationLine: "underline"},
    toque: {fontSize: 16, lineHeight: 44},
    rodape: {alignSelf: "center", fontFamily: fontes.normal, fontSize: 14, lineHeight: 44, color: cores.cinza, textDecorationLine: "underline"},
});
