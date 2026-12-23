import {setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus} from "expo-audio";
import {StyleSheet, Text, View} from "react-native";
import {fontes} from "@/src/tema";
import {avisar} from "@/src/utils/avisar";
import {duracao as formatar} from "@/src/utils/datas";
import {BotaoIcone} from "./ui";

const BARRAS = [6, 12, 18, 9, 22, 14, 26, 18, 8, 16, 24, 12, 20, 28, 16, 10, 22, 14, 6, 18, 24, 12, 8, 16];

export function AudioMensagem({uri, duracao, cor, corBotao, corIcone}: {uri: string; duracao: number; cor: string; corBotao: string; corIcone: string}) {
    const player = useAudioPlayer(uri);
    const status = useAudioPlayerStatus(player);
    const parte = duracao > 0 ? Math.min(1, status.currentTime / duracao) : 0;

    const alternar = async () => {
        if (status.playing) {
            player.pause();
            return;
        }
        try {
            await setAudioModeAsync({playsInSilentMode: true, allowsRecording: false});
            // Sem isto, tocar de novo depois do fim não faz nada.
            if (status.didJustFinish || parte >= 0.98) await player.seekTo(0);
            player.play();
        } catch {
            avisar("Áudio", "Não conseguimos tocar este áudio.");
        }
    };

    return (
        <View style={estilos.linha}>
            <BotaoIcone icone={status.playing ? "pause" : "play"} rotulo={status.playing ? "Pausar áudio" : "Ouvir áudio"} fundo={corBotao} cor={corIcone} onPress={alternar}/>
            <View style={estilos.onda}>
                {BARRAS.map((altura, i) => (
                    <View key={i} style={{width: 3, height: altura, borderRadius: 2, backgroundColor: cor, opacity: parte > 0 && i / BARRAS.length <= parte ? 1 : 0.45}}/>
                ))}
            </View>
            <Text style={[estilos.tempo, {color: cor}]}>{formatar(status.currentTime > 0 && parte < 0.98 ? status.currentTime : duracao)}</Text>
        </View>
    );
}

const estilos = StyleSheet.create({
    linha: {flexDirection: "row", alignItems: "center", gap: 10},
    onda: {flexDirection: "row", alignItems: "center", gap: 2, height: 30},
    tempo: {fontFamily: fontes.semi, fontSize: 14, minWidth: 34},
});
