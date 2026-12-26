import {useState} from "react";
import {StyleSheet, View} from "react-native";
import {useSessao} from "@/src/contexto/Sessao";
import {mensagemDeErro} from "@/src/servicos/api";
import {mudarMeusDados} from "@/src/servicos/conta";
import {useLargo} from "@/src/utils/useLargo";
import {Erro} from "./equipe";
import {Par, Secao} from "./largas";
import {Botao, BotaoIcone, Campo, Cartao, Iniciais, Texto} from "./ui";

/** Nome e celular de quem entrou, que a própria pessoa corrige. */
export function MeusDados({cor, suave}: {cor: string; suave: string}) {
    const {usuario, atualizar} = useSessao();
    const largo = useLargo();
    const [editando, setEditando] = useState(false);
    const [nome, setNome] = useState("");
    const [celular, setCelular] = useState("");
    const [erros, setErros] = useState<{nome?: string; celular?: string}>({});
    const [aviso, setAviso] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const Moldura = largo ? Secao : Cartao;
    if (!usuario) return null;

    const editar = () => {
        setNome(usuario.nome);
        setCelular(usuario.celular ?? "");
        setErros({});
        setAviso("");
        setEditando(true);
    };

    const salvar = async () => {
        const novos: typeof erros = {};
        const digitos = celular.replace(/\D/g, "").length;
        if (nome.trim().length < 3) novos.nome = "Digite o nome completo.";
        if (digitos > 0 && digitos < 10) novos.celular = "Digite o celular com DDD.";
        setErros(novos);
        if (Object.keys(novos).length > 0) return;
        setAviso("");
        setOcupado(true);
        try {
            await mudarMeusDados({name: nome.trim(), telefone: digitos > 0 ? celular.trim() : ""});
            // Já está salvo. Se a busca falhar, a tela mostra o novo na próxima.
            await atualizar().catch(() => undefined);
            setEditando(false);
        } catch (e) {
            setAviso(mensagemDeErro(e));
        }
        setOcupado(false);
    };

    if (!editando) {
        return (
            <Moldura>
                <View style={estilos.linha}>
                    <Iniciais nome={usuario.nome} fundo={suave}/>
                    <View style={{flex: 1}}>
                        <Texto tipo="subtitulo" style={{fontSize: 24, lineHeight: 29}}>{usuario.nome}</Texto>
                        <Texto tipo="apoio">{usuario.email}</Texto>
                        {!!usuario.celular && <Texto tipo="apoio">{usuario.celular}</Texto>}
                    </View>
                    <BotaoIcone icone="create-outline" rotulo="Editar meus dados" onPress={editar}/>
                </View>
            </Moldura>
        );
    }

    return (
        <Moldura style={{gap: 12}}>
            <Texto tipo="subtitulo">Meus dados</Texto>
            <Par lado={largo}>
                <Campo rotulo="Nome completo" autoComplete="name" maxLength={255} value={nome} erro={erros.nome} onChangeText={(v) => {
                    setNome(v);
                    setErros((e) => ({...e, nome: undefined}));
                }}/>
                <Campo rotulo="Celular (opcional)" placeholder="(21) 95555-0100" keyboardType="phone-pad" autoComplete="tel" maxLength={20} value={celular} erro={erros.celular} onChangeText={(v) => {
                    setCelular(v);
                    setErros((e) => ({...e, celular: undefined}));
                }}/>
            </Par>
            <Erro>{aviso}</Erro>
            <View style={estilos.botoes}>
                <Botao compacto titulo="Voltar" variante="contorno" cor={cor} style={{flex: 1}} disabled={ocupado} onPress={() => setEditando(false)}/>
                <Botao compacto titulo={ocupado ? "Salvando…" : "Salvar"} cor={cor} style={{flex: 1}} disabled={ocupado} onPress={() => void salvar()}/>
            </View>
        </Moldura>
    );
}

const estilos = StyleSheet.create({
    linha: {flexDirection: "row", alignItems: "center", gap: 14},
    botoes: {flexDirection: "row", gap: 10},
});
