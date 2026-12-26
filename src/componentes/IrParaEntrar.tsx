import {Href, Redirect, useGlobalSearchParams, usePathname} from "expo-router";
import {useState} from "react";

/** Só telas de dentro, para um link de fora não levar a pessoa a outro lugar. */
const DA_EQUIPE = /^\/(advogado|assinatura|sistema)(\/|\?|$)/;
const DO_CLIENTE = /^\/cliente(\/|\?|$)/;

/** Para onde ir depois de entrar, e de que lado fica. */
export function lerDestino(volta?: string | string[]): {perfil: "cliente" | "escritorio"; rota: Href} | null {
    if (typeof volta !== "string") return null;
    if (DA_EQUIPE.test(volta)) return {perfil: "escritorio", rota: volta as Href};
    if (DO_CLIENTE.test(volta)) return {perfil: "cliente", rota: volta as Href};
    return null;
}

/** Leva à entrada quem abriu um link sem estar na conta, como o de um e-mail, e guarda a tela pedida. */
export function IrParaEntrar({saiu}: {saiu: boolean}) {
    const caminho = usePathname();
    const params = useGlobalSearchParams();
    // O endereço muda durante o caminho: vale o primeiro.
    const [volta] = useState(() => {
        const busca = Object.entries(params).filter(([chave, v]) => typeof v === "string" && !caminho.split("/").includes(v) && chave !== "volta")
            .map(([chave, v]) => `${encodeURIComponent(chave)}=${encodeURIComponent(v as string)}`).join("&");
        return caminho + (busca && `?${busca}`);
    });
    // Quem saiu por vontade própria começa do zero: a próxima pessoa pode ser outra.
    return <Redirect href={saiu ? "/(auth)/login" : {pathname: "/(auth)/login", params: {volta}}}/>;
}
