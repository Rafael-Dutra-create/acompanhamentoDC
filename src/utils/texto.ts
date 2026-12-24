/** Sem acentos nem maiúsculas, para comparar e buscar. */
export const simples = (texto: string) => texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();

export const faltam = (n: number) => (n === 1 ? "Falta 1 documento" : `Faltam ${n} documentos`);
