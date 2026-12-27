import {Ionicons} from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import {ReactNode, useCallback, useEffect, useRef, useState} from "react";
import {Platform, Pressable, StyleSheet, Text, View} from "react-native";
import {useConversas} from "@/src/contexto/Conversas";
import {ErroApi, mensagemDeErro} from "@/src/servicos/api";
import {novoId} from "@/src/servicos/arquivos";
import {
    EnvioDocumentos, enviarDocumentos, Escolhido, listarDocumentos, listarPedidos, MAX_ARQUIVOS, MAX_BYTES, PedidoDocumento, reenviarDocumentos,
} from "@/src/servicos/documentos";
import {areas, cores, fontes} from "@/src/tema";
import {dataRelativa, diaLocal} from "@/src/utils/datas";
import {useDados} from "@/src/utils/useDados";
import {Botao, BotaoIcone, Cartao, Icone, Texto} from "./ui";

// Peças das telas de documentos, do cliente e do escritório.

const E_MAIL: Record<EnvioDocumentos["status"], {texto: string; icone: Icone; cor: string}> = {
    pendente: {texto: "Saindo por e-mail", icone: "time-outline", cor: cores.cinza},
    enviado: {texto: "Enviado por e-mail", icone: "checkmark", cor: cores.sucesso},
    falhou: {texto: "O e-mail não saiu", icone: "alert-circle-outline", cor: cores.erro},
};

const SITUACAO: Record<PedidoDocumento["status"] | "pronto", {texto: string; fundo: string; cor?: string}> = {
    pendente: {texto: "Falta enviar", fundo: areas.trabalhista.cor},
    pronto: {texto: "Pronto", fundo: areas.empresarial.cor},
    enviado: {texto: "Enviado", fundo: areas.civel.cor},
    recebido: {texto: "Recebido", fundo: areas.familia.cor},
    refazer: {texto: "Enviar de novo", fundo: "#F9DEDC", cor: "#8C1D18"},
    nao_tem: {texto: "Não tem", fundo: cores.neutro},
};

export function Selo({status}: {status: keyof typeof SITUACAO}) {
    const {texto, fundo, cor = cores.tinta} = SITUACAO[status];
    return <Text style={[estilos.selo, {backgroundColor: fundo, color: cor}]}>{texto}</Text>;
}

export function Quadro({children, fundo = cores.fundo}: {children: ReactNode; fundo?: string}) {
    return <View style={[estilos.quadro, {backgroundColor: fundo}]}><Texto style={{fontSize: 15}}>{children}</Texto></View>;
}

/** Botão arredondado que liga e desliga. */
export function Sugestao({nome, marcada, cor, onPress}: {nome: string; marcada: boolean; cor: string; onPress: () => void}) {
    return (
        <Pressable
            accessibilityRole="button"
            accessibilityState={{selected: marcada}}
            aria-pressed={marcada}
            onPress={onPress}
            style={[estilos.sugestao, marcada && {backgroundColor: cor, borderColor: cor}]}
        >
            <Text style={[estilos.sugestaoTexto, marcada && {color: cores.branco}]}>{nome}</Text>
        </Pressable>
    );
}

export const quantosArquivos = (n: number) => (n === 1 ? "1 arquivo" : `${n} arquivos`);
export const noDia = (iso: string) => dataRelativa(diaLocal(iso)).replace(/^Hoje, .*/, "hoje");

/** "Saindo por e-mail" ou "O e-mail não saiu". Vazio quando já saiu. */
export const problemaNoEmail = ({envio}: PedidoDocumento) => (envio && envio.status !== "enviado" ? E_MAIL[envio.status].texto : "");

