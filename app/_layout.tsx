import {FamiljenGrotesk_700Bold} from "@expo-google-fonts/familjen-grotesk/700Bold";
import {HankenGrotesk_400Regular} from "@expo-google-fonts/hanken-grotesk/400Regular";
import {HankenGrotesk_500Medium} from "@expo-google-fonts/hanken-grotesk/500Medium";
import {HankenGrotesk_600SemiBold} from "@expo-google-fonts/hanken-grotesk/600SemiBold";
import {HankenGrotesk_700Bold} from "@expo-google-fonts/hanken-grotesk/700Bold";
import {Lora_600SemiBold} from "@expo-google-fonts/lora/600SemiBold";
import {useFonts} from "expo-font";
import {Stack} from "expo-router";
import Head from "expo-router/head";
import * as SplashScreen from "expo-splash-screen";
import {useEffect} from "react";
import {Platform} from "react-native";
import {ConversasProvider} from "@/src/contexto/Conversas";
import {EquipeProvider} from "@/src/contexto/Equipe";
import {SessaoProvider} from "@/src/contexto/Sessao";

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
    const [carregou, erro] = useFonts({
        FamiljenGrotesk_700Bold,
        HankenGrotesk_400Regular,
        HankenGrotesk_500Medium,
        HankenGrotesk_600SemiBold,
        HankenGrotesk_700Bold,
        Lora_600SemiBold,
    });
    // Se a fonte falhar, o aplicativo abre com a letra do sistema.
    const pronto = carregou || !!erro;

    useEffect(() => {
        if (pronto) SplashScreen.hideAsync();
    }, [pronto]);

    // Fica de fora da espera, para já sair na página que vem do servidor.
    const nome = Platform.OS === "web" && <Head><title>Acompanhamento DC</title></Head>;
    if (!pronto) return nome || null;

    return (
        <SessaoProvider>
            {nome}
            <EquipeProvider>
                <ConversasProvider>
                    <Stack screenOptions={{headerShown: false}}/>
                </ConversasProvider>
            </EquipeProvider>
        </SessaoProvider>
    );
}
