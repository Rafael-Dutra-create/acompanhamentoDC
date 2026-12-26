import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {useCallback, useState} from "react";
import {Pressable, StyleSheet, View} from "react-native";
import {podePublicar, useEquipe} from "@/src/contexto/Equipe";
import {ClienteDoEscritorio, listarClientes} from "@/src/servicos/equipe";
import {areas, cores, marcas} from "@/src/tema";
import {faltam, simples} from "@/src/utils/texto";
import {useDados} from "@/src/utils/useDados";
import {AcessoCliente, ConviteCliente, FormularioCliente, useCliente} from "./cliente";
import {AvisoAssinatura, Espera, irParaInicio} from "./equipe";
import {Colunas, Pagina, Secao, Tabela} from "./largas";
import {Botao, BotaoIcone, Campo, Iniciais, Texto, voltar} from "./ui";

const acesso = (c: ClienteDoEscritorio) => (!c.ativo ? "Inativo" : c.tem_acesso ? "Ativo" : "Ainda não entrou");

function documentos({documentos_a_conferir: conferir, documentos_pendentes: pendentes}: ClienteDoEscritorio): string {
    if (conferir) return `${conferir} para conferir`;
    return pendentes ? faltam(pendentes) : "Nada pendente";
}

function Detalhes({id, editando, aoMudar}: {id: number; editando: boolean; aoMudar: () => Promise<void>}) {
    const {escritorio} = useEquipe();
    const {cor} = marcas[escritorio.marca];
    const {dados, erro, recarregar} = useCliente(id);
    if (!dados) return <Espera erro={erro} recarregar={recarregar}/>;
    const {cliente, processos, convite} = dados;
    const fechar = <BotaoIcone icone="close" rotulo="Fechar" fundo={cores.fundo} onPress={() => voltar(irParaInicio)}/>;
    if (editando) return <Secao titulo="Editar cliente" acao={fechar}><FormularioCliente solto cliente={cliente}/></Secao>;
    return (
        <>
            <Secao>
                <View style={estilos.linha}>
                    <View style={{flex: 1}}>
                        <Texto tipo="subtitulo" style={{fontSize: 24, lineHeight: 29}}>{cliente.nome}</Texto>
                        <Texto selectable tipo="apoio">{[cliente.email, cliente.telefone].filter(Boolean).join(", ")}</Texto>
                    </View>
                    <BotaoIcone icone="create-outline" rotulo="Editar cadastro" fundo={cores.fundo} onPress={() => router.push({pathname: "/advogado/cliente/ficha", params: {id}})}/>
                </View>
                {cliente.ativo && (
                    <View style={estilos.linha}>
                        <Botao compacto titulo="Conversar" icone="chatbox-outline" cor={cor} style={{flex: 1}} onPress={() => router.push({pathname: "/advogado/conversa", params: {cliente: id}})}/>
                        {podePublicar(escritorio) && (
                            <Botao compacto titulo="Novo processo" variante="contorno" cor={cor} style={{flex: 1}} disabled={!escritorio.podeCadastrar} onPress={() => router.push({pathname: "/advogado/processo/ficha", params: {cliente: id}})}/>
                        )}
                    </View>
                )}
                {processos.map((p) => (
                    <Pressable key={p.id} accessibilityRole="button" onPress={() => router.push({pathname: "/advogado/processo/[id]", params: {id: p.id}})}
                               style={({pressed}) => [estilos.processo, {backgroundColor: areas[p.area].cor}, pressed && {opacity: 0.85}]}>
                        <View style={{flex: 1}}>
                            <Texto style={{fontSize: 14, lineHeight: 19}}>{p.areaNome}</Texto>
                            <Texto tipo="subtitulo" style={{fontSize: 18, lineHeight: 23}}>{p.titulo}</Texto>
                            <Texto style={{fontSize: 14, lineHeight: 19}}>{p.situacao}</Texto>
                        </View>
                        <Ionicons name="chevron-forward" size={20} color={cores.tinta}/>
                    </Pressable>
                ))}
                {processos.length === 0 && <Texto>Nenhum processo cadastrado para este cliente.</Texto>}
            </Secao>
            <ConviteCliente cliente={cliente} expiraEm={convite?.expira_em} recarregar={recarregar}/>
            <AcessoCliente cliente={cliente} recarregar={async () => {
                await Promise.all([recarregar(), aoMudar()]);
            }}/>
        </>
    );
}

