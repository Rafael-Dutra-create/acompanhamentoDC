import {router} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {ReactNode, useState} from "react";
import {KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View} from "react-native";
import {mensagemDeErro} from "@/src/servicos/api";
import {desfazerRecebido, emAberto, EnvioDocumentos, marcarRecebido, MAX_ARQUIVOS, PedidoDocumento, pedirDeNovo, tirarPedido} from "@/src/servicos/documentos";
import type {ProcessoDaEquipe} from "@/src/servicos/equipe";
import {cores} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";
import {AreaSoltar, ArquivoEscolhido, Enviados, noDia, problemaNoEmail, Quadro, quantosArquivos, Selo, Sugestao, useDocumentos, useEnvio} from "./documentos";
import {Erro, Espera, irParaInicio, Opcoes} from "./equipe";
import {Colunas, Faixa, Pagina, Secao} from "./largas";
import {Botao, Cabecalho, Campo, Cartao, Coluna, Rodape, Texto, voltar} from "./ui";

const MOTIVOS = ["Foto cortada", "Não dá para ler", "Documento errado"];

function apoioDe(p: PedidoDocumento): string {
    if (p.status === "refazer") return `Pedido de novo: ${noDia(p.atualizado_em)}`;
    if (p.status === "recebido") return `Recebido: ${noDia(p.recebido_em ?? p.atualizado_em)}${p.recebido_por ? `, por ${p.recebido_por}` : ""}`;
    if (p.status === "nao_tem") return `O cliente respondeu: ${noDia(p.atualizado_em)}`;
    if (p.status === "enviado") return problemaNoEmail(p) || `${quantosArquivos(p.envio?.arquivos.length ?? 0)}, ${noDia(p.envio?.created_at ?? p.atualizado_em)}`;
    return `Pedido: ${noDia(p.created_at)}, por ${p.pedido_por}`;
}

function resumir(pedidos: PedidoDocumento[]): string {
    if (pedidos.length === 0) return "Nenhum documento pedido ainda. Monte a lista, e o cliente recebe um aviso.";
    const conferir = pedidos.filter((p) => p.status === "enviado").length;
    const faltando = pedidos.filter(emAberto).length;
    const semDocumento = pedidos.filter((p) => p.status === "nao_tem").length;
    const partes = [
        conferir > 0 && `${conferir} para conferir`,
        faltando > 0 && (faltando === 1 ? "1 falta enviar" : `${faltando} faltam enviar`),
        semDocumento > 0 && `${semDocumento} o cliente não tem`,
    ].filter(Boolean).join(", ");
    return partes ? `${partes}.` : "Tudo recebido.";
}

