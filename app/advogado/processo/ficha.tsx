import {Redirect, router, useLocalSearchParams} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useCallback, useState} from "react";
import {KeyboardAvoidingView, Platform, ScrollView, StyleSheet} from "react-native";
import {ClientesDoProcesso} from "@/src/componentes/ClientesDoProcesso";
import {Erro, Espera, irParaInicio, Opcoes, SeletorArea} from "@/src/componentes/equipe";
import {Colunas, Pagina, Par, Secao} from "@/src/componentes/largas";
import {Botao, Cabecalho, Campo, Coluna, Rodape, Texto, voltar} from "@/src/componentes/ui";
import {podePublicar, useEquipe} from "@/src/contexto/Equipe";
import {useSessao} from "@/src/contexto/Sessao";
import {EtapaId, ETAPAS} from "@/src/dados/tipos";
import {ErroApi, mensagemDeErro} from "@/src/servicos/api";
import {buscarCliente, buscarProcesso, ClienteDoEscritorio, criarProcesso, DadosProcesso, listarMembros, Membro, mudarProcesso, ProcessoDaEquipe} from "@/src/servicos/equipe";
import {SITUACOES} from "@/src/servicos/processos";
import {AreaId, areas, cores, marcas} from "@/src/tema";
import {useDados} from "@/src/utils/useDados";
import {useLargo} from "@/src/utils/useLargo";

const STATUS = Object.entries(SITUACOES).map(([id, nome]) => ({id, nome}));

const SEM_ETAPA = "";
const ETAPA = [{id: SEM_ETAPA, nome: "Não mostrar"}, ...ETAPAS] as const;

