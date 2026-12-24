import {Redirect, useLocalSearchParams} from "expo-router";

/** Endereço do link que vai no e-mail de convite. */
export default function AbrirConvite() {
    const {token} = useLocalSearchParams<{token: string}>();
    return <Redirect href={{pathname: "/(auth)/register", params: {convite: token}}}/>;
}
