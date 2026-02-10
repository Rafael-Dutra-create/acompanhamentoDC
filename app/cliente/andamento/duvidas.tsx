import { Component } from "react";
import { 
    View, 
    Text, 
    TextInput, 
    FlatList, 
    TouchableOpacity, 
    StyleSheet, 
    KeyboardAvoidingView, 
    Platform,
    Alert,
    ActivityIndicator
} from "react-native";
import withParams from "@/src/utils/withParams";
import { FontAwesome, Ionicons } from '@expo/vector-icons';

const CHAT_MOCK = [
    { id: 1, idUsu: 12, autor: "João Silva", mensagem: "Olá, gostaria de saber qual o próximo passo do meu processo.", dataHora: "10/02/2026 13:40", visualizado: true },
    { id: 2, idUsu: 1, autor: "Advogado Jonas", mensagem: "Olá, João. O próximo passo é aguardar a decisão do juiz, que deve sair nos próximos 30 dias.", dataHora: "10/02/2026 13:45", visualizado: true },
    { id: 3, idUsu: 12, autor: "João Silva", mensagem: "Entendido, obrigado!", dataHora: "10/02/2026 13:46", visualizado: false }, // Advogado ainda não leu
    { id: 4, idUsu: 1, autor: "Advogado Jonas", mensagem: "Qualquer novidade te aviso.", dataHora: "10/02/2026 13:50", visualizado: false }, // Mensagem nova não lida pelo cliente
];

const SESSAO_USUARIO_ID = 12;

interface Props {
    params: {
        idProcesso: string;
    }
}

interface State {
    mensagens: any[];
    novaMensagem: string;
    enviando: boolean;
}

class Duvidas extends Component<Props, State> {
    socketListener: any;
    flatListRef: FlatList | null = null;

    constructor(props: Props) {
        super(props);
        this.state = {
            mensagens: CHAT_MOCK,
            novaMensagem: "",
            enviando: false
        };
    }

    componentDidMount() {
        this.iniciarSimulacaoDeSocket();
        
        // Marca como lido assim que entra na tela
        this.marcarMensagensComoLidas();
    }

    componentWillUnmount() {
        if (this.socketListener) clearInterval(this.socketListener);
    }

    // Função para marcar mensagens recebidas como lidas
    marcarMensagensComoLidas = () => {
        this.setState(prevState => {
            const mensagensAtualizadas = prevState.mensagens.map(msg => {
                // Se a mensagem não é minha E não foi visualizada, marca como visualizada
                if (msg.idUsu !== SESSAO_USUARIO_ID && !msg.visualizado) {
                    // TODO: Aqui faria uma chamada API: PUT /mensagens/{id}/ler
                    return { ...msg, visualizado: true };
                }
                return msg;
            });
            return { mensagens: mensagensAtualizadas };
        });
    }

    iniciarSimulacaoDeSocket = () => {
        this.socketListener = setInterval(() => {
            const deveReceber = Math.random() > 0.8; 
            
            if (deveReceber) {
                const msgRecebida = {
                    id: Date.now(),
                    idUsu: 1, 
                    autor: "Advogado Jonas",
                    mensagem: "Esta é uma mensagem automática simulando o advogado respondendo em tempo real.",
                    dataHora: new Date().toLocaleString('pt-BR'),
                    visualizado: false // Chega como não lida
                };
                
                this.setState(prevState => ({
                    mensagens: [...prevState.mensagens, msgRecebida]
                }), () => {
                    // Se o usuário estiver com a tela aberta, marca como lida imediatamente (ou após um delay)
                    setTimeout(this.marcarMensagensComoLidas, 1000);
                });
            }
        }, 10000); 
    }

    enviarParaBancoDeDados = (msg: any): Promise<boolean> => {
        return new Promise((resolve) => {
            setTimeout(() => {
                const sucesso = Math.random() > 0.1;
                resolve(sucesso);
            }, 1500);
        });
    }

    handleEnviarMensagem = async () => {
        const { novaMensagem, mensagens } = this.state;
        if (novaMensagem.trim() === "") return;

        this.setState({ enviando: true });

        const novaMsg = {
            id: Date.now(),
            idUsu: SESSAO_USUARIO_ID,
            autor: "João Silva",
            mensagem: novaMensagem,
            dataHora: new Date().toLocaleString('pt-BR'),
            visualizado: false // Começa como não lido pelo advogado
        };

        try {
            const sucesso = await this.enviarParaBancoDeDados(novaMsg);

            if (sucesso) {
                this.setState(prevState => ({
                    mensagens: [...prevState.mensagens, novaMsg],
                    novaMensagem: "",
                    enviando: false
                }));
            } else {
                Alert.alert("Erro", "Falha ao enviar mensagem. Tente novamente.");
                this.setState({ enviando: false });
            }
        } catch (error) {
            Alert.alert("Erro", "Erro de conexão.");
            this.setState({ enviando: false });
        }
    }

