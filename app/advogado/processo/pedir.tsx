import {Ionicons} from "@expo/vector-icons";
import {useLocalSearchParams} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useCallback, useState} from "react";
import {KeyboardAvoidingView, Platform, ScrollView, StyleSheet, TextInput, View} from "react-native";
import {Sugestao} from "@/src/componentes/documentos";
import {Erro, Espera, irParaInicio, Opcoes} from "@/src/componentes/equipe";
import {Botao, BotaoIcone, Cabecalho, Campo, Cartao, Coluna, Rodape, Texto, voltar} from "@/src/componentes/ui";
import {useEquipe} from "@/src/contexto/Equipe";
import {mensagemDeErro} from "@/src/servicos/api";
import {novoId} from "@/src/servicos/arquivos";
import {MAX_PEDIDOS, pedirDocumentos} from "@/src/servicos/documentos";
import {buscarProcesso, ProcessoDaEquipe} from "@/src/servicos/equipe";
import {AreaId, cores, fontes, marcas} from "@/src/tema";
import {useDados} from "@/src/utils/useDados";

const COMUNS: Record<AreaId, string[]> = {
    trabalhista: ["Carteira de trabalho", "Holerites", "Termo de rescisão", "Contrato de trabalho", "Extrato do FGTS", "Documento com foto"],
    civel: ["Documento com foto", "Comprovante de endereço", "Contrato", "Comprovantes de pagamento", "Fotos", "Conversas"],
    familia: ["Documento com foto", "Certidão de casamento", "Certidão de nascimento dos filhos", "Comprovante de renda", "Comprovante de endereço", "Documentos dos bens"],
    criminal: ["Documento com foto", "Comprovante de endereço", "Boletim de ocorrência", "Comprovante de trabalho", "Intimação"],
    empresarial: ["Contrato social", "Cartão do CNPJ", "Documento com foto dos sócios", "Contratos", "Notas fiscais"],
    tributario: ["Notificação recebida", "Declaração de imposto de renda", "Guias de pagamento", "Notas fiscais", "Documento com foto"],
    bancario: ["Contrato do banco", "Extratos", "Faturas", "Comprovantes de pagamento", "Documento com foto"],
    outra: ["Documento com foto", "Comprovante de endereço", "Comprovante de renda", "Contratos", "Procuração assinada"],
};

