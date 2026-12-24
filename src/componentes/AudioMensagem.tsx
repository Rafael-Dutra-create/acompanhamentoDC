import {setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus} from "expo-audio";
import {useEffect, useState} from "react";
import {Platform, StyleSheet, Text, View} from "react-native";
import type {Fonte} from "@/src/servicos/conversas";
import {fontes} from "@/src/tema";
import {avisar} from "@/src/utils/avisar";
import {duracao as formatar} from "@/src/utils/datas";
import {BotaoIcone} from "./ui";

const BARRAS = [6, 12, 18, 9, 22, 14, 26, 18, 8, 16, 24, 12, 20, 28, 16, 10, 22, 14, 6, 18, 24, 12, 8, 16];

/** O navegador não manda cabeçalhos ao tocar um áudio, então baixa o arquivo antes. */
function useTocavel(fonte: Fonte): Fonte | null {
    const baixar = Platform.OS === "web" && !!fonte.headers;
    const [local, setLocal] = useState<string | null>(null);
    useEffect(() => {
        if (!baixar) return;
        let endereco = "";
        let saiu = false;
        fetch(fonte.uri, {headers: fonte.headers}).then(async (r) => {
            if (!r.ok) return;
            const arquivo = await r.blob();
            if (saiu) return;
            endereco = URL.createObjectURL(arquivo);
            setLocal(endereco);
        }).catch(() => undefined);
        return () => {
            saiu = true;
            if (endereco) URL.revokeObjectURL(endereco);
        };
    }, [baixar, fonte]);
    return baixar ? local ? {uri: local} : null : fonte;
}

export function AudioMensagem({fonte, duracao, cor, corBotao, corIcone}: {fonte: Fonte; duracao: number; cor: string; corBotao: string; corIcone: string}) {
    const tocavel = useTocavel(fonte);
    const player = useAudioPlayer(tocavel);
    const status = useAudioPlayerStatus(player);
    const parte = duracao > 0 ? Math.min(1, status.currentTime / duracao) : 0;

    const alternar = async () => {
        if (!tocavel) {
            avisar("Áudio", "O áudio ainda não chegou. Confira sua internet e tente de novo.");
            return;
        }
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
