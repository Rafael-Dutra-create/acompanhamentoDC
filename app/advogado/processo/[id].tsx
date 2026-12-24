import {router, useLocalSearchParams} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useCallback, useState} from "react";
import {Ionicons} from "@expo/vector-icons";
import {Pressable, ScrollView, StyleSheet, View} from "react-native";
import {CompromissosDoProcesso, Etapas} from "@/src/componentes/compromissos";
import {Selo, useDocumentos} from "@/src/componentes/documentos";
import {Pedido} from "@/src/componentes/DocumentosEscritorio";
import {Espera, Etiqueta, irParaInicio, Linha} from "@/src/componentes/equipe";
import {FormularioAndamento} from "@/src/componentes/FormularioAndamento";
import {Capa, Colunas, Pagina, Secao} from "@/src/componentes/largas";
import {Botao, BotaoIcone, Cabecalho, Cartao, Coluna, Rodape, Texto, voltar} from "@/src/componentes/ui";
import {podePublicar, useEquipe} from "@/src/contexto/Equipe";
import {AndamentoDaEquipe, buscarProcesso, listarAndamentos, ProcessoDaEquipe} from "@/src/servicos/equipe";
import {areas, cores, marcas} from "@/src/tema";
import {dataRelativa} from "@/src/utils/datas";
import {useDados} from "@/src/utils/useDados";
import {useLargo} from "@/src/utils/useLargo";

function DocumentosPedidos({processoId, cor}: {processoId: number; cor: string}) {
    const {dados, erro} = useDocumentos(processoId);
    return (
        <Cartao style={{gap: 10}}>
            <Texto tipo="subtitulo">Documentos pedidos</Texto>
            {!!erro && <Texto accessibilityLiveRegion="polite">{erro}</Texto>}
            {dados?.pedidos.length === 0 && <Texto>Nenhum documento pedido ainda.</Texto>}
            {dados?.pedidos.map((p) => (
                <View key={p.id} style={{flexDirection: "row", alignItems: "center", gap: 10}}>
                    <Texto style={{flex: 1, fontSize: 15}}>{p.nome}</Texto>
                    <Selo status={p.status}/>
                </View>
            ))}
            {!!dados?.pedidos.length && <Botao compacto titulo="Ver a lista" variante="contorno" cor={cor} onPress={() => router.push({pathname: "/advogado/processo/documentos", params: {id: processoId}})}/>}
            <Botao compacto titulo="Pedir documentos" icone="add" variante="contorno" cor={cor} onPress={() => router.push({pathname: "/advogado/processo/pedir", params: {id: processoId}})}/>
        </Cartao>
    );
}

function Andamentos({processoId, andamentos, cor, publica}: {processoId: number; andamentos: AndamentoDaEquipe[]; cor: string; publica: boolean}) {
    return (
        <View>
            {andamentos.map((a, i) => {
                // O assistente só mexe nos internos.
                const podeMudar = publica || !a.visivel;
                return (
                    <Pressable
                        key={a.id}
                        accessibilityRole={podeMudar ? "button" : undefined}
                        accessibilityHint={podeMudar ? "Abre para editar" : undefined}
                        disabled={!podeMudar}
                        onPress={() => router.push({pathname: "/advogado/processo/andamento", params: {processo: processoId, id: a.id}})}
                        style={({pressed}) => ({flexDirection: "row", gap: 14, opacity: pressed ? 0.7 : 1})}
                    >
                        <View style={{alignItems: "center"}}>
                            <View style={[estilos.ponto, a.visivel && {backgroundColor: cor, borderColor: cor}]}/>
                            {i < andamentos.length - 1 && <View style={estilos.fio}/>}
                        </View>
                        <View style={{flex: 1, paddingBottom: 20, gap: 2}}>
                            <Texto tipo="apoio">{dataRelativa(a.data)}, por {a.autor}</Texto>
                            <Texto tipo="forte" style={{fontSize: 17}}>{a.titulo}</Texto>
                            {!!a.explicacao && <Texto style={{fontSize: 15}}>{a.explicacao}</Texto>}
                            {!a.visivel && <View style={{marginTop: 4}}><Etiqueta fundo={cores.neutro}>Só a equipe vê</Etiqueta></View>}
                        </View>
                    </Pressable>
                );
            })}
            {andamentos.length === 0 && <Texto>Nenhum andamento ainda. Publique o primeiro para o cliente saber em que ponto está.</Texto>}
        </View>
    );
}

