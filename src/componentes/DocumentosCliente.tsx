import {Ionicons} from "@expo/vector-icons";
import {StatusBar} from "expo-status-bar";
import {ReactNode, useState} from "react";
import {ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View} from "react-native";
import {mensagemDeErro} from "@/src/servicos/api";
import {emAberto, encontrei, Escolhido, MAX_ARQUIVOS, naoTenho, PedidoDocumento} from "@/src/servicos/documentos";
import {cores} from "@/src/tema";
import {faltam} from "@/src/utils/texto";
import {useLargo} from "@/src/utils/useLargo";
import {AreaSoltar, ArquivoEscolhido, Enviados, noDia, problemaNoEmail, Quadro, quantosArquivos, Selo, useDocumentos, useEnvio} from "./documentos";
import {Colunas, Pagina, Secao} from "./largas";
import {Botao, Cabecalho, Campo, Cartao, Coluna, Rodape, Texto, voltar} from "./ui";

function apoioDe(p: PedidoDocumento): string {
    if (p.status === "refazer") return `Pedido de novo: ${noDia(p.atualizado_em)}`;
    if (p.status === "recebido") return `O escritório recebeu: ${noDia(p.recebido_em ?? p.atualizado_em)}`;
    if (p.status === "nao_tem") return `Você avisou: ${p.resposta}`;
    if (p.status === "enviado") return problemaNoEmail(p) || `${quantosArquivos(p.envio?.arquivos.length ?? 0)}, o escritório vai conferir`;
    return `Pedido: ${noDia(p.created_at)}`;
}

function Pedido({pedido, arquivos, cor, ocupado, aoAnexar, aoTirar, recarregar}: {
    pedido: PedidoDocumento; arquivos: Escolhido[]; cor: string; ocupado: boolean;
    aoAnexar: () => void; aoTirar: (arquivo: Escolhido) => void; recarregar: () => Promise<void>;
}) {
    const [explicando, setExplicando] = useState(false);
    const [resposta, setResposta] = useState("");
    const [salvando, setSalvando] = useState(false);
    const [falha, setFalha] = useState("");

    const mudar = async (acao: () => Promise<void>) => {
        setFalha("");
        setSalvando(true);
        try {
            await acao();
            setExplicando(false);
            setResposta("");
        } catch (e) {
            setFalha(mensagemDeErro(e));
        }
        await recarregar();
        setSalvando(false);
    };

    const aberto = emAberto(pedido);
    return (
        <Cartao style={{gap: 10}}>
            <View style={estilos.linha}>
                <View style={{flex: 1}}>
                    <Texto tipo="forte">{pedido.nome}</Texto>
                    <Texto tipo="apoio">{apoioDe(pedido)}</Texto>
                </View>
                <Selo status={arquivos.length > 0 ? "pronto" : pedido.status}/>
            </View>
            {pedido.status === "refazer" && !!pedido.motivo && <Quadro><Texto tipo="forte" style={{fontSize: 15}}>O que corrigir: </Texto>{pedido.motivo}</Quadro>}
            {arquivos.map((a, i) => <ArquivoEscolhido key={`${a.uri}-${i}`} arquivo={a} aoTirar={() => aoTirar(a)}/>)}
            {aberto && !explicando && (
                <View style={estilos.linha}>
                    {arquivos.length === 0 && <Botao compacto titulo="Não tenho" variante="contorno" cor={cores.tinta} style={estilos.discreto} disabled={ocupado} onPress={() => setExplicando(true)}/>}
                    <Botao compacto titulo={arquivos.length > 0 ? "Anexar mais" : "Anexar"} icone="add" variante="contorno" cor={cor} style={{flex: 1}} disabled={ocupado} onPress={aoAnexar}/>
                </View>
            )}
            {aberto && explicando && (
                <>
                    <Campo rotulo="Conte ao escritório o que aconteceu" placeholder="Ex.: perdi na mudança" maxLength={500} value={resposta} onChangeText={setResposta}/>
                    <View style={estilos.linha}>
                        <Botao compacto titulo="Voltar" variante="contorno" cor={cor} style={{flex: 1}} disabled={salvando} onPress={() => setExplicando(false)}/>
                        <Botao compacto titulo="Avisar" cor={cor} style={{flex: 1}} disabled={salvando || !resposta.trim()} onPress={() => void mudar(() => naoTenho(pedido.id, resposta.trim()))}/>
                    </View>
                </>
            )}
            {pedido.status === "nao_tem" && <Botao compacto titulo="Encontrei, quero enviar" variante="contorno" cor={cor} disabled={salvando} onPress={() => void mudar(() => encontrei(pedido.id))}/>}
            {!!falha && <Texto accessibilityLiveRegion="polite" style={{color: cores.erro}}>{falha}</Texto>}
        </Cartao>
    );
}

