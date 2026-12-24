import {StyleSheet, Text, View} from "react-native";
import {Conversa, resumo} from "@/src/servicos/conversas";
import {cores, fontes, Marca} from "@/src/tema";
import {diaEMes, diaLocal, hora} from "@/src/utils/datas";
import {Linha} from "./equipe";
import {Iniciais} from "./ui";

export function LinhaConversa({conversa, souCliente, marca, fundo = marca.suave, onPress}: {conversa: Conversa; souCliente: boolean; marca: Marca; /** Das iniciais. */ fundo?: string; onPress: () => void}) {
    const {ultima_mensagem: ultima, ultima_mensagem_em: quando, nao_lidas} = conversa;
    const nome = souCliente ? conversa.escritorio : conversa.cliente;
    const deHoje = quando && diaLocal(quando) === diaLocal(new Date().toISOString());
    return (
        <Linha
            titulo={nome}
            apoio={[conversa.processo ?? "Conversa geral", ultima && resumo(ultima)].filter(Boolean).join(": ")}
            inicio={<Iniciais nome={nome} fundo={fundo}/>}
            fim={(
                <View style={{alignItems: "flex-end", gap: 4}}>
                    {quando && <Text style={estilos.quando}>{deHoje ? hora(quando) : diaEMes(diaLocal(quando))}</Text>}
                    {nao_lidas > 0 && <Text accessibilityLabel={`${nao_lidas} não lidas`} style={[estilos.numero, {backgroundColor: marca.cor}]}>{nao_lidas}</Text>}
                </View>
            )}
            onPress={onPress}
        />
    );
}

const estilos = StyleSheet.create({
    quando: {fontFamily: fontes.normal, fontSize: 13, color: cores.cinza},
    numero: {overflow: "hidden", minWidth: 22, borderRadius: 11, paddingHorizontal: 6, textAlign: "center", fontFamily: fontes.forte, fontSize: 13, lineHeight: 22, color: cores.branco},
});