/** `emLista`: uma linha dentro de outro cartão, e não um cartão próprio. */
export function Pedido({pedido, envio, processoId, comNome, cor, emLista, recarregar}: {
    pedido: PedidoDocumento; envio?: EnvioDocumentos; processoId: number; comNome: boolean; cor: string; emLista?: boolean; recarregar: () => Promise<void>;
}) {
    const [aberto, setAberto] = useState(false);
    const [corrigindo, setCorrigindo] = useState(false);
    const [motivo, setMotivo] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const [falha, setFalha] = useState("");
    const {id, status} = pedido;

    const fechar = () => {
        setCorrigindo(false);
        setMotivo("");
        setFalha("");
    };
    const mudar = async (acao: () => Promise<void>) => {
        setFalha("");
        setOcupado(true);
        try {
            await acao();
            fechar();
            setAberto(false);
        } catch (e) {
            setFalha(mensagemDeErro(e));
        }
        await recarregar();
        setOcupado(false);
    };

    const botao = (titulo: string, onPress: () => void, cheio = false, desligado = false) => (
        <Botao compacto titulo={titulo} variante={cheio ? "cheio" : "contorno"} cor={cor} style={{flex: 1}} disabled={ocupado || desligado} onPress={onPress}/>
    );
    const tirar = botao("Tirar da lista", () => void mudar(() => tirarPedido(id)));
    const par = (...botoes: ReactNode[]) => <View style={estilos.par}>{botoes.map((b, i) => <View key={i} style={{flex: 1, flexDirection: "row"}}>{b}</View>)}</View>;

    return (
        <Cartao style={[{paddingVertical: 4}, emLista && estilos.emLista]}>
            <Pressable
                accessibilityRole="button"
                accessibilityState={{expanded: aberto}}
                aria-expanded={aberto}
                onPress={() => {
                    fechar();
                    setAberto(!aberto);
                }}
                style={({pressed}) => [estilos.topo, pressed && {opacity: 0.7}]}
            >
                <View style={{flex: 1}}>
                    <Texto tipo="forte">{pedido.nome}</Texto>
                    <Texto tipo="apoio">{comNome ? `${pedido.cliente}. ` : ""}{apoioDe(pedido)}</Texto>
                </View>
                <Selo status={status}/>
            </Pressable>
            {aberto && (
                <View style={estilos.dentro}>
                    {status === "enviado" && !corrigindo && (
                        <>
                            <Quadro>{pedido.envio?.arquivos.map((a) => a.nome).join("\n")}</Quadro>
                            <Texto tipo="apoio">
                                {pedido.envio?.status === "falhou" ? `O e-mail com estes arquivos não saiu. Tente de novo em ${emLista ? "“Ver documentos e envios”" : "“Enviados pelo cliente”"}.`
                                    : pedido.envio?.status === "pendente" ? "O e-mail está a caminho. Espere ele chegar para conferir."
                                    : `Abra os arquivos no e-mail ${envio?.destinatario ?? "do escritório"} e confira.`}
                            </Texto>
                            {par(botao("Pedir de novo", () => setCorrigindo(true)), botao("Recebido", () => void mudar(() => marcarRecebido(id)), true))}
                        </>
                    )}
                    {status === "enviado" && corrigindo && (
                        <>
                            <Texto tipo="forte">O que o cliente precisa corrigir?</Texto>
                            <View style={estilos.sugestoes}>
                                {MOTIVOS.map((m) => <Sugestao key={m} nome={m} marcada={motivo.startsWith(m)} cor={cor} onPress={() => setMotivo(`${m}.`)}/>)}
                            </View>
                            <Campo rotulo="Motivo, que o cliente vai ler" multiline maxLength={500} value={motivo} onChangeText={setMotivo}/>
                            {par(botao("Cancelar", fechar), botao("Pedir de novo", () => void mudar(() => pedirDeNovo(id, motivo.trim())), true, !motivo.trim()))}
                        </>
                    )}
                    {emAberto(pedido) && (
                        <>
                            {!!pedido.motivo && <Quadro>{pedido.motivo}</Quadro>}
                            {par(tirar, botao("Já recebi", () => void mudar(() => marcarRecebido(id)), true))}
                            <Texto tipo="apoio">Use “Já recebi” se o cliente entregou pessoalmente.</Texto>
                        </>
                    )}
                    {status === "nao_tem" && (
                        <>
                            <Quadro>“{pedido.resposta}”</Quadro>
                            {par(tirar, botao("Conversar", () => router.push({pathname: "/advogado/conversa", params: {cliente: pedido.cliente_id, processo: processoId}}), true))}
                        </>
                    )}
                    {status === "recebido" && par(botao("Desfazer recebido", () => void mudar(() => desfazerRecebido(id))))}
                    <Erro>{falha}</Erro>
                </View>
            )}
        </Cartao>
    );
}

type Aba = "pedidos" | "enviar";
const ABAS = [["pedidos", "Pedidos ao cliente"], ["enviar", "Enviar ao cliente"]] as const;

