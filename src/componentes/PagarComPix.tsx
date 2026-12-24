import {setStringAsync} from "expo-clipboard";
import {Image} from "expo-image";
import {useEffect, useState} from "react";
import {ActivityIndicator, StyleSheet, View} from "react-native";
import {Botao, Cartao, Texto} from "@/src/componentes/ui";
import {buscarPix, CodigoPix} from "@/src/servicos/escritorio";
import {cores} from "@/src/tema";

/** QR Code e "copia e cola" de uma cobrança. Se não vierem, sobra o botão da página do Asaas. */
export function PagarComPix({escritorioId, cobrancaId, cor}: {escritorioId: number; cobrancaId: number; cor: string}) {
    const [pix, setPix] = useState<CodigoPix | null>(null);
    const [falhou, setFalhou] = useState(false);
    const [aviso, setAviso] = useState("");

    useEffect(() => {
        let vale = true;
        buscarPix(escritorioId, cobrancaId).then((p) => vale && setPix(p), () => vale && setFalhou(true));
        return () => {
            vale = false;
        };
    }, [escritorioId, cobrancaId]);

    if (falhou) return <Texto>Não deu para mostrar o código aqui. Use a página de pagamento.</Texto>;
    if (!pix) return <ActivityIndicator accessibilityLabel="Buscando o código Pix" color={cor}/>;

    const copiar = async () => {
        const copiou = await setStringAsync(pix.codigo).catch(() => false);
        setAviso(copiou ? "Código copiado. Cole no aplicativo do seu banco." : "Não deu para copiar. Selecione o código acima.");
    };

    return (
        <Cartao style={{gap: 12}}>
            <Texto tipo="subtitulo">Pague com Pix</Texto>
            <Texto>Aponte a câmera do aplicativo do banco para o QR Code, ou copie o código.</Texto>
            <Image source={{uri: `data:image/png;base64,${pix.imagem}`}} accessibilityLabel="QR Code do Pix" contentFit="contain" style={estilos.qr}/>
            <View style={estilos.codigo}>
                <Texto selectable numberOfLines={3} style={{fontSize: 14}}>{pix.codigo}</Texto>
            </View>
            <Botao titulo="Copiar código Pix" icone="copy-outline" cor={cor} onPress={() => void copiar()}/>
            {!!aviso && <Texto accessibilityLiveRegion="polite" tipo="apoio">{aviso}</Texto>}
        </Cartao>
    );
}

const estilos = StyleSheet.create({
    qr: {width: 220, height: 220, alignSelf: "center", backgroundColor: cores.branco},
    codigo: {borderWidth: 1, borderColor: cores.linha, borderRadius: 10, padding: 12},
});