/** O que o escritório pediu e o envio dos arquivos, em um e-mail só. */
export function DocumentosCliente({processoId, processo, cor, doMenu, seletor, aoVoltarSemHistorico}: {
    processoId: number; processo: string; cor: string; aoVoltarSemHistorico: () => void;
    /** Aberta pelo menu, sem passar por um processo. */
    doMenu?: boolean;
    /** Troca de processo, para quem tem mais de um. */
    seletor?: ReactNode;
}) {
    const {dados, erro, recarregar} = useDocumentos(processoId);
    const envio = useEnvio(processoId);
    const [enviou, setEnviou] = useState(false);
    const largo = useLargo();

    const pedidos = dados?.pedidos ?? [];
    const abertos = pedidos.filter(emAberto);
    // O escritório pode tirar um documento da lista depois que o arquivo foi anexado. O arquivo passa a ser avulso.
    const arquivos = envio.arquivos.map((a) => ({original: a, pedidoId: abertos.some((p) => p.id === a.pedidoId) ? a.pedidoId : 0}));
    const doPedido = (id: number) => arquivos.filter((a) => a.pedidoId === id).map((a) => a.original);
    const avulsos = doPedido(0);
    const recados = [...new Set(abertos.map((p) => p.recado).filter(Boolean))];

    const enviar = async () => {
        const deuCerto = await envio.enviar({lista: arquivos.map(({original, pedidoId}) => ({...original, pedidoId}))});
        await recarregar();
        if (deuCerto) setEnviou(true);
    };

    const n = envio.arquivos.length;
    const anexarAvulso = (titulo: string) => <Botao compacto titulo={titulo} icone="add" variante="contorno" cor={cor} disabled={envio.ocupado} onPress={() => void envio.escolher()}/>;

    const espera = (
        <>
            {!dados && !erro && <ActivityIndicator accessibilityLabel="Carregando" color={cor}/>}
            {!!erro && (
                <Cartao style={{gap: 12}}>
                    <Texto accessibilityLiveRegion="polite">{erro}</Texto>
                    <Botao compacto titulo="Tentar de novo" cor={cor} onPress={() => void recarregar()}/>
                </Cartao>
            )}
        </>
    );
    const doEscritorio = (
        <>
            {recados.map((r) => <Quadro key={r} fundo={cores.branco}><Texto tipo="forte" style={{fontSize: 15}}>Recado do escritório: </Texto>{r}</Quadro>)}
            {pedidos.map((p) => (
                <Pedido key={p.id} pedido={p} arquivos={doPedido(p.id)} cor={cor} ocupado={envio.ocupado} aoAnexar={() => void envio.escolher(p.id)} aoTirar={envio.tirar} recarregar={recarregar}/>
            ))}
        </>
    );
    const recado = <Campo rotulo="Recado (opcional)" placeholder="Vai junto no e-mail" multiline maxLength={2000} value={envio.recado} onChangeText={envio.mudarRecado}/>;
    const botaoEnviar = <Botao titulo={envio.ocupado ? "Enviando…" : "Enviar por e-mail"} icone="mail-outline" cor={cor} disabled={envio.ocupado || !!envio.excesso || n === 0} onPress={() => void enviar()}/>;
    const prontos = n === 1 ? "1 arquivo pronto para enviar." : `${n} arquivos vão juntos, em um e-mail só.`;

    if (largo) {
        return (
            <Pagina
                titulo="Documentos"
                apoio={dados ? `${processo}: ${pedidos.length === 0 ? "nada pedido" : abertos.length > 0 ? faltam(abertos.length).toLowerCase() : "nada pendente"}` : processo}
                voltarPara={doMenu ? undefined : {nome: processo, onPress: () => voltar(aoVoltarSemHistorico)}}
            >
                {seletor}
                {espera}
                {dados && (
                    <Colunas
                        lado={(
                            <>
                                <Secao titulo={enviou && n === 0 ? "Documentos enviados" : "Enviar ao escritório"}>
                                    {enviou && n === 0 && <Texto accessibilityLiveRegion="polite">Eles vão para o e-mail do escritório. Você recebe um aviso se precisar corrigir algum.</Texto>}
                                    {n > 0 && <Texto>{prontos}</Texto>}
                                    <AreaSoltar cor={cor} desligada={envio.ocupado} escolher={() => void envio.escolher()} soltar={envio.incluir}/>
                                    {avulsos.map((a, i) => <ArquivoEscolhido key={`${a.uri}-${i}`} arquivo={a} aoTirar={() => envio.tirar(a)}/>)}
                                    {recado}
                                    {!!envio.aviso && <Texto accessibilityLiveRegion="polite" style={{color: cores.erro}}>{envio.aviso}</Texto>}
                                    {botaoEnviar}
                                </Secao>
                                <View style={{gap: 12}}><Enviados titulo="Já enviados" envios={dados.envios} cor={cor} recarregar={recarregar} escolher={() => void envio.escolher()}/></View>
                            </>
                        )}
                    >
                        <View style={{gap: 14}}>
                            {doEscritorio}
                            {pedidos.length === 0 && <Texto>O escritório não pediu nenhum documento. Você pode enviar arquivos quando quiser.</Texto>}
                        </View>
                    </Colunas>
                )}
            </Pagina>
        );
    }

    return (
        <KeyboardAvoidingView style={{flex: 1, backgroundColor: cores.fundo}} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <StatusBar style="dark"/>
            <Cabecalho titulo="Documentos" apoio={processo} aoVoltarSemHistorico={aoVoltarSemHistorico}/>
            <ScrollView style={{flex: 1}} keyboardShouldPersistTaps="handled">
                {enviou ? (
                    <Coluna style={estilos.conteudo}>
                        <Ionicons name="checkmark" size={60} color={cores.sucesso}/>
                        <Texto tipo="titulo">Documentos enviados</Texto>
                        <Texto>Eles vão para o e-mail do escritório. Você recebe um aviso se precisar corrigir algum.</Texto>
                        {abertos.length > 0 && <Texto>{faltam(abertos.length)} da lista.</Texto>}
                    </Coluna>
                ) : (
                    <Coluna style={estilos.conteudo}>
                        {espera}
                        {pedidos.length > 0 && <Texto tipo="titulo" style={{fontSize: 26, lineHeight: 30}}>{abertos.length > 0 ? faltam(abertos.length) : "Nada pendente"}</Texto>}
                        {doEscritorio}
                        {dados && (pedidos.length > 0 && avulsos.length === 0 ? anexarAvulso("Enviar outro documento") : (
                            <Cartao style={{gap: 12}}>
                                <Texto tipo="subtitulo">{pedidos.length > 0 ? "Fora da lista" : "Enviar arquivos"}</Texto>
                                {pedidos.length === 0 && <Texto>Os arquivos chegam no e-mail do escritório. Até {MAX_ARQUIVOS} arquivos e 15 MB por vez.</Texto>}
                                {avulsos.map((a, i) => <ArquivoEscolhido key={`${a.uri}-${i}`} arquivo={a} aoTirar={() => envio.tirar(a)}/>)}
                                {anexarAvulso(avulsos.length > 0 ? "Adicionar mais" : "Escolher arquivos")}
                            </Cartao>
                        ))}
                        {n > 0 && recado}
                        {dados && <Enviados titulo="Já enviados" envios={dados.envios} cor={cor} recarregar={recarregar} escolher={() => void envio.escolher()}/>}
                    </Coluna>
                )}
            </ScrollView>
            {enviou ? (
                <Rodape>
                    <Botao titulo="Ver a lista" variante="contorno" cor={cor} onPress={() => setEnviou(false)}/>
                    <Botao titulo="Voltar ao processo" cor={cor} onPress={() => voltar(aoVoltarSemHistorico)}/>
                </Rodape>
            ) : (n > 0 || !!envio.aviso) && (
                <Rodape>
                    {envio.aviso
                        ? <Texto accessibilityLiveRegion="polite" style={{color: cores.erro}}>{envio.aviso}</Texto>
                        : <Texto tipo="apoio">{prontos}</Texto>}
                    {n > 0 && botaoEnviar}
                </Rodape>
            )}
        </KeyboardAvoidingView>
    );
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24, gap: 14},
    linha: {flexDirection: "row", alignItems: "center", gap: 10},
    discreto: {flex: 1, backgroundColor: cores.fundo, borderColor: cores.fundo},
});
