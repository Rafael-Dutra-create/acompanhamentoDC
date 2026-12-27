import {useState} from "react";
import {useSessao} from "@/src/contexto/Sessao";
import {ErroApi} from "@/src/servicos/api";
import {confirmarEmail, enviarCodigo, pedirTrocaDeEmail} from "@/src/servicos/conta";
import {marcaPadrao, marcas} from "@/src/tema";
import {CampoCodigo, emailValido, useEnvio} from "./EmailESenha";
import {Erro} from "./equipe";
import {TelaEntrada} from "./TelaEntrada";
import {Botao, Campo, Texto} from "./ui";

const mesmo = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** No lugar de qualquer tela de dentro, enquanto a pessoa não prova que o e-mail da conta nova é dela. */
export function ConfirmarConta() {
    const {usuario, equipe, escritorios, abrir, atualizar, sair} = useSessao();
    const [enviado, setEnviado] = useState("");
    const [feito, setFeito] = useState("");
    const [corrigindo, setCorrigindo] = useState(false);
    const [codigo, setCodigo] = useState("");
    const [email, setEmail] = useState("");
    const [senha, setSenha] = useState("");
    const {erros, aviso, ocupado, enviar, limpar} = useEnvio();
    if (!usuario) return null;

    const {cor} = marcas[(equipe[0] ?? escritorios[0])?.marca] ?? marcaPadrao;
    /** Para onde foi o código que falta digitar. */
    const destino = enviado || usuario.emailPendente;

    const mandar = async (para: string) => {
        try {
            await (mesmo(para, usuario.email) ? enviarCodigo() : pedirTrocaDeEmail(para, senha));
        } catch (e) {
            // Confirmou em outra aba, ou pelo convite.
            if (e instanceof ErroApi && e.codigo === "email_ja_confirmado") return abrir();
            throw e;
        }
        setEnviado(para);
        setFeito(destino ? `Enviamos outro código para ${para}. O anterior não vale mais.` : "");
        setCodigo("");
        setSenha("");
        setCorrigindo(false);
        await atualizar().catch(() => undefined);
    };
    const corrigir = (inicial: string) => {
        setFeito("");
        setEmail(inicial);
        setCorrigindo(true);
        void enviar({}, async () => undefined);
    };
    const reenviar = () => {
        const para = destino ?? usuario.email;
        // Para um endereço que ainda não é o da conta, a API pede a senha de novo.
        if (mesmo(para, usuario.email)) void enviar({}, () => mandar(usuario.email));
        else corrigir(para);
    };
    const mandarCorrigido = () => void enviar({
        email: emailValido(email) ? "" : "Digite um e-mail válido.",
        atual: senha || mesmo(email, usuario.email) ? "" : "Digite sua senha.",
    }, () => mandar(email.trim()));
    const confirmar = () => void enviar({codigo: codigo.length === 6 ? "" : "Digite os 6 números do código."}, async () => {
        setFeito("");
        await confirmarEmail(codigo);
        await abrir();
    });

    return (
        <TelaEntrada
            titulo={corrigindo ? "Corrigir e-mail" : "Confirme seu e-mail"}
            lado={{titulo: "Falta só confirmar seu e-mail", apoio: "É por ele que você entra, recebe os avisos e recupera a senha."}}
            cor={cor}
            aoVoltar={corrigindo ? () => setCorrigindo(false) : undefined}
            rodape={(
                <>
                    <Erro>{aviso}</Erro>
                    {corrigindo ? (
                        <>
                            <Botao titulo={ocupado ? "Enviando…" : "Enviar código"} cor={cor} disabled={ocupado} onPress={mandarCorrigido}/>
                            <Botao titulo="Voltar" variante="contorno" cor={cor} disabled={ocupado} onPress={() => setCorrigindo(false)}/>
                        </>
                    ) : (
                        <>
                            {destino && <Botao titulo={ocupado ? "Aguarde…" : "Confirmar e-mail"} cor={cor} disabled={ocupado} onPress={confirmar}/>}
                            <Botao titulo={destino ? "Reenviar código" : ocupado ? "Enviando…" : "Enviar código"} variante={destino ? "contorno" : "cheio"} cor={cor} disabled={ocupado} onPress={reenviar}/>
                            <Botao titulo="Corrigir e-mail" variante="contorno" cor={cor} disabled={ocupado} onPress={() => corrigir(destino ?? usuario.email)}/>
                            <Botao titulo="Sair" variante="contorno" cor={cor} onPress={() => void sair()}/>
                        </>
                    )}
                </>
            )}
        >
            {corrigindo ? (
                <>
                    <Texto>Vamos enviar um código ao e-mail certo. Depois de confirmar, é com ele que você entra.</Texto>
                    <Campo rotulo="E-mail certo" placeholder="voce@email.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email" maxLength={254} value={email} erro={erros.email} onChangeText={(v) => {
                        setEmail(v);
                        limpar("email");
                    }}/>
                    <Campo rotulo="Sua senha" secureTextEntry autoCapitalize="none" autoComplete="current-password" value={senha} erro={erros.atual} onSubmitEditing={mandarCorrigido} onChangeText={(v) => {
                        setSenha(v);
                        limpar("atual");
                    }}/>
                </>
            ) : destino ? (
                <>
                    {!!feito && <Texto tipo="forte" accessibilityLiveRegion="polite">{feito}</Texto>}
                    <Texto>Digite o código de 6 números que enviamos para {destino}. Ele vale por 30 minutos. Se não achar, veja na caixa de spam.</Texto>
                    <CampoCodigo valor={codigo} erro={erros.codigo} aoEnviar={confirmar} aoMudar={(v) => {
                        setCodigo(v);
                        limpar("codigo");
                    }}/>
                </>
            ) : <Texto>Para usar sua conta, confirme que {usuario.email} é seu. Vamos enviar um código de 6 números.</Texto>}
        </TelaEntrada>
    );
}
