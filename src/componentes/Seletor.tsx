import {Ionicons} from "@expo/vector-icons";
import {useState} from "react";
import {Pressable, ScrollView, StyleProp, StyleSheet, View, ViewStyle} from "react-native";
import {cores} from "@/src/tema";
import {Texto} from "./ui";

/** Uma escolha entre muitas opções. A lista abre por cima do que vem abaixo. */
export function Seletor<T extends string | number>({rotulo, opcoes, valor, mudar, style}: {
    rotulo: string; opcoes: {id: T; nome: string}[]; valor: T; mudar: (id: T) => void; style?: StyleProp<ViewStyle>;
}) {
    const [aberto, setAberto] = useState(false);
    const atual = opcoes.find((o) => o.id === valor)?.nome ?? opcoes[0]?.nome;
    return (
        <View style={[{zIndex: 1}, style]}>
            <Pressable accessibilityRole="button" accessibilityLabel={`${rotulo}: ${atual}`} aria-expanded={aberto} onPress={() => setAberto(!aberto)} style={estilos.campo}>
                <Texto numberOfLines={1} style={{flex: 1}}>{atual}</Texto>
                <Ionicons name={aberto ? "chevron-up" : "chevron-down"} size={18} color={cores.tinta}/>
            </Pressable>
            {aberto && (
                <ScrollView accessibilityRole="radiogroup" accessibilityLabel={rotulo} style={estilos.lista}>
                    {opcoes.map(({id, nome}) => (
                        <Pressable key={id} accessibilityRole="radio" aria-checked={id === valor} style={({pressed}) => [estilos.opcao, pressed && {backgroundColor: cores.fundo}]} onPress={() => {
                            mudar(id);
                            setAberto(false);
                        }}>
                            <Texto tipo={id === valor ? "forte" : "corpo"} style={{flex: 1}}>{nome}</Texto>
                            {id === valor && <Ionicons name="checkmark" size={18} color={cores.tinta}/>}
                        </Pressable>
                    ))}
                </ScrollView>
            )}
        </View>
    );
}

const estilos = StyleSheet.create({
    campo: {minHeight: 50, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14, borderWidth: 1.5, borderColor: cores.bordaCampo, borderRadius: 12, backgroundColor: cores.branco},
    lista: {position: "absolute", top: 54, left: 0, right: 0, maxHeight: 280, borderWidth: 1.5, borderColor: cores.bordaCampo, borderRadius: 12, backgroundColor: cores.branco},
    opcao: {minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 14},
});
