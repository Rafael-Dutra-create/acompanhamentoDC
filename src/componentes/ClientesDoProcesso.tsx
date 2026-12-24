import {useCallback, useState} from "react";
import {View} from "react-native";
import {Erro, Linha} from "@/src/componentes/equipe";
import {Botao, BotaoIcone, Campo, Cartao, Texto} from "@/src/componentes/ui";
import {mensagemDeErro} from "@/src/servicos/api";
import {incluirCliente, listarClientes, tirarCliente} from "@/src/servicos/equipe";
import {cores, Marca} from "@/src/tema";
import {simples} from "@/src/utils/texto";
import {useDados} from "@/src/utils/useDados";
import {useLargo} from "@/src/utils/useLargo";

type Ligado = {id: number; nome: string};

/**
 * Quem acompanha o processo. Com `processoId`, cada mudança vale na hora, sem esperar o "Salvar".
 * Sem ele, o processo ainda vai ser criado, e `aoMudar` diz com quem.
 */
export function ClientesDoProcesso({escritorioId, processoId, iniciais, marca: {cor, suave}, aoMudar}: {
    escritorioId: number; processoId?: number; iniciais: Ligado[]; marca: Marca; aoMudar?: (ligados: Ligado[]) => void;
}) {
    const largo = useLargo();
    const {dados, erro} = useDados(useCallback(() => listarClientes(escritorioId), [escritorioId]));
    const [ligados, setLigados] = useState(iniciais.map(({id, nome}) => ({id, nome})));
    const [tirando, setTirando] = useState<number | null>(null);
    const [busca, setBusca] = useState("");
    const [aviso, setAviso] = useState("");
    const [ocupado, setOcupado] = useState(false);

    const outros = (dados ?? []).filter((c) => c.ativo && !ligados.some((l) => l.id === c.id));
    const achados = outros.filter((c) => simples(c.nome).includes(simples(busca))).slice(0, 5);

    const mudar = async (acao: (processoId: number) => Promise<void>, novos: typeof ligados) => {
        setAviso("");
        setOcupado(true);
        try {
            if (processoId) await acao(processoId);
            setLigados(novos);
            aoMudar?.(novos);
            setTirando(null);
            setBusca("");
        } catch (e) {
            setAviso(mensagemDeErro(e));
        }
        setOcupado(false);
    };
    const tirar = (c: Ligado) => void mudar((id) => tirarCliente(id, c.id), ligados.filter((l) => l.id !== c.id));
    const comecarATirar = (c: Ligado) => (processoId ? setTirando(c.id) : tirar(c));

    return (
        <Cartao style={{gap: 12}}>
            <Texto tipo="subtitulo">Clientes neste processo</Texto>
            {ligados.map((c) => (
                <View key={c.id} style={{gap: 8}}>
                    <View style={[{flexDirection: "row", alignItems: "center", gap: 12}, largo && {minHeight: 52, borderRadius: 12, paddingLeft: 14, paddingRight: 6, backgroundColor: suave}]}>
                        <Texto tipo="forte" style={{flex: 1}}>{c.nome}</Texto>
                        {ligados.length > 1 && tirando !== c.id && (largo
                            ? <BotaoIcone icone="close" rotulo={`Tirar ${c.nome}`} onPress={() => comecarATirar(c)}/>
                            : <Botao compacto titulo="Tirar" variante="contorno" cor={cores.erro} onPress={() => comecarATirar(c)}/>)}
                    </View>
                    {tirando === c.id && (
                        <>
                            <Texto>{c.nome} deixa de ver este processo.</Texto>
                            <View style={{flexDirection: "row", gap: 8}}>
                                <Botao compacto titulo="Manter" variante="contorno" cor={cor} style={{flex: 1}} onPress={() => setTirando(null)}/>
                                <Botao compacto titulo="Sim, tirar" cor={cores.erro} disabled={ocupado} style={{flex: 1}} onPress={() => tirar(c)}/>
                            </View>
                        </>
                    )}
                </View>
            ))}
            {outros.length > 0 && (
                <>
                    <Texto tipo="apoio">Toque em um cliente para incluir. Ele passa a ver o processo, com uma conversa só dele.</Texto>
                    {outros.length > 5 && <Campo rotulo="Buscar cliente" autoCorrect={false} value={busca} onChangeText={setBusca}/>}
                    <View>
                        {achados.map((c) => (
                            <Linha key={c.id} titulo={c.nome} apoio="Incluir no processo" onPress={() => !ocupado && void mudar((id) => incluirCliente(id, c.id), [...ligados, {id: c.id, nome: c.nome}])}/>
                        ))}
                    </View>
                </>
            )}
            <Erro>{aviso || erro}</Erro>
        </Cartao>
    );
}
