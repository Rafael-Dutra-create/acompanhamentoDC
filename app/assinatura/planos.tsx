import {Ionicons} from "@expo/vector-icons";
import {Redirect, router} from "expo-router";
import {useState} from "react";
import {Pressable, StyleSheet, View} from "react-native";
import {CartaoOpcao, Colunas, Faixa, Secao} from "@/src/componentes/largas";
import {irParaAssinatura, TelaAssinatura} from "@/src/componentes/TelaAssinatura";
import {Botao, Cartao, Texto} from "@/src/componentes/ui";
import {useAssinatura} from "@/src/componentes/useAssinatura";
import {mensagemDeErro} from "@/src/servicos/api";
import {Ciclo, contratarPlano, Forma, horaDeRenovar, mudarPlano, pagamentoPendente, Plano, reais} from "@/src/servicos/escritorio";
import {cores} from "@/src/tema";
import {dataCompleta, diaLocal} from "@/src/utils/datas";
import {useLargo} from "@/src/utils/useLargo";

const FORMAS: {id: Forma; nome: string; mensal: string; anual: string}[] = [
    {id: "pix", nome: "Pix", mensal: "Um código novo a cada mês. Confirma em instantes.", anual: "O ano à vista. Confirma em instantes."},
    {id: "cartao", nome: "Cartão de crédito", mensal: "Cobrado sozinho todo mês.", anual: "À vista ou parcelado."},
    {id: "boleto", nome: "Boleto", mensal: "Um boleto por mês. Pode levar até 3 dias úteis para confirmar.", anual: "O ano à vista. Pode levar até 3 dias úteis para confirmar."},
];

const preco = (p: Plano, ciclo: Ciclo) => (ciclo === "anual" ? p.anual_centavos : p.valor_centavos);
const parcelado = (p: Plano) => `até ${p.parcelas_max}x de ${reais(Math.ceil(preco(p, "anual") / p.parcelas_max))}`;