const tamanho = (bytes: number) => (bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / 1024 / 1024).toFixed(1).replace(".", ",")} MB`);

/** Lista de pedidos e envios do processo, atualizada enquanto a tela está aberta. */
export function useDocumentos(processoId: number) {
    const {ouvir} = useConversas();
    const {dados, erro, recarregar} = useDados(useCallback(async () => {
        const [pedidos, envios] = await Promise.all([listarPedidos(processoId), listarDocumentos(processoId)]);
        return {pedidos, envios};
    }, [processoId]));
    useEffect(() => ouvir((evento) => {
        const mudou = (evento.tipo === "documento.status" || evento.tipo === "pedido.mudou") && evento.processo_id === processoId;
        if (mudou || evento.tipo === "conectado") void recarregar();
    }), [ouvir, processoId, recarregar]);
    return {dados, erro, recarregar};
}

/** Arquivos escolhidos e o envio deles por e-mail, feito pela API. */
export function useEnvio(processoId: number) {
    const [arquivos, setArquivos] = useState<Escolhido[]>([]);
    const [recado, setRecado] = useState("");
    // Muda quando o conteúdo muda. Tentar de novo com o mesmo não envia duas vezes.
    const [envioId, setEnvioId] = useState(novoId);
    const [ocupado, setOcupado] = useState(false);
    const [falha, setFalha] = useState("");

    const mudou = () => {
        setEnvioId(novoId());
        setFalha("");
    };

    /** Arquivos arrastados para a tela, no navegador. */
    const incluir = (novos: File[]) => {
        setArquivos((atuais) => [...atuais, ...novos.map((f): Escolhido => ({uri: `${f.name}-${f.lastModified}`, nome: f.name, mime: f.type, file: f, tamanho: f.size, pedidoId: 0}))]);
        mudou();
    };

    const escolher = async (pedidoId = 0) => {
        setFalha("");
        try {
            const escolha = await DocumentPicker.getDocumentAsync({multiple: true, copyToCacheDirectory: true});
            if (escolha.canceled) return;
            const novos = escolha.assets.map((a): Escolhido => ({uri: a.uri, nome: a.name, mime: a.mimeType, file: a.file, tamanho: a.size ?? 0, pedidoId}));
            setArquivos((atuais) => [...atuais, ...novos]);
            mudou();
        } catch {
            setFalha("Não conseguimos abrir seus arquivos. Tente de novo.");
        }
    };

    const total = arquivos.reduce((soma, a) => soma + a.tamanho, 0);
    const excesso = arquivos.length > MAX_ARQUIVOS ? `Envie até ${MAX_ARQUIVOS} arquivos por vez.`
        : total > MAX_BYTES ? `Os arquivos somam ${tamanho(total)}. O limite é 15 MB por envio.` : "";

    /** Diz se deu certo. `lista` troca os arquivos escolhidos pelos mesmos, já conferidos com a lista de pedidos. */
    const enviar = async ({lista = arquivos, clienteId}: {lista?: Escolhido[]; clienteId?: number} = {}) => {
        setFalha("");
        setOcupado(true);
        try {
            await enviarDocumentos(processoId, {id: envioId, arquivos: lista, observacao: recado.trim(), clienteId});
            setArquivos([]);
            setRecado("");
            mudou();
            return true;
        } catch (e) {
            setFalha(mensagemDeErro(e));
            return false;
        } finally {
            setOcupado(false);
        }
    };

    return {
        arquivos, recado, ocupado, excesso, mudou, escolher, incluir, enviar,
        aviso: falha || excesso,
        tirar: (arquivo: Escolhido) => {
            setArquivos(arquivos.filter((a) => a !== arquivo));
            mudou();
        },
        mudarRecado: (texto: string) => {
            setRecado(texto);
            mudou();
        },
    };
}

/** Clicar abre os arquivos. No navegador, também dá para arrastar até aqui. */
export function AreaSoltar({cor, desligada, escolher, soltar}: {cor: string; desligada: boolean; escolher: () => void; soltar: (arquivos: File[]) => void}) {
    const area = useRef<View>(null);
    const [sobre, setSobre] = useState(false);
    useEffect(() => {
        const el = area.current as unknown as HTMLElement | null;
        if (Platform.OS !== "web" || !el || desligada) return;
        const passar = (e: DragEvent) => {
            // Sem isto, o navegador abre o arquivo no lugar da tela.
            e.preventDefault();
            setSobre(e.type === "dragover");
        };
        const largar = (e: DragEvent) => {
            passar(e);
            const arquivos = Array.from(e.dataTransfer?.files ?? []);
            if (arquivos.length > 0) soltar(arquivos);
        };
        el.addEventListener("dragover", passar);
        el.addEventListener("dragleave", passar);
        el.addEventListener("drop", largar);
        return () => {
            el.removeEventListener("dragover", passar);
            el.removeEventListener("dragleave", passar);
            el.removeEventListener("drop", largar);
        };
    }, [desligada, soltar]);
    return (
        <Pressable ref={area} accessibilityRole="button" disabled={desligada} onPress={escolher} style={[estilos.soltar, sobre && {borderColor: cor, backgroundColor: cores.branco}]}>
            <Ionicons name="add" size={28} color={cor}/>
            <Texto tipo="forte" style={{textAlign: "center"}}>Arraste os arquivos ou clique para escolher</Texto>
            <Texto tipo="apoio">Até {MAX_ARQUIVOS} arquivos e 15 MB por vez</Texto>
        </Pressable>
    );
}

export function ArquivoEscolhido({arquivo, aoTirar}: {arquivo: Escolhido; aoTirar: () => void}) {
    return (
        <View style={estilos.arquivo}>
            <Ionicons name="document-outline" size={22} color={cores.tinta}/>
            <View style={{flex: 1}}>
                <Texto tipo="forte" numberOfLines={1}>{arquivo.nome}</Texto>
                <Texto tipo="apoio">{tamanho(arquivo.tamanho)}</Texto>
            </View>
            <BotaoIcone icone="close" rotulo={`Tirar ${arquivo.nome}`} fundo={cores.fundo} onPress={aoTirar}/>
        </View>
    );
}

/** Histórico do que saiu por e-mail. Os arquivos não ficam no aplicativo. */
export function Enviados({titulo, envios, cor, recarregar, escolher}: {
    titulo: string; envios: EnvioDocumentos[]; cor: string; recarregar: () => Promise<void>;
    /** Abre a escolha de arquivos. Só vai quando quem vê a lista é quem envia. */
    escolher?: () => void;
}) {
    const [falha, setFalha] = useState("");
    // A API apaga os arquivos 30 dias depois da última tentativa, e a lista não diz quais.
    const [apagados, setApagados] = useState<number[]>([]);
    const reenviar = async (id: number) => {
        setFalha("");
        try {
            await reenviarDocumentos(id);
        } catch (e) {
            if (e instanceof ErroApi && e.codigo === "arquivos_apagados") setApagados((ids) => [...ids, id]);
            else setFalha(mensagemDeErro(e));
        }
        await recarregar();
    };
    if (envios.length === 0) return null;
    return (
        <>
            <Texto tipo="subtitulo">{titulo}</Texto>
            {!!falha && <Texto accessibilityLiveRegion="polite" style={{color: cores.erro}}>{falha}</Texto>}
            {envios.map((e) => {
                const {texto, icone, cor: corSituacao} = E_MAIL[e.status];
                const semArquivos = e.status === "falhou" && apagados.includes(e.id);
                return (
                    <Cartao key={e.id} style={{gap: 6}}>
                        {e.arquivos.map((a, i) => <Texto key={i} tipo="forte">{a.nome}</Texto>)}
                        {!!e.observacao && <Texto style={{fontSize: 15}}>{e.observacao}</Texto>}
                        <Texto tipo="apoio">
                            {dataRelativa(diaLocal(e.created_at))}, por {e.autor}, para {e.direcao === "para_escritorio" ? "o escritório" : e.cliente}
                        </Texto>
                        <View style={{flexDirection: "row", alignItems: "center", gap: 8}}>
                            <Ionicons name={icone} size={20} color={corSituacao}/>
                            <Texto style={{flex: 1, color: corSituacao}}>{texto}</Texto>
                            {e.status === "falhou" && !semArquivos && <Botao compacto titulo="Tentar de novo" variante="contorno" cor={cor} onPress={() => void reenviar(e.id)}/>}
                        </View>
                        {semArquivos && (
                            <>
                                <Texto accessibilityLiveRegion="polite">Os arquivos deste envio não estão mais guardados. {escolher ? "Escolha de novo para enviar." : "Peça ao cliente para enviar de novo."}</Texto>
                                {escolher && <Botao compacto titulo="Escolher de novo" icone="add" variante="contorno" cor={cor} onPress={escolher}/>}
                            </>
                        )}
                    </Cartao>
                );
            })}
        </>
    );
}

const estilos = StyleSheet.create({
    selo: {overflow: "hidden", borderRadius: 8, paddingHorizontal: 10, paddingVertical: 3, fontFamily: fontes.semi, fontSize: 14, lineHeight: 20},
    quadro: {borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10},
    sugestao: {minHeight: 44, paddingHorizontal: 14, borderRadius: 22, borderWidth: 1.5, borderColor: cores.bordaCampo, backgroundColor: cores.branco, justifyContent: "center"},
    sugestaoTexto: {fontFamily: fontes.semi, fontSize: 15, color: cores.tinta},
    arquivo: {flexDirection: "row", alignItems: "center", gap: 10},
    soltar: {minHeight: 150, borderRadius: 14, borderWidth: 2, borderStyle: "dashed", borderColor: cores.bordaCampo, backgroundColor: cores.fundo, alignItems: "center", justifyContent: "center", gap: 6, padding: 16},
});
