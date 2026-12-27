import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {useEffect, useRef, useState} from "react";
import {BackHandler, Pressable, ScrollView, StyleSheet, Text, View} from "react-native";
import {useTrocarEscritorio} from "@/src/contexto/Equipe";
import {useSessao} from "@/src/contexto/Sessao";
import {ErroApi, mensagemDeErro} from "@/src/servicos/api";
import {ConviteEscritorio, criarEscritorio} from "@/src/servicos/cadastro";
import {enviarCodigo, login, Tokens} from "@/src/servicos/conta";
import {cadastrarEscritorio, EscritorioCriado} from "@/src/servicos/escritorio";
import {cores, fontes, MarcaId, marcas} from "@/src/tema";
import {useLargo} from "@/src/utils/useLargo";
import {AcessoPorConvite, irParaLogin} from "./AcessoPorConvite";
import {AvisoLegal} from "./legal";
import {Par} from "./largas";
import {TelaEntrada} from "./TelaEntrada";
import {Botao, Campo, Texto} from "./ui";

const PASSOS = ["Escritório", "Seu acesso", "Cores", "Teste grátis"] as const;
const PRONTO = 3;
/** O que a pessoa cria: tudo, ou só o escritório, quando já tem conta. */
interface Criado {
    /** Nulo: já estava na conta. */
    tokens: Tokens | null;
    nome: string;
    id: number;
    faltaConfirmar: boolean;
}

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

