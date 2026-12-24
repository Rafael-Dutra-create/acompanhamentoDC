import {router, useFocusEffect} from "expo-router";
import {useCallback, useState} from "react";
import {Linking, Pressable, StyleSheet, Text, View} from "react-native";
import {SeloAssinatura} from "@/src/componentes/assinatura";
import {Secao, Tabela} from "@/src/componentes/largas";
import {TelaAssinatura} from "@/src/componentes/TelaAssinatura";
import {Botao, Cartao, Texto} from "@/src/componentes/ui";
import {useAssinatura} from "@/src/componentes/useAssinatura";
import {mensagemDeErro} from "@/src/servicos/api";
import {Assinatura, cancelarAssinatura, Cobranca, horaDeRenovar, listarCobrancas, pagamentoPendente, reais} from "@/src/servicos/escritorio";
import {cores, fontes} from "@/src/tema";
import {dataCompleta, diaLocal} from "@/src/utils/datas";
import {useLargo} from "@/src/utils/useLargo";

const COBRANCAS: Record<Cobranca["situacao"], string> = {
    pendente: "A pagar", em_analise: "Em análise", paga: "Paga", atrasada: "Atrasada",
    estornada: "Estornada", contestada: "Contestada", removida: "Cancelada",
};
const TIPOS: Record<Cobranca["tipo"], string> = {mensalidade: "Mensalidade", troca: "Mudança para o", anual: "Plano anual"};
const FORMAS = {pix: "Pix", boleto: "Boleto", cartao: "Cartão", outro: "Outra forma"};

const dia = (iso: string) => dataCompleta(diaLocal(iso));

/** O que a situação significa para o escritório, em uma frase. */
function explicar(a: Assinatura): string {
    if (a.bloqueada) return "O acesso da equipe foi bloqueado pela administração do aplicativo. Fale com o suporte.";
    if (a.cortesia) return "Seu escritório usa o aplicativo sem cobrança.";
    const parado = "Novos processos, clientes e convites estão parados. O que já existe continua funcionando.";
    switch (a.situacao) {
        case "em_teste":
            return a.pode_cadastrar ? `Seu teste grátis vai até ${dia(a.teste_ate)}.` : `Seu teste grátis terminou. ${parado}`;
        case "ativo":
            return `Está pago até ${dia(a.pago_ate!)}.` + (a.ciclo === "anual" ? " O plano anual não se renova sozinho." : "");
        case "atrasado":
            return a.pode_cadastrar
                ? `${a.ciclo === "anual" ? "O plano anual" : "A mensalidade"} venceu. Você tem 7 dias depois do vencimento para pagar sem perder os novos cadastros.`
                : `${a.ciclo === "anual" ? "O plano anual venceu" : "A mensalidade está atrasada"} há mais de 7 dias. ${parado}`;
        case "cancelado":
            return a.pode_cadastrar ? `Você cancelou, mas pode usar tudo até ${dia(a.pago_ate!)}.` : `A assinatura foi cancelada. ${parado}`;
    }
}

