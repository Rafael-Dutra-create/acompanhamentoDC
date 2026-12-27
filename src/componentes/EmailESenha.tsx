import {ReactNode, useState} from "react";
import {StyleSheet, View} from "react-native";
import {useSessao} from "@/src/contexto/Sessao";
import {ErroApi, mensagemDeErro} from "@/src/servicos/api";
import {confirmarEmail, desistirDoEmail, pedirNovaSenha, pedirTrocaDeEmail, trocarSenha} from "@/src/servicos/conta";
import {useLargo} from "@/src/utils/useLargo";
import {Erro} from "./equipe";
import {Par, Secao} from "./largas";
import {Botao, Campo, Texto} from "./ui";

type Erros = Partial<Record<"atual" | "nova" | "repetida" | "email" | "codigo", string>>;

/** Erros da API que pertencem a um campo. Os outros aparecem embaixo do formulário. */
const CAMPO_DO_ERRO: Record<string, keyof Erros> = {
    senha_atual_incorreta: "atual", senha_igual: "nova", senha_longa: "nova",
    email_igual: "email", email_ja_cadastrado: "email", codigo_invalido: "codigo",
};

export const emailValido = (texto: string) => /^\S+@\S+\.\S+$/.test(texto.trim());

export function useEnvio() {
    const [erros, setErros] = useState<Erros>({});
    const [aviso, setAviso] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const enviar = async (problemas: Erros, acao: () => Promise<void>) => {
        if (ocupado) return;
        setErros(problemas);
        setAviso("");
        if (Object.values(problemas).some(Boolean)) return;
        setOcupado(true);
        try {
            await acao();
        } catch (e) {
            const campo = e instanceof ErroApi ? CAMPO_DO_ERRO[e.codigo] : undefined;
            if (campo) setErros({[campo]: mensagemDeErro(e)});
            else setAviso(mensagemDeErro(e));
        }
        setOcupado(false);
    };
    const limpar = (campo: keyof Erros) => setErros((e) => ({...e, [campo]: undefined}));
    return {erros, aviso, ocupado, enviar, limpar};
}

export function CampoCodigo({valor, erro, aoMudar, aoEnviar}: {valor: string; erro?: string; aoMudar: (valor: string) => void; aoEnviar: () => void}) {
    return (
        <Campo rotulo="Código" placeholder="000000" keyboardType="number-pad" autoComplete="one-time-code" value={valor} erro={erro} onSubmitEditing={aoEnviar}
            // Quem cola do e-mail pode trazer espaços junto.
            onChangeText={(v) => aoMudar(v.replace(/\D/g, "").slice(0, 6))}
        />
    );
}

function Botoes({cor, acao, fazendo, ocupado, enviar, voltar}: {cor: string; acao: string; fazendo: string; ocupado: boolean; enviar: () => void; voltar: () => void}) {
    return (
        <View style={estilos.botoes}>
            <Botao compacto titulo="Voltar" variante="contorno" cor={cor} style={{flex: 1}} disabled={ocupado} onPress={voltar}/>
            <Botao compacto titulo={ocupado ? fazendo : acao} cor={cor} style={{flex: 1}} disabled={ocupado} onPress={enviar}/>
        </View>
    );
}

interface Formulario {
    cor: string;
    voltar: () => void;
}

