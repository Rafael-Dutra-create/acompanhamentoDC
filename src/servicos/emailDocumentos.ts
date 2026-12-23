import * as Linking from "expo-linking";
import type {Documento, Processo} from "@/src/dados/tipos";

export function montarEmail(processo: Processo, nomeCliente: string, documentos: Documento[]) {
    return {
        assunto: `${nomeCliente}, processo ${processo.numero}`,
        corpo: ["Seguem em anexo:", ...documentos.map((d) => d.nome)].join("\r\n"),
    };
}

/** Abre o aplicativo de e-mail já preenchido. O cliente anexa os arquivos e envia por lá. */
export async function abrirEmail(para: string, assunto: string, corpo: string): Promise<void> {
    await Linking.openURL(`mailto:${para}?subject=${encodeURIComponent(assunto)}&body=${encodeURIComponent(corpo)}`);
}
