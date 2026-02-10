import {useEffect} from "react";
import {Stack} from "expo-router";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import Constants from "expo-constants";
import {Platform, Alert} from "react-native";

// =============================
// Handler global de notificação
// =============================
Notifications.setNotificationHandler({
    handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: true,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
    }),
});

// =============================
// Função de registro Push
// =============================
async function registerForPushNotificationsAsync() {
    let token;

    if (!Device.isDevice) {
        Alert.alert("Aviso", "Notificações Push só funcionam em dispositivo físico.");
        return;
    }

    // Permissões
    const {status: existingStatus} =
        await Notifications.getPermissionsAsync();

    let finalStatus = existingStatus;

    if (existingStatus !== "granted") {
        const {status} =
            await Notifications.requestPermissionsAsync();
        finalStatus = status;
    }

    if (finalStatus !== "granted") {
        Alert.alert(
            "Permissão Negada",
            "Você não receberá notificações sobre seus processos."
        );
        return;
    }

    // Token
    try {
        const projectId =
            Constants.expoConfig?.extra?.eas?.projectId ??
            Constants.easConfig?.projectId;

        token = (
            await Notifications.getExpoPushTokenAsync({projectId})
        ).data;

        console.log("Push Token:", token);
    } catch (e) {
        console.error("Erro ao obter Push Token:", e);
        return;
    }

    // Android channel
    if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync(
            "default",
            {
                name: "default",
                importance: Notifications.AndroidImportance.MAX,
                vibrationPattern: [0, 250, 250, 250],
                lightColor: "#FF231F7C",
            }
        );
    }

    // 👉 Enviar token para backend (quando tiver)
    /*
    await fetch("https://seu-backend/api/token", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token,
        clienteId: SEU_ID
      }),
    });
    */

    return token;
}

// =============================
// Hook de Notificações
// =============================
function usePushNotifications() {
    useEffect(() => {
        registerForPushNotificationsAsync();

        // Quando usuário toca na notificação
        const responseListener =
            Notifications.addNotificationResponseReceivedListener(
                (response) => {
                    const data =
                        response.notification.request.content.data;

                    console.log("Clique na notificação:", data);

                    // 👉 Navegação exemplo
                    /*
                    if (data.processoId) {
                      router.push(
                        `/cliente/andamento/andamento?idProcesso=${data.processoId}`
                      );
                    }
                    */
                }
            );

        // Quando notificação chega com app aberto
        const receivedListener =
            Notifications.addNotificationReceivedListener(
                (notification) => {
                    console.log(
                        "Notificação recebida em foreground:",
                        notification
                    );
                }
            );

        // Cleanup correto
        return () => {
            responseListener.remove();
            receivedListener.remove();
        };
    }, []);
}

// =============================
// Layout
// =============================
export default function ClienteLayout() {
    usePushNotifications();

    return (
        <Stack>
            <Stack.Screen
                name="processos"
                options={{headerShown: false}}
            />

            <Stack.Screen
                name="andamento/andamento"
                options={{
                    headerShown: true,
                    title: "Andamento do Processo",
                }}
            />

            <Stack.Screen
                name="andamento/duvidas"
                options={{
                    headerShown: true,
                    title: "Tire suas Dúvidas",
                }}
            />
        </Stack>
    );
}
