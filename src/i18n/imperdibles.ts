import type { PorIdioma } from "./idiomas";
import es from "./es/imperdibles";

export type TextosDeImperdibles = typeof es;

export const TEXTOS_DE_IMPERDIBLES: PorIdioma<TextosDeImperdibles> = { es };