function PedidosNoProcesso({processo, cor}: {processo: ProcessoDaEquipe; cor: string}) {
    const {dados, erro, recarregar} = useDocumentos(processo.id);
    const params = {id: processo.id};
    return (
        <Secao titulo="Documentos pedidos" acao={<Botao compacto titulo="Pedir" icone="add" variante="contorno" cor={cor} onPress={() => router.push({pathname: "/advogado/processo/pedir", params})}/>}>
            {!!erro && <Texto accessibilityLiveRegion="polite">{erro}</Texto>}
            {dados?.pedidos.length === 0 && <Texto>Nenhum documento pedido ainda.</Texto>}
            <View>
                {dados?.pedidos.map((p) => (
                    <Pedido key={p.id} emLista pedido={p} envio={dados.envios.find((e) => e.id === p.envio?.id)} processoId={processo.id} comNome={processo.clientes.length > 1} cor={cor} recarregar={recarregar}/>
                ))}
            </View>
            {!!dados?.pedidos.length && <Botao compacto titulo="Ver documentos e envios" variante="contorno" cor={cor} onPress={() => router.push({pathname: "/advogado/processo/documentos", params})}/>}
        </Secao>
    );
}

function Largo({processo, andamentos, recarregar}: {processo: ProcessoDaEquipe; andamentos: AndamentoDaEquipe[]; recarregar: () => Promise<void>}) {
    const {escritorio} = useEquipe();
    const {cor} = marcas[escritorio.marca];
    const publica = podePublicar(escritorio);
    const [escrevendo, setEscrevendo] = useState(false);
    const {id, clientes} = processo;
    const unico = clientes.length === 1 ? clientes[0] : null;
    const conversar = (cliente: number) => router.push({pathname: "/advogado/conversa", params: {cliente, processo: id}});
    return (
        <Pagina>
            <Capa
                cor={areas[processo.area].cor}
                voltarPara={{nome: unico?.nome ?? "Clientes", onPress: () => voltar(() => router.replace("/advogado/clientes"))}}
                titulo={processo.titulo}
                apoio={`${processo.areaNome}, ${processo.numero.replace("Ainda", "ainda")}`}
                acoes={(
                    <>
                        {publica && <Botao compacto titulo="Editar" icone="create-outline" variante="contorno" cor={cores.tinta} style={estilos.naCapa} onPress={() => router.push({pathname: "/advogado/processo/ficha", params: {id}})}/>}
                        {clientes.length > 0 && <Botao compacto titulo="Enviar documentos" icone="mail-outline" variante="contorno" cor={cores.tinta} style={estilos.naCapa} onPress={() => router.push({pathname: "/advogado/processo/documentos", params: {id, aba: "enviar"}})}/>}
                        {unico && <Botao compacto titulo="Conversar" icone="chatbox-outline" variante="contorno" cor={cores.tinta} style={{borderColor: cores.branco}} onPress={() => conversar(unico.id)}/>}
                    </>
                )}
            >
                {processo.etapa && <Etapas etapa={processo.etapa}/>}
            </Capa>
            <Colunas
                lado={(
                    <>
                        <CompromissosDoProcesso processoId={id} area={processo.area} cor={cor} podeMudar={publica}/>
                        <Secao titulo={processo.situacao} style={{gap: 6}}>
                            {!!processo.descricao && <Texto>{processo.descricao}</Texto>}
                            <Texto tipo="apoio">Responsável: {processo.responsavel}</Texto>
                        </Secao>
                        {clientes.length > 1 && (
                            <Secao titulo="Clientes neste processo" style={{gap: 0}}>
                                {clientes.map((c) => <Linha key={c.id} titulo={`Conversar com ${c.nome}`} apoio="Sobre este processo" onPress={() => conversar(c.id)}/>)}
                            </Secao>
                        )}
                        {clientes.length > 0 && <PedidosNoProcesso processo={processo} cor={cor}/>}
                    </>
                )}
            >
                <Secao titulo="Andamentos" acao={!escrevendo && <Botao compacto titulo="Novo andamento" icone="add" cor={cor} onPress={() => setEscrevendo(true)}/>}>
                    {escrevendo && (
                        <FormularioAndamento
                            processo={processo}
                            aoFechar={(salvou) => {
                                setEscrevendo(false);
                                if (salvou) void recarregar();
                            }}
                        />
                    )}
                    <Andamentos processoId={id} andamentos={andamentos} cor={cor} publica={publica}/>
                </Secao>
            </Colunas>
        </Pagina>
    );
}

