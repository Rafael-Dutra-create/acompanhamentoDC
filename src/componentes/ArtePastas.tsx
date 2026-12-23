import {View} from "react-native";
import Svg, {Circle, Path} from "react-native-svg";
import {areas, cores, marcaPadrao} from "@/src/tema";

/** Pastas empilhadas da tela de entrada. */
export function ArtePastas({largura}: {largura: number}) {
    return (
        <View aria-hidden>
        <Svg width={largura} height={(largura * 270) / 390} viewBox="0 60 390 270">
            <Path d="M150 74h92l16 22h150v250H150z" fill={areas.familia.cor}/>
            <Path d="M84 122h100l16 22h146a10 10 0 0 1 10 10v200H84z" fill={areas.civel.cor}/>
            <Path d="M58 168l250-14 6 190H66z" fill={cores.branco}/>
            <Path d="M92 190l150-8M92 208l112-6" stroke={cores.linha} strokeWidth={7} strokeLinecap="round"/>
            <Path d="M-10 196a12 12 0 0 1 12-12h122a12 12 0 0 1 10 6l10 18h150a12 12 0 0 1 12 12v120H-10z" fill={areas.trabalhista.cor}/>
            <Path d="M-10 318h316v12H-10z" fill="#DDAE4E"/>
            <Path d="M28 236h96M28 256h60" stroke={cores.tinta} strokeWidth={7} strokeLinecap="round"/>
            <Circle cx={262} cy={262} r={25} fill={marcaPadrao.cor}/>
            <Path d="M251 262l8 8 14-15" fill="none" stroke={cores.branco} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"/>
        </Svg>
        </View>
    );
}