export default function MinhaAssinatura() {
    const tela = useAssinatura();
    const {dados, carregar, mudar, cor} = tela;
    const [cobrancas, setCobrancas] = useState<Cobranca[] | null>(null);
    const [cancelando, setCancelando] = useState(false);
    const [ocupado, setOcupado] = useState(false);
    const [aviso, setAviso] = useState("");
    const largo = useLargo();

    const id = dados?.escritorio.escritorio_id;
    const admin = dados?.escritorio.papel === "admin";

    // Quem volta do pagamento ou da troca de plano vê o que mudou.
    useFocusEffect(useCallback(() => {
        void carregar();
    }, [carregar]));
    useFocusEffect(useCallback(() => {
        if (!id || !admin) return;
        let vale = true;
        listarCobrancas(id).then((l) => vale && setCobrancas(l), (e) => vale && setAviso(mensagemDeErro(e)));
        return () => {
            vale = false;
        };
    }, [id, admin]));

    const cancelar = async () => {
        if (!id) return;
        setOcupado(true);
        setAviso("");
        try {
            mudar(await cancelarAssinatura(id));
            setCobrancas(await listarCobrancas(id));
            setCancelando(false);
        } catch (e) {
            setAviso(mensagemDeErro(e));
        }
        setOcupado(false);
    };

    if (!dados) return <TelaAssinatura titulo="Minha assinatura" de="Escritório" tela={tela}/>;
    const {assinatura: a, planos, escritorios} = dados;
    const nomePlano = (codigo: string | null) => planos.find((p) => p.codigo === codigo)?.nome;
    const pendente = pagamentoPendente(a);
    const renovar = horaDeRenovar(a);
    // Renovou antes de acabar, e para outro plano. Uma mudança já paga que cobre o mesmo ano vale mais.
    const pagas = cobrancas?.filter((c) => c.situacao === "paga" && !!c.periodo_ate) ?? [];
    const renovado = pagas.find((c) => c.tipo === "anual" && c.plano === a.plano_seguinte && !!c.periodo_de && new Date(c.periodo_de) > new Date()
        && !pagas.some((t) => t.tipo === "troca" && t.plano === a.plano && new Date(t.periodo_ate!) >= new Date(c.periodo_ate!)));
    const falta = !!pendente || !!a.checkout_link;
    const proxima = a.a_pagar.find((c) => c.tipo === "mensalidade");
    const abrir = (pathname: "/assinatura/planos" | "/assinatura/pagamento") => router.push({pathname, params: {escritorio: String(id)}});

    const seletor = (
        <>
            {escritorios.length > 1 && (
                <View style={estilos.linha}>
                    {escritorios.map((e) => (
                        <Botao key={e.escritorio_id} compacto titulo={e.nome} cor={cor} variante={e.escritorio_id === id ? "cheio" : "contorno"}
                               onPress={() => router.setParams({escritorio: String(e.escritorio_id)})}/>
                    ))}
                </View>
            )}
        </>
    );
    const plano = (
        <Cartao style={[{gap: 8}, largo && {flex: 1}]}>
            <View style={estilos.entre}>
                <Texto tipo="titulo" style={{flexShrink: 1}}>{a.cortesia ? "Cortesia" : a.plano ? `Plano ${nomePlano(a.plano)}` : "Teste grátis"}</Texto>
                <SeloAssinatura assinatura={a}/>
            </View>
            <Texto>{explicar(a)}</Texto>
            {!!a.plano_seguinte && a.situacao !== "em_teste" && <Texto>{renovado
                ? `O plano ${nomePlano(a.plano_seguinte)} começa em ${dia(renovado.periodo_de!)}, já pago.`
                : `${a.ciclo === "anual" ? "A renovação" : "A próxima mensalidade"} já vem no plano ${nomePlano(a.plano_seguinte)}.`}</Texto>}
        </Cartao>
    );
    const falhaOuPapel = (
        <>
            {!!aviso && <Texto accessibilityLiveRegion="polite" style={{color: cores.erro}}>{aviso}</Texto>}
            {!admin && <Texto tipo="apoio">Só o administrador do escritório contrata, troca de plano ou cancela.</Texto>}
        </>
    );
    const pagar = (
        <>
            {admin && falta && !a.bloqueada && (
                <Cartao style={{gap: 12}}>
                    <Texto tipo="subtitulo">{pendente?.situacao === "atrasada" ? "Pagamento atrasado" : "Falta concluir o pagamento"}</Texto>
                    {!!pendente && <Texto>{reais(pendente.valor_centavos)}, com vencimento em {dataCompleta(pendente.vencimento)}.</Texto>}
                    <Botao titulo="Ver pagamento" cor={cor} onPress={() => abrir("/assinatura/pagamento")}/>
                </Cartao>
            )}
        </>
    );
    const processos = (
        <Cartao style={[{gap: 10}, largo && {flex: 1}]}>
            <Texto tipo="subtitulo">Processos ativos</Texto>
            <Texto>{a.limite === null ? `${a.processos}, sem limite` : `${a.processos} de ${a.limite}`}</Texto>
            {a.limite !== null && (
                <View accessibilityRole="progressbar" aria-label="Processos usados" aria-valuemin={0} aria-valuemax={a.limite} aria-valuenow={a.processos} style={estilos.barra}>
                    <View style={{width: `${Math.min(100, (a.processos / a.limite) * 100)}%`, height: 8, backgroundColor: a.processos >= a.limite ? cores.erro : cor}}/>
                </View>
            )}
            <Texto tipo="apoio">Processos encerrados não contam.</Texto>
        </Cartao>
    );
    const vencimento = (
        <>
            {a.contratada && !!proxima && proxima !== pendente && (
                <Cartao style={{gap: 4}}>
                    <Texto tipo="subtitulo">Próximo vencimento</Texto>
                    <Texto>{dataCompleta(proxima.vencimento)}, {reais(proxima.valor_centavos)}</Texto>
                    {!!proxima.link && a.forma !== "cartao" && (
                        <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(proxima.link!)} style={estilos.link}>
                            <Text style={[estilos.linkTexto, {color: cor}]}>Pagar adiantado</Text>
                        </Pressable>
                    )}
                </Cartao>
            )}
            {a.contratada && !proxima && !!a.pago_ate && (
                <Cartao style={{gap: 4}}>
                    <Texto tipo="subtitulo">Próximo vencimento</Texto>
                    <Texto>{dia(a.pago_ate)}</Texto>
                </Cartao>
            )}
        </>
    );
    const trocar = admin && !a.cortesia && !a.bloqueada && (a.situacao !== "atrasado" || renovar) && (
        <Botao compacto={largo} titulo={renovar ? "Renovar" : a.contratada || a.ciclo === "anual" ? "Trocar de plano" : "Escolher um plano"} cor={cor} variante={falta ? "contorno" : "cheio"} onPress={() => abrir("/assinatura/planos")}/>
    );
    const cancelamento = admin && a.contratada && (cancelando ? (
        <Cartao style={{gap: 12}}>
            <Texto tipo="subtitulo">Cancelar a assinatura?</Texto>
            <Texto>{a.situacao === "ativo"
                ? `Não haverá novas cobranças. Você usa tudo até ${dia(a.pago_ate!)}. Depois, os novos cadastros param.`
                : "Não haverá novas cobranças, e a que está aberta será cancelada."} Seus clientes continuam acompanhando os processos.</Texto>
            <Botao titulo={ocupado ? "Cancelando…" : "Sim, cancelar"} cor={cores.erro} disabled={ocupado} onPress={() => void cancelar()}/>
            <Botao titulo="Manter assinatura" variante="contorno" cor={cor} disabled={ocupado} onPress={() => setCancelando(false)}/>
        </Cartao>
    ) : <Botao titulo="Cancelar assinatura" variante="contorno" cor={cores.erro} onPress={() => setCancelando(true)}/>);

    if (largo) {
        return (
            <TelaAssinatura titulo="Minha assinatura" de="Escritório" tela={tela} inteira acoes={trocar}>
                {seletor}
                {falhaOuPapel}
                {pagar}
                <View style={estilos.dupla}>
                    <View style={estilos.metade}>{plano}</View>
                    <View style={estilos.metade}>{processos}</View>
                </View>
                {vencimento}
                {admin && !!cobrancas?.length && (
                    <Secao titulo="Histórico">
                        <Tabela
                            colunas={["Cobrança", "Vencimento", "Pagamento", "Valor", "Situação"]}
                            larguras={[3, 2.2, 1.8, 1.4, 1.4]}
                            linhas={cobrancas.map((c) => ({
                                id: c.id,
                                celulas: [
                                    `${TIPOS[c.tipo]} ${nomePlano(c.plano) ?? ""}`,
                                    dataCompleta(c.vencimento),
                                    `${FORMAS[c.metodo]}${c.parcelas > 1 ? ` em ${c.parcelas}x` : ""}`,
                                    reais(c.valor_centavos),
                                    <View key="situacao">
                                        <Texto style={c.situacao === "atrasada" && {color: cores.erro}}>{COBRANCAS[c.situacao]}</Texto>
                                        {c.estornado_centavos > 0 && c.situacao === "paga" && <Texto tipo="apoio">{reais(c.estornado_centavos)} devolvidos</Texto>}
                                    </View>,
                                ],
                            }))}
                        />
                    </Secao>
                )}
                <View style={{alignSelf: "flex-start", maxWidth: 640}}>{cancelamento}</View>
            </TelaAssinatura>
        );
    }

    return (
        <TelaAssinatura titulo="Minha assinatura" tela={tela}>
            {seletor}
            {plano}
            {pagar}
            {processos}
            {vencimento}
            {falhaOuPapel}
            {trocar}
            {admin && !!cobrancas?.length && (
                <Cartao style={{gap: 12}}>
                    <Texto tipo="subtitulo">Histórico</Texto>
                    {cobrancas.map((c) => (
                        <View key={c.id} style={estilos.item}>
                            <View style={{flex: 1}}>
                                <Texto tipo="forte">{TIPOS[c.tipo]} {nomePlano(c.plano)}</Texto>
                                <Texto tipo="apoio">Vencimento {dataCompleta(c.vencimento)}, {FORMAS[c.metodo]}{c.parcelas > 1 && ` em ${c.parcelas}x`}</Texto>
                                {c.estornado_centavos > 0 && c.situacao === "paga" && <Texto tipo="apoio">{reais(c.estornado_centavos)} devolvidos</Texto>}
                            </View>
                            <View style={{alignItems: "flex-end"}}>
                                <Texto tipo="forte">{reais(c.valor_centavos)}</Texto>
                                <Texto tipo="apoio" style={c.situacao === "atrasada" && {color: cores.erro}}>{COBRANCAS[c.situacao]}</Texto>
                            </View>
                        </View>
                    ))}
                </Cartao>
            )}
            {cancelamento}
        </TelaAssinatura>
    );
}

const estilos = StyleSheet.create({
    linha: {flexDirection: "row", flexWrap: "wrap", gap: 8},
    dupla: {flexDirection: "row", gap: 24},
    metade: {flex: 1},
    entre: {flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12},
    barra: {height: 8, borderRadius: 4, overflow: "hidden", backgroundColor: cores.neutro},
    item: {flexDirection: "row", gap: 12, borderTopWidth: 1, borderTopColor: cores.linha, paddingTop: 12},
    link: {minHeight: 44, justifyContent: "center"},
    linkTexto: {fontFamily: fontes.semi, fontSize: 16},
});
