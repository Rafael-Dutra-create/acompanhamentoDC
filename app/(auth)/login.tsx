import {Component} from "react";
import {Alert, TextInput, View, Text, TouchableOpacity} from "react-native";
import {router} from "expo-router";
import { StyleSheet } from 'react-native';


interface State{
    email: string;
    password: string;
}

export default class Login extends Component<{}, State> {
    constructor(props: {}) {
        super(props);
        this.state = {
            email: "",
            password: ""
        }
    }

    // TODO - Criar a autenticação e retornar o id do cliente e talvez futuramente o do advogado.
    handleLogin = () => {
        const { email, password } = this.state;

        if (!email || !password) {
            window.alert("Erro: Por favor, preencha todos os campos.")
            Alert.alert("Erro", "Por favor, preencha todos os campos.");
            return;
        }

        // Lógica de login simulada
        if (email === "advogado@teste.com") {
            router.push("/advogado/dashboard");
        } else {
            router.push({
                pathname: "/cliente/processos",
                params:{
                    clienteId: 1,
                    clienteNome: "Cliente Teste"
                }
            });
        }
    }

    render(){
        const { email, password } = this.state;

        return(
            <View style={styles.container}>
                <Text style={styles.title}>DC</Text>

                <TextInput
                    style={styles.input}
                    placeholder={"E-mail"}
                    keyboardType={"email-address"}
                    autoCapitalize={"none"}
                    value={email}
                    onChangeText={(email) => this.setState({email: email})}
                />

                <TextInput
                    style={styles.input}
                    placeholder={"Senha"}
                    secureTextEntry
                    value={password}
                    onChangeText={(password) => this.setState({password: password})}
                />

                <TouchableOpacity style={styles.button} onPress={this.handleLogin}>
                    <Text style={styles.buttonText}>Entrar</Text>
                </TouchableOpacity>
                {/*TODO - Criar AuthService*/}

                <TouchableOpacity onPress={() => router.push("/(auth)/register")}>
                    <Text style={styles.link}>Criar conta</Text>
                </TouchableOpacity>
            </View>
        )
    }



}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        justifyContent: "center",
        alignItems: "center",
        backgroundColor: "#f5f5f5",
        paddingHorizontal: 20,
    },
    title: {
        fontSize: 24,
        fontWeight: "bold",
        marginBottom: 40,
    },
    input: {
        width: "100%",
        backgroundColor: "#fff",
        borderRadius: 8,
        padding: 12,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: "#ddd",
    },
    button: {
        backgroundColor: "#007AFF",
        borderRadius: 8,
        padding: 12,
        width: "100%",
        alignItems: "center",
    },
    buttonText: {
        color: "#fff",
        fontWeight: "bold",
    },
    link: {
        marginTop: 16,
        color: "#007AFF",
    },
});