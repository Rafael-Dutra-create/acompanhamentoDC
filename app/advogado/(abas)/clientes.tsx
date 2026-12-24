import {router} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useCallback, useState} from "react";
import {FlatList, StyleSheet, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {ClientesLargo} from "@/src/componentes/ClientesLargo";
import {AvisoAssinatura, Espera, Linha} from "@/src/componentes/equipe";
import {Botao, Campo, Cartao, Coluna, Iniciais, Texto} from "@/src/componentes/ui";
import {useEquipe} from "@/src/contexto/Equipe";
import {listarClientes} from "@/src/servicos/equipe";
import {cores, marcas} from "@/src/tema";
import {simples} from "@/src/utils/texto";
import {useDados} from "@/src/utils/useDados";
import {useLargo} from "@/src/utils/useLargo";

function Estreito() {
    const {escritorio} = useEquipe();
    const {top} = useSafeAreaInsets();
    const {cor, suave} = marcas[escritorio.marca];
    const [busca, setBusca] = useState("");
    const {dados, erro, recarregar} = useDados(useCallback(() => listarClientes(escritorio.id), [escritorio.id]));
    const termo = simples(busca);
    const lista = (dados ?? []).filter((c) => simples(`${c.nome} ${c.email}`).includes(termo));

    return (
        <View style={{flex: 1, backgroundColor: cores.fundo, paddingTop: top}}>
            <StatusBar style="dark"/>
            <Coluna style={estilos.topo}>
                <View style={estilos.linha}>
                    <Texto tipo="titulo" style={{flex: 1}}>Clientes</Texto>
                    <Botao compacto titulo="Cadastrar" icone="add" cor={cor} disabled={!escritorio.podeCadastrar} onPress={() => router.push("/advogado/cliente/ficha")}/>
                </View>
                <AvisoAssinatura/>
                <Campo rotulo="Buscar" placeholder="Nome ou e-mail" autoCapitalize="none" autoCorrect={false} value={busca} onChangeText={setBusca}/>
                {(!dados || !!erro) && <Espera erro={erro} recarregar={recarregar}/>}
            </Coluna>
            <FlatList
                data={lista}
                keyExtractor={(c) => String(c.id)}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{paddingBottom: 24}}
                ListEmptyComponent={dados && (
                    <Coluna style={{paddingHorizontal: 20}}>
                        <Texto>{dados.length > 0 ? "Nenhum cliente com esse nome ou e-mail." : "Nenhum cliente cadastrado ainda."}</Texto>
                    </Coluna>
                )}
                renderItem={({item: c}) => (
                    <Coluna style={{paddingHorizontal: 20, paddingBottom: 8}}>
                        <Cartao style={{paddingVertical: 2}}>
                            <Linha
                                titulo={c.nome}
                                apoio={[
                                    `${c.total_processos} ${c.total_processos === 1 ? "processo" : "processos"}`,
                                    !c.ativo ? "inativo" : !c.tem_acesso && "ainda não entrou",
                                ].filter(Boolean).join(", ")}
                                inicio={<Iniciais nome={c.nome} fundo={suave}/>}
                                onPress={() => router.push({pathname: "/advogado/cliente/[id]", params: {id: c.id}})}
                            />
                        </Cartao>
                    </Coluna>
                )}
            />
        </View>
    );
}

export default function Clientes() {
    const {escritorio} = useEquipe();
    return useLargo() ? <ClientesLargo key={escritorio.id}/> : <Estreito/>;
}

const estilos = StyleSheet.create({
    topo: {paddingHorizontal: 20, paddingTop: 20, paddingBottom: 14, gap: 14},
    linha: {flexDirection: "row", alignItems: "center", gap: 12},
});