function TrocarSenha({cor, voltar, pronto}: Formulario & {pronto: (texto: string) => void}) {
    const {usuario, atualizar} = useSessao();
    const largo = useLargo();
    const [atual, setAtual] = useState("");
    const [nova, setNova] = useState("");
    const [repetida, setRepetida] = useState("");
    const {erros, aviso, ocupado, enviar, limpar} = useEnvio();
    const email = usuario?.email ?? "";

    const salvar = () => void enviar({
        atual: atual ? "" : "Digite a senha atual.",
        nova: nova.length < 8 ? "Use pelo menos 8 caracteres." : "",
        repetida: repetida === nova ? "" : "As senhas não são iguais.",
    }, async () => {
        await trocarSenha(atual, nova);
        // Trocar a senha também cancela uma troca de e-mail à espera do código.
        await atualizar().catch(() => undefined);
        pronto("Senha alterada. Os outros aparelhos saíram da sua conta.");
    });
    const esqueci = () => void enviar({}, async () => {
        await pedirNovaSenha(email);
        pronto(`Enviamos para ${email} um link para criar outra senha. Ele vale por 1 hora.`);
    });

    return (
        <>
            <Texto>Os outros aparelhos vão sair da sua conta. Este continua.</Texto>
            <Campo rotulo="Senha atual" secureTextEntry autoCapitalize="none" autoComplete="current-password" value={atual} erro={erros.atual} onChangeText={(v) => {
                setAtual(v);
                limpar("atual");
            }}/>
            <Par lado={largo}>
                <Campo rotulo="Nova senha" placeholder="Pelo menos 8 caracteres" secureTextEntry autoCapitalize="none" autoComplete="new-password" value={nova} erro={erros.nova} onChangeText={(v) => {
                    setNova(v);
                    limpar("nova");
                }}/>
                <Campo rotulo="Repita a nova senha" secureTextEntry autoCapitalize="none" autoComplete="new-password" value={repetida} erro={erros.repetida} onSubmitEditing={salvar} onChangeText={(v) => {
                    setRepetida(v);
                    limpar("repetida");
                }}/>
            </Par>
            <Erro>{aviso}</Erro>
            <Botoes cor={cor} acao="Salvar senha" fazendo="Aguarde…" ocupado={ocupado} enviar={salvar} voltar={voltar}/>
            <Botao compacto titulo="Esqueci a senha atual" variante="contorno" cor={cor} disabled={ocupado} onPress={esqueci}/>
        </>
    );
}

function TrocarEmail({cor, inicial, voltar, enviado}: Formulario & {inicial: string; enviado: (email: string) => void}) {
    const {usuario, escritorios, atualizar} = useSessao();
    const largo = useLargo();
    const [email, setEmail] = useState(inicial);
    const [atual, setAtual] = useState("");
    const {erros, aviso, ocupado, enviar, limpar} = useEnvio();

    const pedir = () => void enviar({
        email: emailValido(email) ? "" : "Digite um e-mail válido.",
        atual: atual ? "" : "Digite a senha atual.",
    }, async () => {
        await pedirTrocaDeEmail(email.trim(), atual);
        await atualizar().catch(() => undefined);
        enviado(email.trim());
    });

    return (
        <>
            <Texto>Hoje você entra com {usuario?.email}. Vamos enviar um código ao e-mail novo, para confirmar que ele é seu.</Texto>
            {escritorios.length > 0 && <Texto tipo="apoio">O escritório envia documentos para o e-mail que ele cadastrou, e isso não muda aqui. Se precisar, avise o escritório.</Texto>}
            <Par lado={largo}>
                <Campo rotulo="E-mail novo" placeholder="voce@email.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={254} value={email} erro={erros.email} onChangeText={(v) => {
                    setEmail(v);
                    limpar("email");
                }}/>
                <Campo rotulo="Senha atual" secureTextEntry autoCapitalize="none" autoComplete="current-password" value={atual} erro={erros.atual} onSubmitEditing={pedir} onChangeText={(v) => {
                    setAtual(v);
                    limpar("atual");
                }}/>
            </Par>
            <Erro>{aviso}</Erro>
            <Botoes cor={cor} acao="Enviar código" fazendo="Enviando…" ocupado={ocupado} enviar={pedir} voltar={voltar}/>
        </>
    );
}