/** Cadastro em passos. Com `convite`, o e-mail é o que foi convidado, e a pessoa entra assim que termina. */
export function CadastroEscritorio({convite, aoRecusar}: {convite?: ConviteEscritorio; aoRecusar?: () => void}) {
    const {entrar, atualizar, usuario} = useSessao();
    const trocarEscritorio = useTrocarEscritorio();
    const largo = useLargo();
    const [passo, setPasso] = useState(0);
    const [dados, setDados] = useState({...VAZIO, email: convite?.email ?? ""});
    const [erros, setErros] = useState<Erros>({});
    const [marca, setMarca] = useState<MarcaId | null>(null);
    const [aviso, setAviso] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const [criado, setCriado] = useState<Criado | null>(null);
    const [fechado, setFechado] = useState(false);
    const [temConta, setTemConta] = useState(false);
    /** De quem já tem conta e acabou de digitar a senha. */
    const [acesso, setAcesso] = useState<Tokens | null>(null);
    const jaEntrou = !!convite && !!usuario;
    const cortesia = !!convite?.cortesia;
    const passos = convite ? PASSOS.slice(0, PRONTO) : PASSOS;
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

    const abrirEscritorio = async ({tokens, id}: Criado, destino: "/advogado" | "/assinatura/planos") => {
        await (tokens ? entrar(tokens) : atualizar());
        trocarEscritorio(id);
        router.replace(destino);
    };
    const entrarNoEscritorio = async (destino: "/advogado" | "/assinatura/planos") => {
        if (!criado) return;
        setOcupado(true);
        setAviso("");
        try {
            await abrirEscritorio(criado, destino);
        } catch (e) {
            setAviso(mensagemDeErro(e));
            setOcupado(false);
        }
    };

    const cadastrar = async (escolhida: MarcaId): Promise<Criado> => {
        const escritorio = {
            nome: dados.nome.trim(), documento: dados.documento.trim(), telefone: dados.telefone.trim(),
            email_documentos: dados.emailDocumentos.trim(), marca: escolhida,
        };
        if (jaEntrou || acesso) {
            const {id, nome} = await criarEscritorio(escritorio, convite?.token, jaEntrou ? null : acesso);
            return {tokens: jaEntrou ? null : acesso, id, nome, faltaConfirmar: false};
        }
        const conta: EscritorioCriado = await cadastrarEscritorio({
            convite: convite?.token,
            escritorio,
            responsavel: {
                name: dados.responsavel.trim(), email: dados.email.trim(), password: dados.senha,
                telefone: dados.celular.trim(), oab: dados.oab.trim(),
            },
        });
        const faltaConfirmar = conta.user?.email_confirmado === false;
        // Se o envio falhar, a tela de confirmação oferece enviar de novo.
        if (faltaConfirmar) await enviarCodigo(conta.token).catch(() => undefined);
        return {tokens: conta, id: conta.escritorio.id, nome: conta.escritorio.nome, faltaConfirmar};
    };

    const criar = async (escolhida: MarcaId) => {
        setOcupado(true);
        setAviso("");
        try {
            const novo = await cadastrar(escolhida);
            // Com convite, entra direto. Se só a entrada falhar, o escritório já existe: fica na última tela, que tenta de novo.
            const falha = convite && await abrirEscritorio(novo, "/advogado").then(() => "", mensagemDeErro);
            if (falha === "") return;
            setCriado(novo);
            // A senha não precisa continuar na memória.
            setDados((d) => ({...d, senha: "", confirmacao: ""}));
            irPara(PRONTO);
            if (falha) setAviso(falha);
        } catch (e) {
            const erro = e instanceof ErroApi ? e : null;
            if (erro?.codigo.startsWith("documento_")) {
                irPara(0);
                setErros({documento: erro.codigo === "documento_invalido" ? "CPF ou CNPJ inválido. Confira os números." : "Já existe um escritório com este CPF ou CNPJ."});
            } else if (erro?.codigo === "email_ja_cadastrado") {
                irPara(1);
                setTemConta(!!convite);
                setDados((d) => ({...d, senha: "", confirmacao: ""}));
                setErros(convite ? {senha: "Esse e-mail já tem conta. Digite a senha dessa conta."} : {email: "Esse e-mail já tem conta."});
            } else if (erro?.codigo === "cadastro_fechado") {
                setFechado(true);
            } else if (convite && (erro?.codigo === "convite_nao_encontrado" || erro?.codigo === "convite_expirado")) {
                aoRecusar?.();
            } else if (acesso && erro?.status === 401) {
                setAcesso(null);
                irPara(1);
                setErros({senha: "Digite sua senha de novo."});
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
        if (passo === 1 && jaEntrou) return irPara(2);
        if (passo === 1 && temConta) return void conferirSenha();
        const novos = validar(passo, dados);
        setErros(novos);
        if (Object.keys(novos).length === 0) irPara(passo + 1);
    };

    const conferirSenha = async () => {
        if (!dados.senha) return setErros({senha: "Digite sua senha."});
        setOcupado(true);
        setAviso("");
        try {
            setAcesso(await login(dados.email, dados.senha));
            irPara(2);
        } catch (e) {
            if (e instanceof ErroApi && e.codigo === "credenciais_invalidas") setErros({senha: "Senha incorreta."});
            else setAviso(mensagemDeErro(e));
        }
        setOcupado(false);
    };

    const mudarConta = (tem: boolean) => {
        setTemConta(tem);
        setAcesso(null);
        setAviso("");
        setErros({});
        setDados((d) => ({...d, senha: "", confirmacao: ""}));
    };

    if (fechado) return <AcessoPorConvite/>;

    return (
        <TelaEntrada
            titulo="Cadastrar escritório"
            lado={{titulo: "Seu escritório e seus clientes no mesmo lugar", apoio: cortesia ? "Você foi convidado a usar o sistema sem pagar." : "O teste grátis dura 14 dias, com até 30 processos ativos. Não pedimos cartão."}}
            cor={cor}
            irParaEntrar={irParaLogin}
            aoVoltarPasso={voltarPasso ? () => irPara(passo - 1) : undefined}
            aoVoltar={voltarPasso ? () => irPara(passo - 1) : passo === PRONTO ? irParaLogin : undefined}
            apoio={passo < passos.length ? `Passo ${passo + 1} de ${passos.length}: ${passos[passo]}` : undefined}
            passos={(
                <View style={estilos.passos}>
                    {passos.map((nome, i) => <View key={nome} style={[estilos.barra, i <= passo && {backgroundColor: cor}]}/>)}
                </View>
            )}
            rolagem={rolagem}
            rodape={(
                <>
                    {!!aviso && <Texto accessibilityLiveRegion="polite" style={{color: cores.erro}}>{aviso}</Texto>}
                    {passo === 1 && !jaEntrou && !temConta && <AvisoLegal/>}
                    {passo === 2 && <Texto tipo="apoio">{cortesia ? "Você vai usar o sistema sem pagar." : "Você começa com 14 dias grátis, sem cartão."}</Texto>}
                    {passo < PRONTO ? (
                        <Botao titulo={ocupado ? passo === 2 ? "Criando…" : "Aguarde…" : passo === 2 ? "Criar escritório" : "Continuar"} cor={cor} disabled={ocupado} onPress={continuar}/>
                    ) : (
                        <>
                            <Botao titulo={ocupado ? "Entrando…" : "Entrar no escritório"} cor={cor} disabled={ocupado} onPress={() => void entrarNoEscritorio("/advogado")}/>
                            {!cortesia && <Botao titulo="Ver os planos" variante="contorno" cor={cor} disabled={ocupado} onPress={() => void entrarNoEscritorio("/assinatura/planos")}/>}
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
            {passo === 1 && (jaEntrou || temConta) && (
                <>
                    <Texto tipo="titulo">Seu acesso</Texto>
                    <Texto>O escritório vai ficar na conta que você já tem. Você será o administrador.</Texto>
                    <EmailDoConvite email={dados.email}/>
                    {!jaEntrou && <Campo rotulo="Sua senha" secureTextEntry autoComplete="current-password" onSubmitEditing={continuar} {...campo("senha")}/>}
                    {!jaEntrou && <Botao titulo="Ainda não tenho conta" variante="contorno" cor={cor} disabled={ocupado} onPress={() => mudarConta(false)}/>}
                </>
            )}
            {passo === 1 && !jaEntrou && !temConta && (
                <>
                    <Texto tipo="titulo">Seu acesso</Texto>
                    <Texto>Você será o administrador e poderá convidar a equipe depois.</Texto>
                    <Campo rotulo="Nome completo" autoComplete="name" {...campo("responsavel")}/>
                    {convite ? <EmailDoConvite email={dados.email}/>
                        : <Campo rotulo="E-mail para entrar" placeholder="voce@escritorio.com" keyboardType="email-address" autoCapitalize="none" autoComplete="email" {...campo("email")}/>}
                    <Par lado={largo}>
                        <Campo rotulo="Celular" placeholder="(21) 95555-0100" keyboardType="phone-pad" autoComplete="tel" {...campo("celular")}/>
                        <Campo rotulo="OAB (opcional)" placeholder="RJ 123456" autoCapitalize="characters" maxLength={20} {...campo("oab")}/>
                    </Par>
                    <Par lado={largo}>
                        <Campo rotulo="Crie uma senha" placeholder="Pelo menos 8 caracteres" secureTextEntry autoComplete="new-password" {...campo("senha")}/>
                        <Campo rotulo="Repita a senha" secureTextEntry autoComplete="new-password" {...campo("confirmacao")}/>
                    </Par>
                    {convite && <Botao titulo="Já tenho conta" variante="contorno" cor={cor} onPress={() => mudarConta(true)}/>}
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
                    <Texto tipo="titulo">Tudo certo, {criado.nome} já pode usar</Texto>
                    {criado.faltaConfirmar && <Texto>Antes de entrar, você só precisa confirmar seu e-mail, {dados.email.trim()}, com um código.</Texto>}
                    {!cortesia && <Texto>Seu teste grátis dura 14 dias, com até 30 processos ativos. Não pedimos cartão.</Texto>}
                    {!cortesia && <Texto>Você pode escolher um plano quando quiser. Os dias de teste que sobrarem não se perdem.</Texto>}
                </>
            )}
        </TelaEntrada>
    );
}

function EmailDoConvite({email}: {email: string}) {
    return (
        <View>
            <Texto tipo="apoio">Seu e-mail de acesso, o mesmo do convite</Texto>
            <Texto tipo="forte">{email}</Texto>
        </View>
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
