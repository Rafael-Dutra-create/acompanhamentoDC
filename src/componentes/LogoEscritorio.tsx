import {Text, View} from "react-native";
import type {Escritorio} from "@/src/dados/tipos";
import {cores, fontes} from "@/src/tema";

/** Logo escrito, para fundo na cor da marca. TODO: Mostrar a imagem quando o escritório enviar o arquivo. */
export function LogoEscritorio({escritorio}: {escritorio: Escritorio}) {
    const cor = escritorio.logoSerifado ? "#E7DFC7" : cores.branco;
    return (
        <View accessible accessibilityLabel={escritorio.nome} style={{alignItems: "center", alignSelf: "flex-start"}}>
            <Text style={{color: cor, fontSize: 21, lineHeight: 26, fontFamily: escritorio.logoSerifado ? fontes.serifa : fontes.titulo}}>
                {escritorio.nomeCurto}
            </Text>
            {!!escritorio.complemento && (
                <Text style={{color: cor, fontSize: 13, lineHeight: 17, fontFamily: fontes.normal}}>{escritorio.complemento}</Text>
            )}
        </View>
    );
}
