/**
 * Contenido editorial de las guías de destino (spec, sección 8.2).
 *
 * Vive en el repo y no en Postgres a propósito. La razón de más peso es la
 * fecha de `factsUpdatedAt`: es lo único que hace defendible el tablero
 * informativo, y en la base nadie impide editar el texto sin moverla. Acá,
 * cambiar el texto sin tocar la fecha es un diff visible en un PR y lo caza
 * un test (`argentina.test.ts`).
 */

/** Un número del hero. `value` es texto, no número: "UTC−3", "90 días". */
export interface GuideHighlight {
  value: string;
  label: string;
  note: string;
}

/** Una entrada del tablero "todo lo que hay que saber antes de reservar". */
export interface GuideFact {
  id: string;
  title: string;
  /** Párrafos. Texto plano, sin markdown ni HTML: no hay renderer y no hace falta. */
  body: string[];
}

/** Una dimensión puntuada. 0-10, un decimal como máximo. */
export interface GuideScore {
  dimension: string;
  score: number;
  rationale: string;
}

/**
 * Una foto de Wikimedia Commons (spec, 8.6).
 *
 * Solo el archivo y qué se ve: el autor, la licencia y las miniaturas salen de
 * la API de Commons y quedan en ./fotos.json. Escritos a mano, se copian mal.
 */
export interface GuideImage {
  /** El nombre del archivo en Commons, sin "File:". */
  archivo: string;
  /** Qué se ve, en castellano, para quien no ve la foto. */
  alt: string;
}

/**
 * Un destino dentro del país (spec, sección 8.8).
 *
 * Alimenta dos bloques a la vez: el mosaico "Adónde ir" y el mapa. Que salgan
 * de la misma lista no es una economía de código, es lo que evita que el mapa
 * marque un lugar que el mosaico no menciona.
 */
export interface GuidePlace {
  id: string;
  name: string;
  /** Agrupa el filtro del mosaico. Ej: "Patagonia". */
  region: string;
  /** Etiqueta corta de la tarjeta. Ej: "Glaciares". */
  tag: string;
  blurb: string;
  /** [latitud, longitud] en grados decimales. */
  coords: [number, number];
  /** Tarjeta grande en el mosaico. Como mucho una por guía. */
  featured?: boolean;
  /** null hasta que haya foto con licencia y atribución (spec, 8.6). */
  image: GuideImage | null;
}

/** Un consejo de empaque: qué hacer, y por qué. */
export interface GuideTip {
  title: string;
  body: string;
}

/**
 * Un aviso destacado arriba de una sección de checklist.
 *
 * `tone` es "warn" solo cuando ignorarlo tiene consecuencias reales —agua no
 * potable, un enchufe que no entra—, no para dar énfasis. Si todo grita, nada
 * grita.
 */
export interface GuideNotice {
  tone: "info" | "warn";
  title: string;
  body: string;
}

/**
 * Una sección plegable de la checklist (electrónica, aseo, salud, chicos).
 *
 * Va en <details>, que es plegable sin una línea de JavaScript. Con eso la
 * página sigue siendo un Server Component entero, el buscador indexa el
 * contenido plegado y Ctrl+F lo encuentra en los navegadores que ya abren
 * <details> al buscar.
 */
export interface GuideChecklistSection {
  id: string;
  title: string;
  /** `null` cuando la sección no necesita advertencia. */
  notice: GuideNotice | null;
  /** Etiqueta del resumen plegado. */
  summary: string;
  items: string[];
}

/**
 * Una fila de "no lo lleves" (spec, sección 9.6).
 *
 * Las tres columnas son obligatorias a propósito: decirle a alguien que deje
 * algo sin decirle con qué reemplazarlo es un consejo a medias.
 */
export interface GuideAvoidRow {
  leave: string;
  why: string;
  instead: string;
}

export interface GuideFaq {
  question: string;
  answer: string;
}

/**
 * Contenido de la página "Condiciones actuales" (spec, sección 9).
 *
 * Es lo editorial de esa página; los números salen de climate_profiles. La
 * separación importa: el clima cambia con la base, el consejo cambia con un PR.
 */
