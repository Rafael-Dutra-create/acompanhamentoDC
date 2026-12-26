import {router} from "expo-router";
import {useCallback} from "react";
import {StyleSheet, View} from "react-native";
import {BotaoSair} from "@/src/componentes/BotaoSair";
import {EmailESenha} from "@/src/componentes/EmailESenha";
import {Espera, Linha} from "@/src/componentes/equipe";
import {Secao} from "@/src/componentes/largas";
import {prazoDe, TelaSistema} from "@/src/componentes/sistema";
import {Texto} from "@/src/componentes/ui";
import {reais} from "@/src/servicos/escritorio";
import {Assinante, buscarPagina, buscarResumo} from "@/src/servicos/sistema";
import {marcaPadrao} from "@/src/tema";
import {useDados} from "@/src/utils/useDados";
import {useLargo} from "@/src/utils/useLargo";

const buscar = async () => {
    const [resumo, atrasados] = await Promise.all([buscarResumo(), buscarPagina<Assinante>("/plataforma/escritorios?situacao=atrasado&limite=5")]);
    return {resumo, atrasados};
};

export default function InicioDoSistema() {
    const largo = useLargo();
    const {dados, erro, recarregar} = useDados(useCallback(buscar, []));
    const r = dados?.resumo;
    const quantos = (n = 0) => String(n);
    const total = Object.values(r?.por_situacao ?? {}).reduce((soma, n) => soma + n, 0);

    return (
        <TelaSistema titulo="Administração do sistema" apoio={r && `${total} ${total === 1 ? "escritório cadastrado" : "escritórios cadastrados"}`}
                     acoes={!largo && <BotaoSair cor={marcaPadrao.cor}/>}>
            {(!r || !!erro) && <Espera erro={erro} recarregar={recarregar}/>}
            {r && (
                <View style={{flexDirection: largo ? "row" : "column", gap: largo ? 24 : 16}}>
                    <Secao titulo="Dinheiro" style={largo && {flex: 1}}>
                        <Dado nome="Recebido neste mês" valor={reais(r.recebido_mes_centavos)}/>
                        <Dado nome="Previsto por mês" valor={reais(r.mensal_centavos)}/>
                    </Secao>
                    <Secao titulo="Escritórios" style={largo && {flex: 1}}>
                        <Dado nome="Ativos" valor={quantos(r.por_situacao.ativo)}/>
                        <Dado nome="Em teste" valor={quantos(r.por_situacao.em_teste)}/>
                        <Dado nome="Atrasados" valor={quantos(r.por_situacao.atrasado)}/>
                        <Dado nome="Cancelados" valor={quantos(r.por_situacao.cancelado)}/>
                        <Dado nome="Com cortesia" valor={quantos(r.cortesias)}/>
                        <Dado nome="Bloqueados" valor={quantos(r.bloqueados)}/>
                    </Secao>
                </View>
            )}
            {dados && (
                <Secao titulo="Pagamento atrasado" style={{gap: 0}}>
                    {dados.atrasados.itens.length === 0 && <Texto>Nenhum escritório está com o pagamento atrasado.</Texto>}
                    {dados.atrasados.itens.map((e) => (
                        <Linha key={e.id} titulo={e.nome} apoio={prazoDe(e)} onPress={() => router.push({pathname: "/sistema/escritorio/[id]", params: {id: e.id}})}/>
                    ))}
                    {!!dados.atrasados.proximo_cursor && <Texto tipo="apoio">Há mais. Veja todos em Escritórios.</Texto>}
                </Secao>
            )}
            <EmailESenha cor={marcaPadrao.cor}/>
        </TelaSistema>
    );
}

function Dado({nome, valor}: {nome: string; valor: string}) {
    return (
        <View style={estilos.dado}>
            <Texto style={{flex: 1}}>{nome}</Texto>
            <Texto tipo="forte">{valor}</Texto>
        </View>
    );
}

const estilos = StyleSheet.create({
    dado: {flexDirection: "row", alignItems: "center", gap: 12, minHeight: 28},
});
