import {Ionicons} from "@expo/vector-icons";
import {router, useLocalSearchParams} from "expo-router";
import {useState, useSyncExternalStore} from "react";
import {TelaEntrada} from "@/src/componentes/TelaEntrada";
import {Botao, Campo, Texto} from "@/src/componentes/ui";
import {ErroApi, mensagemDeErro} from "@/src/servicos/api";
import {redefinirSenha} from "@/src/servicos/conta";
import {cores} from "@/src/tema";

const semAviso = () => () => undefined;

/** Aberta pelo link do e-mail. O endereço é montado pela API. */
export default function RedefinirSenha() {
    const {token} = useLocalSearchParams<{token?: string}>();
    const [senha, setSenha] = useState("");
    const [confirmacao, setConfirmacao] = useState("");
    const [erros, setErros] = useState<{senha?: string; confirmacao?: string}>({});
    const [aviso, setAviso] = useState("");
    const [recusado, setRecusado] = useState(false);
    const [pronto, setPronto] = useState(false);
    const [ocupado, setOcupado] = useState(false);
    const irParaEntrar = () => router.replace("/(auth)/login");
    // A página publicada é montada sem o endereço. Só dá para dizer que falta o código depois de abrir no navegador.
    const abriu = useSyncExternalStore(semAviso, () => true, () => false);
    const invalido = (abriu && !token) || recusado;

    const salvar = async () => {
        if (!token || ocupado) return;
        const novos: typeof erros = {};
        if (senha.length < 8) novos.senha = "Use pelo menos 8 caracteres.";
        if (confirmacao !== senha) novos.confirmacao = "As senhas não são iguais.";
        setErros(novos);
        if (novos.senha || novos.confirmacao) return;
        setAviso("");
        setOcupado(true);
        try {
            await redefinirSenha(token, senha);
            setPronto(true);
        } catch (e) {
            if (e instanceof ErroApi && e.codigo === "link_invalido") setRecusado(true);
            else setAviso(mensagemDeErro(e));
        }
        setOcupado(false);
    };

    return (
        <TelaEntrada
            titulo="Nova senha"
            lado={{titulo: "Vamos criar uma senha nova", apoio: "Depois de salvar, você entra de novo em todos os aparelhos."}}
            irParaEntrar={irParaEntrar}
            rodape={(
                <>
                    {!!aviso && <Texto accessibilityLiveRegion="polite" style={{color: cores.erro}}>{aviso}</Texto>}
                    {pronto ? <Botao titulo="Entrar" onPress={irParaEntrar}/>
                        : invalido ? <Botao titulo="Pedir novo link" onPress={() => router.replace("/(auth)/esqueci-senha")}/>
                            : <Botao titulo={ocupado ? "Salvando…" : "Salvar nova senha"} disabled={ocupado} onPress={() => void salvar()}/>}
                </>
            )}
        >
            {pronto ? (
                <>
                    <Ionicons name="checkmark-circle" size={56} color={cores.sucesso}/>
                    <Texto tipo="titulo" accessibilityLiveRegion="polite">Senha alterada</Texto>
                    <Texto>Por segurança, saímos da sua conta em todos os aparelhos. Entre de novo com a nova senha.</Texto>
                </>
            ) : invalido ? (
                <>
                    <Ionicons name="alert-circle" size={56} color={cores.erro}/>
                    <Texto tipo="titulo" accessibilityLiveRegion="polite">Este link não vale mais</Texto>
                    <Texto>Cada link serve uma vez só e vale por 1 hora. Peça um novo para continuar.</Texto>
                </>
            ) : (
                <>
                    <Campo
                        rotulo="Crie uma nova senha" placeholder="Pelo menos 8 caracteres" secureTextEntry autoComplete="new-password"
                        value={senha} onChangeText={setSenha} erro={erros.senha}
                    />
                    <Campo
                        rotulo="Repita a senha" secureTextEntry autoComplete="new-password"
                        value={confirmacao} onChangeText={setConfirmacao} erro={erros.confirmacao} onSubmitEditing={() => void salvar()}
                    />
                </>
            )}
        </TelaEntrada>
    );
}
