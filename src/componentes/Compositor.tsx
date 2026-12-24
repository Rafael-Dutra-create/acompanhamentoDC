import {Ionicons} from "@expo/vector-icons";
import {RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder, useAudioRecorderState} from "expo-audio";
import * as ImagePicker from "expo-image-picker";
import {useRef, useState} from "react";
import {NativeSyntheticEvent, Platform, Pressable, StyleSheet, Text, TextInput, TextInputKeyPressEventData, View} from "react-native";
import type {NovaMensagem} from "@/src/servicos/conversas";
import {cores, fontes, Marca} from "@/src/tema";
import {avisar} from "@/src/utils/avisar";
import {duracao} from "@/src/utils/datas";
import {useLargo} from "@/src/utils/useLargo";
import {BotaoIcone, Icone, Rodape, Texto} from "./ui";

interface Props {
    marca: Marca;
    enviar: (nova: NovaMensagem) => void;
    abrirDocumentos?: () => void;
}

/** Campo de mensagem com foto e áudio. Arquivos saem por e-mail, pela tela de documentos. */
export function Compositor({marca, enviar, abrirDocumentos}: Props) {
    const [texto, setTexto] = useState("");
    const [menu, setMenu] = useState(false);
    const [gravando, setGravando] = useState(false);
    // Evita dois toques seguidos iniciarem ou encerrarem a gravação duas vezes.
    const ocupado = useRef(false);
    const gravador = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
    const estado = useAudioRecorderState(gravador, 250);

    const enviarTexto = () => {
        if (!texto.trim()) return;
        enviar({tipo: "texto", texto: texto.trim()});
        setTexto("");
    };

    // No computador, Enter envia e Shift+Enter pula linha. No teclado do celular, Enter só pula linha.
    const enterEnvia = useLargo() && Platform.OS === "web";
    const aoTeclar = (e: NativeSyntheticEvent<TextInputKeyPressEventData>) => {
        const tecla = e.nativeEvent as unknown as KeyboardEvent;
        if (tecla.key !== "Enter" || tecla.shiftKey || tecla.isComposing) return;
        e.preventDefault();
        enviarTexto();
    };

    const enviarFoto = async (origem: "camera" | "galeria") => {
        try {
            if (origem === "camera") {
                const {granted} = await ImagePicker.requestCameraPermissionsAsync();
                if (!granted) {
                    avisar("Câmera", "Para tirar fotos, permita o uso da câmera nos ajustes do celular.");
                    return;
                }
            }
            const opcoes: ImagePicker.ImagePickerOptions = {
                mediaTypes: ["images"],
                quality: 0.7,
                // A API não aceita o formato HEIC do iPhone.
                preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
            };
            const resultado = origem === "camera"
                ? await ImagePicker.launchCameraAsync(opcoes)
                : await ImagePicker.launchImageLibraryAsync(opcoes);
            if (resultado.canceled) return;
            setMenu(false);
            enviar({tipo: "imagem", uri: resultado.assets[0].uri});
        } catch {
            avisar("Foto", "Não conseguimos abrir a foto. Tente de novo.");
        }
    };

    const comecarGravacao = async () => {
        if (ocupado.current) return;
        ocupado.current = true;
        try {
            const {granted} = await requestRecordingPermissionsAsync();
            if (!granted) {
                avisar("Microfone", "Para gravar áudio, permita o uso do microfone nos ajustes do celular.");
                return;
            }
            await setAudioModeAsync({playsInSilentMode: true, allowsRecording: true});
            await gravador.prepareToRecordAsync();
            gravador.record();
            setMenu(false);
            setGravando(true);
        } catch {
            avisar("Áudio", "Não conseguimos começar a gravação. Tente de novo.");
        } finally {
            ocupado.current = false;
        }
    };

    const encerrarGravacao = async (mandar: boolean) => {
        if (ocupado.current) return;
        ocupado.current = true;
        const segundos = Math.round(estado.durationMillis / 1000);
        try {
            await gravador.stop();
            await setAudioModeAsync({allowsRecording: false});
            if (mandar && gravador.uri) enviar({tipo: "audio", uri: gravador.uri, duracao: Math.max(1, segundos)});
        } catch {
            avisar("Áudio", "Não conseguimos salvar a gravação. Tente de novo.");
        } finally {
            setGravando(false);
            ocupado.current = false;
        }
    };

    if (gravando) {
        return (
            <Rodape>
                <View style={estilos.linha}>
                    <BotaoIcone icone="close" rotulo="Descartar áudio" fundo={cores.fundo} onPress={() => encerrarGravacao(false)}/>
                    <View style={[estilos.linha, {flex: 1}]}>
                        <View style={[estilos.sinal, {backgroundColor: marca.cor}]}/>
                        <Text style={{fontFamily: fontes.semi, fontSize: 16, color: marca.cor}}>Gravando {duracao(estado.durationMillis / 1000)}</Text>
                    </View>
                    <BotaoIcone icone="send" rotulo="Enviar áudio" tamanho={48} fundo={marca.cor} cor={cores.branco} onPress={() => encerrarGravacao(true)}/>
                </View>
            </Rodape>
        );
    }

    const opcoes: {nome: string; icone: Icone; fundo: string; acao: () => void}[] = [
        {nome: "Tirar foto", icone: "camera-outline", fundo: cores.fundo, acao: () => enviarFoto("camera")},
        {nome: "Galeria", icone: "image-outline", fundo: cores.fundo, acao: () => enviarFoto("galeria")},
    ];
    if (abrirDocumentos) opcoes.push({nome: "Arquivo", icone: "mail-outline", fundo: marca.suave, acao: abrirDocumentos});

    return (
        <Rodape>
            {menu && (
                <>
                    <View style={{flexDirection: "row", gap: 8}}>
                        {opcoes.map((o) => (
                            <Pressable key={o.nome} accessibilityRole="button" onPress={o.acao} style={[estilos.opcao, {backgroundColor: o.fundo}]}>
                                <Ionicons name={o.icone} size={24} color={cores.tinta}/>
                                <Text style={estilos.opcaoTexto}>{o.nome}</Text>
                            </Pressable>
                        ))}
                    </View>
                    <Texto tipo="apoio">Arquivos, como PDF, vão por e-mail.</Texto>
                </>
            )}
            <View style={[estilos.linha, {alignItems: "flex-end"}]}>
                <BotaoIcone icone={menu ? "close" : "add"} rotulo={menu ? "Fechar opções" : "Enviar foto ou arquivo"} tamanho={48} fundo={cores.fundo} onPress={() => setMenu(!menu)}/>
                <TextInput accessibilityLabel="Mensagem" placeholder="Escreva sua mensagem" placeholderTextColor={cores.cinza} value={texto} onChangeText={setTexto} onKeyPress={enterEnvia ? aoTeclar : undefined} multiline maxLength={5000} style={estilos.campo}/>
                {texto.trim()
                    ? <BotaoIcone icone="send" rotulo="Enviar" tamanho={48} fundo={marca.cor} cor={cores.branco} onPress={enviarTexto}/>
                    : <BotaoIcone icone="mic-outline" rotulo="Gravar áudio" tamanho={48} fundo={marca.cor} cor={cores.branco} onPress={comecarGravacao}/>}
            </View>
        </Rodape>
    );
}

const estilos = StyleSheet.create({
    linha: {flexDirection: "row", alignItems: "center", gap: 8},
    sinal: {width: 12, height: 12, borderRadius: 6},
    opcao: {flex: 1, minHeight: 72, borderRadius: 14, alignItems: "center", justifyContent: "center", gap: 6},
    opcaoTexto: {fontFamily: fontes.semi, fontSize: 14, color: cores.tinta},
    campo: {flex: 1, minWidth: 0, height: 48, maxHeight: 120, borderWidth: 1.5, borderColor: cores.bordaCampo, borderRadius: 24, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 10, fontFamily: fontes.normal, fontSize: 16, color: cores.tinta},
});
