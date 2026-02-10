import { Component } from "react";
import { View, Text, FlatList, TouchableOpacity, StyleSheet } from "react-native";
import { router } from "expo-router";
import withParams from "@/src/utils/withParams";

// Mock de dados de processos com campo de notificação
const PROCESSOS_MOCK = [
    { 
        id: 1, 
        numero: "0001234-56.2023.8.26.0001", 
        tipo: "Cível", 
        ultimaAtualizacao: "20/05/2024", 
        clienteId: 1,
        temAtualizacao: true // Notificação ativa
    },
    { 
        id: 2, 
        numero: "0009876-54.2023.8.26.0002", 
        tipo: "Trabalhista", 
        ultimaAtualizacao: "18/05/2024", 
        clienteId: 1,
        temAtualizacao: false 
    },
    { 
        id: 3, 
        numero: "0005555-44.2024.8.26.0003", 
        tipo: "Família", 
        ultimaAtualizacao: "22/05/2024", 
        clienteId: 2,
        temAtualizacao: true 
    },
    { 
        id: 4, 
        numero: "0007777-88.2022.8.26.0004", 
        tipo: "Cível", 
        ultimaAtualizacao: "10/04/2024", 
        clienteId: 3,
        temAtualizacao: false 
    },
    { 
        id: 5, 
        numero: "0001111-22.2024.8.26.0005", 
        tipo: "Cível", 
        ultimaAtualizacao: "25/05/2024", 
        clienteId: 1,
        temAtualizacao: false 
    },
];

interface Props {
    params: {
        clienteId: string;
        clienteNome: string;
    }
}

interface State {
    processos: any[];
}

class Processos extends Component<Props, State> {
    constructor(props: Props) {
        super(props);
        this.state = {
            processos: []
        };
    }

    componentDidMount() {
        const { clienteId } = this.props.params;
        // Se não vier clienteId (ex: login direto do cliente), usa um ID fixo para teste
        const idParaBusca = clienteId ? parseInt(clienteId, 10) : 1; 
        
        const processosDoCliente = PROCESSOS_MOCK.filter(p => p.clienteId === idParaBusca);
        this.setState({ processos: processosDoCliente });
    }

    handleProcessoPress = (processoId: number) => {
        // Marca como lido localmente antes de navegar
        this.setState(prevState => ({
            processos: prevState.processos.map(p => 
                p.id === processoId ? { ...p, temAtualizacao: false } : p
            )
        }));

        // TODO: Enviar requisição para o backend marcando que o cliente visualizou as atualizações deste processo

        router.push({
            pathname: '/cliente/andamento/andamento',
            params: { idProcesso: processoId.toString() }
        });
    }

    renderProcessoCard = ({ item }: { item: any }) => (
        <TouchableOpacity style={styles.card} onPress={() => this.handleProcessoPress(item.id)}>
            <View style={styles.cardHeader}>
                <Text style={styles.numeroProcesso}>Processo nº: {item.numero}</Text>
                {item.temAtualizacao && (
                    <View style={styles.badgeContainer}>
                        <View style={styles.badge} />
                        <Text style={styles.badgeText}>Novo</Text>
                    </View>
                )}
            </View>
            <Text style={styles.tipoProcesso}>Tipo: {item.tipo}</Text>
            <Text style={styles.ultimaAtualizacao}>Última atualização: {item.ultimaAtualizacao}</Text>
        </TouchableOpacity>
    );

    render() {
        const { clienteNome } = this.props.params;
        const { processos } = this.state;
        const nomeExibicao = clienteNome || "Cliente";

        return (
            <View style={styles.container}>
                <Text style={styles.title}>Processos de {nomeExibicao}</Text>
                
                {processos.length > 0 ? (
                    <FlatList
                        data={processos}
                        renderItem={this.renderProcessoCard}
                        keyExtractor={(item) => item.id.toString()}
                        style={styles.list}
                    />
                ) : (
                    <View style={styles.emptyContainer}>
                        <Text style={styles.emptyText}>Nenhum processo encontrado.</Text>
                    </View>
                )}
            </View>
        );
    }
}

export default withParams(Processos);

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 20,
        backgroundColor: "#f5f5f5"
    },
    title: {
        fontSize: 22,
        fontWeight: "bold",
        textAlign: "center",
        marginBottom: 20,
        color: "#333"
    },
    list: {
        flex: 1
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
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    numeroProcesso: {
        fontSize: 16,
        fontWeight: "bold",
        color: "#333",
        flex: 1,
    },
    tipoProcesso: {
        fontSize: 14,
        color: "#666",
        marginTop: 5
    },
    ultimaAtualizacao: {
        fontSize: 12,
        color: "#999",
        marginTop: 10,
        fontStyle: 'italic'
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center'
    },
    emptyText: {
        fontSize: 16,
        color: '#666'
    },
    badgeContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#e8f5e9',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
    },
    badge: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#4caf50',
        marginRight: 5,
    },
    badgeText: {
        fontSize: 10,
        color: '#2e7d32',
        fontWeight: 'bold',
    }
});
