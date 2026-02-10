import {Component} from "react";
import withParams from "@/src/utils/withParams";
import {router} from "expo-router";
import {Alert, TextInput, TouchableOpacity, Text, View, FlatList} from "react-native";
import {StyleSheet} from 'react-native';

const PROCESSOS_MOCK = [
    {
        id: 1,
        numero: "001.2024.000001-0",
        clienteId: 1,
        tipo: "Cível",
        descricao: "Ação de Indenização por Danos Morais",
        ultimaAtualizacao: "2024-01-15",
        status: "Em andamento"
    },
    {
        id: 2,
        numero: "002.2024.000045-1",
        clienteId: 1,
        tipo: "Trabalhista",
        descricao: "Reclamação Trabalhista",
        ultimaAtualizacao: "2024-01-10",
        status: "Aguardando audiência"
    },
    {
        id: 3,
        numero: "003.2024.000123-2",
        clienteId: 1,
        tipo: "Família",
        descricao: "Divórcio Consensual",
        ultimaAtualizacao: "2024-01-08",
        status: "Concluído"
    },
];

const ANDAMENTOS_MOCK = [
    {
        id: 1,
        processoId: 1,
        data: "2024-01-10",
        descricao: "Petição inicial protocolada",
        andamento: "Aguardando desição Judicial"
    },
    {
        id: 2,
        processoId: 1,
        data: "2024-01-15",
        descricao: "Designação de audiência",
        andamento: "Aguardado alvará"
    }
];

interface Props {
    params: {
        idProcesso: string;
    }
}

interface State {
    processo: any;
    andamentos: any[];
    idAndamentoEdit: number;
    isNovoAndamento: boolean;
}


