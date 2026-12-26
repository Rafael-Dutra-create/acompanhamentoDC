import {router, useLocalSearchParams} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {ScrollView, StyleSheet, View} from "react-native";
import {AcessoCliente, ConviteCliente, useCliente} from "@/src/componentes/cliente";
import {ClientesLargo} from "@/src/componentes/ClientesLargo";
import {Espera, irParaInicio} from "@/src/componentes/equipe";
import {PastaProcesso} from "@/src/componentes/PastaProcesso";
import {Botao, BotaoIcone, Cabecalho, Coluna, Rodape, Texto} from "@/src/componentes/ui";
import {podePublicar, useEquipe} from "@/src/contexto/Equipe";
import {cores, marcas} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";

function Estreito({id}: {id: number}) {
    const {escritorio} = useEquipe();
    const {cor} = marcas[escritorio.marca];
    const {dados, erro, recarregar} = useCliente(id);
    const cliente = dados?.cliente;
    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style="dark"/>
            <Cabecalho
                titulo={cliente?.nome ?? "Cliente"}
                apoio={cliente && (cliente.telefone || cliente.email)}
                aoVoltarSemHistorico={irParaInicio}
                direita={cliente && <BotaoIcone icone="create-outline" rotulo="Editar cadastro" onPress={() => router.push({pathname: "/advogado/cliente/ficha", params: {id}})}/>}
            />
            <ScrollView style={{flex: 1}}>
                <Coluna style={estilos.conteudo}>
                    {(!dados || !!erro) && <Espera erro={erro} recarregar={recarregar}/>}
                    {cliente && <ConviteCliente cliente={cliente} expiraEm={dados.convite?.expira_em} recarregar={recarregar}/>}
                    {dados?.processos.map((p) => (
                        <PastaProcesso key={p.id} processo={p} naoLidas={0} onPress={() => router.push({pathname: "/advogado/processo/[id]", params: {id: p.id}})}/>
                    ))}
                    {dados?.processos.length === 0 && <Texto>Nenhum processo cadastrado para este cliente.</Texto>}
                    {cliente && <AcessoCliente cliente={cliente} recarregar={recarregar}/>}
                </Coluna>
            </ScrollView>
            {cliente?.ativo && (
                <Rodape>
                    <View style={{flexDirection: "row", gap: 10}}>
                        <Botao titulo="Conversar" icone="chatbox-outline" variante="contorno" cor={cor} style={{flex: 1}} onPress={() => router.push({pathname: "/advogado/conversa", params: {cliente: id}})}/>
                        {podePublicar(escritorio) && (
                            <Botao titulo="Novo processo" cor={cor} style={{flex: 1}} disabled={!escritorio.podeCadastrar} onPress={() => router.push({pathname: "/advogado/processo/ficha", params: {cliente: id}})}/>
                        )}
                    </View>
                </Rodape>
            )}
        </View>
    );
}

export default function ClienteDoEscritorio() {
    const id = Number(useLocalSearchParams<{id: string}>().id);
    return useLargo() ? <ClientesLargo key={id} aberto={id}/> : <Estreito id={id}/>;
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 8, paddingBottom: 24, gap: 16},
});