function ConfirmarEmail({cor, email, voltar, reenviar, pronto}: Formulario & {email: string; reenviar: () => void; pronto: (texto: string) => void}) {
    const {atualizar} = useSessao();
    const [codigo, setCodigo] = useState("");
    const {erros, aviso, ocupado, enviar, limpar} = useEnvio();

    const confirmar = () => void enviar({codigo: codigo.length === 6 ? "" : "Digite os 6 números do código."}, async () => {
        await confirmarEmail(codigo);
        await atualizar().catch(() => undefined);
        pronto(`E-mail alterado. Agora você entra com ${email}.`);
    });
    const desistir = () => void enviar({}, async () => {
        await desistirDoEmail();
        await atualizar().catch(() => undefined);
        pronto("Alteração cancelada. Seu e-mail continua o mesmo.");
    });

    return (
        <>
            <Texto>Digite o código de 6 números que enviamos para {email}. Ele vale por 30 minutos. Se não achar, veja na caixa de spam.</Texto>
            <CampoCodigo valor={codigo} erro={erros.codigo} aoEnviar={confirmar} aoMudar={(v) => {
                setCodigo(v);
                limpar("codigo");
            }}/>
            <Erro>{aviso}</Erro>
            <Botoes cor={cor} acao="Confirmar e-mail" fazendo="Aguarde…" ocupado={ocupado} enviar={confirmar} voltar={voltar}/>
            <View style={estilos.botoes}>
                <Botao compacto titulo="Reenviar código" variante="contorno" cor={cor} style={{flex: 1}} disabled={ocupado} onPress={reenviar}/>
                <Botao compacto titulo="Desistir da alteração" variante="contorno" cor={cor} style={{flex: 1}} disabled={ocupado} onPress={desistir}/>
            </View>
        </>
    );
}

/** Com o que a pessoa entra na conta. Vale para a equipe, o cliente e a administração do sistema. */
export function EmailESenha({cor}: {cor: string}) {
    const {usuario} = useSessao();
    const [aberto, setAberto] = useState<"" | "senha" | "email" | "codigo">("");
    const [novo, setNovo] = useState("");
    const [feito, setFeito] = useState("");
    if (!usuario) return null;
    // Um código de quando a conta era nova não é troca de e-mail.
    const emailPendente = usuario.emailPendente === usuario.email ? null : usuario.emailPendente;

    const abrir = (qual: typeof aberto, email = "") => {
        setFeito("");
        setNovo(email);
        setAberto(qual);
    };
    const voltar = () => setAberto("");
    const pronto = (texto: string) => {
        setFeito(texto);
        setAberto("");
    };
    const moldura = (titulo: string, conteudo: ReactNode) => <Secao titulo={titulo}>{conteudo}</Secao>;

    if (aberto === "senha") return moldura("Alterar senha", <TrocarSenha cor={cor} voltar={voltar} pronto={pronto}/>);
    if (aberto === "email") return moldura("Alterar e-mail", <TrocarEmail cor={cor} inicial={novo} voltar={voltar} enviado={(email) => abrir("codigo", email)}/>);
    if (aberto === "codigo") return moldura("Confirmar e-mail", <ConfirmarEmail cor={cor} email={novo} voltar={voltar} reenviar={() => abrir("email", novo)} pronto={pronto}/>);
    return moldura("E-mail e senha", (
        <>
            {!!feito && <Texto tipo="forte" accessibilityLiveRegion="polite">{feito}</Texto>}
            <Texto>Você entra com {usuario.email}.</Texto>
            {!!emailPendente && (
                <View style={{gap: 10}}>
                    <Texto tipo="forte">Falta confirmar {emailPendente}</Texto>
                    <Botao compacto titulo="Digitar o código" cor={cor} onPress={() => abrir("codigo", emailPendente)}/>
                </View>
            )}
            <View style={estilos.botoes}>
                <Botao compacto titulo="Alterar e-mail" variante="contorno" cor={cor} style={{flex: 1}} onPress={() => abrir("email")}/>
                <Botao compacto titulo="Alterar senha" variante="contorno" cor={cor} style={{flex: 1}} onPress={() => abrir("senha")}/>
            </View>
        </>
    ));
}

const estilos = StyleSheet.create({
    botoes: {flexDirection: "row", gap: 10},
});
