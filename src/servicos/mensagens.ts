import type {Mensagem} from "@/src/dados/tipos";

/**
 * TODO: Enviar para a API. Foto e áudio devem subir como arquivo (multipart)
 * e a API deve devolver o endereço definitivo.
 * Deve lançar erro quando o envio falhar: a conversa mostra "Tentar de novo".
 */
export async function enviarMensagem(mensagem: Mensagem): Promise<void> {
    void mensagem;
    await new Promise((resolve) => setTimeout(resolve, 600));
}
