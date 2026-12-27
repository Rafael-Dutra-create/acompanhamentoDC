import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {useEffect, useRef, useState} from "react";
import {BackHandler, Pressable, ScrollView, StyleSheet, Text, View} from "react-native";
import {AvisoLegal} from "@/src/componentes/legal";
import {Par} from "@/src/componentes/largas";
import {TelaEntrada} from "@/src/componentes/TelaEntrada";
import {Botao, Campo, Texto} from "@/src/componentes/ui";
import {useSessao} from "@/src/contexto/Sessao";
import {ErroApi} from "@/src/servicos/api";
import {enviarCodigo} from "@/src/servicos/conta";
import {cadastrarEscritorio, EscritorioCriado} from "@/src/servicos/escritorio";
import {cores, fontes, MarcaId, marcas} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";

const PASSOS = ["Escritório", "Seu acesso", "Cores", "Teste grátis"] as const;
const PRONTO = 3;

const VAZIO = {
    nome: "", documento: "", telefone: "", emailDocumentos: "",
    responsavel: "", email: "", celular: "", oab: "", senha: "", confirmacao: "",
};
type Dados = typeof VAZIO;
type Erros = Partial<Dados>;

const digitos = (texto: string) => texto.replace(/\D/g, "").length;
const emailValido = (texto: string) => /^\S+@\S+\.\S+$/.test(texto.trim());

function validar(passo: number, d: Dados): Erros {
    const erros: Erros = {};
    if (passo === 0) {
        if (d.nome.trim().length < 3) erros.nome = "Digite o nome do escritório.";
        if (![11, 14].includes(d.documento.replace(/[^0-9a-z]/gi, "").length)) erros.documento = "Digite um CPF ou CNPJ completo.";
        if (digitos(d.telefone) < 10) erros.telefone = "Digite o telefone com DDD.";
        if (!emailValido(d.emailDocumentos)) erros.emailDocumentos = "Digite um e-mail válido.";
    }
    if (passo === 1) {
        if (d.responsavel.trim().length < 3) erros.responsavel = "Digite seu nome completo.";
        if (!emailValido(d.email)) erros.email = "Digite um e-mail válido.";
        if (digitos(d.celular) < 10) erros.celular = "Digite o celular com DDD.";
        if (d.senha.length < 8) erros.senha = "Use pelo menos 8 caracteres.";
        if (d.confirmacao !== d.senha) erros.confirmacao = "As senhas não são iguais.";
    }
    return erros;
}

