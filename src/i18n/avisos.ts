import type { PorIdioma } from "./idiomas";
import es from "./es/avisos";

export type TextosDeLosAvisos = typeof es;

export const TEXTOS_DE_LOS_AVISOS: PorIdioma<TextosDeLosAvisos> = { es };