export interface GuidePreparation {
  /** La respuesta corta, arriba de todo, antes de cualquier gráfico. */
  quickAnswer: string;
  /** Tres o cuatro cosas que cambian cómo se arma la valija. */
  keyPoints: string[];
  /**
   * Consejo por bucket de clima, indexado por el id de climate_thresholds.
   * Es Record<string, string> y no una unión cerrada por lo mismo que
   * ClimateBucketId es string: los buckets se agregan desde Studio.
   */
  adviceByBucket: Record<string, string>;
  plug: { types: string; voltage: string; note: string };
  /** Consejos de empaque, en dos columnas: qué sí y qué no (9.6). */
  tips: { dos: GuideTip[]; donts: GuideTip[] };
  /** Secciones plegables de la checklist (9.6). */
  checklists: GuideChecklistSection[];
  /** Lo que ocupa lugar y no vale la pena (9.6). */
  avoid: GuideAvoidRow[];
  faq: GuideFaq[];
}

/**
 * Las zonas en que se agrupa la lista de países de la portada.
 *
 * Una unión cerrada y no un string: con decenas de países, un "Centro América"
 * tipeado distinto abriría un grupo nuevo con un solo país adentro, y eso no
 * lo caza nadie hasta verlo.
 *
 * Las de Europa, África y Asia siguen la división de la ONU (M49), que es
 * discutible en los bordes pero es una sola y está escrita en algún lado.
 * Inventar una propia obligaría a defenderla país por país. Dos excepciones, ya
 * decididas: Turquía y Chipre, que la ONU pone en Asia Occidental, están en
 * Europa del Sur —Chipre es Unión Europea y Turquía se viaja como parte de
 * Europa; sus guías lo explican—. El Cáucaso (Georgia, Armenia, Azerbaiyán) sí
 * queda en Asia Occidental, como dice la ONU, y Egipto en África del Norte,
 * con el Sinaí incluido. Zimbabue y Zambia, que se viajan junto con Botsuana y
 * Namibia, quedan en África Oriental, también como dice la ONU.
 *
 * Norteamérica es la "América septentrional" de la ONU: Estados Unidos y
 * Canadá, y más adelante Groenlandia y Bermudas. México queda en su zona de
 * siempre, con Centroamérica, que es como se viaja (spec, 22).
 */
export type GuideSubregion =
  | "Sudamérica"
  | "México y Centroamérica"
  | "Caribe"
  | "Norteamérica"
  | "Europa del Sur"
  | "Europa Occidental"
  | "Europa del Norte"
  | "Europa del Este"
  | "África del Norte"
  | "África Occidental"
  | "África Central"
  | "África Oriental"
  | "África Austral"
  | "Asia Occidental"
  | "Asia Central"
  | "Asia del Sur"
  | "Sudeste Asiático"
  | "Asia Oriental"
  | "Australia y Nueva Zelanda"
  | "Melanesia"
  | "Micronesia"
  | "Polinesia";

export interface DestinationGuide {
  slug: string;
  country: string;
  /** Zona de la lista de la portada. */
  subregion: GuideSubregion;
  subhead: string;
  /**
   * Foto del país: la cabecera de su guía y su tarjeta en /destinos (spec,
   * 8.6). null hasta que alguien elija una: la página abre con su título y
   * nada más, que es preferible a una automática que resulte ser un mapa.
   */
  image: GuideImage | null;
  /** Exactamente 4 (spec, 8.3). Lo verifica el test, no el tipo. */
  highlights: GuideHighlight[];
  facts: GuideFact[];
  /** ISO date (YYYY-MM-DD) de la última revisión de `facts`. */
  factsUpdatedAt: string;
  scores: GuideScore[];
  shines: string[];
  costs: string[];
  /** Alcance real de los cálculos del planner, dicho en la página. */
  dataScopeNote: string;
  /** Destinos del país: alimentan el mosaico y el mapa (8.8). */
  places: GuidePlace[];
  /** Contenido de la página "Condiciones actuales" (9). */
  preparation: GuidePreparation;
}

/** Ventana de revisión del tablero informativo (spec, 8.9, criterio 12). */
export const GUIDE_FACTS_MAX_AGE_DAYS = 180;