/** Lista à esquerda e o cliente aberto ao lado. `ficha`: o cadastro ocupa a coluna do lado, novo ou do cliente aberto. */
export function ClientesLargo({aberto, ficha}: {aberto?: number; ficha?: boolean}) {
    const {escritorio} = useEquipe();
    const {cor, suave} = marcas[escritorio.marca];
    const [busca, setBusca] = useState("");
    const [escolhido, setEscolhido] = useState(aberto);
    const {dados, erro, recarregar} = useDados(useCallback(() => listarClientes(escritorio.id), [escritorio.id]));
    const termo = simples(busca);
    const lista = (dados ?? []).filter((c) => simples(`${c.nome} ${c.email}`).includes(termo));
    const novo = ficha && !aberto;
    const id = novo ? undefined : escolhido ?? dados?.[0]?.id;

    return (
        <Pagina
            titulo="Clientes"
            apoio={dados ? `${dados.length} ${dados.length === 1 ? "cliente" : "clientes"}` : undefined}
            acoes={!novo && <Botao compacto titulo="Cadastrar cliente" icone="add" cor={cor} disabled={!escritorio.podeCadastrar} onPress={() => router.push("/advogado/cliente/ficha")}/>}
        >
            <AvisoAssinatura/>
            <Colunas
                lado={novo ? (
                    <Secao titulo="Novo cliente" acao={<BotaoIcone icone="close" rotulo="Fechar" fundo={cores.fundo} onPress={() => voltar(irParaInicio)}/>}>
                        <FormularioCliente solto/>
                    </Secao>
                ) : id !== undefined && <Detalhes key={id} id={id} editando={!!ficha} aoMudar={recarregar}/>}
            >
                <Campo rotulo="Buscar" placeholder="Nome ou e-mail" autoCapitalize="none" autoCorrect={false} value={busca} onChangeText={setBusca}/>
                {(!dados || !!erro) && <Espera erro={erro} recarregar={recarregar}/>}
                {dados && lista.length === 0 && <Texto>{dados.length > 0 ? "Nenhum cliente com esse nome ou e-mail." : "Nenhum cliente cadastrado ainda."}</Texto>}
                {lista.length > 0 && (
                    <Secao style={{paddingHorizontal: 8, paddingVertical: 8}}>
                        <Tabela
                            colunas={["Cliente", "Processos", "Documentos", "Acesso"]}
                            larguras={[3.6, 1.3, 1.9, 1.7]}
                            suave={suave}
                            linhas={lista.map((c) => ({
                                id: c.id,
                                marcada: c.id === id,
                                onPress: () => (ficha ? router.replace({pathname: "/advogado/cliente/[id]", params: {id: c.id}}) : setEscolhido(c.id)),
                                celulas: [
                                    <View key="nome" style={estilos.linha}>
                                        <Iniciais nome={c.nome} fundo={c.id === id ? cores.branco : suave}/>
                                        <View style={{flex: 1, minWidth: 0}}>
                                            <Texto tipo="forte" numberOfLines={1}>{c.nome}</Texto>
                                            <Texto tipo="apoio" numberOfLines={1}>{c.email}</Texto>
                                        </View>
                                    </View>,
                                    c.total_processos ? String(c.total_processos) : "Nenhum",
                                    documentos(c),
                                    acesso(c),
                                ],
                            }))}
                        />
                    </Secao>
                )}
            </Colunas>
        </Pagina>
    );
}

const estilos = StyleSheet.create({
    linha: {flexDirection: "row", alignItems: "center", gap: 12},
    processo: {flexDirection: "row", alignItems: "center", gap: 10, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 12},
});
