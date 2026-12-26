import {router, useLocalSearchParams} from "expo-router";
import {useCallback, useState} from "react";
import {StyleSheet, View} from "react-native";
import {COBRANCAS, FORMAS, SeloAssinatura, TIPOS} from "@/src/componentes/assinatura";
import {Erro, Espera, Opcoes} from "@/src/componentes/equipe";
import {Colunas, Par, Secao} from "@/src/componentes/largas";
import {ComMotivo, planoDe, prazoDe, TelaSistema} from "@/src/componentes/sistema";
import {Botao, Campo, Texto, voltar} from "@/src/componentes/ui";
import {mensagemDeErro} from "@/src/servicos/api";
import {buscarPlanos, Cobranca, Plano, reais} from "@/src/servicos/escritorio";
import {Assinante, buscarAssinante, Decisao, decisoesDoAssinante, mudarAssinante, pagamentosDoAssinante, registrarPagamento} from "@/src/servicos/sistema";
import {cores} from "@/src/tema";
import {dataCompleta, diaLocal} from "@/src/utils/datas";
import {useDados} from "@/src/utils/useDados";
import {useLargo} from "@/src/utils/useLargo";

type Mudanca = "bloqueada" | "cortesia";

const irParaLista = () => router.replace("/sistema/escritorios");

/** O que confirmar em cada decisão. A segunda opção desfaz a primeira. */
function pergunta(mudanca: Mudanca, {nome, bloqueada, cortesia}: Assinante) {
    if (mudanca === "bloqueada") {
        return bloqueada
            ? {titulo: `Desbloquear ${nome}?`, texto: "A equipe volta a entrar e tudo continua de onde parou.", acao: "Sim, desbloquear"}
            : {titulo: `Bloquear ${nome}?`, texto: "A equipe perde o acesso na hora. Os clientes continuam vendo os processos, e nada é apagado.", acao: "Sim, bloquear", grave: true};
    }
    return cortesia
        ? {titulo: `Tirar a cortesia de ${nome}?`, texto: "O escritório volta a depender do teste grátis ou do pagamento.", acao: "Sim, tirar", grave: true}
        : {titulo: `Dar cortesia a ${nome}?`, texto: "O escritório usa tudo sem pagar, até você tirar a cortesia.", acao: "Sim, dar cortesia"};
}

function oQueFez({depois}: Decisao): string {
    const partes = [];
    if (depois?.bloqueada !== undefined) partes.push(depois.bloqueada ? "Bloqueou" : "Desbloqueou");
    if (depois?.cortesia !== undefined) partes.push(depois.cortesia ? "Deu cortesia" : "Tirou a cortesia");
    return partes.join(" e ");
}

export default function EscritorioDoSistema() {
    const id = Number(useLocalSearchParams<{id: string}>().id);
    const largo = useLargo();
    const [mudando, setMudando] = useState<Mudanca | null>(null);
    const [registrando, setRegistrando] = useState(false);
    const {dados, erro, recarregar} = useDados(useCallback(async () => {
        const [escritorio, pagamentos, decisoes, planos] = await Promise.all([buscarAssinante(id), pagamentosDoAssinante(id), decisoesDoAssinante(id), buscarPlanos()]);
        return {escritorio, pagamentos, decisoes, planos};
    }, [id]));

    if (!dados) {
        return (
            <TelaSistema titulo="Escritório" voltarPara={{nome: "Escritórios", onPress: () => voltar(irParaLista)}}>
                <Espera erro={erro} recarregar={recarregar}/>
            </TelaSistema>
        );
    }
    const {escritorio: e, pagamentos, decisoes, planos} = dados;

    const lado = (
        <>
            {mudando ? (
                <ComMotivo key={mudando} {...pergunta(mudando, e)} fechar={() => setMudando(null)} confirmar={async (motivo) => {
                    await mudarAssinante(id, {[mudando]: !e[mudando]}, motivo);
                    await recarregar();
                }}/>
            ) : (
                <Secao titulo="Acesso">
                    <Texto>{e.bloqueada ? "A equipe está sem acesso." : e.cortesia ? "Usa tudo sem pagar." : e.pode_cadastrar ? "Funcionando normalmente." : "Novos cadastros parados até o pagamento."}</Texto>
                    {!!e.motivo && <Texto tipo="apoio">Último motivo: {e.motivo}</Texto>}
                    <Botao compacto titulo={e.bloqueada ? "Desbloquear" : "Bloquear"} variante="contorno" cor={e.bloqueada ? cores.sucesso : cores.erro} onPress={() => setMudando("bloqueada")}/>
                    <Botao compacto titulo={e.cortesia ? "Tirar cortesia" : "Dar cortesia"} variante="contorno" onPress={() => setMudando("cortesia")}/>
                </Secao>
            )}
            <Secao titulo="Decisões da administração">
                {decisoes.length === 0 && <Texto>Nenhuma ainda.</Texto>}
                {decisoes.map((d) => (
                    <View key={d.id}>
                        <Texto tipo="forte">{oQueFez(d)}</Texto>
                        <Texto>{d.depois?.motivo}</Texto>
                        <Texto tipo="apoio">{d.autor ?? "Sistema"}, {dataCompleta(diaLocal(d.created_at))}</Texto>
                    </View>
                ))}
            </Secao>
        </>
    );

    return (
        <TelaSistema titulo={e.nome} apoio={`Desde ${dataCompleta(diaLocal(e.created_at))}`} voltarPara={{nome: "Escritórios", onPress: () => voltar(irParaLista)}} acoes={<SeloAssinatura assinatura={e}/>}>
            {!!erro && <Espera erro={erro} recarregar={recarregar}/>}
            <Colunas lado={lado}>
                <Secao titulo="Dados">
                    <Par lado={largo}>
                        <Item nome="Plano" valor={planoDe(e)}/>
                        <Item nome="Prazo" valor={prazoDe(e)}/>
                    </Par>
                    <Par lado={largo}>
                        <Item nome="Processos ativos" valor={e.limite === null ? `${e.processos}, sem limite` : `${e.processos} de ${e.limite}`}/>
                        <Item nome="CPF ou CNPJ" valor={e.documento ?? "Não informado"}/>
                    </Par>
                    <Par lado={largo}>
                        <Item nome="Responsável" valor={e.responsavel ?? "Ninguém"}/>
                        <Item nome="Telefone" valor={e.telefone ?? "Não informado"}/>
                    </Par>
                    <Item nome="E-mail do responsável" valor={e.responsavel_email ?? "Não informado"}/>
                </Secao>
                {registrando ? <Registrar id={id} planos={planos} atual={e.plano} fechar={() => setRegistrando(false)} aoSalvar={recarregar}/> : (
                    <Secao titulo="Pagamentos" acao={<Botao compacto titulo="Registrar" rotulo="Registrar pagamento" icone="add" variante="contorno" onPress={() => setRegistrando(true)}/>}>
                        {pagamentos.length === 0 && <Texto>Nenhum pagamento ainda.</Texto>}
                        {pagamentos.map((c) => (
                            <View key={c.id} style={estilos.pagamento}>
                                <View style={{flex: 1}}>
                                    <Texto tipo="forte">{TIPOS[c.tipo]} {planos.find((p) => p.codigo === c.plano)?.nome ?? c.plano}</Texto>
                                    <Texto tipo="apoio">Vencimento {dataCompleta(c.vencimento)}, {FORMAS[c.metodo]}</Texto>
                                </View>
                                <View style={{alignItems: "flex-end"}}>
                                    <Texto tipo="forte">{reais(c.valor_centavos)}</Texto>
                                    <Texto tipo="apoio" style={c.situacao === "atrasada" && {color: cores.erro}}>{COBRANCAS[c.situacao]}</Texto>
                                </View>
                            </View>
                        ))}
                    </Secao>
                )}
            </Colunas>
        </TelaSistema>
    );
}

