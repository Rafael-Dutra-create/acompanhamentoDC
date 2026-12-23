/** Cores, fontes e marcas do aplicativo. O guia visual do design é a referência. */

export const cores = {
    tinta: "#1C1720",
    cinza: "#655D6B",
    linha: "#DEDAE1",
    bordaCampo: "#8D8493",
    fundo: "#F3F2F4",
    neutro: "#E4E1E7",
    branco: "#FFFFFF",
    sucesso: "#1E6B43",
    erro: "#B3261E",
} as const;

export const fontes = {
    titulo: "FamiljenGrotesk_700Bold",
    normal: "HankenGrotesk_400Regular",
    media: "HankenGrotesk_500Medium",
    semi: "HankenGrotesk_600SemiBold",
    forte: "HankenGrotesk_700Bold",
    serifa: "Lora_600SemiBold",
} as const;

/** A cor da pasta indica a área do processo. É igual para todos os escritórios. */
export const areas = {
    civel: {nome: "Cível", cor: "#BFD5EE"},
    trabalhista: {nome: "Trabalhista", cor: "#F4CB74"},
    familia: {nome: "Família", cor: "#BCDDC6"},
    criminal: {nome: "Criminal", cor: "#F0A99A"},
    empresarial: {nome: "Empresarial", cor: "#CFC0EA"},
    tributario: {nome: "Tributário", cor: "#8ED0CE"},
    bancario: {nome: "Bancário", cor: "#D6C7AF"},
    outra: {nome: "Outra área", cor: "#D9D5DD"},
} as const;

export type AreaId = keyof typeof areas;

/** Cada escritório escolhe uma destas cores. Todas aceitam texto branco. */
export const marcas = {
    rubi: {nome: "Rubi", cor: "#8E1538", suave: "#F7DFE5"},
    marinho: {nome: "Marinho", cor: "#0F2438", suave: "#DCE6F0"},
    azul: {nome: "Azul", cor: "#1D4F91", suave: "#DBE6F5"},
    petroleo: {nome: "Petróleo", cor: "#0F5560", suave: "#D6EAEC"},
    verde: {nome: "Verde", cor: "#1F5B3A", suave: "#DAEBE0"},
    roxo: {nome: "Roxo", cor: "#4E2F73", suave: "#E7DFF1"},
    terracota: {nome: "Terracota", cor: "#8F3F1D", suave: "#F5E1D8"},
    grafite: {nome: "Grafite", cor: "#3A353F", suave: "#E4E1E7"},
} as const;

export type MarcaId = keyof typeof marcas;
export type Marca = (typeof marcas)[MarcaId];

/** Marca do próprio Acompanhamento DC, usada antes do login. */
export const marcaPadrao: Marca = marcas.rubi;
