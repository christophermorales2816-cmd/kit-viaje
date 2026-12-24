import type { TextosDelSitio } from "@/i18n/sitio";
import { NOMBRE_DEL_SITIO } from "@/lib/sitio/marca";

/**
 * Los enlaces del menú y del pie (spec, sección 19).
 *
 * Una sola lista para los dos y para el menú del teléfono: un enlace que se
 * agrega acá aparece en los tres. Solo van páginas que existen: hasta diciembre
 * de 2026, Blog, Contacto, Ingresar, Foros y lo legal se mostraban en gris con
 * "pronto", y siete enlaces muertos hacían ver el sitio a medio hacer. Cada uno
 * entra con su página.
 *
 * Los continentes y los temas de los imperdibles no están acá: salen del
 * contenido (src/content/guias/continentes.ts y src/content/portada.ts).
 *
 * Los nombres salen del diccionario del sitio (src/i18n/es/sitio.ts). Acá
 * quedan las rutas, que no dependen del idioma.
 */

export interface EnlaceDelSitio {
  /** Para las claves de React y los íconos. */
  id: string;
  nombre: string;
  href: string;
  /** Una línea, para el menú desplegable. */
  descripcion?: string;
}

/** Las rutas que el menú conoce. */
const RUTAS = {
  destinos: "/destinos",
  vuelos: "/vuelos",
  queComer: "/que-comer",
  nosotros: "/nosotros",
} as const;

export interface EnlacesDelSitio {
  /** Las herramientas del sitio, las dos que no son una guía. */
  herramientas: EnlaceDelSitio[];
  nosotros: EnlaceDelSitio;
  /** Las columnas del pie que no salen del contenido, en orden. */
  columnasDelPie: { titulo: string; items: EnlaceDelSitio[] }[];
}

/** Los enlaces con sus nombres en el idioma de `t`. */
export function enlacesDelSitio(t: TextosDelSitio): EnlacesDelSitio {
  const { enlaces, pie } = t;

  const herramientas: EnlaceDelSitio[] = [
    { id: "vuelos", href: RUTAS.vuelos, ...enlaces.vuelos },
    { id: "que-comer", href: RUTAS.queComer, ...enlaces.queComer },
  ];
  const nosotros: EnlaceDelSitio = {
    id: "nosotros",
    nombre: enlaces.nosotros,
    href: RUTAS.nosotros,
  };

  return {
    herramientas,
    nosotros,
    columnasDelPie: [
      {
        titulo: pie.herramientas,
        items: [
          ...herramientas,
          {
            id: "planificar",
            nombre: enlaces.planificar,
            href: RUTAS.destinos,
          },
        ],
      },
      { titulo: NOMBRE_DEL_SITIO, items: [nosotros] },
    ],
  };
}

export type SeccionDelSitio = "destinos" | "herramientas" | "nosotros";

/**
 * La ruta que ve el visitante, a partir de la que da `usePathname`.
 *
 * Son la misma salvo en la portada: cuando Vercel la rearma con cada carga de
 * avisos, le dice a Next que su ruta es `/index`, el nombre del archivo que
 * guarda. En el navegador es `/`. Todo lo que se dibuje según la ruta pasa por
 * acá, para que el HTML del servidor y el del navegador sean el mismo. En local
 * no se ve: ahí la portada se rearma como `/`.
 */
export function rutaVisible(pathname: string): string {
  return pathname === "/index" ? "/" : pathname;
}

/**
 * A qué parte del menú pertenece una página, para marcarla en la barra. Las
 * guías y los imperdibles son destinos: unas se abren desde ahí, y los otros
 * llevan a ellas.
 */
export function seccionActiva(pathname: string): SeccionDelSitio | null {
  if (
    estaEn(pathname, RUTAS.destinos) ||
    pathname.startsWith("/guia/") ||
    pathname.startsWith("/imperdibles/")
  ) {
    return "destinos";
  }

  if ([RUTAS.vuelos, RUTAS.queComer].some((href) => estaEn(pathname, href))) {
    return "herramientas";
  }

  if (estaEn(pathname, RUTAS.nosotros)) return "nosotros";

  return null;
}

/** Si `pathname` es `href` o una página adentro de `href`. */
export function estaEn(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