/** O que o escritório pediu ao cliente e o que mandou para ele. */
export function DocumentosEscritorio({processo, cor, abaInicial = "pedidos"}: {processo: ProcessoDaEquipe; cor: string; abaInicial?: Aba}) {
    const {id, clientes} = processo;
    const {dados, erro, recarregar} = useDocumentos(id);
    const envio = useEnvio(id);
    const [aba, setAba] = useState<Aba>(abaInicial);
    const [para, setPara] = useState<number | undefined>(clientes[0]?.id);
    const largo = useLargo();
    const pedindo = aba === "pedidos";
    const semCliente = clientes.length === 0;
    const daDirecao = (direcao: EnvioDocumentos["direcao"]) => dados?.envios.filter((e) => e.direcao === direcao) ?? [];

    const enviar = async () => {
        await envio.enviar({clienteId: para});
        await recarregar();
    };

    const espera = (!dados || !!erro) && <Espera erro={erro} recarregar={recarregar}/>;
    const lista = dados?.pedidos.map((p) => (
        <Pedido key={p.id} pedido={p} envio={dados.envios.find((e) => e.id === p.envio?.id)} processoId={id} comNome={clientes.length > 1} cor={cor} recarregar={recarregar}/>
    ));
    const paraQuem = clientes.length > 1 && (
        <Opcoes
            rotulo="Para quem"
            opcoes={clientes}
            valor={para}
            mudar={(novo) => {
                setPara(novo);
                envio.mudou();
            }}
        />
    );
    const escolhidos = envio.arquivos.map((a, i) => <ArquivoEscolhido key={`${a.uri}-${i}`} arquivo={a} aoTirar={() => envio.tirar(a)}/>);
    const recado = <Campo rotulo="Recado (opcional)" placeholder="Vai junto no e-mail" multiline maxLength={2000} value={envio.recado} onChangeText={envio.mudarRecado}/>;
    const botaoEnviar = (compacto: boolean) => <Botao compacto={compacto} titulo={envio.ocupado ? "Enviando…" : "Enviar por e-mail"} icone="mail-outline" cor={cor} disabled={envio.ocupado || !!envio.excesso || envio.arquivos.length === 0} onPress={() => void enviar()}/>;
    const pedir = () => router.push({pathname: "/advogado/processo/pedir", params: {id}});

    if (largo) {
        const cliente = clientes.find((c) => c.id === para);
        return (
            <Pagina
                titulo={pedindo ? "Documentos pedidos" : "Enviar documentos"}
                apoio={semCliente ? "Este processo não tem cliente para pedir ou enviar documentos." : !pedindo ? `Os arquivos chegam no e-mail de ${cliente?.nome}` : dados ? resumir(dados.pedidos) : undefined}
                voltarPara={{nome: processo.titulo, onPress: () => voltar(irParaInicio)}}
                acoes={<Faixa papel="tab" opcoes={ABAS} valor={aba} mudar={setAba} style={{width: 370}}/>}
            >
                {espera}
                {pedindo && dados && (
                    <Colunas lado={<Enviados titulo="Enviados pelo cliente" envios={daDirecao("para_escritorio")} cor={cor} recarregar={recarregar}/>}>
                        {!semCliente && <Botao compacto titulo="Pedir documentos" icone="add" cor={cor} style={{alignSelf: "flex-start"}} onPress={pedir}/>}
                        <View style={{gap: 12}}>{lista}</View>
                    </Colunas>
                )}
                {!pedindo && !semCliente && (
                    <Colunas lado={<Enviados titulo="Já enviados" envios={daDirecao("para_cliente")} cor={cor} recarregar={recarregar} escolher={() => void envio.escolher()}/>}>
                        <Secao>
                            {paraQuem}
                            <AreaSoltar cor={cor} desligada={envio.ocupado} escolher={() => void envio.escolher()} soltar={envio.incluir}/>
                            {escolhidos}
                            {recado}
                            <Erro>{envio.aviso}</Erro>
                            <View style={{alignSelf: "flex-end"}}>{botaoEnviar(true)}</View>
                        </Secao>
                    </Colunas>
                )}
            </Pagina>
        );
    }

    return (
        <KeyboardAvoidingView style={{flex: 1, backgroundColor: cores.fundo}} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <StatusBar style="dark"/>
            <Cabecalho titulo="Documentos" apoio={processo.titulo} aoVoltarSemHistorico={irParaInicio}>
                <Faixa papel="tab" opcoes={ABAS} valor={aba} mudar={setAba} style={{marginHorizontal: 20, marginBottom: 10}}/>
            </Cabecalho>
            <ScrollView style={{flex: 1}} keyboardShouldPersistTaps="handled">
                <Coluna style={estilos.conteudo}>
                    {semCliente && <Texto>Este processo não tem cliente para pedir ou enviar documentos.</Texto>}
                    {espera}
                    {pedindo && dados && (
                        <>
                            {(!semCliente || dados.pedidos.length > 0) && <Texto>{resumir(dados.pedidos)}</Texto>}
                            {lista}
                            <Enviados titulo="Enviados pelo cliente" envios={daDirecao("para_escritorio")} cor={cor} recarregar={recarregar}/>
                        </>
                    )}
                    {!pedindo && !semCliente && (
                        <Cartao style={{gap: 12}}>
                            <Texto tipo="subtitulo">Enviar arquivos</Texto>
                            <Texto>Os arquivos chegam no e-mail do cliente. Até {MAX_ARQUIVOS} arquivos e 15 MB por vez.</Texto>
                            {paraQuem}
                            {escolhidos}
                            <Botao compacto titulo={envio.arquivos.length > 0 ? "Adicionar mais" : "Escolher arquivos"} icone="add" variante="contorno" cor={cor} disabled={envio.ocupado} onPress={() => void envio.escolher()}/>
                            {envio.arquivos.length > 0 && recado}
                        </Cartao>
                    )}
                    {!pedindo && <Enviados titulo="Já enviados" envios={daDirecao("para_cliente")} cor={cor} recarregar={recarregar} escolher={() => void envio.escolher()}/>}
                </Coluna>
            </ScrollView>
            {pedindo && !semCliente && (
                <Rodape><Botao titulo="Pedir documentos" icone="add" cor={cor} onPress={pedir}/></Rodape>
            )}
            {!pedindo && (envio.arquivos.length > 0 || !!envio.aviso) && (
                <Rodape>
                    <Erro>{envio.aviso}</Erro>
                    {envio.arquivos.length > 0 && botaoEnviar(false)}
                </Rodape>
            )}
        </KeyboardAvoidingView>
    );
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24, gap: 14},
    emLista: {borderRadius: 0, borderTopWidth: 1, borderTopColor: cores.linha, paddingHorizontal: 0, paddingVertical: 0},
    topo: {minHeight: 60, paddingVertical: 8, flexDirection: "row", alignItems: "center", gap: 10},
    dentro: {gap: 10, paddingBottom: 12},
    par: {flexDirection: "row", gap: 10},
    sugestoes: {flexDirection: "row", flexWrap: "wrap", gap: 8},
});