export default function Planos() {
    const tela = useAssinatura();
    const {dados, cor} = tela;
    const [escolhido, setEscolhido] = useState<Plano | null>(null);
    const [forma, setForma] = useState<Forma | null>(null);
    const [cicloEscolhido, setCiclo] = useState<Ciclo>();
    const [resumo, setResumo] = useState(false);
    const [ocupado, setOcupado] = useState(false);
    const [aviso, setAviso] = useState("");
    const largo = useLargo();

    if (!dados) return <TelaAssinatura titulo="Planos" tela={tela}/>;
    const {assinatura: a, planos, escritorio} = dados;
    const id = escritorio.escritorio_id;
    if (a.cortesia) return <Redirect href={{pathname: "/assinatura", params: {escritorio: String(id)}}}/>;
    const anoCorrendo = a.ciclo === "anual" && a.situacao === "ativo" && !horaDeRenovar(a);
    const ciclo: Ciclo = anoCorrendo ? "anual" : cicloEscolhido ?? (a.ciclo === "anual" ? "anual" : "mensal");
    const anual = ciclo === "anual";
    // Está em dia e continua no mesmo ciclo: troca de plano. Se não, contrata.
    const troca = anoCorrendo || (a.contratada && a.situacao === "ativo" && !anual);
    const atual = planos.find((p) => p.codigo === a.plano);
    const contratado = a.plano_seguinte ?? a.plano;
    const sobe = troca && !!escolhido && !!atual && escolhido.valor_centavos > atual.valor_centavos;
    const fimPago = [a.pago_ate, a.teste_ate].find((d) => d && new Date(d) > new Date());

    const faltaEscolher = !escolhido ? "Escolha um plano para continuar." : !troca && !forma ? "Escolha como quer pagar." : "";
    const continuar = () => {
        setAviso(faltaEscolher);
        if (!faltaEscolher) setResumo(true);
    };

    const confirmar = async () => {
        if (!escolhido || faltaEscolher) return setAviso(faltaEscolher);
        setOcupado(true);
        setAviso("");
        try {
            const nova = troca ? await mudarPlano(id, escolhido.codigo) : await contratarPlano(id, escolhido.codigo, forma!, ciclo);
            if (pagamentoPendente(nova) || nova.checkout_link) router.replace({pathname: "/assinatura/pagamento", params: {escritorio: String(id)}});
            else router.replace({pathname: "/assinatura", params: {escritorio: String(id)}});
        } catch (e) {
            setAviso(mensagemDeErro(e));
            setOcupado(false);
        }
    };

    const erro = !!aviso && <Texto accessibilityLiveRegion="polite" style={{color: cores.erro}}>{aviso}</Texto>;

    if (escritorio.papel !== "admin") {
        return <TelaAssinatura titulo="Planos" tela={tela}><Texto>Só o administrador do escritório pode escolher o plano.</Texto></TelaAssinatura>;
    }

    const linhas = escolhido && (
        <>
            <Linha nome="Processos ativos" valor={escolhido.limite_processos === null ? "Sem limite" : `Até ${escolhido.limite_processos}`}/>
            <Linha nome={anual ? "Preço do ano" : "Mensalidade"} valor={reais(preco(escolhido, ciclo))}/>
            {anual && forma === "cartao" && <Linha nome="No cartão" valor={parcelado(escolhido)}/>}
            {!troca && <Linha nome="Pagamento" valor={FORMAS.find((f) => f.id === forma)?.nome ?? "Escolha ao lado"}/>}
            {!troca && <Linha nome={anual ? "Início do ano pago" : "Primeiro vencimento"} valor={fimPago ? dataCompleta(diaLocal(fimPago)) : "Hoje"}/>}
        </>
    );
    const explicacoes = escolhido && (
        <>
            {sobe && <Texto>Agora você paga só a diferença, proporcional ao tempo que já pagou e ainda não usou. O valor aparece na próxima tela, antes de você pagar. O novo plano vale assim que o pagamento for confirmado, e {anual ? "a renovação vem com o preço cheio" : "a próxima mensalidade vem cheia"}.</Texto>}
            {troca && !sobe && <Texto>Você não paga nada agora. {anual ? "A renovação" : "A próxima mensalidade"} já vem com o novo valor, e novos processos seguem o limite do plano {escolhido.nome} a partir de hoje.</Texto>}
            {!troca && !!fimPago && <Texto>Os dias que você ainda tem não se perdem: {anual ? "o ano" : "o primeiro mês"} começa a contar em {dataCompleta(diaLocal(fimPago))}.{a.situacao === "ativo" && !!atual && atual.codigo !== escolhido.codigo && ` Até lá continua valendo o plano ${atual.nome}.`}</Texto>}
            {!troca && anual && a.contratada && (a.situacao === "ativo" || a.situacao === "atrasado") && <Texto>A cobrança mensal só para depois que o ano for pago.</Texto>}
            {!troca && !!forma && <Texto>{forma === "cartao"
                ? `O pagamento é feito na página do Asaas. O Acompanhamento DC não recebe os dados do seu cartão.${anual ? " A compra é feita na hora, e o número de parcelas você escolhe lá." : ""}`
                : "O QR Code e o código Pix aparecem na próxima tela. O boleto abre na página do Asaas."}</Texto>}
            {!troca && <Texto>{anual
                ? "O plano anual não se renova sozinho. Você vê um aviso no Início 30 dias antes de acabar."
                : "Você pode cancelar quando quiser."}</Texto>}
        </>
    );
    const trocarCiclo = (novo: Ciclo) => {
        setCiclo(novo);
        setEscolhido(null);
        setAviso("");
    };
    const escolherPlano = (p: Plano) => {
        setEscolhido(p);
        setAviso("");
    };
    const escolherForma = (f: Forma) => {
        setForma(f);
        setAviso("");
    };
    const opcoes = planos.map((p) => {
        const naoCabe = p.limite_processos !== null && a.processos > p.limite_processos;
        const jaTem = troca && p.codigo === contratado;
        return {
            p,
            impedida: naoCabe || jaTem,
            apoio: (p.limite_processos === null ? "Processos sem limite" : `Até ${p.limite_processos} processos ativos`)
                + (naoCabe ? `. Você tem ${a.processos}.` : jaTem ? ". É o seu plano." : "")
                + (anual && !troca ? `\nNo cartão, ${parcelado(p)}` : ""),
        };
    });
    const acaoFinal = troca && !sobe ? "Confirmar troca" : "Ir para o pagamento";

    if (largo) {
        return (
            <TelaAssinatura
                titulo={troca ? "Trocar de plano" : "Escolha seu plano"} tela={tela} inteira aoVoltar={irParaAssinatura}
                acoes={!anoCorrendo && <Faixa rotulo="Cobrança" opcoes={[["mensal", "Mensal"], ["anual", "Anual"]]} valor={ciclo} mudar={trocarCiclo} style={{width: 260}}/>}
            >
                <Texto>Todos os planos têm os mesmos recursos. Muda só a quantidade de processos ativos.</Texto>
                <Colunas
                    lado={(
                        <Secao titulo="Resumo">
                            {escolhido ? (
                                <>
                                    <Texto tipo="titulo" style={{fontSize: 26, lineHeight: 31}}>Plano {escolhido.nome}</Texto>
                                    {linhas}
                                    {explicacoes}
                                </>
                            ) : <Texto>Escolha um plano para ver o valor e a data do pagamento.</Texto>}
                            {erro}
                            <Botao titulo={ocupado ? "Preparando…" : acaoFinal} cor={cor} disabled={ocupado} onPress={() => void confirmar()}/>
                        </Secao>
                    )}
                >
                    <View accessibilityRole="radiogroup" accessibilityLabel="Plano" style={estilos.cartoes}>
                        {opcoes.map(({p, impedida, apoio}) => (
                            <CartaoOpcao key={p.codigo} titulo={p.nome} apoio={apoio} preco={reais(preco(p, ciclo))} marcada={escolhido?.codigo === p.codigo} impedida={impedida} cor={cor} style={{flexGrow: 1, flexBasis: "45%"}} onPress={() => escolherPlano(p)}/>
                        ))}
                    </View>
                    {!troca && (
                        <View style={{gap: 12}}>
                            <Texto tipo="subtitulo">Como quer pagar</Texto>
                            <View accessibilityRole="radiogroup" accessibilityLabel="Forma de pagamento" style={estilos.cartoes}>
                                {FORMAS.map((f) => <CartaoOpcao key={f.id} titulo={f.nome} apoio={f[ciclo]} marcada={forma === f.id} cor={cor} style={{flex: 1, minWidth: 180}} onPress={() => escolherForma(f.id)}/>)}
                            </View>
                        </View>
                    )}
                </Colunas>
            </TelaAssinatura>
        );
    }

    if (resumo && escolhido) {
        return (
            <TelaAssinatura
                titulo={troca && !sobe ? "Confira a troca" : "Confira antes de pagar"} tela={tela} aoVoltar={() => setResumo(false)}
                rodape={<>
                    {erro}
                    <Botao titulo={ocupado ? "Preparando…" : acaoFinal} cor={cor} disabled={ocupado} onPress={() => void confirmar()}/>
                </>}
            >
                <Cartao style={{gap: 10}}>
                    <Texto tipo="titulo">Plano {escolhido.nome}</Texto>
                    {linhas}
                </Cartao>
                {explicacoes}
            </TelaAssinatura>
        );
    }

    return (
        <TelaAssinatura titulo={troca ? "Trocar de plano" : "Escolha seu plano"} tela={tela} rodape={<>{erro}<Botao titulo="Continuar" cor={cor} onPress={continuar}/></>}>
            <Texto>Todos os planos têm os mesmos recursos. Muda só a quantidade de processos ativos.</Texto>
            {!anoCorrendo && (
                <Faixa rotulo="Cobrança" opcoes={[["mensal", "Mensal"], ["anual", "Anual"]]} valor={ciclo} mudar={trocarCiclo}/>
            )}
            <View accessibilityRole="radiogroup" accessibilityLabel="Plano" style={{gap: 10}}>
                {opcoes.map(({p, impedida, apoio}) => (
                    <Opcao key={p.codigo} marcada={escolhido?.codigo === p.codigo} cor={cor} impedida={impedida} titulo={p.nome} apoio={apoio} direita={reais(preco(p, ciclo))} onPress={() => escolherPlano(p)}/>
                ))}
            </View>
            {!troca && (
                <>
                    <Texto tipo="subtitulo">Como quer pagar</Texto>
                    <View accessibilityRole="radiogroup" accessibilityLabel="Forma de pagamento" style={{gap: 10}}>
                        {FORMAS.map((f) => <Opcao key={f.id} marcada={forma === f.id} cor={cor} titulo={f.nome} apoio={f[ciclo]} onPress={() => escolherForma(f.id)}/>)}
                    </View>
                </>
            )}
            <Botao titulo="Ver minha assinatura" variante="contorno" cor={cor} onPress={irParaAssinatura}/>
        </TelaAssinatura>
    );
}

