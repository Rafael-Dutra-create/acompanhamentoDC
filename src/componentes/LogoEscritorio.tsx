import {Image} from "expo-image";
import {useState} from "react";
import {Text} from "react-native";
import type {Escritorio} from "@/src/dados/tipos";
import {cores, fontes} from "@/src/tema";

/** Logo do escritório, para fundo na cor da marca. Sem imagem, ou se ela não abrir, mostra o nome. */
export function LogoEscritorio({escritorio: {nome, logo}}: {escritorio: Pick<Escritorio, "nome" | "logo">}) {
    const [falhou, setFalhou] = useState<string | null>(null);
    if (logo && logo !== falhou) {
        return (
            <Image
                source={{uri: logo}}
                accessibilityLabel={nome}
                contentFit="contain"
                contentPosition="left center"
                onError={() => setFalhou(logo)}
                style={{width: 200, maxWidth: "100%", height: 56, flexShrink: 1}}
            />
        );
    }
    return (
        <Text numberOfLines={2} style={{color: cores.branco, fontSize: 21, lineHeight: 26, fontFamily: fontes.titulo, flexShrink: 1}}>
            {nome}
        </Text>
    );
}