export default function ProcessoDoEscritorio() {
    const id = Number(useLocalSearchParams<{id: string}>().id);
    const {escritorio} = useEquipe();
    const {cor} = marcas[escritorio.marca];
    const buscar = useCallback(async () => {
        const [processo, andamentos] = await Promise.all([buscarProcesso(id), listarAndamentos(id)]);
        return {processo, andamentos};
    }, [id]);
    const {dados, erro, recarregar} = useDados(buscar);
    const processo = dados?.processo;
    const publica = podePublicar(escritorio);

    if (useLargo() && dados) return <Largo processo={dados.processo} andamentos={dados.andamentos} recarregar={recarregar}/>;

    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style="dark"/>
            <Cabecalho
                titulo={processo?.titulo ?? "Processo"}
                fundo={processo && areas[processo.area].cor}
                aoVoltarSemHistorico={irParaInicio}
                direita={processo && publica && <BotaoIcone icone="create-outline" rotulo="Editar processo" onPress={() => router.push({pathname: "/advogado/processo/ficha", params: {id}})}/>}
            >
                {processo && (
                    <View style={estilos.resumo}>
                        <Texto style={{fontSize: 14}}>{processo.clientes.map((c) => c.nome).join(", ") || "Sem cliente"}</Texto>
                        <Texto style={{fontSize: 14}}>{processo.numero}</Texto>
                        {processo.etapa && <View style={{marginTop: 12}}><Etapas etapa={processo.etapa}/></View>}
                    </View>
                )}
            </Cabecalho>
            <ScrollView style={{flex: 1}} keyboardShouldPersistTaps="handled">
                <Coluna style={estilos.conteudo}>
                    {(!dados || !!erro) && <Espera erro={erro} recarregar={recarregar}/>}
                    {processo && (
                        <Cartao style={{gap: 4}}>
                            <Texto tipo="subtitulo">{processo.situacao}</Texto>
                            {!!processo.descricao && <Texto>{processo.descricao}</Texto>}
                            <Texto tipo="apoio">Responsável: {processo.responsavel}</Texto>
                        </Cartao>
                    )}
                    {processo && (
                        <Cartao style={{paddingVertical: 2}}>
                            {processo.clientes.map((c) => (
                                <Linha
                                    key={c.id}
                                    titulo={`Conversar com ${c.nome}`}
                                    apoio="Sobre este processo"
                                    inicio={<Ionicons name="chatbox-outline" size={22} color={cores.tinta}/>}
                                    onPress={() => router.push({pathname: "/advogado/conversa", params: {cliente: c.id, processo: id}})}
                                />
                            ))}
                            <Linha titulo="Documentos" apoio="Pedir, enviar e ver o que já foi" inicio={<Ionicons name="mail-outline" size={22} color={cores.tinta}/>} onPress={() => router.push({pathname: "/advogado/processo/documentos", params: {id}})}/>
                        </Cartao>
                    )}
                    {processo && <CompromissosDoProcesso processoId={id} area={processo.area} cor={cor} podeMudar={publica}/>}
                    {processo && processo.clientes.length > 0 && <DocumentosPedidos processoId={id} cor={cor}/>}
                    {dados && <Texto tipo="subtitulo">Andamentos</Texto>}
                    {dados && <Andamentos processoId={id} andamentos={dados.andamentos} cor={cor} publica={publica}/>}
                </Coluna>
            </ScrollView>
            {processo && (
                <Rodape>
                    <Botao titulo="Novo andamento" icone="add" cor={cor} onPress={() => router.push({pathname: "/advogado/processo/andamento", params: {processo: id}})}/>
                </Rodape>
            )}
        </View>
    );
}

const estilos = StyleSheet.create({
    resumo: {paddingHorizontal: 20, paddingBottom: 18},
    conteudo: {padding: 20, gap: 16},
    naCapa: {backgroundColor: "transparent", borderColor: "transparent"},
    ponto: {width: 16, height: 16, borderRadius: 8, borderWidth: 3, borderColor: cores.bordaCampo, backgroundColor: cores.branco, marginTop: 3},
    fio: {width: 2, flex: 1, backgroundColor: "#C9C3CE"},
});
