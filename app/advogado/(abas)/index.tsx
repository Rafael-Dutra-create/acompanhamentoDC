import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useCallback} from "react";
import {Pressable, ScrollView, StyleSheet, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {FaltaEnviar, ParaConferir, ProximasDatas, useAgendaEDocumentos} from "@/src/componentes/AgendaEDocumentos";
import {BotaoSair} from "@/src/componentes/BotaoSair";
import {AvisoAssinatura, Espera, Linha} from "@/src/componentes/equipe";
import {Colunas, Pagina, Secao} from "@/src/componentes/largas";
import {LinhaConversa} from "@/src/componentes/LinhaConversa";
import {PrazosDoInicio} from "@/src/componentes/prazos";
import {Sino} from "@/src/componentes/TelaAvisos";
import {Botao, Cartao, Coluna, Iniciais, Texto} from "@/src/componentes/ui";
import {useConversas} from "@/src/contexto/Conversas";
import {useEquipe} from "@/src/contexto/Equipe";
import {useSessao} from "@/src/contexto/Sessao";
import {resumo} from "@/src/servicos/conversas";
import {listarClientes, listarProcessos} from "@/src/servicos/equipe";
import {areas, cores, marcas} from "@/src/tema";
import {dataRelativa, diaDaSemana, diaEMes, diaLocal, hora} from "@/src/utils/datas";
import {useDados} from "@/src/utils/useDados";
import {useLargo} from "@/src/utils/useLargo";

const QUANTOS = 5;

export default function Inicio() {
    const {usuario} = useSessao();
    const {escritorio} = useEquipe();
    const largo = useLargo();
    const {top} = useSafeAreaInsets();
    const {conversas} = useConversas();
    const marca = marcas[escritorio.marca];
    const {cor, suave} = marca;
    const doEscritorio = conversas.filter((c) => c.escritorio_id === escritorio.id);
    const esperando = new Set(doEscritorio.filter((c) => c.ativa && c.ultima_mensagem?.do_cliente).map((c) => c.cliente_id)).size;
    const buscar = useCallback(async () => {
        const [clientes, processos] = await Promise.all([listarClientes(escritorio.id), listarProcessos(escritorio.id)]);
        return {clientes, processos};
    }, [escritorio.id]);
    const {dados, erro, recarregar} = useDados(buscar);
    const pendencias = useAgendaEDocumentos(escritorio.id);
    const hoje = diaLocal(new Date().toISOString());

    const recentes = [...dados?.processos ?? []].sort((a, b) => b.atualizadoEm.localeCompare(a.atualizadoEm)).slice(0, QUANTOS);
    const semAcesso = (dados?.clientes ?? []).filter((c) => c.ativo && !c.tem_acesso);

    const frase = esperando === 0 ? `Olá, ${usuario?.nome.split(" ")[0]}` : esperando === 1 ? "1 cliente espera sua resposta" : `${esperando} clientes esperam sua resposta`;

    const avisos = (
        <>
            {(!dados || !!erro) && <Espera erro={erro} recarregar={recarregar}/>}
            {!!dados && !erro && !!pendencias.erro && <Espera erro={pendencias.erro} recarregar={pendencias.recarregar}/>}
            {dados?.clientes.length === 0 && (
                <Cartao style={{gap: 12}}>
                    <Texto tipo="subtitulo">Comece pelo primeiro cliente</Texto>
                    <Texto>Cadastre o cliente, crie o processo dele e envie o convite para ele acompanhar pelo site.</Texto>
                    <Botao titulo="Cadastrar cliente" icone="add" cor={cor} onPress={() => router.push("/advogado/cliente/ficha")}/>
                </Cartao>
            )}
        </>
    );
    const secaoConversas = doEscritorio.length > 0 && (
        <View style={estilos.secao}>
            <Texto tipo="subtitulo">Conversas</Texto>
            <Cartao style={estilos.lista}>
                {doEscritorio.slice(0, QUANTOS).map((c) => (
                    <LinhaConversa key={c.id} conversa={c} souCliente={false} marca={marca} onPress={() => router.push({pathname: "/advogado/conversa", params: {id: c.id}})}/>
                ))}
            </Cartao>
            {doEscritorio.length > QUANTOS && <Botao compacto titulo="Ver todas as conversas" variante="contorno" cor={cor} onPress={() => router.push("/advogado/conversas")}/>}
        </View>
    );
    const mudancas = recentes.map((p) => (
        <Linha
            key={p.id}
            titulo={p.titulo}
            apoio={`${p.situacao}, ${dataRelativa(diaLocal(p.atualizadoEm)).toLowerCase()}`}
            inicio={<View style={[estilos.pasta, {backgroundColor: areas[p.area].cor}]}/>}
            onPress={() => router.push({pathname: "/advogado/processo/[id]", params: {id: p.id}})}
        />
    ));
    const secaoMudancas = recentes.length > 0 && (
        <View style={estilos.secao}>
            <Texto tipo="subtitulo">Últimas mudanças</Texto>
            <Cartao style={estilos.lista}>{mudancas}</Cartao>
        </View>
    );
    const convidar = semAcesso.slice(0, QUANTOS).map((c) => (
        <Linha
            key={c.id}
            titulo={c.nome}
            apoio="Conferir o convite"
            inicio={<Iniciais nome={c.nome} fundo={suave}/>}
            onPress={() => router.push({pathname: "/advogado/cliente/[id]", params: {id: c.id}})}
        />
    ));
    const maisSemAcesso = semAcesso.length > QUANTOS && <Texto tipo="apoio">E mais {semAcesso.length - QUANTOS}. Veja todos em Clientes.</Texto>;
    const secaoSemAcesso = semAcesso.length > 0 && (
        <View style={estilos.secao}>
            <Texto tipo="subtitulo">Ainda não entraram</Texto>
            <Cartao style={estilos.lista}>{convidar}</Cartao>
            {maisSemAcesso}
        </View>
    );

    if (largo) {
        const respondiveis = doEscritorio.filter((c) => c.ativa && c.ultima_mensagem?.do_cliente);
        const naLista = (respondiveis.length > 0 ? respondiveis : doEscritorio).slice(0, QUANTOS);
        return (
            <Pagina
                titulo={frase}
                apoio={`${diaDaSemana(hoje)}, ${diaEMes(hoje)}`}
                acoes={(
                    <>
                        {!!dados?.clientes.length && <Botao compacto titulo="Cadastrar cliente" icone="add" variante="contorno" cor={cor} onPress={() => router.push("/advogado/cliente/ficha")}/>}
                        {esperando > 0 && <Botao compacto titulo="Responder" icone="chatbox-outline" cor={cor} onPress={() => router.push("/advogado/conversas")}/>}
                    </>
                )}
            >
                <AvisoAssinatura/>
                {avisos}
                <Colunas
                    lado={(
                        <>
                            <ProximasDatas {...pendencias}/>
                            <FaltaEnviar {...pendencias}/>
                            {recentes.length > 0 && <Secao titulo="Últimas mudanças" style={{gap: 0}}>{mudancas}</Secao>}
                            {semAcesso.length > 0 && <Secao titulo="Ainda não entraram" style={{gap: 0}}>{convidar}{maisSemAcesso}</Secao>}
                        </>
                    )}
                >
                    <PrazosDoInicio cor={cor}/>
                    {naLista.length > 0 && (
                        <Secao titulo={respondiveis.length > 0 ? "Esperando sua resposta" : "Conversas"} style={{gap: 4}}>
                            {naLista.map((c) => {
                                const area = dados?.processos.find((p) => p.id === c.processo_id)?.area;
                                const quando = c.ultima_mensagem_em;
                                return (
                                    <Pressable key={c.id} accessibilityRole="button" onPress={() => router.push({pathname: "/advogado/conversa", params: {id: c.id}})}
                                               style={({pressed}) => [estilos.conversa, pressed && {opacity: 0.7}]}>
                                        <Iniciais nome={c.cliente} fundo={area ? areas[area].cor : suave}/>
                                        <View style={{flex: 2, minWidth: 0}}>
                                            <Texto tipo="forte" numberOfLines={1}>{c.cliente}</Texto>
                                            <Texto tipo="apoio" numberOfLines={1}>{c.processo ?? "Conversa geral"}</Texto>
                                        </View>
                                        <Texto numberOfLines={2} style={{flex: 3, minWidth: 0}}>{c.ultima_mensagem ? resumo(c.ultima_mensagem) : ""}</Texto>
                                        {quando && <Texto tipo="apoio">{diaLocal(quando) === hoje ? hora(quando) : diaEMes(diaLocal(quando))}</Texto>}
                                        <Ionicons name="chevron-forward" size={20} color={cores.tinta}/>
                                    </Pressable>
                                );
                            })}
                            {doEscritorio.length > naLista.length && <Botao compacto titulo="Ver todas as conversas" variante="contorno" cor={cor} onPress={() => router.push("/advogado/conversas")}/>}
                        </Secao>
                    )}
                    <ParaConferir {...pendencias} cor={cor}/>
                </Colunas>
            </Pagina>
        );
    }

    return (
        <View style={{flex: 1, backgroundColor: cores.fundo}}>
            <StatusBar style="light"/>
            <View style={{backgroundColor: cor, paddingTop: top}}>
                <Coluna style={estilos.topo}>
                    <View style={estilos.linhaTopo}>
                        <Texto style={{color: cores.branco, fontSize: 14}}>{diaDaSemana(hoje)}, {diaEMes(hoje)}</Texto>
                        <Sino rota="/advogado/avisos" cor={cor} fundo={cores.branco}/>
                    </View>
                    <Texto tipo="titulo" style={{color: cores.branco}}>
                        {frase}
                    </Texto>
                    <View style={estilos.linhaTopo}>
                        <Texto style={{flex: 1, color: cores.branco}}>{escritorio.nome}</Texto>
                        <BotaoSair cor={cores.branco}/>
                    </View>
                </Coluna>
            </View>
            <ScrollView>
                <Coluna style={estilos.conteudo}>
                    <AvisoAssinatura/>
                    {avisos}
                    <PrazosDoInicio cor={cor}/>
                    {secaoConversas}
                    <ProximasDatas {...pendencias}/>
                    <ParaConferir {...pendencias} cor={cor}/>
                    <FaltaEnviar {...pendencias}/>
                    {secaoMudancas}
                    {secaoSemAcesso}
                </Coluna>
            </ScrollView>
        </View>
    );
}

const estilos = StyleSheet.create({
    topo: {paddingHorizontal: 20, paddingTop: 20, paddingBottom: 20, gap: 4},
    linhaTopo: {flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12},
    conteudo: {paddingHorizontal: 20, paddingTop: 16, paddingBottom: 24, gap: 20},
    conversa: {flexDirection: "row", alignItems: "center", gap: 14, minHeight: 70, paddingVertical: 10, borderTopWidth: 1, borderTopColor: cores.linha},
    secao: {gap: 10},
    lista: {paddingVertical: 4},
    pasta: {width: 40, height: 34, borderRadius: 10, borderTopLeftRadius: 3},
});
