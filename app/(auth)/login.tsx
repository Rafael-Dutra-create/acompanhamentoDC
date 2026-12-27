import {router, useLocalSearchParams} from "expo-router";
import {StatusBar} from "expo-status-bar";
import {useState} from "react";
import {KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {useCadastroAberto} from "@/src/componentes/AcessoPorConvite";
import {ArtePastas} from "@/src/componentes/ArtePastas";
import {lerDestino} from "@/src/componentes/IrParaEntrar";
import {RodapeLegal} from "@/src/componentes/legal";
import {EntradaLarga} from "@/src/componentes/TelaEntrada";
import {Botao, Campo, Coluna, Texto} from "@/src/componentes/ui";
import {useSessao} from "@/src/contexto/Sessao";
import {mensagemDeErro} from "@/src/servicos/api";
import {login} from "@/src/servicos/conta";
import {cores, fontes, marcaPadrao} from "@/src/tema";
import {useLargo, useLargura} from "@/src/utils/useLargo";

type Perfil = "cliente" | "escritorio";

const PERFIS: {id: Perfil; nome: string}[] = [
    {id: "cliente", nome: "Sou cliente"},
    {id: "escritorio", nome: "Sou do escritório"},
];

export default function Login() {
    const {entrar, sair} = useSessao();
    const {top, bottom} = useSafeAreaInsets();
    const width = useLargura();
    const largo = useLargo();
    const destino = lerDestino(useLocalSearchParams<{volta?: string}>().volta);
    const [perfil, setPerfil] = useState<Perfil>(destino?.perfil ?? "cliente");
    const [email, setEmail] = useState("");
    const [senha, setSenha] = useState("");
    const [erro, setErro] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const aberto = useCadastroAberto();

    const handleLogin = async () => {
        if (!email.trim() || !senha) {
            setErro("Preencha o e-mail e a senha.");
            return;
        }
        setErro("");
        setOcupado(true);
        try {
            const {escritorios, daEquipe, daAdministracao} = await entrar(await login(email, senha));
            if (daAdministracao) {
                router.replace(destino && String(destino.rota).startsWith("/sistema") ? destino.rota : "/sistema");
            } else if (perfil === "escritorio" && !daEquipe) {
                await sair();
                setErro("Esta conta não é da equipe de um escritório. Escolha \"Sou cliente\".");
            } else if (perfil === "cliente" && daEquipe && escritorios.length === 0) {
                await sair();
                setErro("Esta conta é da equipe de um escritório. Escolha \"Sou do escritório\".");
            } else {
                router.replace(destino?.perfil === perfil ? destino.rota : perfil === "escritorio" ? "/advogado" : "/cliente/processos");
            }
        } catch (e) {
            setErro(mensagemDeErro(e));
        }
        setOcupado(false);
    };

    // Só depois que a API diz que o cadastro está aberto.
    const outra = !aberto ? undefined : perfil === "cliente"
        ? {texto: "Recebi um convite do escritório", onPress: () => router.push("/(auth)/register")}
        : {texto: "Cadastrar meu escritório", onPress: () => router.push("/(auth)/escritorio")};
    const esqueci = (
        <Pressable accessibilityRole="link" onPress={() => router.push("/(auth)/esqueci-senha")} style={estilos.convite}>
            <Text style={estilos.conviteTexto}>Esqueci a senha</Text>
        </Pressable>
    );
    const porConvite = aberto === false && <Texto style={estilos.porConvite}>Acesso apenas por convite</Texto>;
    const campos = (
        <>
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
            <Botao titulo={ocupado ? "Entrando…" : "Entrar"} disabled={ocupado} onPress={handleLogin}/>
        </>
    );

    if (largo) {
        return (
            <EntradaLarga maior lado={{titulo: "Seu processo, sem juridiquês", apoio: "Escritório e cliente no mesmo lugar: andamentos, conversa e documentos."}} link={outra}>
                <Texto tipo="titulo">Entrar</Texto>
                {campos}
                {esqueci}
                {porConvite}
                <RodapeLegal/>
            </EntradaLarga>
        );
    }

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
                    {campos}
                    <View>
                        {esqueci}
                        {outra ? (
                            <Pressable accessibilityRole="link" onPress={outra.onPress} style={estilos.convite}>
                                <Text style={estilos.conviteTexto}>{outra.texto}</Text>
                            </Pressable>
                        ) : <View style={estilos.convite}>{porConvite}</View>}
                        <RodapeLegal/>
                    </View>
                </Coluna>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const estilos = StyleSheet.create({
    tela: {flex: 1, backgroundColor: cores.fundo},
    topo: {backgroundColor: marcaPadrao.cor, overflow: "hidden"},
    marca: {color: cores.branco, fontFamily: fontes.titulo, fontSize: 22, lineHeight: 28, paddingHorizontal: 24},
    formulario: {padding: 24, paddingBottom: 8, gap: 12},
    perfis: {flexDirection: "row", gap: 4, padding: 4, borderRadius: 14, backgroundColor: cores.neutro},
    perfil: {flex: 1, minHeight: 44, borderRadius: 11, alignItems: "center", justifyContent: "center"},
    perfilTexto: {fontFamily: fontes.semi, fontSize: 15, color: cores.tinta},
    convite: {minHeight: 44, alignItems: "center", justifyContent: "center"},
    porConvite: {textAlign: "center", color: cores.cinza},
    conviteTexto: {fontFamily: fontes.semi, fontSize: 16, color: marcaPadrao.cor},
});
