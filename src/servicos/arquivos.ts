import {Platform} from "react-native";

export interface ArquivoLocal {
    uri: string;
    nome: string;
    mime?: string;
    /** Só na web. */
    file?: Blob;
}

/** Põe um arquivo do aparelho no formulário que vai para a API. */
export async function anexar(form: FormData, campo: string, {uri, nome, mime, file}: ArquivoLocal): Promise<void> {
    if (Platform.OS === "web") form.append(campo, file ?? await (await fetch(uri)).blob(), nome);
    // No celular, o React Native lê o arquivo a partir deste objeto.
    else form.append(campo, {uri, name: nome, type: mime ?? "application/octet-stream"} as unknown as Blob);
}

/** Identifica um envio: se ele for repetido, a API não duplica. Não serve como segredo. */
export const novoId = () => "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const n = Math.floor(Math.random() * 16);
    return (c === "x" ? n : (n & 3) | 8).toString(16);
});
