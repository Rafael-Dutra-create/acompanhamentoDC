import {Alert, Platform} from "react-native";

/** Alert.alert não faz nada na web, por isso o caminho separado. */
export function avisar(titulo: string, mensagem: string) {
    if (Platform.OS === "web") window.alert(`${titulo}\n\n${mensagem}`);
    else Alert.alert(titulo, mensagem);
}
