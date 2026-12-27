import {Ionicons} from "@expo/vector-icons";
import {Redirect, router} from "expo-router";
import {useEffect, useState} from "react";
import {ActivityIndicator, Linking} from "react-native";
import {PagarComPix} from "@/src/componentes/PagarComPix";
import {TelaAssinatura} from "@/src/componentes/TelaAssinatura";
import {Botao, Cartao, Icone, Texto} from "@/src/componentes/ui";
import {useAssinatura} from "@/src/componentes/useAssinatura";
import {mensagemDeErro} from "@/src/servicos/api";
import {Assinatura, buscarAssinatura, Cobranca, conferirPagamento, pagamentoPendente, reais} from "@/src/servicos/escritorio";
import {cores} from "@/src/tema";
import {dataCompleta, diaLocal} from "@/src/utils/datas";

const INTERVALO_MS = 4000;

type Estado = "aguardando" | "analise" | "recusado" | "atrasado" | "confirmado" | "agendado" | "nada";

/** Vem só do que a API confirmou. Voltar da página de pagamento não muda nada aqui. */
function estadoDe(a: Assinatura): Estado {
    const c = pagamentoPendente(a);
    if (c?.situacao === "em_analise") return "analise";
    if (c?.recusada_em) return "recusado";
    if (c?.situacao === "atrasada") return "atrasado";
    if (c || a.checkout_link) return "aguardando";
    if (a.situacao === "ativo") return "confirmado";
    return a.contratada && a.a_pagar.length > 0 ? "agendado" : "nada";
}

const TIPOS: Record<Cobranca["tipo"], string> = {mensalidade: "Mensalidade do plano", troca: "Diferença para o plano", anual: "Um ano do plano"};

const TELAS: Record<Estado, {titulo: string; icone: Icone; cor: string}> = {
    aguardando: {titulo: "Aguardando o pagamento", icone: "time-outline", cor: cores.cinza},
    analise: {titulo: "Pagamento em análise", icone: "time-outline", cor: cores.cinza},
    recusado: {titulo: "O cartão foi recusado", icone: "close-circle", cor: cores.erro},
    atrasado: {titulo: "Pagamento atrasado", icone: "alert-circle", cor: cores.erro},
    confirmado: {titulo: "Pagamento confirmado", icone: "checkmark-circle", cor: cores.sucesso},
    agendado: {titulo: "Cartão cadastrado", icone: "checkmark-circle", cor: cores.sucesso},
    nada: {titulo: "Nenhum pagamento em aberto", icone: "information-circle", cor: cores.cinza},
};

