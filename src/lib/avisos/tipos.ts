/**
 * Un aviso del panel de noticias (spec, 28.2): un cambio que publicó una
 * fuente oficial, con su fecha. No el estado de un país: si la fuente publica
 * otro cambio, es otro aviso.
 *
 * No guarda un título ni el texto original de la fuente. El título se arma al
 * mostrarlo, con estos datos y el diccionario del idioma de la página
 * (./titulo.ts), y el detalle está en el enlace. Lo único que es texto es el
 * resumen de los del Reino Unido (./resumenes.ts).
 */

export const FUENTES = ["fcdo", "eeuu", "gdacs"] as const;

/**
 * - `fcdo`: la cancillería del Reino Unido (Foreign, Commonwealth &
 *   Development Office).
 * - `eeuu`: el Departamento de Estado de Estados Unidos.
 * - `gdacs`: el sistema de alertas de desastres de la ONU y la Comisión
 *   Europea (Global Disaster Alert and Coordination System).
 */
export type Fuente = (typeof FUENTES)[number];

/**
 * Los tipos de evento de GDACS, con sus códigos: terremoto, ciclón tropical,
 * inundación, volcán, incendio forestal, sequía y tsunami.
 */
export const EVENTOS = ["EQ", "TC", "FL", "VO", "WF", "DR", "TS"] as const;

export type Evento = (typeof EVENTOS)[number];

/** Solo naranja y roja: la verde de GDACS queda afuera (spec, 28.1). */
export type Alerta = "naranja" | "roja";

/** Los cuatro niveles de las recomendaciones de Estados Unidos. */
export type Nivel = 1 | 2 | 3 | 4;

/**
 * Qué hizo el Reino Unido en un cambio (./cambios.ts): cambió a dónde
 * desaconseja viajar, sumó información, sacó información, o la actualizó.
 */
export const CAMBIOS = ["consejo", "nueva", "retira", "actualiza"] as const;

export type Cambio = (typeof CAMBIOS)[number];

/**
 * Sobre qué es un cambio del Reino Unido (./cambios.ts). Los últimos seis son
 * las páginas de su recomendación, para cuando el cambio no nombra un asunto
 * más concreto.
 */
export const TEMAS = [
  "terremoto",
  "tsunami",
  "volcan",
  "ciclon",
  "inundaciones",
  "incendios",
  "clima",
  "huelga",
  "protestas",
  "elecciones",
  "emergencia",
  "toque-de-queda",
  "terrorismo",
  "explosion",
  "conflicto",
  "tensiones",
  "delitos",
  "enfermedades",
  "metanol",
  "drogas",
  "vapeadores",
  "medicamentos",
  "vuelos",
  "fronteras",
  "combustible",
  "electricidad",
  "agua",
  "advertencias",
  "entrada",
  "seguridad",
  "zonas",
  "salud",
  "ayuda",
] as const;

export type Tema = (typeof TEMAS)[number];

interface DatosComunes {
  id: string;
  /** El slug de la guía del país. */
  pais: string;
  /** Cuándo lo publicó la fuente, en ISO 8601 y UTC. */
  publicado: string;
  /** El texto original. */
  enlace: string;
  /** Si la fuente lo sigue considerando vigente. */
  vigente: boolean;
}

export type Aviso = DatosComunes &
  (
    | {
        fuente: "fcdo";
        cambio: Cambio;
        temas: Tema[];
        /**
         * Qué cambió, en español (./resumenes.ts). Falta en lo que se acaba de
         * leer de la fuente, y en la base hasta que se traduce.
         */
        resumen?: string;
      }
    | { fuente: "eeuu"; nivel: Nivel }
    | { fuente: "gdacs"; evento: Evento; alerta: Alerta }
  );

/** Lo que salió de leer una fuente. */
export interface Lectura {
  avisos: Aviso[];
  /**
   * Las guías que la fuente debería cubrir (./paises.ts) y para las que no
   * trajo nada. Casi siempre es que la fuente cambió un nombre: la carga lo
   * dice para que alguien corrija la tabla. No aplica a GDACS, que solo trae
   * los países donde pasó algo.
   */
  sinDatos: string[];
  /**
   * La línea en inglés con que la fuente describe cada aviso, por id. No se
   * guarda: es lo que se traduce (./resumenes.ts). Solo la trae el FCDO.
   */
  originales?: ReadonlyMap<string, string>;
}