const irParaLogin = () => router.replace("/(auth)/login");
export default function CadastroEscritorio() {
    const {entrar} = useSessao();
    const largo = useLargo();
    const [passo, setPasso] = useState(0);
    const [dados, setDados] = useState(VAZIO);
    const [erros, setErros] = useState<Erros>({});
    const [marca, setMarca] = useState<MarcaId | null>(null);
    const [aviso, setAviso] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const [criado, setCriado] = useState<EscritorioCriado | null>(null);
    const rolagem = useRef<ScrollView>(null);
    const {cor} = marcas[marca ?? "rubi"];

    const irPara = (novo: number) => {
        setAviso("");
        setPasso(novo);
        rolagem.current?.scrollTo({y: 0, animated: false});
    };

    const voltarPasso = passo > 0 && passo < PRONTO;
    // No Android, o botão do sistema também volta um passo, sem perder o que foi digitado.
    useEffect(() => {
        if (!voltarPasso) return;
        const ouvinte = BackHandler.addEventListener("hardwareBackPress", () => {
            setAviso("");
            setPasso((p) => p - 1);
            return true;
        });
        return () => ouvinte.remove();
    }, [voltarPasso]);

    const campo = (chave: keyof Dados) => ({
        value: dados[chave],
        erro: erros[chave],
        onChangeText: (valor: string) => {
            setDados((d) => ({...d, [chave]: valor}));
            setErros((e) => ({...e, [chave]: undefined}));
        },
    });

    const entrarNoEscritorio = async (destino: "/advogado" | "/assinatura/planos") => {
        if (!criado) return;
        setOcupado(true);
        setAviso("");
        try {
            await entrar(criado);
            router.replace(destino);
        } catch (e) {
            setAviso(e instanceof ErroApi ? e.message : "Algo deu errado. Tente de novo.");
            setOcupado(false);
        }
    };

    const criar = async (escolhida: MarcaId) => {
        setOcupado(true);
        setAviso("");
        try {
            const conta = await cadastrarEscritorio({
                escritorio: {
                    nome: dados.nome.trim(), documento: dados.documento.trim(), telefone: dados.telefone.trim(),
                    email_documentos: dados.emailDocumentos.trim(), marca: escolhida,
                },
                responsavel: {
                    name: dados.responsavel.trim(), email: dados.email.trim(), password: dados.senha,
                    telefone: dados.celular.trim(), oab: dados.oab.trim(),
                },
            });
            // Se o envio falhar, a tela de confirmação oferece enviar de novo.
            if (conta.user?.email_confirmado === false) await enviarCodigo(conta.token).catch(() => undefined);
            setCriado(conta);
            // A senha não precisa continuar na memória.
            setDados((d) => ({...d, senha: "", confirmacao: ""}));
            irPara(PRONTO);
        } catch (e) {
            const erro = e instanceof ErroApi ? e : null;
            if (erro?.codigo.startsWith("documento_")) {
                irPara(0);
                setErros({documento: erro.codigo === "documento_invalido" ? "CPF ou CNPJ inválido. Confira os números." : "Já existe um escritório com este CPF ou CNPJ."});
            } else if (erro?.codigo === "email_ja_cadastrado") {
                irPara(1);
                setErros({email: "Esse e-mail já tem conta."});
            } else {
                setAviso(erro?.message ?? "Algo deu errado. Tente de novo.");
            }
        } finally {
            setOcupado(false);
        }
    };

    const continuar = () => {
        if (passo === 2) {
            if (marca) void criar(marca);
            else setAviso("Escolha uma cor para continuar.");
            return;
        }
        const novos = validar(passo, dados);
        setErros(novos);
        if (Object.keys(novos).length === 0) irPara(passo + 1);
    };

    return (
        <TelaEntrada
            titulo="Cadastrar escritório"
            lado={{titulo: "Seu escritório e seus clientes no mesmo lugar", apoio: "O teste grátis dura 14 dias, com até 30 processos ativos. Não pedimos cartão."}}
            cor={cor}
            irParaEntrar={irParaLogin}
            aoVoltarPasso={voltarPasso ? () => irPara(passo - 1) : undefined}
            aoVoltar={voltarPasso ? () => irPara(passo - 1) : passo === PRONTO ? irParaLogin : undefined}
            apoio={`Passo ${passo + 1} de ${PASSOS.length}: ${PASSOS[passo]}`}
            passos={(
                <View style={estilos.passos}>
                    {PASSOS.map((nome, i) => <View key={nome} style={[estilos.barra, i <= passo && {backgroundColor: cor}]}/>)}
                </View>
            )}
            rolagem={rolagem}
            rodape={(
                <>
                    {!!aviso && <Texto accessibilityLiveRegion="polite" style={{color: cores.erro}}>{aviso}</Texto>}
                    {passo === 1 && <AvisoLegal/>}
                    {passo === 2 && <Texto tipo="apoio">Você começa com 14 dias grátis, sem cartão.</Texto>}
                    {passo < PRONTO ? (
                        <Botao titulo={ocupado ? "Criando…" : passo === 2 ? "Criar escritório" : "Continuar"} cor={cor} disabled={ocupado} onPress={continuar}/>
                    ) : (
                        <>
                            <Botao titulo={ocupado ? "Entrando…" : "Entrar no escritório"} cor={cor} disabled={ocupado} onPress={() => void entrarNoEscritorio("/advogado")}/>
                            <Botao titulo="Ver os planos" variante="contorno" cor={cor} disabled={ocupado} onPress={() => void entrarNoEscritorio("/assinatura/planos")}/>
                        </>
                    )}
                </>
            )}
        >
            {passo === 0 && (
                <>
                    <Texto tipo="titulo">Dados do escritório</Texto>
                    <Campo rotulo="Nome do escritório" {...campo("nome")}/>
                    <Par lado={largo}>
                        <Campo rotulo="CNPJ ou CPF" placeholder="Só CPF, se você for autônomo" autoCapitalize="characters" autoCorrect={false} {...campo("documento")}/>
                        <Campo rotulo="Telefone" placeholder="(21) 3555-0100" keyboardType="phone-pad" autoComplete="tel" {...campo("telefone")}/>
                    </Par>
                    <Campo rotulo="E-mail para receber documentos" placeholder="documentos@escritorio.com" keyboardType="email-address" autoCapitalize="none" {...campo("emailDocumentos")}/>
                    <Texto tipo="apoio">Seus clientes enviam os arquivos para este e-mail.</Texto>
                </>
            )}
            {passo === 1 && (
                <>
                    <Texto tipo="titulo">Seu acesso</Texto>
                    <Texto>Você será o administrador e poderá convidar a equipe depois.</Texto>
                    <Campo rotulo="Nome completo" autoComplete="name" {...campo("responsavel")}/>
                    <Campo rotulo="E-mail para entrar" placeholder="voce@escritorio.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" {...campo("email")}/>
                    <Par lado={largo}>
                        <Campo rotulo="Celular" placeholder="(21) 95555-0100" keyboardType="phone-pad" autoComplete="tel" {...campo("celular")}/>
                        <Campo rotulo="OAB (opcional)" placeholder="RJ 123456" autoCapitalize="characters" maxLength={20} {...campo("oab")}/>
                    </Par>
                    <Par lado={largo}>
                        <Campo rotulo="Crie uma senha" placeholder="Pelo menos 8 caracteres" secureTextEntry autoComplete="new-password" {...campo("senha")}/>
                        <Campo rotulo="Repita a senha" secureTextEntry autoComplete="new-password" {...campo("confirmacao")}/>
                    </Par>
                </>
            )}
            {passo === 2 && (
                <>
                    <Texto tipo="titulo">Escolha a cor do escritório</Texto>
                    <Texto>Ela aparece no topo e nos botões, para você e seus clientes.</Texto>
                    <View accessibilityRole="radiogroup" accessibilityLabel="Cor do escritório" style={estilos.paleta}>
                        {(Object.keys(marcas) as MarcaId[]).map((id) => (
                            <Pressable
                                key={id}
                                accessibilityRole="radio"
                                accessibilityState={{checked: marca === id}}
                                aria-checked={marca === id}
                                accessibilityLabel={marcas[id].nome}
                                onPress={() => {
                                    setMarca(id);
                                    setAviso("");
                                }}
                                style={[estilos.opcao, marca === id && {borderColor: marcas[id].cor}]}
                            >
                                <View style={[estilos.amostra, {backgroundColor: marcas[id].cor}]}>
                                    {marca === id && <Ionicons name="checkmark" size={24} color={cores.branco}/>}
                                </View>
                                <Text style={estilos.nomeCor}>{marcas[id].nome}</Text>
                            </Pressable>
                        ))}
                    </View>
                    {marca && (
                        <View style={[estilos.previa, {backgroundColor: cor}]}>
                            <Text style={estilos.previaNome}>{dados.nome.trim()}</Text>
                            <Text style={estilos.previaApoio}>É assim que seus clientes vão ver.</Text>
                        </View>
                    )}
                </>
            )}
            {passo === PRONTO && criado && (
                <>
                    <Ionicons name="checkmark-circle" size={56} color={cores.sucesso}/>
                    <Texto tipo="titulo">Tudo certo, {criado.escritorio.nome} já pode usar</Texto>
                    {criado.user?.email_confirmado === false && <Texto>Antes de entrar, você só precisa confirmar seu e-mail, {dados.email.trim()}, com um código.</Texto>}
                    <Texto>Seu teste grátis dura 14 dias, com até 30 processos ativos. Não pedimos cartão.</Texto>
                    <Texto>Você pode escolher um plano quando quiser. Os dias de teste que sobrarem não se perdem.</Texto>
                </>
            )}
        </TelaEntrada>
    );
}

const estilos = StyleSheet.create({
    passos: {flexDirection: "row", gap: 6},
    barra: {flex: 1, height: 6, borderRadius: 3, backgroundColor: cores.neutro},
    paleta: {flexDirection: "row", flexWrap: "wrap", gap: 10},
    opcao: {flexGrow: 1, flexBasis: "45%", minHeight: 64, padding: 8, borderRadius: 14, borderWidth: 2, borderColor: "transparent", backgroundColor: cores.branco, flexDirection: "row", alignItems: "center", gap: 12},
    amostra: {width: 48, height: 48, borderRadius: 10, alignItems: "center", justifyContent: "center"},
    nomeCor: {fontFamily: fontes.semi, fontSize: 16, color: cores.tinta, flexShrink: 1},
    previa: {borderRadius: 16, padding: 18, gap: 4},
    previaNome: {fontFamily: fontes.titulo, fontSize: 21, lineHeight: 26, color: cores.branco},
    previaApoio: {fontFamily: fontes.normal, fontSize: 14, lineHeight: 20, color: cores.branco},
});
