/**
 * Un aviso del panel de noticias (spec, 28.2): un cambio que publicó una
 * fuente oficial, con su fecha. No el estado de un país: si la fuente publica
 * otro cambio, es otro aviso.
 *
 * No guarda un título ni texto de la fuente. El título se arma al mostrarlo,
 * con estos datos y el diccionario del idioma de la página (./titulo.ts), y
 * el detalle está en el enlace.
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
    | { fuente: "fcdo" }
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
}
