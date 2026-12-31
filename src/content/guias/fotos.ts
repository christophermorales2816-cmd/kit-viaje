import type { FotoDeComida } from "@/content/comidas/fotos";

import fotos from "./fotos.json";
import type { GuideImage } from "./types";

/**
 * Las fotos de los países, de Wikimedia Commons (spec, 8.6).
 *
 * Funcionan como las de los platos (src/content/comidas/fotos.ts): la guía
 * nombra el archivo, y herramientas/comidas/fotos.py trae la miniatura, el
 * autor y la licencia a fotos.json.
 */
const FOTOS = fotos as Record<string, FotoDeComida>;

/** La foto de una guía, o null si todavía no se eligió una. */
export function fotoDeLaGuia(image: GuideImage | null): FotoDeComida | null {
  return image ? (FOTOS[image.archivo] ?? null) : null;
}