function Linha({nome, valor}: {nome: string; valor: string}) {
    return (
        <View style={estilos.linha}>
            <Texto tipo="apoio">{nome}</Texto>
            <Texto tipo="forte" style={{flexShrink: 1, textAlign: "right"}}>{valor}</Texto>
        </View>
    );
}

function Opcao({titulo, apoio, direita, marcada, impedida, cor, onPress}: {
    titulo: string; apoio: string; direita?: string; marcada: boolean; impedida?: boolean; cor: string; onPress: () => void;
}) {
    return (
        <Pressable
            accessibilityRole="radio" accessibilityState={{checked: marcada, disabled: impedida}} aria-checked={marcada}
            disabled={impedida} onPress={onPress}
            style={[estilos.opcao, marcada && {borderColor: cor}, impedida && {opacity: 0.55}]}
        >
            <Ionicons name={marcada ? "radio-button-on" : "radio-button-off"} size={24} color={marcada ? cor : cores.bordaCampo}/>
            <View style={{flex: 1}}>
                <Texto tipo="forte">{titulo}</Texto>
                <Texto tipo="apoio">{apoio}</Texto>
            </View>
            {!!direita && <Texto tipo="forte">{direita}</Texto>}
        </Pressable>
    );
}

const estilos = StyleSheet.create({
    cartoes: {flexDirection: "row", flexWrap: "wrap", gap: 12},
    linha: {flexDirection: "row", justifyContent: "space-between", gap: 16},
    opcao: {minHeight: 64, padding: 14, borderRadius: 14, borderWidth: 2, borderColor: "transparent", backgroundColor: cores.branco, flexDirection: "row", alignItems: "center", gap: 12},
});
