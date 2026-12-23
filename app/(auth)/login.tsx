import {router} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useState} from "react";
import {KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {ArtePastas} from "@/src/componentes/ArtePastas";
import {Botao, Campo, Coluna, Texto} from "@/src/componentes/ui";
import {buscarClientePorEmail, useSessao} from "@/src/contexto/Sessao";
import {cores, fontes, marcaPadrao} from "@/src/tema";

type Perfil = "cliente" | "escritorio";

const PERFIS: {id: Perfil; nome: string}[] = [
    {id: "cliente", nome: "Sou cliente"},
    {id: "escritorio", nome: "Sou do escritório"},
];

export default function Login() {
    const {entrar} = useSessao();
    const {top, bottom} = useSafeAreaInsets();
    const {width} = useWindowDimensions();
    const [perfil, setPerfil] = useState<Perfil>("cliente");
    const [email, setEmail] = useState("");
    const [senha, setSenha] = useState("");
    const [erro, setErro] = useState("");

    // TODO: Trocar pela autenticação real. Hoje a senha não é conferida.
    const handleLogin = () => {
        if (!email.trim() || !senha) {
            setErro("Preencha o e-mail e a senha.");
            return;
        }
        if (perfil === "escritorio") {
            setErro("");
            router.push("/advogado/dashboard");
            return;
        }
        const cliente = buscarClientePorEmail(email);
        if (!cliente) {
            setErro("Não encontramos esse e-mail. Confira ou use o convite do escritório.");
            return;
        }
        entrar(cliente);
        router.replace("/cliente/processos");
    };

    return (
        <KeyboardAvoidingView style={estilos.tela} behavior={Platform.OS === "ios" ? "padding" : undefined}>
            <StatusBar style="light"/>
            <ScrollView contentContainerStyle={{flexGrow: 1, paddingBottom: bottom + 16}} keyboardShouldPersistTaps="handled" bounces={false}>
                <View style={[estilos.topo, {paddingTop: top + 18}]}>
                    <Coluna>
                        <Text style={estilos.marca}>Acompanhamento DC</Text>
                        <ArtePastas largura={Math.min(width, 420)}/>
                    </Coluna>
                </View>
                <Coluna style={estilos.formulario}>
                    <Texto tipo="titulo">Seu processo, sem juridiquês</Texto>
                    <View accessibilityRole="radiogroup" accessibilityLabel="Tipo de acesso" style={estilos.perfis}>
                        {PERFIS.map(({id, nome}) => (
                            <Pressable
                                key={id}
                                accessibilityRole="radio"
                                accessibilityState={{checked: perfil === id}}
                                aria-checked={perfil === id}
                                onPress={() => {
                                    setPerfil(id);
                                    setErro("");
                                }}
                                style={[estilos.perfil, perfil === id && {backgroundColor: cores.branco}]}
                            >
                                <Text style={estilos.perfilTexto}>{nome}</Text>
                            </Pressable>
                        ))}
                    </View>
                    <Campo rotulo="E-mail" placeholder="voce@email.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" value={email} onChangeText={setEmail}/>
                    <Campo rotulo="Senha" placeholder="Sua senha" secureTextEntry autoComplete="current-password" value={senha} onChangeText={setSenha} onSubmitEditing={handleLogin} erro={erro}/>
                    <Botao titulo="Entrar" onPress={handleLogin}/>
                    {perfil === "cliente" && (
                        <Pressable accessibilityRole="link" onPress={() => router.push("/(auth)/register")} style={estilos.convite}>
                            <Text style={estilos.conviteTexto}>Recebi um convite do escritório</Text>
                        </Pressable>
                    )}
                </Coluna>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const estilos = StyleSheet.create({
    tela: {flex: 1, backgroundColor: cores.fundo},
    topo: {backgroundColor: marcaPadrao.cor, overflow: "hidden"},
    marca: {color: cores.branco, fontFamily: fontes.titulo, fontSize: 22, lineHeight: 28, paddingHorizontal: 24},
    formulario: {padding: 24, gap: 16},
    perfis: {flexDirection: "row", gap: 4, padding: 4, borderRadius: 14, backgroundColor: cores.neutro},
    perfil: {flex: 1, minHeight: 44, borderRadius: 11, alignItems: "center", justifyContent: "center"},
    perfilTexto: {fontFamily: fontes.semi, fontSize: 15, color: cores.tinta},
    convite: {minHeight: 44, alignItems: "center", justifyContent: "center"},
    conviteTexto: {fontFamily: fontes.semi, fontSize: 16, color: marcaPadrao.cor},
});
