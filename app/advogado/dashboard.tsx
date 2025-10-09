import {Component} from "react";
import {FlatList, Text, TouchableOpacity, View} from "react-native";
import {router} from "expo-router";
import {StyleSheet} from 'react-native';

const CLIENTES_MOCK = [
    {id: 1, nome: "João Silva", processosCount: 3},
    {id: 2, nome: "Maria Santos", processosCount: 1},
    {id: 3, nome: "Pedro Oliveira", processosCount: 5},
    {id: 4, nome: "Ana Costa", processosCount: 2},
];

interface State {
    clientes: any[]
}

export default class Dashboard extends Component<{}, State> {
    constructor(props: {}) {
        super(props);
        this.state = {
            clientes: CLIENTES_MOCK
        }
    }

    handleCLientePress = (clienteId: number, clienteNome:string) => {
        router.push({
            pathname: `/advogado/cliente/processos`,
            params: {
                clienteId: clienteId,
                clienteNome: clienteNome
            }
        });
    }

    handleNovoProcesso = () => {
        router.push("/advogado/processos/novo")
    }

    renderClienteCard = ({item}: { item: any }) => (
        <TouchableOpacity
            style={styles.card}
            onPress={() => this.handleCLientePress(item.id, item.nome)}
        >
            <Text style={styles.nomeCliente}>{item.nome}</Text>
            <Text style={styles.processosCount}>{item.processosCount} processo(s)</Text>
        </TouchableOpacity>
    );

    render() {
        return (
            <View style={styles.container}>
                {/*<Text style={styles.title}>Dashboard do Advogado</Text>*/}

                <View style={styles.header}>
                    <Text style={styles.subtitle}>Meus Clientes</Text>
                    <TouchableOpacity style={styles.novoBtn} onPress={() => this.handleNovoProcesso}>
                        <Text style={styles.novoBtnText}>+ Novo Processo</Text>
                    </TouchableOpacity>
                </View>

                <FlatList
                    data={this.state.clientes}
                    renderItem={this.renderClienteCard}
                    keyExtractor={(item) => item.id.toString()}
                    style={styles.list}
                    showsVerticalScrollIndicator={false}
                />
            </View>
        )
    }
}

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
    header: {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        marginBottom: 15
    },
    subtitle: {
        fontSize: 18,
        fontWeight: "600",
        color: "#333"
    },
    novoBtn: {
        backgroundColor: "#007AFF",
        paddingHorizontal: 15,
        paddingVertical: 8,
        borderRadius: 6
    },
    novoBtnText: {
        color: "white",
        fontWeight: "600"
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
        shadowOffset: {width: 0, height: 1},
        shadowOpacity: 0.1,
        shadowRadius: 3,
        elevation: 2
    },
    nomeCliente: {
        fontSize: 16,
        fontWeight: "bold",
        marginBottom: 5,
        color: "#333"
    },
    processosCount: {
        fontSize: 14,
        color: "#666",
        marginBottom: 3
    },
    ultimaAtualizacao: {
        fontSize: 12,
        color: "#999"
    },
    todoContainer: {
        backgroundColor: "#e3f2fd",
        padding: 15,
        borderRadius: 8,
        borderLeftWidth: 4,
        borderLeftColor: "#2196f3",
        marginTop: 20
    },
    todoTitle: {
        fontWeight: "bold",
        marginBottom: 8,
        color: "#1565c0"
    },
    todoItem: {
        color: "#1565c0",
        fontSize: 12,
        marginBottom: 3
    }
});