class Andamento extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        if (this.validParams(props.params)) {
            this.state = {
                processo: this.getProcessoById(Number(props.params.idProcesso)),
                andamentos: this.getAndamentosByProcessoId(Number(props.params.idProcesso)),
                idAndamentoEdit: 0,
                isNovoAndamento: false
            }
        } else {
            // Inicializa state mesmo com router.back para evitar erro
            this.state = {
                processo: null,
                andamentos: [],
                idAndamentoEdit: 0,
                isNovoAndamento: false
            }
            router.back()
        }
    }

    validParams = (params: Props['params']) => {
        return !!params.idProcesso;
    }

    //TODO - Mudar para dados reais da API
    getProcessoById = (id: number) => {
        return PROCESSOS_MOCK.find(processo => processo.id === id);
    }

    //TODO - Mudar para dados reais da API
    getAndamentosByProcessoId = (id: number) => {
        return ANDAMENTOS_MOCK.filter(andamento => andamento.processoId === id);
    }

    //TODO - Mudar para o PATCH para mudar o andamento
    setEditarAndamento = ({descricao, andamento, idAndamento}: {
        descricao: string,
        andamento: string,
        idAndamento: number
    }) => {
        Alert.alert("Novo Andamento", "Andamento adicionado com sucesso!");
        window.alert(`Andamento adicionado com sucesso! <br> ${descricao} <br> ${andamento} <br> ${idAndamento} `);
        this.setState({idAndamentoEdit: 0});
    }

    handleEditarAndamento = (item: any) => {
        let Descricao: string = item.descricao;
        let Andamento: string = item.andamento;

        return (
            <View style={styles.formEdicao}>
                <Text style={styles.andamentoDescricao}>
                    <Text style={styles.label}>Descrição: </Text>
                </Text>
                <TextInput
                    style={styles.input}
                    placeholder={"Descrição"}
                    defaultValue={Descricao}
                    onChangeText={(text) => Descricao = text}
                />
                <Text style={styles.andamentoTexto}>
                    <Text style={styles.label}>Andamento: </Text>
                </Text>
                <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder={"Andamento"}
                    defaultValue={Andamento}
                    onChangeText={(text) => Andamento = text}
                    multiline
                />
                <View style={styles.botoesEdicao}>
                    <TouchableOpacity
                        style={styles.botaoSalvar}
                        onPress={() => this.setEditarAndamento({
                            andamento: Andamento,
                            descricao: Descricao,
                            idAndamento: item.id
                        })}
                    >
                        <Text style={styles.botaoTexto}>Salvar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.botaoCancelar}
                        onPress={() => this.setState({idAndamentoEdit: 0})}
                    >
                        <Text style={styles.botaoTexto}>Cancelar</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    //TODO - Mudar para o POST para adicionar um novo andamento
    setNovoAndamento = ({descricao, andamento}: { descricao: string, andamento: string }) => {
        Alert.alert("Novo Andamento", "Andamento adicionado com sucesso!");
        window.alert(`Andamento adicionado com sucesso! <br> ${descricao} <br> ${andamento}`);
        this.setState({idAndamentoEdit: 0});
    }

    handleNovoAndamento = () => {
        let Descricao: string;
        let Andamento: string;

        return (
            <View style={styles.formEdicao}>
                <Text style={styles.andamentoDescricao}>
                    <Text style={styles.label}>Descrição: </Text>
                </Text>
                <TextInput
                    style={styles.input}
                    placeholder={"Descrição"}
                    onChangeText={(text) => Descricao = text}
                />
                <Text style={styles.andamentoTexto}>
                    <Text style={styles.label}>Andamento: </Text>
                </Text>
                <TextInput
                    style={[styles.input, styles.textArea]}
                    placeholder={"Andamento"}
                    onChangeText={(text) => Andamento = text}
                    multiline
                />
                <View style={styles.botoesEdicao}>
                    <TouchableOpacity
                        style={styles.botaoSalvar}
                        onPress={() => this.setNovoAndamento({andamento: Andamento, descricao: Descricao})}
                    >
                        <Text style={styles.botaoTexto}>Adicionar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.botaoCancelar}
                        onPress={() => this.setState({isNovoAndamento: false})}
                    >
                        <Text style={styles.botaoTexto}>Cancelar</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    renderAndamentoCard = ({item}: { item: any }) => (
        <View style={styles.andamentoCard}>

            {this.state.idAndamentoEdit === item.id ?
                (
                    this.handleEditarAndamento(item)
                ) :
                (
                    <>
                        <View style={styles.andamentoHeader}>
                            <Text style={styles.andamentoData}>{item.data}</Text>
                            <TouchableOpacity onPress={() => this.setState({idAndamentoEdit: item.id})}>
                                <Text style={styles.editarButton}>Editar</Text>
                            </TouchableOpacity>
                        </View>
                        <Text style={styles.andamentoDescricao}>
                            <Text style={styles.label}>Descrição: </Text>
                            {item.descricao}
                        </Text>
                        <Text style={styles.andamentoTexto}>
                            <Text style={styles.label}>Andamento: </Text>
                            {item.andamento}
                        </Text>
                    </>
                )
            }
        </View>
    );

    render() {
        const {processo, andamentos} = this.state;
        if (!processo) {
            return (
                <View style={styles.container}>
                    <Text>Processo não encontrado</Text>
                </View>
            )
        }

        return (
            <View style={styles.container}>
                <Text style={styles.title}>Andamentos do Processo</Text>
                <View style={styles.processoInfo}>
                    <Text style={styles.numeroProcesso}>{processo.numero}</Text>
                    <Text style={styles.tipoProcesso}>{processo.tipo}</Text>
                    <Text style={styles.descricaoProcesso}>{processo.descricao}</Text>

                    {!this.state.isNovoAndamento ? (
                        <TouchableOpacity style={styles.novoBtn} onPress={() => this.setState({isNovoAndamento: true})}>
                            <Text style={styles.novoBtnText}>Novo Andamento</Text>
                        </TouchableOpacity>
                    ) : (
                        this.handleNovoAndamento()
                    )}
                </View>
                <Text style={styles.subtitle}>Histórico de Andamentos</Text>
                <FlatList
                    data={andamentos.sort((a, b) => new Date(b.data).getTime() - new Date(a.data).getTime())}
                    renderItem={this.renderAndamentoCard}
                    keyExtractor={(item) => item.id.toString()}
                    style={styles.andamentosList}
                    showsVerticalScrollIndicator={false}
                    contentContainerStyle={styles.andamentosContent}
                />
            </View>
        )
    }
}

export default withParams(Andamento);

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 20,
        backgroundColor: "#f5f5f5"
    },
    title: {
        fontSize: 24,
        fontWeight: "bold",
        textAlign: "center",
        marginBottom: 20,
        color: "#333"
    },
    processoInfo: {
        backgroundColor: "white",
        padding: 15,
        borderRadius: 8,
        marginBottom: 20,
        shadowColor: "#000",
        shadowOffset: {width: 0, height: 1},
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2
    },
    numeroProcesso: {
        fontSize: 16,
        fontWeight: "bold",
        marginBottom: 5,
        color: "#333"
    },
    tipoProcesso: {
        fontSize: 14,
        color: "#007AFF",
        marginBottom: 5,
        fontWeight: "600"
    },
    descricaoProcesso: {
        fontSize: 14,
        color: "#666",
        lineHeight: 18
    },
    subtitle: {
        fontSize: 18,
        fontWeight: "600",
        marginBottom: 10,
        color: "#333"
    },
    andamentosList: {
        flex: 1
    },
    andamentosContent: {
        paddingBottom: 20
    },
    andamentoCard: {
        backgroundColor: "white",
        padding: 15,
        borderRadius: 8,
        marginBottom: 12,
        shadowColor: "#000",
        shadowOffset: {width: 0, height: 1},
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2,
        borderLeftWidth: 4,
        borderLeftColor: "#007AFF"
    },
    andamentoHeader: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 10
    },
    andamentoData: {
        fontSize: 14,
        fontWeight: "600",
        color: "#333"
    },
    editarButton: {
        color: "#007AFF",
        fontSize: 14,
        fontWeight: "600"
    },
    formEdicao: {
        marginTop: 10
    },
    input: {
        borderWidth: 1,
        borderColor: "#ddd",
        borderRadius: 6,
        padding: 12,
        marginBottom: 12,
        fontSize: 14,
        backgroundColor: "#f9f9f9"
    },
    textArea: {
        minHeight: 80,
        textAlignVertical: "top"
    },
    botoesEdicao: {
        flexDirection: "row",
        justifyContent: "space-between",
        marginTop: 10,
        gap: 10
    },
    botaoSalvar: {
        backgroundColor: "#28a745",
        padding: 12,
        borderRadius: 6,
        flex: 1,
        alignItems: "center"
    },
    botaoCancelar: {
        backgroundColor: "#6c757d",
        padding: 12,
        borderRadius: 6,
        flex: 1,
        alignItems: "center"
    },
    botaoTexto: {
        color: "white",
        fontSize: 14,
        fontWeight: "600"
    },
    andamentoDescricao: {
        fontSize: 14,
        color: "#333",
        marginBottom: 8,
        lineHeight: 20
    },
    andamentoTexto: {
        fontSize: 14,
        color: "#333",
        lineHeight: 20
    },
    label: {
        fontWeight: "600",
        color: "#555"
    },
    novoBtn: {
        backgroundColor: "#007AFF",
        padding: 12,
        borderRadius: 6,
        alignItems: "center",
        marginTop: 10
    },
    novoBtnText: {
        color: "white",
        fontSize: 14,
        fontWeight: "600"
    }
});