import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {useState} from "react";
import {TelaEntrada} from "@/src/componentes/TelaEntrada";
import {Botao, Campo, Texto} from "@/src/componentes/ui";
import {mensagemDeErro} from "@/src/servicos/api";
import {pedirNovaSenha} from "@/src/servicos/conta";
import {cores} from "@/src/tema";

export default function EsqueciSenha() {
    const [email, setEmail] = useState("");
    const [erro, setErro] = useState("");
    const [enviado, setEnviado] = useState(false);
    const [ocupado, setOcupado] = useState(false);
    const irParaEntrar = () => router.dismissTo("/(auth)/login");

    const enviar = async () => {
        if (ocupado) return;
        if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErro("Digite um e-mail válido.");
        setErro("");
        setOcupado(true);
        try {
            await pedirNovaSenha(email);
            setEnviado(true);
        } catch (e) {
            setErro(mensagemDeErro(e));
        }
        setOcupado(false);
    };

    return (
        <TelaEntrada
            titulo="Esqueci a senha"
            lado={{titulo: "Vamos criar uma senha nova", apoio: "O link vai para o seu e-mail e vale por 1 hora."}}
            irParaEntrar={irParaEntrar}
            rodape={(
                <>
                    {enviado ? (
                        <>
                            <Botao titulo="Voltar para entrar" onPress={irParaEntrar}/>
                            <Botao titulo="Corrigir o e-mail ou pedir de novo" variante="contorno" onPress={() => setEnviado(false)}/>
                        </>
                    ) : <Botao titulo={ocupado ? "Enviando…" : "Enviar link"} disabled={ocupado} onPress={() => void enviar()}/>}
                </>
            )}
        >
            {enviado ? (
                // A API não diz se a conta existe, e a tela também não pode dizer.
                <>
                    <Ionicons name="mail-outline" size={56} color={cores.sucesso}/>
                    <Texto tipo="titulo" accessibilityLiveRegion="polite">Confira seu e-mail</Texto>
                    <Texto>Se {email.trim()} tiver uma conta, o link para criar uma nova senha chega em alguns minutos. Ele vale por 1 hora.</Texto>
                    <Texto tipo="apoio">Não chegou? Veja na caixa de spam e confira se o e-mail está certo.</Texto>
                </>
            ) : (
                <>
                    <Texto>Digite o e-mail que você usa para entrar. Vamos enviar um link para criar uma nova senha.</Texto>
                    <Campo
                        rotulo="E-mail" placeholder="voce@email.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} autoComplete="email"
                        value={email} erro={erro} onSubmitEditing={() => void enviar()}
                        onChangeText={(valor) => {
                            setEmail(valor);
                            setErro("");
                        }}
                    />
                </>
            )}
        </TelaEntrada>
    );
}