function Formulario({processo, dono, membros}: {processo?: ProcessoDaEquipe; dono?: ClienteDoEscritorio; membros: Membro[]}) {
    const {escritorio} = useEquipe();
    const {usuario} = useSessao();
    const largo = useLargo();
    const marca = marcas[escritorio.marca];
    const {cor} = marca;
    const [clientes, setClientes] = useState(dono ? [{id: dono.id, nome: dono.nome}] : []);
    const [titulo, setTitulo] = useState(processo?.titulo ?? "");
    const [numero, setNumero] = useState(processo && /^\d/.test(processo.numero) ? processo.numero : "");
    const [area, setArea] = useState<AreaId>(processo?.area ?? "civel");
    const [descricao, setDescricao] = useState(processo?.descricao ?? "");
    const [status, setStatus] = useState(processo?.status ?? "ativo");
    const [etapa, setEtapa] = useState<EtapaId | "">(processo?.etapa ?? SEM_ETAPA);
    const [responsavel, setResponsavel] = useState(processo?.responsavelId ?? membros.find((m) => m.user_id === usuario?.id)?.id);
    const [erros, setErros] = useState<{titulo?: string; numero?: string}>({});
    const [aviso, setAviso] = useState("");
    const [ocupado, setOcupado] = useState(false);

    const salvar = async () => {
        if (titulo.trim().length < 3) return setErros({titulo: "Dê um nome curto ao processo."});
        const dados: DadosProcesso = {
            titulo: titulo.trim(),
            numero_cnj: numero.trim(),
            descricao: descricao.trim(),
            status,
            // Uma área escrita à mão pelo escritório só é trocada se a pessoa escolher outra.
            ...(area !== processo?.area && {area: areas[area].nome}),
            ...(etapa !== (processo?.etapa ?? SEM_ETAPA) && {etapa}),
            ...(responsavel !== processo?.responsavelId && {responsavel_id: responsavel}),
        };
        setErros({});
        setAviso("");
        setOcupado(true);
        try {
            if (processo) {
                await mudarProcesso(processo.id, dados);
                voltar(irParaInicio);
            } else {
                const {id} = await criarProcesso(escritorio.id, clientes.map((c) => c.id), dados);
                router.replace({pathname: "/advogado/processo/[id]", params: {id}});
            }
        } catch (e) {
            if (e instanceof ErroApi && e.codigo.startsWith("numero_")) setErros({numero: e.message});
            else setAviso(mensagemDeErro(e));
            setOcupado(false);
        }
    };

    const campos = (
        <>
            <Par lado={largo}>
                <Campo rotulo="Nome do processo" placeholder="Reclamação trabalhista" value={titulo} onChangeText={setTitulo} erro={erros.titulo}/>
                <Campo rotulo="Número (opcional)" placeholder="0000000-00.0000.0.00.0000" keyboardType="numbers-and-punctuation" value={numero} onChangeText={setNumero} erro={erros.numero}/>
            </Par>
            <SeletorArea valor={area} mudar={setArea}/>
            <Campo rotulo="Resumo do caso (opcional)" placeholder="Em palavras simples. O cliente vê este texto." multiline value={descricao} onChangeText={setDescricao}/>
            <Opcoes rotulo="Situação" opcoes={STATUS} valor={status} mudar={setStatus}/>
            <Opcoes rotulo="Etapa que o cliente vê" opcoes={[...ETAPA]} valor={etapa} mudar={setEtapa}/>
            {membros.length > 1 && <Opcoes rotulo="Responsável" opcoes={membros} valor={responsavel} mudar={setResponsavel}/>}
        </>
    );
    // No celular, os outros clientes entram depois que o processo existe.
    const quem = (processo || largo) && (
        <ClientesDoProcesso escritorioId={escritorio.id} processoId={processo?.id} iniciais={processo?.clientes ?? clientes} marca={marca} aoMudar={processo ? undefined : setClientes}/>
    );
    const acoes = (
        <>
            <Erro>{aviso}</Erro>
            <Botao titulo={ocupado ? "Salvando…" : processo ? "Salvar" : "Criar processo"} cor={cor} disabled={ocupado} onPress={() => void salvar()}/>
        </>
    );

    if (largo) {
        return (
            <Pagina
                titulo={processo ? "Editar processo" : "Novo processo"}
                apoio={processo?.titulo ?? "O cliente acompanha tudo por aqui"}
                voltarPara={{nome: processo?.titulo ?? dono?.nome ?? "Clientes", onPress: () => voltar(irParaInicio)}}
            >
                <Colunas lado={<>{quem}{acoes}</>}><Secao style={{gap: 16}}>{campos}</Secao></Colunas>
            </Pagina>
        );
    }
    return (
        <>
            <ScrollView style={{flex: 1}} keyboardShouldPersistTaps="handled">
                <Coluna style={estilos.conteudo}>
                    {campos}
                    {quem}
                </Coluna>
            </ScrollView>
            <Rodape>{acoes}</Rodape>
        </>
    );
}

export default function FichaProcesso() {
    const {id, cliente} = useLocalSearchParams<{id?: string; cliente?: string}>();
    const {escritorio} = useEquipe();
    const buscar = useCallback(async () => {
        const [membros, processo, dono] = await Promise.all([
            listarMembros(escritorio.id),
            id ? buscarProcesso(Number(id)) : undefined,
            cliente ? buscarCliente(escritorio.id, Number(cliente)) : undefined,
        ]);
        return {membros, processo, dono};
    }, [escritorio.id, id, cliente]);
    const {dados, erro, recarregar} = useDados(buscar);

    const largo = useLargo();

    if (!podePublicar(escritorio)) return <Redirect href="/advogado"/>;

    const formulario = dados && (dados.processo || dados.dono) && <Formulario processo={dados.processo} dono={dados.dono} membros={dados.membros}/>;

    return (
        <KeyboardAvoidingView style={{flex: 1, backgroundColor: cores.fundo}} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <StatusBar style="dark"/>
            {!(largo && formulario) && <Cabecalho titulo={id ? "Editar processo" : "Novo processo"} apoio={dados?.dono?.nome} aoVoltarSemHistorico={irParaInicio}/>}
            {!id && !cliente ? (
                <Coluna style={estilos.conteudo}>
                    <Texto>Abra um cliente e toque em &quot;Novo processo&quot;.</Texto>
                </Coluna>
            ) : formulario || <Coluna style={estilos.conteudo}><Espera erro={erro} recarregar={recarregar}/></Coluna>}
        </KeyboardAvoidingView>
    );
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24, gap: 15},
});