function Item({nome, valor}: {nome: string; valor: string}) {
    return (
        <View>
            <Texto tipo="apoio">{nome}</Texto>
            <Texto tipo="forte" selectable>{valor}</Texto>
        </View>
    );
}

const METODOS = (Object.keys(FORMAS) as Cobranca["metodo"][]).map((id) => ({id, nome: FORMAS[id]}));

/** Pagamento recebido fora do sistema. Libera mais um mês. */
function Registrar({id, planos, atual, fechar, aoSalvar}: {id: number; planos: Plano[]; atual: string | null; fechar: () => void; aoSalvar: () => Promise<void>}) {
    const [plano, setPlano] = useState(atual ?? planos[0]?.codigo);
    const [metodo, setMetodo] = useState<Cobranca["metodo"]>("pix");
    const [valor, setValor] = useState("");
    const [referencia, setReferencia] = useState("");
    const [observacao, setObservacao] = useState("");
    const [erros, setErros] = useState<{valor?: string; referencia?: string}>({});
    const [falha, setFalha] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const preco = planos.find((p) => p.codigo === plano)?.valor_centavos;

    const salvar = async () => {
        const limpo = valor.trim().replace(/^R\$\s*/, "");
        const novos: typeof erros = {};
        if (limpo && !/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(limpo)) novos.valor = "Digite assim: 79,90.";
        const centavos = limpo && !novos.valor ? Math.round(Number(limpo.replace(/\./g, "").replace(",", ".")) * 100) : undefined;
        if (centavos === 0) novos.valor = "Digite um valor maior que zero.";
        if (!referencia.trim()) novos.referencia = "Digite o código do comprovante.";
        setErros(novos);
        if (Object.keys(novos).length > 0) return;
        setFalha("");
        setOcupado(true);
        try {
            await registrarPagamento(id, {plano, metodo, referencia: referencia.trim(), valor_centavos: centavos, observacao: observacao.trim()});
            await aoSalvar();
            fechar();
        } catch (e) {
            setFalha(mensagemDeErro(e));
            setOcupado(false);
        }
    };

    return (
        <Secao titulo="Registrar pagamento">
            <Texto>Para dinheiro que você recebeu por fora. Libera mais um mês.</Texto>
            <Opcoes rotulo="Plano" opcoes={planos.map((p) => ({id: p.codigo, nome: p.nome}))} valor={plano} mudar={setPlano}/>
            <Opcoes rotulo="Forma" opcoes={METODOS} valor={metodo} mudar={setMetodo}/>
            <Campo rotulo="Valor (opcional)" placeholder={preco === undefined ? undefined : reais(preco)} keyboardType="decimal-pad" value={valor} erro={erros.valor} onChangeText={setValor}/>
            <Campo rotulo="Código do comprovante" maxLength={100} value={referencia} erro={erros.referencia} onChangeText={setReferencia}/>
            <Campo rotulo="Observação (opcional)" maxLength={1000} value={observacao} onChangeText={setObservacao}/>
            <Erro>{falha}</Erro>
            <View style={{flexDirection: "row", gap: 10}}>
                <Botao compacto titulo="Voltar" variante="contorno" style={{flex: 1}} disabled={ocupado} onPress={fechar}/>
                <Botao compacto titulo={ocupado ? "Salvando…" : "Salvar pagamento"} style={{flex: 1}} disabled={ocupado} onPress={() => void salvar()}/>
            </View>
        </Secao>
    );
}

const estilos = StyleSheet.create({
    pagamento: {flexDirection: "row", gap: 12, borderTopWidth: 1, borderTopColor: cores.linha, paddingTop: 12},
});
