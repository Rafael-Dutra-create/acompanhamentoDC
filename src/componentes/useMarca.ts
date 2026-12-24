import * as DocumentPicker from "expo-document-picker";
import {useFocusEffect} from "expo-router";
import {useCallback, useState} from "react";
import {useEquipe} from "@/src/contexto/Equipe";
import {useSessao} from "@/src/contexto/Sessao";
import {mensagemDeErro} from "@/src/servicos/api";
import type {ArquivoLocal} from "@/src/servicos/arquivos";
import {MAX_LOGO, mudarEscritorio, mudarLogo} from "@/src/servicos/equipe";
import type {MarcaId} from "@/src/tema";

/** Logo e cor em teste. O que não for salvo se perde ao sair da tela. */
export function useMarca() {
    const {atualizar} = useSessao();
    const {escritorio, mostrarPrevia} = useEquipe();
    const [novaCor, escolherCor] = useState<MarcaId>();
    /** undefined: não mexeu; null: tirou. */
    const [novoLogo, setNovoLogo] = useState<ArquivoLocal | null>();
    const [ocupado, setOcupado] = useState(false);
    const [erro, setErro] = useState("");
    const marca = novaCor ?? escritorio.marca;
    const logo = novoLogo === undefined ? escritorio.logo : novoLogo?.uri ?? null;

    const desfazer = useCallback(() => {
        escolherCor(undefined);
        setNovoLogo(undefined);
        setErro("");
    }, []);

    // O menu lateral acompanha a escolha e volta ao que está salvo quando a pessoa sai daqui.
    useFocusEffect(useCallback(() => {
        mostrarPrevia({marca, logo});
        return () => mostrarPrevia(null);
    }, [marca, logo, mostrarPrevia]));
    useFocusEffect(useCallback(() => desfazer, [desfazer]));

    const escolherLogo = async () => {
        setErro("");
        try {
            const escolha = await DocumentPicker.getDocumentAsync({type: "image/png", copyToCacheDirectory: true});
            if (escolha.canceled) return;
            const [a] = escolha.assets;
            // O navegador deixa escolher outros tipos.
            if (a.mimeType && a.mimeType !== "image/png") return setErro("O logo precisa ser um arquivo PNG.");
            if ((a.size ?? 0) > MAX_LOGO) return setErro("O arquivo passa de 2 MB. Envie um menor.");
            setNovoLogo({uri: a.uri, nome: a.name, mime: "image/png", file: a.file});
        } catch {
            setErro("Não conseguimos abrir o arquivo. Tente de novo.");
        }
    };

    const tirarLogo = () => {
        setErro("");
        setNovoLogo(escritorio.logo ? null : undefined);
    };

    /** Diz se deu certo. */
    const salvar = async () => {
        setErro("");
        setOcupado(true);
        try {
            if (novoLogo !== undefined) await mudarLogo(escritorio.id, novoLogo);
            if (marca !== escritorio.marca) await mudarEscritorio(escritorio.id, {marca});
            await atualizar();
            desfazer();
            return true;
        } catch (e) {
            setErro(mensagemDeErro(e));
            return false;
        } finally {
            setOcupado(false);
        }
    };

    return {marca, logo, ocupado, erro, mudou: novoLogo !== undefined || marca !== escritorio.marca, escolherCor, escolherLogo, tirarLogo, salvar};
}
