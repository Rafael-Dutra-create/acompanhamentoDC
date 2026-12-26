import {ReactNode, useCallback, useState} from "react";
import {Pressable, StyleSheet, Text, View} from "react-native";
import {Compromisso, EtapaId, ETAPAS, TipoDeCompromisso} from "@/src/dados/tipos";
import {mensagemDeErro} from "@/src/servicos/api";
import {apagarCompromisso, criarCompromisso, futuro, mudarCompromisso, proximosDoProcesso} from "@/src/servicos/compromissos";
import {AreaId, areas, cores, fontes} from "@/src/tema";
import {dia, diaDaSemana, horaCurta, lerCampo, lerHora, mesCurto, paraCampo} from "@/src/utils/datas";
import {useDados} from "@/src/utils/useDados";
import {Sugestao} from "./documentos";
import {Erro} from "./equipe";
import {Par, Secao} from "./largas";
import {Botao, Campo, Texto} from "./ui";

// Etapas do processo e compromissos: audiências, perícias e reuniões.

const TIPOS: {id: TipoDeCompromisso; nome: string}[] = [{id: "audiencia", nome: "Audiência"}, {id: "outro", nome: "Perícia"}, {id: "reuniao", nome: "Reunião"}];

/** Barra com o ponto em que o processo está. */
export function Etapas({etapa}: {etapa: EtapaId}) {
    const atual = ETAPAS.findIndex((e) => e.id === etapa);
    return (
        <View accessible accessibilityLabel={`Etapa atual: ${ETAPAS[atual].nome}`} style={{flexDirection: "row", gap: 6}}>
            {ETAPAS.map(({id, nome}, i) => (
                <View key={id} style={{flex: 1, gap: 5}}>
                    <View style={[estilos.barra, {backgroundColor: i <= atual ? cores.tinta : cores.branco}]}/>
                    <Text style={[estilos.etapa, i === atual && {fontFamily: fontes.forte}]}>{nome}</Text>
                </View>
            ))}
        </View>
    );
}

/** Dia e mês em um quadrado, com o texto ao lado. */
export function LinhaCompromisso({data, area, titulo, apoio, children, fim}: {
    data: string; area: AreaId; titulo: string; apoio?: string; children?: ReactNode; fim?: ReactNode;
}) {
    return (
        <View style={estilos.linha}>
            <View style={[estilos.data, {backgroundColor: areas[area].cor}]}>
                <Text style={estilos.dia}>{dia(data)}</Text>
                <Text style={estilos.mes}>{mesCurto(data)}</Text>
            </View>
            <View style={{flex: 1}}>
                <Texto tipo="forte">{titulo}</Texto>
                {!!apoio && <Texto tipo="apoio">{apoio}</Texto>}
                {children}
            </View>
            {fim}
        </View>
    );
}

export const quandoSera = ({data, hora}: Compromisso) => `${diaDaSemana(data)}, às ${horaCurta(hora)}`;