    renderMensagem = ({ item }: { item: any }) => {
        const isMyMessage = item.idUsu === SESSAO_USUARIO_ID;
        return (
            <View style={[
                styles.messageContainer,
                isMyMessage ? styles.myMessageContainer : styles.theirMessageContainer
            ]}>
                <Text style={styles.messageAutor}>{isMyMessage ? "Você" : item.autor}</Text>
                <Text style={styles.messageText}>{item.mensagem}</Text>
                <View style={styles.footerMessage}>
                    <Text style={styles.messageTimestamp}>{item.dataHora}</Text>
                    {isMyMessage && (
                        <Ionicons 
                            name="checkmark-done" 
                            size={16} 
                            color={item.visualizado ? "#34B7F1" : "#999"} 
                            style={{ marginLeft: 5 }}
                        />
                    )}
                </View>
            </View>
        );
    }

    render() {
        return (
            <KeyboardAvoidingView
                style={styles.container}
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                keyboardVerticalOffset={80}
            >
                <FlatList
                    data={this.state.mensagens}
                    renderItem={this.renderMensagem}
                    keyExtractor={(item) => item.id.toString()}
                    style={styles.chatList}
                    contentContainerStyle={styles.chatContent}
                    ref={(ref) => { this.flatListRef = ref; }}
                    onContentSizeChange={() => this.flatListRef?.scrollToEnd({ animated: true })}
                />
                <View style={styles.inputContainer}>
                    <TextInput
                        style={styles.input}
                        value={this.state.novaMensagem}
                        onChangeText={(text) => this.setState({ novaMensagem: text })}
                        placeholder="Digite sua dúvida..."
                        multiline
                        editable={!this.state.enviando}
                    />
                    <TouchableOpacity 
                        style={[styles.sendButton, this.state.enviando && styles.disabledButton]} 
                        onPress={this.handleEnviarMensagem}
                        disabled={this.state.enviando}
                    >
                        {this.state.enviando ? (
                            <ActivityIndicator size="small" color="white" />
                        ) : (
                            <FontAwesome name="send" size={20} color="white" />
                        )}
                    </TouchableOpacity>
                </View>
            </KeyboardAvoidingView>
        );
    }
}

export default withParams(Duvidas);

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#f0f0f0',
    },
    title: {
        fontSize: 20,
        fontWeight: 'bold',
        textAlign: 'center',
        padding: 15,
        backgroundColor: 'white',
        borderBottomWidth: 1,
        borderBottomColor: '#ddd',
    },
    chatList: {
        flex: 1,
        paddingHorizontal: 10,
    },
    chatContent: {
        paddingVertical: 10,
    },
    messageContainer: {
        maxWidth: '80%',
        padding: 12,
        borderRadius: 12,
        marginBottom: 10,
    },
    myMessageContainer: {
        alignSelf: 'flex-end',
        backgroundColor: '#dcf8c6',
    },
    theirMessageContainer: {
        alignSelf: 'flex-start',
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#eee'
    },
    messageAutor: {
        fontSize: 12,
        fontWeight: 'bold',
        color: '#555',
        marginBottom: 4,
    },
    messageText: {
        fontSize: 16,
        color: '#333',
    },
    footerMessage: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
        alignItems: 'center',
        marginTop: 5,
    },
    messageTimestamp: {
        fontSize: 10,
        color: '#999',
    },
    inputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 10,
        backgroundColor: 'white',
        borderTopWidth: 1,
        borderTopColor: '#ddd',
    },
    input: {
        flex: 1,
        backgroundColor: '#f0f0f0',
        borderRadius: 20,
        paddingVertical: 10,
        paddingHorizontal: 15,
        fontSize: 16,
        maxHeight: 100,
    },
    sendButton: {
        marginLeft: 10,
        backgroundColor: '#007AFF',
        borderRadius: 25,
        width: 50,
        height: 50,
        justifyContent: 'center',
        alignItems: 'center',
    },
    disabledButton: {
        backgroundColor: '#999',
    }
});