import {Ionicons} from "@expo/vector-icons";
import {router, useLocalSearchParams} from "expo-router";
import {useEffect, useState, useSyncExternalStore} from "react";
import {StyleSheet, Text, View} from "react-native";
import {AcessoPorConvite, Carregando, useCadastroAberto} from "@/src/componentes/AcessoPorConvite";
import {AvisoLegal} from "@/src/componentes/legal";
import {LogoEscritorio} from "@/src/componentes/LogoEscritorio";
import {TelaEntrada} from "@/src/componentes/TelaEntrada";
import {Botao, Campo, Texto} from "@/src/componentes/ui";
import {useSessao} from "@/src/contexto/Sessao";
import {ErroApi, mensagemDeErro} from "@/src/servicos/api";
import {aceitarConvite, buscarConvite, Convite, criarConta, login} from "@/src/servicos/conta";
import type {Papel} from "@/src/dados/tipos";
import {PAPEIS} from "@/src/servicos/equipe";
import {cores, fontes, marcaPadrao, marcas} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";

const VAZIO = {codigo: "", nome: "", celular: "", senha: "", confirmacao: ""};
type Dados = typeof VAZIO;

/** Aceita o código ou o link inteiro do e-mail. */
const lerCodigo = (texto: string) => /(?:^|\/)([\w-]{43})\/?$/.exec(texto.trim())?.[1];

function validar(dados: Dados): Partial<Dados> {
    const erros: Partial<Dados> = {};
    if (dados.nome.trim().length < 3) erros.nome = "Digite seu nome completo.";
    const digitos = dados.celular.replace(/\D/g, "").length;
    if (digitos > 0 && digitos < 10) erros.celular = "Digite o celular com DDD.";
    if (dados.senha.length < 8) erros.senha = "Use pelo menos 8 caracteres.";
    if (dados.confirmacao !== dados.senha) erros.confirmacao = "As senhas não são iguais.";
    return erros;
}

const semAviso = () => () => undefined;

/** Com convite no endereço, abre sempre. Sem ele, só com o cadastro aberto. */
export default function Register() {
    const {convite} = useLocalSearchParams<{convite?: string}>();
    const aberto = useCadastroAberto();
    // A página publicada é montada sem o endereço.
    const abriu = useSyncExternalStore(semAviso, () => true, () => false);
    if (abriu && (convite || aberto)) return <Formulario/>;
    return abriu && aberto === false ? <AcessoPorConvite/> : <Carregando/>;
}

