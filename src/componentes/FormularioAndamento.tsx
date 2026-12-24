import {Ionicons} from "@expo/vector-icons";
import {useState} from "react";
import {ScrollView, StyleSheet, View} from "react-native";
import {podePublicar, useEquipe} from "@/src/contexto/Equipe";
import {mensagemDeErro} from "@/src/servicos/api";
import {AndamentoDaEquipe, criarAndamento, mudarAndamento, ProcessoDaEquipe} from "@/src/servicos/equipe";
import {areas, cores, marcas} from "@/src/tema";
import {dataRelativa, diaLocal, lerCampo, paraCampo} from "@/src/utils/datas";
import {Erro, irParaInicio, Opcoes} from "./equipe";
import {Botao, Campo, Coluna, Rodape, Texto, voltar} from "./ui";

const QUEM_VE = [{id: "cliente", nome: "Cliente e equipe"}, {id: "equipe", nome: "Só a equipe"}] as const;

/** `aoFechar`: sem a moldura do celular, para abrir dentro da tela do processo. Fecha ao cancelar e depois de salvar. */
export function FormularioAndamento({processo, andamento, aoPublicar, aoFechar}: {
    processo: ProcessoDaEquipe; andamento?: AndamentoDaEquipe; aoPublicar?: () => void; aoFechar?: (salvou: boolean) => void;
}) {
    const {escritorio} = useEquipe();
    const {cor} = marcas[escritorio.marca];
    const publica = podePublicar(escritorio);
    const hoje = diaLocal(new Date().toISOString());
    const [titulo, setTitulo] = useState(andamento?.titulo ?? "");
    const [explicacao, setExplicacao] = useState(andamento?.explicacao ?? "");
    const [quando, setQuando] = useState(paraCampo(andamento?.data ?? hoje));
    const [quemVe, setQuemVe] = useState<"cliente" | "equipe">(andamento ? (andamento.visivel ? "cliente" : "equipe") : publica ? "cliente" : "equipe");
    const [erros, setErros] = useState<{titulo?: string; quando?: string}>({});
    const [aviso, setAviso] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const paraCliente = quemVe === "cliente";
    const data = lerCampo(quando);

    const salvar = async () => {
        const novos: typeof erros = {};
        if (titulo.trim().length < 3) novos.titulo = "Conte em poucas palavras o que aconteceu.";
        if (!data) novos.quando = "Use o formato dia/mês/ano.";
        else if (data > hoje) novos.quando = "A data não pode ser no futuro.";
        setErros(novos);
        if (Object.keys(novos).length > 0) return;
        const dados = {
            titulo: titulo.trim(),
            descricao: explicacao.trim(),
            visivel_cliente: paraCliente,
            // Sem mudança de dia, mantém a hora: a API usa agora ao criar e a original ao editar.
            // Meio-dia evita que o fuso troque o dia.
            ...(data !== (andamento?.data ?? hoje) && {ocorrido_em: new Date(`${data}T12:00:00`).toISOString()}),
        };
        setAviso("");
        setOcupado(true);
        try {
            if (andamento) await mudarAndamento(andamento.id, dados);
            else await criarAndamento(processo.id, dados);
            if (aoFechar) aoFechar(true);
            else if (paraCliente && !andamento?.visivel) aoPublicar?.();
            else voltar(irParaInicio);
        } catch (e) {
            setAviso(mensagemDeErro(e));
            setOcupado(false);
        }
    };

    const campos = (
        <>
            <Campo rotulo="O que aconteceu" placeholder="Defesa apresentada" value={titulo} onChangeText={setTitulo} erro={erros.titulo}/>
            <Campo rotulo="Explique em palavras simples" placeholder="O que isso quer dizer e o que vem agora" multiline value={explicacao} onChangeText={setExplicacao}/>
            <Campo rotulo="Quando" placeholder="DD/MM/AAAA" keyboardType="numbers-and-punctuation" value={quando} onChangeText={setQuando} erro={erros.quando}/>
            {publica
                ? <Opcoes rotulo="Quem pode ver" opcoes={[...QUEM_VE]} valor={quemVe} mudar={setQuemVe}/>
                : <Texto tipo="apoio">Só a equipe vai ver. Um advogado pode publicar para o cliente depois.</Texto>}
            {paraCliente && (
                <View style={estilos.previa}>
                    <Texto tipo="apoio">É assim que o cliente vai ver</Texto>
                    <View style={estilos.previaCartao}>
                        <View style={[estilos.pasta, {backgroundColor: areas[processo.area].cor}]}><Ionicons name="folder-outline" size={22} color={cores.tinta}/></View>
                        <View style={{flex: 1}}>
                            <Texto tipo="apoio">{data ? dataRelativa(data) : "Data"}</Texto>
                            <Texto tipo="forte">{titulo.trim() || "O que aconteceu"}</Texto>
                            {!!explicacao.trim() && <Texto style={{fontSize: 15}}>{explicacao.trim()}</Texto>}
                        </View>
                    </View>
                </View>
            )}
        </>
    );
    const salvarBotao = <Botao titulo={ocupado ? "Salvando…" : paraCliente && !andamento?.visivel ? "Publicar para o cliente" : "Salvar"} compacto={!!aoFechar} cor={cor} disabled={ocupado} onPress={() => void salvar()}/>;

    if (aoFechar) {
        return (
            <View style={estilos.solto}>
                {campos}
                <Erro>{aviso}</Erro>
                <View style={estilos.acoes}>
                    <Botao compacto titulo="Cancelar" variante="contorno" cor={cor} disabled={ocupado} onPress={() => aoFechar(false)}/>
                    {salvarBotao}
                </View>
            </View>
        );
    }
    return (
        <>
            <ScrollView style={{flex: 1}} keyboardShouldPersistTaps="handled">
                <Coluna style={estilos.conteudo}>{campos}</Coluna>
            </ScrollView>
            <Rodape>
                <Erro>{aviso}</Erro>
                {salvarBotao}
            </Rodape>
        </>
    );
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24, gap: 14},
    solto: {backgroundColor: cores.fundo, borderRadius: 14, padding: 16, gap: 14},
    acoes: {flexDirection: "row", justifyContent: "flex-end", gap: 10},
    previa: {backgroundColor: cores.neutro, borderRadius: 16, padding: 14, gap: 8},
    previaCartao: {backgroundColor: cores.branco, borderRadius: 14, padding: 12, flexDirection: "row", gap: 12},
    pasta: {width: 40, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center"},
});
