import { Component } from "react";
import withParams from "@/src/utils/withParams";
import { router } from "expo-router";
import { TouchableOpacity, Text, View, FlatList, StyleSheet } from "react-native";
import { FontAwesome } from '@expo/vector-icons';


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
        descricao: "Lorem Ipsum is simply dummy text of the printing and typesetting industry. Lorem Ipsum has been the industry's standard dummy text ever since the 1500s, when an unknown printer took a galley of type and scrambled it to make a type specimen book. It has survived not only five centuries, but also the leap into electronic typesetting, remaining essentially unchanged. It was popularised in the 1960s with the release of Letraset sheets containing Lorem Ipsum passages, and more recently with desktop publishing software like Aldus PageMaker including versions of Lorem Ipsum.",
        andamento: "Aguardando desição Judicial"
    },
    {
        id: 2,
        processoId: 1,
        data: "2024-01-15",
        descricao: "Lorem Ipsum is simply dummy text of the printing and typesetting industry. Lorem Ipsum has been the industry's standard dummy text ever since the 1500s, when an unknown printer took a galley of type and scrambled it to make a type specimen book. It has survived not only five centuries, but also the leap into electronic typesetting, remaining essentially unchanged. It was popularised in the 1960s with the release of Letraset sheets containing Lorem Ipsum passages, and more recently with desktop publishing software like Aldus PageMaker including versions of Lorem Ipsum.",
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
}

class Andamento extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = {
            processo: null,
            andamentos: []
        };

        if (this.validParams(props.params)) {
            const processoId = Number(props.params.idProcesso);
            this.state = {
                processo: this.getProcessoById(processoId),
                andamentos: this.getAndamentosByProcessoId(processoId)
            };
        } else {
            router.back();
        }
    }

    validParams = (params: Props['params']) => {
        return !!params.idProcesso;
    }

    getProcessoById = (id: number) => {
        return PROCESSOS_MOCK.find(processo => processo.id === id);
    }

    getAndamentosByProcessoId = (id: number) => {
        return ANDAMENTOS_MOCK.filter(andamento => andamento.processoId === id);
    }

    handleDuvidas = () => {
        router.push({
            pathname: '/cliente/andamento/duvidas',
            params: {
                idProcesso: this.state.processo.id.toString()
            }
        });
    }

    renderAndamentoCard = ({ item }: { item: any }) => (
        <View style={styles.andamentoCard}>
            <View style={styles.andamentoHeader}>
                <Text style={styles.andamentoData}>{item.data}</Text>
            </View>
            <Text style={styles.andamentoDescricao}>
                <Text style={styles.label}>Descrição: </Text>
                {item.descricao}
            </Text>
            <Text style={styles.andamentoTexto}>
                <Text style={styles.label}>Andamento: </Text>
                {item.andamento}
            </Text>
        </View>
    );

    render() {
        const { processo, andamentos } = this.state;

        if (!processo) {
            return (
                <View style={styles.container}>
                    <Text>Processo não encontrado</Text>
                </View>
            );
        }

        return (
            <View style={styles.container}>
                <View style={styles.processoInfo}>
                    <Text style={styles.numeroProcesso}>{processo.numero}</Text>
                    <Text style={styles.tipoProcesso}>{processo.tipo}</Text>
                    <Text style={styles.descricaoProcesso}>{processo.descricao}</Text>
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

                <TouchableOpacity style={styles.duvidasButton} onPress={this.handleDuvidas}>
                    <FontAwesome name="question-circle" size={24} color="white" />
                    <Text style={styles.duvidasButtonText}>Tirar Dúvidas</Text>
                </TouchableOpacity>
            </View>
        );
    }
}

export default withParams(Andamento);

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 20,
        backgroundColor: "#f5f5f5"
    },
    processoInfo: {
        backgroundColor: "white",
        padding: 15,
        borderRadius: 8,
        marginBottom: 20,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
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
        borderLeftWidth: 4,
        borderLeftColor: "#007AFF"
    },
    andamentoHeader: {
        marginBottom: 10
    },
    andamentoData: {
        fontSize: 14,
        fontWeight: "600",
        color: "#333"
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
    duvidasButton: {
        position: 'absolute',
        bottom: 30,
        right: 30,
        backgroundColor: '#007AFF',
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 12,
        paddingHorizontal: 18,
        borderRadius: 30,
        elevation: 5,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 3.84,
    },
    duvidasButtonText: {
        color: 'white',
        fontSize: 16,
        fontWeight: 'bold',
        marginLeft: 10,
    }
});