import {router} from "expo-router";
import {useState} from "react";
import {View} from "react-native";
import {SeloAssinatura} from "@/src/componentes/assinatura";
import {Espera, Linha, Opcoes} from "@/src/componentes/equipe";
import {Secao, Tabela} from "@/src/componentes/largas";
import {planoDe, prazoDe, TelaSistema, VerMais} from "@/src/componentes/sistema";
import {Campo, Texto} from "@/src/componentes/ui";
import type {Assinante} from "@/src/servicos/sistema";
import {useCalmo, useLista} from "@/src/utils/useLista";
import {useLargo} from "@/src/utils/useLargo";

const FILTROS = [
    {id: "", nome: "Todos"},
    {id: "situacao=ativo", nome: "Ativos"},
    {id: "situacao=em_teste", nome: "Em teste"},
    {id: "situacao=atrasado", nome: "Atrasados"},
    {id: "situacao=cancelado", nome: "Cancelados"},
    {id: "bloqueada=true", nome: "Bloqueados"},
];

export default function Escritorios() {
    const largo = useLargo();
    const [busca, setBusca] = useState("");
    const [filtro, setFiltro] = useState("");
    const lista = useLista<Assinante>(`/plataforma/escritorios?busca=${encodeURIComponent(useCalmo(busca))}${filtro && `&${filtro}`}`);
    const {itens, erro, recarregar} = lista;
    const abrir = (id: number) => router.push({pathname: "/sistema/escritorio/[id]", params: {id}});

    return (
        <TelaSistema titulo="Escritórios" apoio="Quem usa o sistema e como está a assinatura">
            <Campo rotulo="Buscar" placeholder="Nome, CPF, CNPJ ou e-mail do responsável" autoCapitalize="none" autoCorrect={false} value={busca} onChangeText={setBusca}/>
            <Opcoes rotulo="Situação" opcoes={FILTROS} valor={filtro} mudar={setFiltro}/>
            {(!itens || !!erro) && <Espera erro={erro} recarregar={recarregar}/>}
            {itens?.length === 0 && <Texto>Nenhum escritório encontrado.</Texto>}
            {!!itens?.length && (
                <Secao style={{paddingVertical: 8, gap: 0}}>
                    {largo ? (
                        <Tabela
                            colunas={["Escritório", "Plano", "Prazo", "Processos", "Situação"]}
                            larguras={[3.2, 1.6, 2.2, 1.2, 1.3]}
                            linhas={itens.map((e) => ({
                                id: e.id,
                                onPress: () => abrir(e.id),
                                celulas: [
                                    <View key="nome">
                                        <Texto tipo="forte" numberOfLines={1}>{e.nome}</Texto>
                                        <Texto tipo="apoio" numberOfLines={1}>{e.responsavel_email ?? "Sem responsável"}</Texto>
                                    </View>,
                                    planoDe(e), prazoDe(e), String(e.processos),
                                    <View key="situacao" style={{alignItems: "flex-start"}}><SeloAssinatura assinatura={e}/></View>,
                                ],
                            }))}
                        />
                    ) : itens.map((e) => <Linha key={e.id} titulo={e.nome} apoio={`${planoDe(e)}. ${prazoDe(e)}`} fim={<SeloAssinatura assinatura={e}/>} onPress={() => abrir(e.id)}/>)}
                </Secao>
            )}
            <VerMais {...lista}/>
        </TelaSistema>
    );
}