export default function Pagamento() {
    const tela = useAssinatura();
    const {dados, mudar, cor} = tela;
    const [ocupado, setOcupado] = useState(false);
    const [aviso, setAviso] = useState("");

    const id = dados?.escritorio.escritorio_id;
    const estado = dados && estadoDe(dados.assinatura);
    const esperando = !!estado && !["confirmado", "agendado", "nada"].includes(estado);

    useEffect(() => {
        if (!id || !esperando) return;
        // Uma falha de rede aqui não importa: tenta de novo em seguida.
        const relogio = setInterval(() => buscarAssinatura(id).then(mudar, () => undefined), INTERVALO_MS);
        return () => clearInterval(relogio);
    }, [id, esperando, mudar]);

    const conferir = async () => {
        if (!id) return;
        setOcupado(true);
        setAviso("");
        try {
            const nova = await conferirPagamento(id);
            mudar(nova);
            if (!["confirmado", "agendado"].includes(estadoDe(nova))) setAviso("O pagamento ainda não foi confirmado.");
        } catch (e) {
            setAviso(mensagemDeErro(e));
        }
        setOcupado(false);
    };

    if (!dados || !estado) return <TelaAssinatura titulo="Pagamento" tela={tela}/>;
    const {assinatura: a, planos, escritorio} = dados;
    if (a.cortesia) return <Redirect href={{pathname: "/assinatura", params: {escritorio: String(id)}}}/>;
    const c = pagamentoPendente(a);
    const link = c?.link ?? a.checkout_link;
    const nome = (codigo?: string | null) => planos.find((p) => p.codigo === codigo)?.nome;
    const params = {escritorio: String(id)};
    const {titulo, icone, cor: corIcone} = TELAS[estado];
    const admin = escritorio.papel === "admin";
    // Boleto e diferença de troca também aceitam Pix.
    const pix = admin && c && c.metodo !== "cartao" && (estado === "aguardando" || estado === "atrasado") ? c : null;

    return (
        <TelaAssinatura
            titulo="Pagamento" tela={tela}
            rodape={<>
                {!!aviso && <Texto accessibilityLiveRegion="polite" style={{color: cores.erro}}>{aviso}</Texto>}
                {admin && esperando && !!link && <Botao titulo={estado === "recusado" ? "Tentar com outro cartão" : "Abrir página de pagamento"} icone="open-outline" variante={pix ? "contorno" : "cheio"} cor={cor} onPress={() => void Linking.openURL(link)}/>}
                {admin && esperando && <Botao titulo={ocupado ? "Conferindo…" : "Já paguei, conferir"} variante="contorno" cor={cor} disabled={ocupado} onPress={() => void conferir()}/>}
                {admin && estado === "nada" && <Botao titulo="Escolher um plano" cor={cor} onPress={() => router.replace({pathname: "/assinatura/planos", params})}/>}
                {!esperando && <Botao titulo="Ver minha assinatura" variante={estado === "nada" ? "contorno" : "cheio"} cor={cor} onPress={() => router.replace({pathname: "/assinatura", params})}/>}
            </>}
        >
            <Ionicons name={icone} size={56} color={corIcone}/>
            <Texto tipo="titulo" accessibilityLiveRegion="polite">{titulo}</Texto>
            {estado === "aguardando" && <Texto>{a.forma === "boleto"
                ? "O boleto pode levar até 3 dias úteis para ser confirmado. Com o Pix abaixo, a confirmação sai em instantes."
                : pix ? "Esta tela muda sozinha quando o pagamento for confirmado."
                : "Pague na página do Asaas, que abre em outra aba. Esta tela muda sozinha quando o pagamento for confirmado."}</Texto>}
            {estado === "analise" && <Texto>O Asaas está conferindo o pagamento. Não é preciso pagar de novo.</Texto>}
            {estado === "recusado" && <Texto>Nada foi cobrado. Confira os dados ou use outro cartão. Para pagar com Pix ou boleto, volte aos planos.</Texto>}
            {estado === "atrasado" && <Texto>{a.pode_cadastrar
                ? "Pague até 7 dias depois do vencimento para não parar os novos cadastros."
                : "Os novos cadastros voltam assim que o pagamento for confirmado."}</Texto>}
            {estado === "confirmado" && <Texto>{a.plano_seguinte
                ? `Está pago até ${dataCompleta(diaLocal(a.pago_ate!))}. O plano ${nome(a.plano)} vale até acabar o período atual, e depois começa o ${nome(a.plano_seguinte)}.`
                : `O plano ${nome(a.plano)} está ativo até ${dataCompleta(diaLocal(a.pago_ate!))}.`}</Texto>}
            {estado === "agendado" && <Texto>A primeira mensalidade, de {reais(a.a_pagar[0].valor_centavos)}, será cobrada em {dataCompleta(a.a_pagar[0].vencimento)}. Até lá você continua no teste grátis, e o plano {nome(a.a_pagar[0].plano)} começa quando a cobrança for confirmada.</Texto>}
            {estado === "nada" && <Texto>Se você estava pagando com cartão, a página pode ter expirado. É só escolher o plano de novo.</Texto>}
            {!!c && (
                <Cartao style={{gap: 4}}>
                    <Texto tipo="apoio">{TIPOS[c.tipo]} {nome(c.plano)}</Texto>
                    <Texto tipo="titulo">{reais(c.valor_centavos)}</Texto>
                    <Texto tipo="apoio">Vencimento: {dataCompleta(c.vencimento)}</Texto>
                </Cartao>
            )}
            {!!pix && <PagarComPix key={pix.id} escritorioId={id!} cobrancaId={pix.id} cor={cor}/>}
            {!c && !!a.checkout_link && (
                <Cartao style={{gap: 4}}>
                    <Texto tipo="apoio">{a.checkout_ciclo === "anual" ? "Um ano do plano" : "Mensalidade do plano"} {nome(a.checkout_plano)}</Texto>
                    <Texto>A página do cartão vale por 1 hora.</Texto>
                </Cartao>
            )}
            {esperando && <ActivityIndicator accessibilityLabel="Conferindo o pagamento" color={cor}/>}
            {admin && estado === "recusado" && a.situacao !== "ativo" && a.situacao !== "atrasado" && (
                <Botao titulo="Escolher outra forma" variante="contorno" cor={cor} onPress={() => router.replace({pathname: "/assinatura/planos", params})}/>
            )}
        </TelaAssinatura>
    );
}
