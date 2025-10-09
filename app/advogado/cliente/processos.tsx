import {Component} from "react";
import {FlatList, Text, TouchableOpacity, View} from "react-native";
import withParams from "@/src/utils/withParams";
import {StyleSheet} from 'react-native';
import {router} from "expo-router";

// TODO: Mudar para dados reais da API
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

interface Props {
    params: {
        clienteId?: string;
        clienteNome?: string;
    };
}

interface State {
    processos: any[];
    clienteId: number;
    clienteNome: string;
}

class ProcessosCliente extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        if(this.validParams(props.params)){
            this.state = {
                processos: this.getProcessosByIdCliente(Number(props.params.clienteId),),
                clienteId: Number(props.params.clienteId),
                clienteNome: props.params.clienteNome!
            }
        }else{
            router.back()
        }
    }
    validParams = (params: Props['params']) => {
        return params.clienteId && params.clienteNome;
    }

    //TODO - Mudar para dados reais da API
    getProcessosByIdCliente = (id:number) => {
        return PROCESSOS_MOCK.filter(processo => processo.clienteId === id);
    }

    handleAndamento = (processoId:number) =>{
        router.push({
            pathname: '/advogado/cliente/andamento',
            params: {
                idProcesso: processoId.toString()
            }
        })
    }

    renderProcessoCard = ({item}: { item: any }) => (
        <TouchableOpacity
            style={styles.card}
            onPress={() => this.handleAndamento(item.id)}
        >
            <Text style={styles.numero}>{item.numero}</Text>
            <Text style={styles.tipo}>{item.tipo}</Text>
            <Text style={styles.descricao}>{item.descricao}</Text>
            <Text style={styles.atualizacao}>
                Última atualização: {item.ultimaAtualizacao}
            </Text>
            <Text style={styles.status}>Status: {item.status}</Text>
        </TouchableOpacity>
    );

    render() {
        const { processos, clienteNome } = this.state;

        return (
            <View style={styles.container}>
                <Text style={styles.title}>Processos do Cliente</Text>
                <Text style={styles.clienteNome}>{clienteNome}</Text>

                <FlatList
                    data={processos}
                    renderItem={this.renderProcessoCard}
                    keyExtractor={(item) => item.id.toString()}
                    contentContainerStyle={styles.list}
                />
            </View>
        );
    }
}

export default withParams(ProcessosCliente);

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
        marginBottom: 10
    },
    clienteNome: {
        fontSize: 18,
        textAlign: "center",
        marginBottom: 20,
        color: "#666"
    },
    list: {
        paddingBottom: 20
    },
    card: {
        backgroundColor: "white",
        padding: 15,
        borderRadius: 8,
        marginBottom: 10,
        shadowColor: "#000",
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2
    },
    numero: {
        fontSize: 16,
        fontWeight: "bold",
        marginBottom: 5
    },
    tipo: {
        fontSize: 14,
        color: "#007AFF",
        marginBottom: 5
    },
    descricao: {
        fontSize: 14,
        color: "#666",
        marginBottom: 5
    },
    atualizacao: {
        fontSize: 12,
        color: "#999",
        marginBottom: 3
    },
    status: {
        fontSize: 12,
        color: "#333",
        fontWeight: "600"
    }
});
