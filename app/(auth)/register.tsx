import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useState} from "react";
import {KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View} from "react-native";
import {LogoEscritorio} from "@/src/componentes/LogoEscritorio";
import {Botao, Cabecalho, Campo, Coluna, Rodape, Texto} from "@/src/componentes/ui";
import {buscarClientePorEmail, buscarEscritorioPorConvite, useSessao} from "@/src/contexto/Sessao";
import {novoCliente} from "@/src/dados/mock";
import {cores, fontes, marcaPadrao, marcas} from "@/src/tema";

const VAZIO = {convite: "", nome: "", email: "", celular: "", senha: "", confirmacao: ""};
type Dados = typeof VAZIO;

function validar(dados: Dados): Partial<Dados> {
    const erros: Partial<Dados> = {};
    if (!buscarEscritorioPorConvite(dados.convite)) erros.convite = "Código não encontrado. Confira com o escritório.";
    if (!dados.nome.trim()) erros.nome = "Digite seu nome completo.";
    if (!/^\S+@\S+\.\S+$/.test(dados.email.trim())) erros.email = "Digite um e-mail válido.";
    else if (buscarClientePorEmail(dados.email)) erros.email = "Esse e-mail já tem conta. Volte e entre.";
    if (dados.celular.replace(/\D/g, "").length < 10) erros.celular = "Digite o celular com DDD.";
    if (dados.senha.length < 8) erros.senha = "Use pelo menos 8 caracteres.";
    if (dados.confirmacao !== dados.senha) erros.confirmacao = "As senhas não são iguais.";
    return erros;
}

export default function Register() {
    const {entrar} = useSessao();
    const [dados, setDados] = useState(VAZIO);
    const [erros, setErros] = useState<Partial<Dados>>({});
    const escritorio = buscarEscritorioPorConvite(dados.convite);
    const {cor} = escritorio ? marcas[escritorio.marca] : marcaPadrao;

    const campo = (chave: keyof Dados) => ({
        value: dados[chave],
        erro: erros[chave],
        onChangeText: (valor: string) => {
            setDados((d) => ({...d, [chave]: valor}));
            setErros((e) => ({...e, [chave]: undefined}));
        },
    });

    // TODO: Criar a conta na API, que também deve conferir o convite.
    const handleRegister = () => {
        const novos = validar(dados);
        setErros(novos);
        if (Object.keys(novos).length > 0 || !escritorio) return;
        entrar(novoCliente({nome: dados.nome.trim(), email: dados.email.trim(), celular: dados.celular.trim()}, escritorio.id));
        router.replace("/cliente/processos");
    };

    return (
        <KeyboardAvoidingView style={{flex: 1, backgroundColor: cores.fundo}} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <StatusBar style="dark"/>
            <Cabecalho titulo="Criar conta" aoVoltarSemHistorico={() => router.replace("/(auth)/login")}/>
            <ScrollView style={{flex: 1}} keyboardShouldPersistTaps="handled">
                <Coluna style={estilos.formulario}>
                    <View style={[estilos.convite, {backgroundColor: cor}]}>
                        <Campo rotulo="Código do convite" corRotulo={cores.branco} placeholder="AB-1234" autoCapitalize="characters" autoCorrect={false} style={estilos.codigo} {...campo("convite")} erro={undefined}/>
                        {escritorio ? (
                            <View style={estilos.confirmado}>
                                <Ionicons name="checkmark" size={26} color={cores.branco}/>
                                <LogoEscritorio escritorio={escritorio}/>
                            </View>
                        ) : (
                            <Texto accessibilityLiveRegion="polite" style={{color: cores.branco, fontSize: 15}}>
                                {erros.convite ?? "O escritório envia este código para você."}
                            </Texto>
                        )}
                    </View>
                    <Campo rotulo="Nome completo" autoComplete="name" {...campo("nome")}/>
                    <Campo rotulo="E-mail" placeholder="voce@email.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" {...campo("email")}/>
                    <Campo rotulo="Celular" placeholder="(21) 95555-0100" keyboardType="phone-pad" autoComplete="tel" {...campo("celular")}/>
                    <Campo rotulo="Crie uma senha" placeholder="Pelo menos 8 caracteres" secureTextEntry autoComplete="new-password" {...campo("senha")}/>
                    <Campo rotulo="Repita a senha" secureTextEntry autoComplete="new-password" {...campo("confirmacao")}/>
                    <Texto tipo="apoio">O escritório cadastra seus processos. Eles aparecem assim que você entrar.</Texto>
                </Coluna>
            </ScrollView>
            <Rodape><Botao titulo="Criar conta" cor={cor} onPress={handleRegister}/></Rodape>
        </KeyboardAvoidingView>
    );
}

const estilos = StyleSheet.create({
    formulario: {paddingHorizontal: 24, paddingTop: 6, paddingBottom: 24, gap: 14},
    convite: {borderRadius: 16, padding: 16, gap: 10},
    codigo: {fontFamily: fontes.titulo, fontSize: 24, minHeight: 54},
    confirmado: {flexDirection: "row", alignItems: "center", gap: 12},
});