function Formulario() {
    const {entrar} = useSessao();
    const {convite: doLink} = useLocalSearchParams<{convite?: string}>();
    const [dados, setDados] = useState({...VAZIO, codigo: doLink ?? ""});
    const [erros, setErros] = useState<Partial<Dados>>({});
    const [convite, setConvite] = useState<Convite | null>(null);
    const [aviso, setAviso] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const [temConta, setTemConta] = useState(false);
    const codigo = lerCodigo(dados.codigo);
    const {cor, suave} = convite ? marcas[convite.marca] ?? marcaPadrao : marcaPadrao;
    const largo = useLargo();
    // Na tela larga, a cor cheia já está ao lado.
    const sobre = largo ? cores.tinta : cores.branco;

    useEffect(() => {
        setConvite(null);
        if (!codigo) return;
        let atual = true;
        buscarConvite(codigo).then(
            (c) => atual && setConvite(c),
            (e) => atual && setErros((x) => ({...x, codigo: mensagemDeErro(e)})),
        );
        return () => {
            atual = false;
        };
    }, [codigo]);

    const campo = (chave: keyof Dados) => ({
        value: dados[chave],
        erro: erros[chave],
        onChangeText: (valor: string) => {
            setDados((d) => ({...d, [chave]: valor}));
            setErros((e) => ({...e, [chave]: undefined}));
        },
    });

    // Quem já tem conta (de outro escritório ou de uma tentativa que parou no meio) entra com a senha dela.
    const abrirConta = async (email: string) => {
        if (temConta) return login(email, dados.senha);
        try {
            return await criarConta({name: dados.nome.trim(), email, password: dados.senha, telefone: /\d/.test(dados.celular) ? dados.celular.trim() : "", convite: codigo});
        } catch (e) {
            if (!(e instanceof ErroApi) || e.codigo !== "email_ja_cadastrado") throw e;
        }
        return login(email, dados.senha);
    };

    const handleRegister = async () => {
        const novos = temConta ? (dados.senha ? {} : {senha: "Digite sua senha."}) as Partial<Dados> : validar(dados);
        if (!convite) novos.codigo = erros.codigo ?? "Cole o código ou o link que veio no e-mail.";
        setErros(novos);
        if (Object.keys(novos).length > 0 || !convite || !codigo) return;
        setAviso("");
        setOcupado(true);
        try {
            const tokens = await abrirConta(convite.email);
            await aceitarConvite(codigo, tokens.token);
            await entrar(tokens);
            router.replace(convite.papel ? "/advogado" : "/cliente/processos");
        } catch (e) {
            if (e instanceof ErroApi && e.codigo === "credenciais_invalidas") {
                setErros({senha: temConta ? "Senha incorreta." : "Esse e-mail já tem conta. Digite a senha dessa conta."});
                setTemConta(true);
            } else setAviso(mensagemDeErro(e));
            setOcupado(false);
        }
    };

    return (
        <TelaEntrada
            titulo={temConta ? "Aceitar convite" : "Criar conta"}
            lado={convite?.papel
                ? {titulo: convite.escritorio, apoio: "Convidou você para a equipe.", extra: <Text style={estilos.papel}>Seu papel: {PAPEIS[convite.papel as Papel]?.nome}</Text>}
                : {
                    titulo: "Acompanhe seu processo",
                    apoio: "O escritório cadastra seus processos. Eles aparecem assim que você entrar.",
                    logo: convite && <LogoEscritorio escritorio={{nome: convite.escritorio, logo: convite.logo}}/>,
                }}
            cor={cor}
            irParaEntrar={() => router.replace("/(auth)/login")}
            rodape={(
                <>
                    {!!aviso && <Texto accessibilityLiveRegion="polite" style={{color: cores.erro}}>{aviso}</Texto>}
                    {!temConta && <AvisoLegal/>}
                    <Botao titulo={ocupado ? "Aguarde…" : temConta ? "Entrar e aceitar" : "Criar conta"} cor={cor} disabled={ocupado} onPress={handleRegister}/>
                </>
            )}
        >
            <View style={[estilos.convite, {backgroundColor: largo ? suave : cor}]}>
                <Campo rotulo="Código do convite" corRotulo={sobre} placeholder="Cole o código ou o link" autoCapitalize="none" autoCorrect={false} {...campo("codigo")} erro={undefined}/>
                {convite ? (
                    <View style={estilos.confirmado}>
                        <Ionicons name="checkmark" size={26} color={sobre}/>
                        {largo ? <Texto tipo="forte">Convite de {convite.escritorio}</Texto> : <LogoEscritorio escritorio={{nome: convite.escritorio, logo: convite.logo}}/>}
                    </View>
                ) : (
                    <Texto accessibilityLiveRegion="polite" style={{color: sobre, fontSize: 15}}>
                        {erros.codigo ?? "O convite chega por e-mail, enviado pelo escritório."}
                    </Texto>
                )}
                {!largo && !!convite?.papel && <Texto style={{color: sobre}}>Seu papel: {PAPEIS[convite.papel as Papel]?.nome}</Texto>}
            </View>
            {!temConta && <Campo rotulo="Nome completo" autoComplete="name" {...campo("nome")}/>}
            {convite && (
                <View>
                    <Texto tipo="apoio">Seu e-mail de acesso</Texto>
                    <Texto tipo="forte">{convite.email}</Texto>
                </View>
            )}
            {!temConta && <Campo rotulo="Celular (opcional)" placeholder="(21) 95555-0100" keyboardType="phone-pad" autoComplete="tel" {...campo("celular")}/>}
            <Campo
                rotulo={temConta ? "Sua senha" : "Crie uma senha"} placeholder={temConta ? undefined : "Pelo menos 8 caracteres"}
                secureTextEntry autoComplete={temConta ? "current-password" : "new-password"} {...campo("senha")}
            />
            {!temConta && <Campo rotulo="Repita a senha" secureTextEntry autoComplete="new-password" {...campo("confirmacao")}/>}
            {convite && (
                <Botao
                    titulo={temConta ? "Ainda não tenho conta" : "Já tenho conta"} variante="contorno" cor={cor}
                    onPress={() => {
                        setTemConta(!temConta);
                        setErros({});
                    }}
                />
            )}
            {!largo && !convite?.papel && <Texto tipo="apoio">O escritório cadastra seus processos. Eles aparecem assim que você entrar.</Texto>}
        </TelaEntrada>
    );
}

const estilos = StyleSheet.create({
    papel: {alignSelf: "flex-start", overflow: "hidden", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8, backgroundColor: cores.branco, fontFamily: fontes.semi, fontSize: 16, color: cores.tinta},
    convite: {borderRadius: 16, padding: 16, gap: 10},
    confirmado: {flexDirection: "row", alignItems: "center", gap: 12},
});
