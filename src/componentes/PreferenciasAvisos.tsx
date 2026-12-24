import {useCallback, useState} from "react";
import {StyleSheet, Switch, View} from "react-native";
import {mensagemDeErro} from "@/src/servicos/api";
import {buscarPreferencias, mudarPreferencias, Preferencias} from "@/src/servicos/avisos";
import {cores} from "@/src/tema";
import {useDados} from "@/src/utils/useDados";
import {useLargo} from "@/src/utils/useLargo";
import {Erro, Espera} from "./equipe";
import {Secao} from "./largas";
import {Cartao, Texto} from "./ui";

// Pedido de documento ainda não vira e-mail, então não aparece aqui.
const OPCOES: {chave: keyof Preferencias; nome: string; apoio: string}[] = [
    {chave: "andamentos", nome: "Andamentos", apoio: "Quando o processo muda"},
    {chave: "mensagens", nome: "Mensagens", apoio: "Quando o escritório responde e você não vê"},
    {chave: "compromissos", nome: "Audiências e reuniões", apoio: "Quando são marcadas, mudam ou são desmarcadas"},
];

export function PreferenciasAvisos({cor}: {cor: string}) {
    const {dados, erro, recarregar} = useDados(useCallback(() => buscarPreferencias(), []));
    const [mudadas, setMudadas] = useState<Partial<Preferencias>>({});
    const [falha, setFalha] = useState("");

    const Moldura = useLargo() ? Secao : Cartao;

    const mudar = async (chave: keyof Preferencias, valor: boolean) => {
        setFalha("");
        setMudadas((m) => ({...m, [chave]: valor}));
        try {
            await mudarPreferencias({[chave]: valor});
        } catch (e) {
            setMudadas((m) => ({...m, [chave]: !valor}));
            setFalha(mensagemDeErro(e));
        }
    };

    return (
        <Moldura style={{gap: 6}}>
            <Texto tipo="subtitulo">Quero ser avisado de</Texto>
            <Texto tipo="apoio">Os avisos vão para o seu e-mail.</Texto>
            {!dados ? <Espera erro={erro} recarregar={recarregar}/> : OPCOES.map(({chave, nome, apoio}) => (
                <View key={chave} style={estilos.linha}>
                    <View style={{flex: 1}}>
                        <Texto tipo="forte">{nome}</Texto>
                        <Texto tipo="apoio">{apoio}</Texto>
                    </View>
                    <Switch
                        accessibilityLabel={nome}
                        value={mudadas[chave] ?? dados[chave]}
                        onValueChange={(valor) => void mudar(chave, valor)}
                        trackColor={{true: cor, false: cores.bordaCampo}}
                        thumbColor={cores.branco}
                        {...{activeThumbColor: cores.branco}}
                    />
                </View>
            ))}
            <Erro>{falha}</Erro>
        </Moldura>
    );
}

const estilos = StyleSheet.create({
    linha: {flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingVertical: 4},
});
