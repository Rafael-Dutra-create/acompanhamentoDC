import {useState} from "react";
import {StyleSheet, View} from "react-native";
import {Espera, Etiqueta, Opcoes} from "@/src/componentes/equipe";
import {Secao} from "@/src/componentes/largas";
import {ComMotivo, TelaSistema, VerMais} from "@/src/componentes/sistema";
import {Botao, Campo, Texto} from "@/src/componentes/ui";
import {ContaDoSistema, mudarConta} from "@/src/servicos/sistema";
import {cores} from "@/src/tema";
import {useCalmo, useLista} from "@/src/utils/useLista";

const FILTROS = [{id: "", nome: "Todas"}, {id: "&ativo=true", nome: "Ativas"}, {id: "&ativo=false", nome: "Desativadas"}];

function vinculos({escritorios, total_como_cliente: n}: ContaDoSistema): string {
    const partes = [escritorios && `Trabalha em ${escritorios}`, n > 0 && `Cliente de ${n} ${n === 1 ? "escritório" : "escritórios"}`].filter(Boolean);
    return partes.join(". ") || "Sem vínculo com escritórios";
}

export default function Contas() {
    const [busca, setBusca] = useState("");
    const [filtro, setFiltro] = useState("");
    const [mudando, setMudando] = useState<number | null>(null);
    const lista = useLista<ContaDoSistema>(`/plataforma/usuarios?busca=${encodeURIComponent(useCalmo(busca))}${filtro}`);
    const {itens, erro, recarregar} = lista;

    return (
        <TelaSistema titulo="Contas" apoio="Todas as pessoas que entram no sistema">
            <Campo rotulo="Buscar" placeholder="Nome ou e-mail" autoCapitalize="none" autoCorrect={false} value={busca} onChangeText={setBusca}/>
            <Opcoes rotulo="Mostrar" opcoes={FILTROS} valor={filtro} mudar={setFiltro}/>
            {(!itens || !!erro) && <Espera erro={erro} recarregar={recarregar}/>}
            {itens?.length === 0 && <Texto>Nenhuma conta encontrada.</Texto>}
            {!!itens?.length && (
                <Secao style={{paddingVertical: 4, gap: 0}}>
                    {itens.map((c, i) => (
                        <View key={c.id} style={[estilos.conta, i > 0 && estilos.divisa]}>
                            <View style={estilos.linha}>
                                <View style={{flex: 1, minWidth: 0}}>
                                    <Texto tipo="forte">{c.nome}</Texto>
                                    <Texto tipo="apoio">{c.email}</Texto>
                                    <Texto tipo="apoio">{vinculos(c)}</Texto>
                                </View>
                                {!c.ativo && <Etiqueta fundo={cores.neutro}>Desativada</Etiqueta>}
                                {mudando !== c.id && (
                                    <Botao compacto titulo={c.ativo ? "Desativar" : "Reativar"} rotulo={`${c.ativo ? "Desativar" : "Reativar"} ${c.nome}`} variante="contorno"
                                           cor={c.ativo ? cores.erro : cores.sucesso} onPress={() => setMudando(c.id)}/>
                                )}
                            </View>
                            {!c.ativo && !!c.motivo && <Texto tipo="apoio">Motivo: {c.motivo}</Texto>}
                            {mudando === c.id && (
                                <ComMotivo
                                    titulo={`${c.ativo ? "Desativar" : "Reativar"} a conta de ${c.nome}?`}
                                    texto={c.ativo ? "A pessoa sai na hora de todos os aparelhos e não consegue mais entrar." : "A pessoa volta a entrar com a mesma senha."}
                                    acao={c.ativo ? "Sim, desativar" : "Sim, reativar"} grave={c.ativo}
                                    confirmar={async (motivo) => {
                                        await mudarConta(c.id, !c.ativo, motivo);
                                        await recarregar();
                                    }}
                                    fechar={() => setMudando(null)}
                                />
                            )}
                        </View>
                    ))}
                </Secao>
            )}
            <VerMais {...lista}/>
        </TelaSistema>
    );
}

const estilos = StyleSheet.create({
    conta: {paddingVertical: 14, gap: 8},
    divisa: {borderTopWidth: 1, borderTopColor: cores.linha},
    linha: {flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12},
});
