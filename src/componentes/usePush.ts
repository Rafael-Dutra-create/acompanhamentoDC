import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import {router} from "expo-router";
import {useCallback, useEffect} from "react";
import {Platform} from "react-native";
import {useSessao} from "@/src/contexto/Sessao";
import type {Aviso} from "@/src/servicos/avisos";
import {salvarPushToken} from "@/src/servicos/conta";
import {buscarConversa} from "@/src/servicos/conversas";
import {avisar} from "@/src/utils/avisar";

type Destino = Pick<Aviso, "tipo" | "processo_id" | "conversa_id">;

/** Conversa aberta agora. O aviso dela não precisa aparecer por cima. */
export const conversaNaTela: {id?: number} = {};

Notifications.setNotificationHandler({
    handleNotification: async ({request}) => {
        const mostrar = !conversaNaTela.id || request.content.data?.conversa_id !== conversaNaTela.id;
        return {shouldPlaySound: mostrar, shouldSetBadge: mostrar, shouldShowBanner: mostrar, shouldShowList: mostrar};
    },
});

/** Leva à tela do aviso, no lado certo: há quem seja da equipe de um escritório e cliente de outro. */
export function useAbrirAviso() {
    const {daEquipe, escritorios, processos} = useSessao();
    return useCallback(async ({tipo, processo_id, conversa_id}: Destino) => {
        let souCliente = !daEquipe;
        if (conversa_id) {
            if (daEquipe && escritorios.length > 0) {
                const conversa = await buscarConversa(conversa_id).catch(() => null);
                souCliente = escritorios.some((e) => e.clienteId === conversa?.cliente_id);
            }
            router.push({pathname: souCliente ? "/cliente/conversa" : "/advogado/conversa", params: {id: conversa_id}});
        } else if (processo_id) {
            if (daEquipe) souCliente = processos.some((p) => p.id === processo_id);
            if (souCliente) router.push({pathname: tipo === "documento" ? "/cliente/andamento/documentos" : "/cliente/andamento/andamento", params: {idProcesso: processo_id}});
            else router.push({pathname: tipo === "documento" ? "/advogado/processo/documentos" : "/advogado/processo/[id]", params: {id: processo_id}});
        }
    }, [daEquipe, escritorios, processos]);
}

async function registrar() {
    // Emuladores e o navegador não recebem avisos.
    if (!Device.isDevice || (Platform.OS !== "android" && Platform.OS !== "ios")) return;
    // No Android, o pedido de permissão só aparece depois que existe um canal.
    if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync("default", {
            name: "Avisos do processo",
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
        });
    }
    let {status} = await Notifications.getPermissionsAsync();
    if (status === "undetermined") {
        status = (await Notifications.requestPermissionsAsync()).status;
        if (status !== "granted") avisar("Avisos desligados", "Você não receberá avisos sobre os processos. Para mudar, abra os ajustes do celular.");
    }
    if (status !== "granted") return;
    // TODO: O projeto ainda não tem projectId do EAS. Sem ele, o Expo não gera o token.
    const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
    const {data} = await Notifications.getExpoPushTokenAsync({projectId});
    await salvarPushToken(data, Platform.OS);
}

let ultimoAberto: string | undefined;

/** Registra o aparelho para receber avisos e abre a tela certa quando a pessoa toca em um. */
export function usePush() {
    const abrir = useAbrirAviso();

    useEffect(() => {
        // Sem o registro o aplicativo funciona igual. Tenta de novo na próxima abertura.
        registrar().catch((e) => console.warn("Avisos do celular:", e));
    }, []);

    useEffect(() => {
        if (Platform.OS === "web") return;
        const tratar = (resposta: Notifications.NotificationResponse | null) => {
            if (!resposta || resposta.notification.request.identifier === ultimoAberto) return;
            ultimoAberto = resposta.notification.request.identifier;
            void abrir(resposta.notification.request.content.data as unknown as Destino);
        };
        // O toque que abriu o aplicativo aconteceu antes deste ouvinte existir.
        tratar(Notifications.getLastNotificationResponse());
        const ouvinte = Notifications.addNotificationResponseReceivedListener(tratar);
        return () => ouvinte.remove();
    }, [abrir]);
}
