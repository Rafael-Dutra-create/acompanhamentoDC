import {Ionicons} from "@expo/vector-icons";
import {Pressable, StyleSheet, Text} from "react-native";
import {useSessao} from "@/src/contexto/Sessao";
import {fontes} from "@/src/tema";

/** Sair da conta, no topo da primeira tela do celular. No computador, fica no menu lateral. */
export function BotaoSair({cor}: {cor: string}) {
    const {sair} = useSessao();
    return (
        <Pressable accessibilityRole="button" accessibilityLabel="Sair" onPress={() => void sair()}
                   style={({pressed}) => [estilos.botao, {borderColor: cor}, pressed && {opacity: 0.7}]}>
            <Ionicons name="log-out-outline" size={19} color={cor}/>
            <Text style={[estilos.texto, {color: cor}]}>Sair</Text>
        </Pressable>
    );
}

const estilos = StyleSheet.create({
    botao: {minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8, borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14},
    texto: {fontFamily: fontes.semi, fontSize: 15},
});
