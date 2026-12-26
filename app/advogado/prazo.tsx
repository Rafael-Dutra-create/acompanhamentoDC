import {router, useLocalSearchParams} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useCallback, useState} from "react";
import {KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View} from "react-native";
import {Erro, Espera, Linha, Opcoes} from "@/src/componentes/equipe";
import {Pagina, Par, Secao} from "@/src/componentes/largas";
import {Botao, Cabecalho, Campo, Coluna, Rodape, Texto, voltar} from "@/src/componentes/ui";
import {podePublicar, useEquipe} from "@/src/contexto/Equipe";
import {mensagemDeErro} from "@/src/servicos/api";
import {buscarProcesso, ClienteDoEscritorio, listarClientes, listarProcessos, ProcessoDaEquipe} from "@/src/servicos/equipe";
import {apagarPrazo, buscarPrazo, criarPrazo, mudarPrazo, Prazo} from "@/src/servicos/prazos";
import {cores, marcas} from "@/src/tema";
import {lerCampo, lerHora, paraCampo} from "@/src/utils/datas";
import {simples} from "@/src/utils/texto";
import {useDados} from "@/src/utils/useDados";
import {useLargo} from "@/src/utils/useLargo";

const irParaCalendario = () => router.replace("/advogado/calendario");
const CABEM = 5;

/** Primeiro o cliente, depois o processo dele: nomes de processo se repetem entre clientes. */
function EscolherProcesso({escolhido, mudar, erro, cor}: {escolhido?: ProcessoDaEquipe; mudar: (p?: ProcessoDaEquipe) => void; erro?: string; cor: string}) {
    const {escritorio} = useEquipe();
    const {dados: clientes, erro: erroClientes, recarregar} = useDados(useCallback(() => listarClientes(escritorio.id), [escritorio.id]));
    const [cliente, setCliente] = useState<ClienteDoEscritorio>();
    const [processos, setProcessos] = useState<ProcessoDaEquipe[] | null>(null);
    const [busca, setBusca] = useState("");
    const [aviso, setAviso] = useState("");

    const escolher = async (c: ClienteDoEscritorio) => {
        setCliente(c);
        setProcessos(null);
        setAviso("");
        try {
            const dele = (await listarProcessos(escritorio.id, c.id)).filter((p) => p.status !== "encerrado");
            setProcessos(dele);
            if (dele.length === 1) mudar(dele[0]);
        } catch (e) {
            setAviso(mensagemDeErro(e));
            setCliente(undefined);
        }
    };

    if (!cliente) {
        const comProcesso = (clientes ?? []).filter((c) => c.ativo && c.total_processos > 0);
        const achados = comProcesso.filter((c) => simples(c.nome).includes(simples(busca)));
        return (
            <View style={{gap: 6}}>
                <Campo rotulo="De qual cliente é o processo" placeholder="Buscar cliente" autoCorrect={false} value={busca} onChangeText={setBusca} erro={erro}/>
                <Erro>{aviso}</Erro>
                {!clientes ? <Espera erro={erroClientes} recarregar={recarregar}/> : (
                    <View>
                        {achados.slice(0, CABEM).map((c) => <Linha key={c.id} titulo={c.nome} apoio={c.total_processos === 1 ? "1 processo" : `${c.total_processos} processos`} onPress={() => void escolher(c)}/>)}
                        {achados.length > CABEM && <Texto tipo="apoio">E mais {achados.length - CABEM}. Busque pelo nome.</Texto>}
                        {achados.length === 0 && <Texto>{comProcesso.length === 0 ? "Nenhum cliente tem processo ainda." : "Nenhum cliente com esse nome."}</Texto>}
                    </View>
                )}
            </View>
        );
    }
    return (
        <View style={{gap: 12}}>
            <View style={estilos.cliente}>
                <Texto tipo="forte" style={{flex: 1}}>{cliente.nome}</Texto>
                <Botao compacto titulo="Trocar" variante="contorno" cor={cor} onPress={() => {
                    setCliente(undefined);
                    mudar(undefined);
                }}/>
            </View>
            {!processos ? <Espera erro="" recarregar={async () => undefined}/>
                : processos.length === 0 ? <Texto>Os processos deste cliente estão encerrados.</Texto>
                : <Opcoes rotulo="Processo" opcoes={processos.map((p) => ({id: p.id, nome: p.titulo}))} valor={escolhido?.id} mudar={(id) => mudar(processos.find((p) => p.id === id))}/>}
            {!!erro && <Erro>{erro}</Erro>}
        </View>
    );
}