function Formulario({processoId, compromisso, cor, aoFechar}: {processoId: number; compromisso?: Compromisso; cor: string; aoFechar: (mudou: boolean) => void}) {
    const [titulo, setTitulo] = useState(compromisso?.titulo ?? TIPOS[0].nome);
    const [tipo, setTipo] = useState(compromisso?.tipo ?? TIPOS[0].id);
    const [data, setData] = useState(compromisso ? paraCampo(compromisso.data) : "");
    const [hora, setHora] = useState(compromisso?.hora ?? "");
    const [orientacao, setOrientacao] = useState(compromisso?.orientacao ?? "");
    const [erros, setErros] = useState<{titulo?: string; data?: string; hora?: string}>({});
    const [aviso, setAviso] = useState("");
    const [ocupado, setOcupado] = useState(false);
    const [desmarcando, setDesmarcando] = useState(false);

    const fazer = async (acao: () => Promise<void>) => {
        setAviso("");
        setOcupado(true);
        try {
            await acao();
            aoFechar(true);
        } catch (e) {
            setAviso(mensagemDeErro(e));
            setOcupado(false);
        }
    };

    const salvar = () => {
        const novos: typeof erros = {};
        const lida = lerCampo(data);
        const horario = lerHora(hora);
        if (titulo.trim().length < 3) novos.titulo = "Diga o que é. Exemplo: Audiência.";
        if (!lida) novos.data = "Use o formato dia/mês/ano.";
        if (!horario) novos.hora = "Use o formato 14:30.";
        if (lida && horario && !futuro({data: lida, hora: horario})) novos.data = "Esse dia e horário já passaram.";
        setErros(novos);
        if (Object.keys(novos).length > 0 || !lida || !horario) return;
        const dados = {titulo: titulo.trim(), tipo, data: lida, hora: horario, orientacao: orientacao.trim()};
        void fazer(() => (compromisso ? mudarCompromisso(compromisso.id, dados) : criarCompromisso(processoId, dados)));
    };

    if (desmarcando && compromisso) {
        return (
            <View style={estilos.formulario}>
                <Texto tipo="forte">Desmarcar {compromisso.titulo}?</Texto>
                <Texto>O cliente deixa de ver na hora. Ele não recebe aviso.</Texto>
                <Erro>{aviso}</Erro>
                <View style={estilos.botoes}>
                    <Botao compacto titulo="Manter" variante="contorno" cor={cor} style={{flex: 1}} disabled={ocupado} onPress={() => setDesmarcando(false)}/>
                    <Botao compacto titulo="Sim, desmarcar" cor={cores.erro} style={{flex: 1}} disabled={ocupado} onPress={() => void fazer(() => apagarCompromisso(compromisso.id))}/>
                </View>
            </View>
        );
    }
    return (
        <View style={estilos.formulario}>
            <View style={estilos.sugestoes}>
                {TIPOS.map(({id, nome}) => (
                    <Sugestao key={id} nome={nome} marcada={tipo === id && (id !== "outro" || titulo === nome)} cor={cor} onPress={() => {
                        setTipo(id);
                        setTitulo(nome);
                    }}/>
                ))}
            </View>
            <Campo rotulo="O que é" maxLength={255} value={titulo} onChangeText={setTitulo} erro={erros.titulo}/>
            <Par lado>
                <Campo rotulo="Dia" placeholder="DD/MM/AAAA" keyboardType="numbers-and-punctuation" value={data} onChangeText={setData} erro={erros.data}/>
                <Campo rotulo="Hora" placeholder="14:30" keyboardType="numbers-and-punctuation" value={hora} onChangeText={setHora} erro={erros.hora}/>
            </Par>
            <Campo rotulo="Orientação para o cliente (opcional)" placeholder="Onde é, o que levar, a que horas chegar" multiline maxLength={500} value={orientacao} onChangeText={setOrientacao}/>
            <Erro>{aviso}</Erro>
            <View style={estilos.botoes}>
                <Botao compacto titulo="Cancelar" variante="contorno" cor={cor} style={{flex: 1}} disabled={ocupado} onPress={() => aoFechar(false)}/>
                <Botao compacto titulo={ocupado ? "Salvando…" : "Salvar data"} cor={cor} style={{flex: 1}} disabled={ocupado} onPress={salvar}/>
            </View>
            {compromisso && <Botao compacto titulo="Desmarcar" variante="contorno" cor={cores.erro} disabled={ocupado} onPress={() => setDesmarcando(true)}/>}
        </View>
    );
}

/** As próximas datas do processo, na tela da equipe. Quem publica andamentos marca, muda e desmarca aqui mesmo. */
export function CompromissosDoProcesso({processoId, area, cor, podeMudar}: {processoId: number; area: AreaId; cor: string; podeMudar: boolean}) {
    const {dados, erro, recarregar} = useDados(useCallback(() => proximosDoProcesso(processoId), [processoId]));
    /** O que está aberto para mudar. 0: um novo. */
    const [aberto, setAberto] = useState<number | null>(null);
    const fechar = (mudou: boolean) => {
        setAberto(null);
        if (mudou) void recarregar();
    };
    return (
        <Secao titulo="Próximas datas" acao={podeMudar && aberto === null && <Botao compacto titulo="Marcar" icone="add" variante="contorno" cor={cor} onPress={() => setAberto(0)}/>}>
            <Erro>{erro}</Erro>
            {aberto === 0 && <Formulario processoId={processoId} cor={cor} aoFechar={fechar}/>}
            {dados?.map((c) => (aberto === c.id
                ? <Formulario key={c.id} processoId={processoId} compromisso={c} cor={cor} aoFechar={fechar}/>
                : (
                    <Pressable key={c.id} accessibilityRole={podeMudar ? "button" : undefined} accessibilityHint={podeMudar ? "Abre para editar" : undefined} disabled={!podeMudar} onPress={() => setAberto(c.id)}>
                        <LinhaCompromisso data={c.data} area={area} titulo={c.titulo} apoio={quandoSera(c)}>
                            {!!c.orientacao && <Texto style={{fontSize: 15}}>{c.orientacao}</Texto>}
                        </LinhaCompromisso>
                    </Pressable>
                )))}
            {dados?.length === 0 && aberto === null && <Texto>Nenhuma audiência ou reunião marcada.</Texto>}
        </Secao>
    );
}

const estilos = StyleSheet.create({
    barra: {height: 8, borderRadius: 4},
    etapa: {fontFamily: fontes.media, fontSize: 13, color: cores.tinta},
    linha: {flexDirection: "row", alignItems: "center", gap: 14, minHeight: 56},
    data: {width: 52, borderRadius: 12, paddingVertical: 6, alignItems: "center", alignSelf: "flex-start"},
    dia: {fontFamily: fontes.titulo, fontSize: 20, lineHeight: 24, color: cores.tinta},
    mes: {fontFamily: fontes.semi, fontSize: 13, lineHeight: 16, color: cores.tinta},
    formulario: {backgroundColor: cores.fundo, borderRadius: 14, padding: 14, gap: 12},
    sugestoes: {flexDirection: "row", flexWrap: "wrap", gap: 8},
    botoes: {flexDirection: "row", gap: 10},
});
