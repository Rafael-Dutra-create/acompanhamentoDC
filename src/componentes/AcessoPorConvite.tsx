import {router} from "expo-router";
import {useEffect, useState} from "react";
import {ActivityIndicator, View} from "react-native";
import {cadastroAberto} from "@/src/servicos/cadastro";
import {cores, marcaPadrao} from "@/src/tema";
import {TelaEntrada} from "./TelaEntrada";
import {Botao, Texto} from "./ui";

export const irParaLogin = () => router.replace("/(auth)/login");

/** Nulo enquanto a API não responde. */
export function useCadastroAberto(): boolean | null {
    const [aberto, setAberto] = useState<boolean | null>(null);
    useEffect(() => {
        let vale = true;
        void cadastroAberto().then((a) => vale && setAberto(a));
        return () => {
            vale = false;
        };
    }, []);
    return aberto;
}

export const Carregando = () => (
    <View style={{flex: 1, justifyContent: "center", backgroundColor: cores.fundo}}>
        <ActivityIndicator accessibilityLabel="Carregando" size="large" color={marcaPadrao.cor}/>
    </View>
);

/** No lugar dos cadastros, enquanto eles estão fechados. */
export function AcessoPorConvite() {
    return (
        <TelaEntrada
            titulo="Acesso apenas por convite"
            lado={{titulo: "Seu processo, sem juridiquês", apoio: "Escritório e cliente no mesmo lugar: andamentos, conversa e documentos."}}
            irParaEntrar={irParaLogin}
            rodape={<Botao titulo="Ir para a entrada" onPress={irParaLogin}/>}
        >
            <Texto>Para criar uma conta, abra o link do convite que você recebeu por e-mail.</Texto>
            <Texto>Se você já tem conta, é só entrar.</Texto>
        </TelaEntrada>
    );
}