function Formulario({processo: inicial, prazo, dia}: {processo?: ProcessoDaEquipe; prazo?: Prazo; dia?: string}) {
    const {escritorio} = useEquipe();
    const {cor} = marcas[escritorio.marca];
    const largo = useLargo();
    const [processo, setProcesso] = useState(inicial);
    const [titulo, setTitulo] = useState(prazo?.titulo ?? "");
    const [data, setData] = useState(prazo ? paraCampo(prazo.data) : dia ? paraCampo(dia) : "");
    const [hora, setHora] = useState(prazo?.hora ?? "");
    const [erros, setErros] = useState<{processo?: string; titulo?: string; data?: string; hora?: string}>({});
    const [aviso, setAviso] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const [removendo, setRemovendo] = useState(false);

    const fazer = async (acao: () => Promise<void>) => {
        setAviso("");
        setOcupado(true);
        try {
            await acao();
            voltar(irParaCalendario);
        } catch (e) {
            setAviso(mensagemDeErro(e));
            setOcupado(false);
        }
    };
    const salvar = () => {
        const lida = lerCampo(data);
        const horario = hora.trim() ? lerHora(hora) : "";
        const novos: typeof erros = {};
        if (!processo) novos.processo = "Escolha o processo.";
        if (titulo.trim().length < 3) novos.titulo = "Diga o que precisa ser feito. Exemplo: Contestação.";
        if (!lida) novos.data = "Use o formato dia/mês/ano.";
        if (horario === null) novos.hora = "Use o formato 14:30.";
        setErros(novos);
        if (!processo || !lida || horario === null || novos.titulo) return;
        const dados = {titulo: titulo.trim(), data: lida, hora: horario};
        void fazer(() => (prazo ? mudarPrazo(prazo.id, dados) : criarPrazo(processo.id, dados)));
    };

    const campos = (
        <>
            {inicial ? (
                <View>
                    <Texto tipo="forte">{inicial.titulo}</Texto>
                    <Texto>{inicial.clientes.map((c) => c.nome).join(", ")}</Texto>
                </View>
            ) : <EscolherProcesso escolhido={processo} mudar={setProcesso} erro={erros.processo} cor={cor}/>}
            {processo && <Texto tipo="apoio">Responsável: {processo.responsavel}</Texto>}
            <Campo rotulo="O que precisa ser feito" placeholder="Ex.: Contestação" maxLength={255} value={titulo} onChangeText={setTitulo} erro={erros.titulo}/>
            <Par lado>
                <Campo rotulo="Data final" placeholder="DD/MM/AAAA" keyboardType="numbers-and-punctuation" value={data} onChangeText={setData} erro={erros.data}/>
                <Campo rotulo="Hora (opcional)" placeholder="18:00" keyboardType="numbers-and-punctuation" value={hora} onChangeText={setHora} erro={erros.hora}/>
            </Par>
            <Texto tipo="apoio">Digite a data final já contada. O sistema ainda não calcula o prazo.</Texto>
            {prazo && podePublicar(escritorio) && (removendo ? (
                <View style={{gap: 8}}>
                    <Texto>O prazo some do calendário e não conta como cumprido.</Texto>
                    <View style={{flexDirection: "row", gap: 8}}>
                        <Botao compacto titulo="Manter" variante="contorno" cor={cor} style={{flex: 1}} disabled={ocupado} onPress={() => setRemovendo(false)}/>
                        <Botao compacto titulo="Sim, remover" cor={cores.erro} style={{flex: 1}} disabled={ocupado} onPress={() => void fazer(() => apagarPrazo(prazo.id))}/>
                    </View>
                </View>
            ) : <Botao compacto titulo="Remover prazo" variante="contorno" cor={cores.erro} disabled={ocupado} onPress={() => setRemovendo(true)}/>)}
        </>
    );
    const acoes = (
        <>
            <Erro>{aviso}</Erro>
            <Botao titulo={ocupado ? "Salvando…" : "Salvar prazo"} cor={cor} disabled={ocupado} onPress={salvar}/>
        </>
    );
    const nome = prazo ? "Editar prazo" : "Novo prazo";
    if (largo) {
        return (
            <Pagina titulo={nome} apoio={AVISO} voltarPara={{nome: "Calendário", onPress: () => voltar(irParaCalendario)}}>
                <Secao style={{maxWidth: 640, gap: 16}}>{campos}{acoes}</Secao>
            </Pagina>
        );
    }
    return (
        <>
            <Cabecalho titulo={nome} aoVoltarSemHistorico={irParaCalendario}/>
            <ScrollView style={{flex: 1}} keyboardShouldPersistTaps="handled">
                <Coluna style={estilos.conteudo}>
                    <Texto style={{color: cores.cinza}}>{AVISO}</Texto>
                    {campos}
                </Coluna>
            </ScrollView>
            <Rodape>{acoes}</Rodape>
        </>
    );
}

const AVISO = "Só a equipe vê. O cliente não recebe aviso.";

/** Sem `processo`, a pessoa escolhe. Com `id`, muda um prazo que já existe. */
export default function FichaPrazo() {
    const params = useLocalSearchParams<{processo?: string; id?: string; dia?: string}>();
    const processoId = Number(params.processo) || undefined;
    const id = Number(params.id) || undefined;
    const {dados, erro, recarregar} = useDados(useCallback(async () => {
        const [processo, prazo] = await Promise.all([processoId ? buscarProcesso(processoId) : undefined, processoId && id ? buscarPrazo(processoId, id) : undefined]);
        return {processo, prazo};
    }, [processoId, id]));

    return (
        <KeyboardAvoidingView style={{flex: 1, backgroundColor: cores.fundo}} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <StatusBar style="dark"/>
            {dados && (!id || dados.prazo) ? <Formulario key={`${processoId}-${id}`} {...dados} dia={params.dia}/> : (
                <>
                    <Cabecalho titulo={id ? "Editar prazo" : "Novo prazo"} aoVoltarSemHistorico={irParaCalendario}/>
                    <Coluna style={estilos.conteudo}>{dados ? <Texto>Este prazo não existe mais.</Texto> : <Espera erro={erro} recarregar={recarregar}/>}</Coluna>
                </>
            )}
        </KeyboardAvoidingView>
    );
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24, gap: 16},
    cliente: {flexDirection: "row", alignItems: "center", gap: 12},
});
