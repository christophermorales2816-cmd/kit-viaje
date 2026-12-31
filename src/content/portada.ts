import {
  Amphora,
  Castle,
  Compass,
  Dome,
  Drama,
  Landmark,
  MountainSnow,
  Pyramid,
  TreePalm,
  type LucideIcon,
} from "lucide-react";
import type { StaticImageData } from "next/image";

import type { ContinenteId } from "@/content/guias/continentes";

/**
 * Las tarjetas de las secciones de la portada, debajo del hero (spec, 19.6):
 * el ícono y la foto de cada una. El título y la descripción están en el
 * diccionario de la portada (src/i18n/es/portada.ts), con el mismo id, y lo que
 * hay detrás de cada tema, en ./imperdibles.ts.
 *
 * LAS FOTOS
 *
 * Las elige el dueño del sitio. Mientras no haya, cada tarjeta se ve con un
 * degradé de su tono y su ícono, que es un diseño terminado y no un hueco.
 * Para poner una:
 *
 *   1. Guárdala en src/assets/portada/, en JPG, de unos 1600 px de ancho y
 *      sin metadatos (las fotos de un teléfono traen la ubicación).
 *   2. Impórtala aquí arriba: `import castillos from "@/assets/portada/castillos.jpg";`
 *   3. En su tarjeta, cambia `imagen: null` por `imagen: castillos`.
 *
 * Next genera los tamaños y el borroso mientras carga. La foto va debajo del
 * texto con un velo oscuro, así que cualquier foto se lee.
 *
 * LO QUE TODAVÍA NO EXISTE
 *
 * No va. Hasta diciembre de 2026 se mostraba con el cartel "Próximamente", y
 * cuatro de las siete secciones de la portada eran promesas. Una sección entra
 * cuando funciona.
 */

/** Los degradés de las tarjetas sin foto. Las clases, en el componente. */
export type Tono =
  | "ambar"
  | "arena"
  | "violeta"
  | "pizarra"
  | "rosa"
  | "fucsia"
  | "esmeralda"
  | "cielo"
  | "verde"
  | "mar"
  | "naranja";

/** Los temas de los imperdibles. El id es también su dirección. */
export type IdDeTema =
  | "edificios-historicos"
  | "sitios-arqueologicos"
  | "espacios-sagrados"
  | "castillos"
  | "museos"
  | "arte-y-espectaculos"
  | "paisajes"
  | "que-hacer"
  | "vacaciones";

export interface TarjetaDeLaPortada {
  id: IdDeTema;
  icono: LucideIcon;
  tono: Tono;
  imagen: StaticImageData | null;
}

// IMPERDIBLES

export const IMPERDIBLES_DE_CULTURA: TarjetaDeLaPortada[] = [
  {
    id: "edificios-historicos",
    icono: Landmark,
    tono: "ambar",
    imagen: null,
  },
  {
    id: "sitios-arqueologicos",
    icono: Pyramid,
    tono: "arena",
    imagen: null,
  },
  { id: "espacios-sagrados", icono: Dome, tono: "violeta", imagen: null },
  { id: "castillos", icono: Castle, tono: "pizarra", imagen: null },
  { id: "museos", icono: Amphora, tono: "rosa", imagen: null },
  { id: "arte-y-espectaculos", icono: Drama, tono: "fucsia", imagen: null },
];

export const IMPERDIBLES_DE_NATURALEZA: TarjetaDeLaPortada[] = [
  { id: "paisajes", icono: MountainSnow, tono: "cielo", imagen: null },
  { id: "que-hacer", icono: Compass, tono: "verde", imagen: null },
  { id: "vacaciones", icono: TreePalm, tono: "mar", imagen: null },
];

/** Los nueve temas, en el orden en que se muestran. */
export const TEMAS_DE_IMPERDIBLES: TarjetaDeLaPortada[] = [
  ...IMPERDIBLES_DE_CULTURA,
  ...IMPERDIBLES_DE_NATURALEZA,
];

/** La página de un tema. */
export function rutaDelTema(id: IdDeTema): `/imperdibles/${IdDeTema}` {
  return `/imperdibles/${id}`;
}

// POR CONTINENTE

/** La foto de cada continente, para la sección "Por continente". */
export const FOTOS_DE_CONTINENTES: Record<
  ContinenteId,
  { imagen: StaticImageData | null; tono: Tono }
> = {
  america: { imagen: null, tono: "esmeralda" },
  europa: { imagen: null, tono: "violeta" },
  africa: { imagen: null, tono: "ambar" },
  asia: { imagen: null, tono: "rosa" },
  oceania: { imagen: null, tono: "mar" },
};
