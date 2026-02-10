import { Component } from "react";
import { router } from "expo-router";
import {
    View,
    Text,
    TextInput,
    StyleSheet,
    ScrollView,
    TouchableOpacity,
    Modal,
    FlatList,
    Alert
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import withParams from "@/src/utils/withParams";

const CLIENTES_MOCK = [
    {id: 1, nome: "João Silva", cpf: "123.456.789-00"},
    {id: 2, nome: "Maria Santos", cpf: "987.654.321-00"},
    {id: 3, nome: "Pedro Oliveira", cpf: "111.222.333-00"},
    {id: 4, nome: "Ana Costa", cpf: "444.555.666-00"},
];

const TIPO_ACAO_MOCK = [
    {id: 1, nome: "Cível"},
    {id: 2, nome: "Trabalhista"},
    {id: 3, nome: "Família"},
]

const STATUS_MOCK = [
    {id: 1, nome: "Em andamento"},
    {id: 2, nome: "Aguardando audiência"},
    {id: 3, nome: "Concluído"},
]

interface State {
    numero: string,
    clienteId: number | null,
    tipoId: number | null,
    descricao: string,
    dataCriacao: string,
    statusId: number | null,
    modalVisible: boolean,
    modalTarget: 'cliente' | 'tipo' | 'status' | null
}

class NovoProcesso extends Component<{}, State> {
    constructor(props: {}) {
        super(props);
        this.state = {
            numero: '',
            clienteId: null,
            tipoId: null,
            descricao: '',
            dataCriacao: new Date().toLocaleDateString('pt-BR'),
            statusId: null,
            modalVisible: false,
            modalTarget: null
        };
    }

    getClientesList() {
        return CLIENTES_MOCK
    }

    getTiposList() {
        return TIPO_ACAO_MOCK
    }

    getStatusList() {
        return STATUS_MOCK
    }

    handleAndamento = (processoId: number) => {
        router.push({
            pathname: '/advogado/cliente/andamento',
            params: {
                idProcesso: processoId.toString()
            }
        })
    }

    // TODO - Criar insert no banco de dados
    handleCriarProcesso = () => {
        const { numero, clienteId, tipoId, descricao, dataCriacao, statusId } = this.state;

        if (!numero || !clienteId || !tipoId || !statusId) {
            Alert.alert("Erro", "Preencha todos os campos obrigatórios.");
            return;
        }

        console.log("Criando processo:", this.state);
        // Simulação de salvamento
        Alert.alert("Sucesso", "Processo criado com sucesso!", [
            { text: "OK", onPress: () => router.back() }
        ]);
    }

    openModal = (target: 'cliente' | 'tipo' | 'status') => {
        this.setState({ modalVisible: true, modalTarget: target });
    }

    closeModal = () => {
        this.setState({ modalVisible: false, modalTarget: null });
    }

    selectItem = (item: any) => {
        const { modalTarget } = this.state;
        if (modalTarget === 'cliente') {
            this.setState({ clienteId: item.id });
        } else if (modalTarget === 'tipo') {
            this.setState({ tipoId: item.id });
        } else if (modalTarget === 'status') {
            this.setState({ statusId: item.id });
        }
        this.closeModal();
    }

    getLabelForId(list: any[], id: number | null, labelKey: string = 'nome') {
        if (!id) return "Selecione...";
        const item = list.find(i => i.id === id);
        return item ? item[labelKey] : "Selecione...";
    }

    renderModalContent() {
        const { modalTarget } = this.state;
        let data: any[] = [];

        if (modalTarget === 'cliente') data = this.getClientesList();
        else if (modalTarget === 'tipo') data = this.getTiposList();
        else if (modalTarget === 'status') data = this.getStatusList();

        return (
            <View style={styles.modalContainer}>
                <View style={styles.modalContent}>
                    <Text style={styles.modalTitle}>Selecione uma opção</Text>
                    <FlatList
                        data={data}
                        keyExtractor={(item) => item.id.toString()}
                        renderItem={({ item }) => (
                            <TouchableOpacity
                                style={styles.modalItem}
                                onPress={() => this.selectItem(item)}
                            >
                                <Text style={styles.modalItemText}>{item.nome}</Text>
                            </TouchableOpacity>
                        )}
                    />
                    <TouchableOpacity style={styles.closeButton} onPress={this.closeModal}>
                        <Text style={styles.closeButtonText}>Cancelar</Text>
                    </TouchableOpacity>
                </View>
            </View>
        );
    }

    render() {
        const { numero, clienteId, tipoId, descricao, dataCriacao, statusId, modalVisible } = this.state;

        return (
            <SafeAreaView style={styles.container}>
                <ScrollView contentContainerStyle={styles.scrollContent}>
                    <Text style={styles.title}>Novo Processo</Text>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Número do Processo</Text>
                        <TextInput
                            style={styles.input}
                            value={numero}
                            onChangeText={(text) => this.setState({ numero: text })}
                            placeholder="Ex: 1234567-89.2024.8.26.0000"
                            keyboardType="numeric"
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Cliente</Text>
                        <TouchableOpacity style={styles.selectButton} onPress={() => this.openModal('cliente')}>
                            <Text style={styles.selectButtonText}>
                                {this.getLabelForId(this.getClientesList(), clienteId)}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Tipo da Ação</Text>
                        <TouchableOpacity style={styles.selectButton} onPress={() => this.openModal('tipo')}>
                            <Text style={styles.selectButtonText}>
                                {this.getLabelForId(this.getTiposList(), tipoId)}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Descrição</Text>
                        <TextInput
                            style={[styles.input, styles.textArea]}
                            value={descricao}
                            onChangeText={(text) => this.setState({ descricao: text })}
                            placeholder="Descreva o caso..."
                            multiline
                            numberOfLines={4}
                        />
                    </View>

                    {/*TODO - Criar validação do campo de data*/}
                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Data de Criação</Text>
                        <TextInput
                            style={styles.input}
                            value={dataCriacao}
                            onChangeText={(text) => this.setState({ dataCriacao: text })}
                            placeholder="DD/MM/AAAA"
                        />
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={styles.label}>Status Inicial</Text>
                        <TouchableOpacity style={styles.selectButton} onPress={() => this.openModal('status')}>
                            <Text style={styles.selectButtonText}>
                                {this.getLabelForId(this.getStatusList(), statusId)}
                            </Text>
                        </TouchableOpacity>
                    </View>

                    <TouchableOpacity style={styles.saveButton} onPress={this.handleCriarProcesso}>
                        <Text style={styles.saveButtonText}>Salvar Processo</Text>
                    </TouchableOpacity>

                </ScrollView>

                <Modal
                    visible={modalVisible}
                    transparent={true}
                    animationType="slide"
                    onRequestClose={this.closeModal}
                >
                    {this.renderModalContent()}
                </Modal>
            </SafeAreaView>
        );
    }
}

export default withParams(NovoProcesso);

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f5f5f5',
    },
    scrollContent: {
        padding: 20,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        marginBottom: 20,
        color: '#333',
        textAlign: 'center',
    },
    inputGroup: {
        marginBottom: 15,
    },
    label: {
        fontSize: 16,
        marginBottom: 5,
        color: '#555',
        fontWeight: '600',
    },
    input: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        padding: 12,
        fontSize: 16,
    },
    textArea: {
        height: 100,
        textAlignVertical: 'top',
    },
    selectButton: {
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#ddd',
        borderRadius: 8,
        padding: 12,
        justifyContent: 'center',
    },
    selectButtonText: {
        fontSize: 16,
        color: '#333',
    },
    saveButton: {
        backgroundColor: '#007AFF',
        padding: 15,
        borderRadius: 8,
        alignItems: 'center',
        marginTop: 20,
    },
    saveButtonText: {
        color: '#fff',
        fontSize: 18,
        fontWeight: 'bold',
    },
    modalContainer: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0,0,0,0.5)',
    },
    modalContent: {
        backgroundColor: '#fff',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: 20,
        maxHeight: '50%',
    },
    modalTitle: {
        fontSize: 18,
        fontWeight: 'bold',
        marginBottom: 15,
        textAlign: 'center',
    },
    modalItem: {
        paddingVertical: 15,
        borderBottomWidth: 1,
        borderBottomColor: '#eee',
    },
    modalItemText: {
        fontSize: 16,
    },
    closeButton: {
        marginTop: 15,
        padding: 15,
        backgroundColor: '#eee',
        borderRadius: 8,
        alignItems: 'center',
    },
    closeButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#333',
    },
});