function Formulario({processo, cor}: {processo: ProcessoDaEquipe; cor: string}) {
    const {clientes} = processo;
    const [para, setPara] = useState<number | undefined>(clientes[0]?.id);
    const [itens, setItens] = useState<{chave: string; nome: string}[]>([]);
    const [recado, setRecado] = useState("");
    // Muda quando o conteúdo muda. Tentar de novo com o mesmo não pede duas vezes.
    const [pedidoId, setPedidoId] = useState(novoId);
    const [ocupado, setOcupado] = useState(false);
    const [falha, setFalha] = useState("");
    const [pronto, setPronto] = useState(false);
    const cliente = clientes.find((c) => c.id === para);
    const nomes = itens.map((i) => i.nome.trim()).filter(Boolean);
    const cheio = itens.length >= MAX_PEDIDOS;

    const mudar = (novos: typeof itens) => {
        setItens(novos);
        setPedidoId(novoId());
        setFalha("");
    };
    const incluir = (nome: string) => mudar([...itens, {chave: novoId(), nome}]);

    const pedir = async () => {
        if (!cliente) return;
        setFalha("");
        setOcupado(true);
        try {
            await pedirDocumentos(processo.id, {id: pedidoId, clienteId: cliente.id, nomes, recado: recado.trim()});
            setPronto(true);
        } catch (e) {
            setFalha(mensagemDeErro(e));
        }
        setOcupado(false);
    };

    if (!cliente) return <Coluna style={estilos.conteudo}><Texto>Este processo não tem cliente para pedir documentos.</Texto></Coluna>;
    if (pronto) {
        return (
            <>
                <ScrollView style={{flex: 1}}>
                    <Coluna style={estilos.conteudo}>
                        <Ionicons name="checkmark" size={60} color={cores.sucesso}/>
                        <Texto tipo="titulo">Pedido enviado</Texto>
                        <Texto>{cliente.tem_acesso ? `${cliente.nome} vai receber um aviso com a lista.` : `${cliente.nome} vai ver a lista assim que entrar na conta. Confira se já recebeu o convite.`}</Texto>
                        <Texto>Cada documento fica na lista do processo até você marcar como recebido.</Texto>
                    </Coluna>
                </ScrollView>
                <Rodape><Botao titulo="Voltar" cor={cor} onPress={() => voltar(irParaInicio)}/></Rodape>
            </>
        );
    }
    return (
        <>
            <ScrollView style={{flex: 1}} keyboardShouldPersistTaps="handled">
                <Coluna style={estilos.conteudo}>
                    <Texto tipo="titulo" style={{fontSize: 26, lineHeight: 30}}>O que o cliente precisa enviar?</Texto>
                    {clientes.length > 1 && (
                        <Opcoes
                            rotulo="Para quem"
                            opcoes={clientes}
                            valor={para}
                            mudar={(id) => {
                                setPara(id);
                                setPedidoId(novoId());
                            }}
                        />
                    )}
                    <View style={{gap: 8}}>
                        <Texto tipo="apoio">Toque para pôr na lista</Texto>
                        <View style={estilos.sugestoes}>
                            {COMUNS[processo.area].map((nome) => {
                                // Continua marcada se a pessoa completar o texto, como em "Holerites de junho".
                                const item = itens.find((i) => i.nome.startsWith(nome));
                                return (
                                    <Sugestao
                                        key={nome}
                                        nome={nome}
                                        marcada={!!item}
                                        cor={cor}
                                        onPress={() => (item ? mudar(itens.filter((i) => i !== item)) : !cheio && incluir(nome))}
                                    />
                                );
                            })}
                        </View>
                    </View>
                    <Cartao style={{gap: 10}}>
                        <Texto tipo="subtitulo">Lista do pedido</Texto>
                        <Texto tipo="apoio">{itens.length > 0 ? "Toque no texto para dizer o período ou outro detalhe." : "Escolha uma sugestão ou escreva o documento."}</Texto>
                        {itens.map((item, i) => (
                            <View key={item.chave} style={estilos.item}>
                                <TextInput
                                    accessibilityLabel={`Documento ${i + 1}`}
                                    placeholder="Nome do documento"
                                    placeholderTextColor={cores.cinza}
                                    maxLength={200}
                                    autoFocus={!item.nome}
                                    value={item.nome}
                                    onChangeText={(nome) => mudar(itens.map((x) => (x === item ? {...x, nome} : x)))}
                                    style={estilos.campo}
                                />
                                <BotaoIcone icone="close" rotulo={`Tirar ${item.nome || "documento"}`} fundo={cores.fundo} onPress={() => mudar(itens.filter((x) => x !== item))}/>
                            </View>
                        ))}
                        {cheio
                            ? <Texto tipo="apoio">Cabem até {MAX_PEDIDOS} documentos por pedido.</Texto>
                            : <Botao compacto titulo="Escrever outro documento" icone="add" variante="contorno" cor={cor} onPress={() => incluir("")}/>}
                    </Cartao>
                    <Campo
                        rotulo="Recado (opcional)"
                        placeholder="Ex.: pode ser foto, desde que dê para ler tudo"
                        multiline
                        maxLength={2000}
                        value={recado}
                        onChangeText={(texto) => {
                            setRecado(texto);
                            setPedidoId(novoId());
                        }}
                    />
                </Coluna>
            </ScrollView>
            <Rodape>
                <Erro>{falha}</Erro>
                <Botao
                    titulo={ocupado ? "Enviando…" : nomes.length === 0 ? "Escolha um documento" : nomes.length === 1 ? "Pedir 1 documento" : `Pedir ${nomes.length} documentos`}
                    cor={cor}
                    disabled={ocupado || nomes.length === 0}
                    onPress={() => void pedir()}
                />
            </Rodape>
        </>
    );
}

export default function PedirDocumentos() {
    const id = Number(useLocalSearchParams<{id: string}>().id);
    const {cor} = marcas[useEquipe().escritorio.marca];
    const {dados, erro, recarregar} = useDados(useCallback(() => buscarProcesso(id), [id]));
    return (
        <KeyboardAvoidingView style={{flex: 1, backgroundColor: cores.fundo}} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <StatusBar style="dark"/>
            <Cabecalho titulo="Pedir documentos" apoio={dados?.titulo} aoVoltarSemHistorico={irParaInicio}/>
            {dados ? <Formulario processo={dados} cor={cor}/> : <Coluna style={estilos.conteudo}><Espera erro={erro} recarregar={recarregar}/></Coluna>}
        </KeyboardAvoidingView>
    );
}

const estilos = StyleSheet.create({
    conteudo: {paddingHorizontal: 20, paddingTop: 6, paddingBottom: 24, gap: 16},
    sugestoes: {flexDirection: "row", flexWrap: "wrap", gap: 8},
    item: {flexDirection: "row", alignItems: "center", gap: 8},
    campo: {flex: 1, minWidth: 0, minHeight: 50, paddingHorizontal: 14, borderWidth: 1.5, borderColor: cores.bordaCampo, borderRadius: 12, backgroundColor: cores.branco, color: cores.tinta, fontFamily: fontes.normal, fontSize: 16},
});
