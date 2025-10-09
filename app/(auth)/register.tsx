import {Component} from "react";
import {Alert, View, Text, TextInput, TouchableOpacity, Platform} from "react-native";
import {router} from "expo-router";
import {StyleSheet} from "react-native";

interface State {
    name: string;
    celular: string;
    email: string;
    password: string;
    password_confirmation: string;
}

export default class Register extends Component<{}, State> {
    constructor(props: {}) {
        super(props);
        this.state = {
            name: "",
            celular: "",
            email: "",
            password: "",
            password_confirmation: ""
        }
    }


    hanldeRegister = () => {
        const {name, celular, email, password, password_confirmation} = this.state;

        // TODO: Implementar validações no backend
        // TODO: Integrar com serviço de autenticação
        // TODO: Conectar com banco de dados

        if (!name || !celular || !email || !password) {
            window.alert("Erro: Por favor, preencha todos os campos.")
            Alert.alert("Erro", "Por favor, preencha todos os campos.");
            return;
        }

        if (password !== password_confirmation) {
            window.alert("Erro: As senhas não coincidem.")
            Alert.alert("Erro", "As senhas não coincidem.")
            return;
        }

        // TODO: Substituir por chamada API real
        // Simulação de cadastro bem-sucedido
        if (Platform.OS === 'web') {
            window.alert("Sucesso: Cadastro realizado com sucesso!");
            router.push("/(auth)/login");
        } else {
            Alert.alert(
                "Sucesso",
                "Cadastro realizado com sucesso!",
                [{ text: "OK", onPress: () => router.push("/(auth)/login") }]
            );
        }
    };

    render() {
        return (
            <View style={styles.container}>
                <Text style={styles.title}>Cadastro de cliente</Text>

                <TextInput
                    style={styles.input}
                    placeholder={"Nome Completo"}
                    value={this.state?.name}
                    onChangeText={(name) => this.setState({name: name})}
                />

                <TextInput
                    style={styles.input}
                    placeholder={"E-mail"}
                    keyboardType={"email-address"}
                    autoCapitalize={"none"}
                    value={this.state?.email}
                    onChangeText={(email) => this.setState({email: email})}
                />

                <TextInput
                    style={styles.input}
                    placeholder={"Celular"}
                    keyboardType={"phone-pad"}
                    value={this.state?.celular}
                    onChangeText={(cel) => this.setState({celular: cel})}
                />

                <TextInput
                   style={styles.input}
                   placeholder={"Senha"}
                   secureTextEntry
                   value={this.state?.password}
                   onChangeText={(password) => this.setState({password: password})}
                />

                <TextInput
                    style={styles.input}
                    placeholder={"Confirmar senha"}
                    secureTextEntry
                    value={this.state?.password_confirmation}
                    onChangeText={(confirmPassword) => this.setState({password_confirmation: confirmPassword})}
                />

                {/*TODO - Adicionar Loading durante o cadastro*/}
                <TouchableOpacity style={styles.button} onPress={this.hanldeRegister}>
                    <Text style={styles.buttonText}>Cadastrar</Text>
                </TouchableOpacity>

                <TouchableOpacity onPress={() => router.push("/(auth)/login")}>
                    <Text style={styles.link}>Já tem conta? Faça login</Text>
                </TouchableOpacity>

            </View>
        )
    }
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        padding: 20,
        justifyContent: "center",
        backgroundColor: "#f5f5f5"
    },
    title: {
        fontSize: 24,
        fontWeight: "bold",
        textAlign: "center",
        marginBottom: 30
    },
    input: {
        backgroundColor: "white",
        padding: 15,
        borderRadius: 8,
        marginBottom: 15,
        borderWidth: 1,
        borderColor: "#ddd"
    },
    button: {
        backgroundColor: "#007AFF",
        padding: 15,
        borderRadius: 8,
        alignItems: "center",
        marginBottom: 20
    },
    buttonText: {
        color: "white",
        fontSize: 16,
        fontWeight: "bold"
    },
    link: {
        color: "#007AFF",
        textAlign: "center",
        marginBottom: 30
    },
    todoContainer: {
        backgroundColor: "#fff3cd",
        padding: 15,
        borderRadius: 8,
        borderLeftWidth: 4,
        borderLeftColor: "#ffc107"
    },
    todoTitle: {
        fontWeight: "bold",
        marginBottom: 5,
        color: "#856404"
    },
    todoItem: {
        color: "#856404",
        fontSize: 12
    }
});