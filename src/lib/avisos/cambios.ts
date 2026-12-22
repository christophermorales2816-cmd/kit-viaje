import type { Cambio, Tema } from "./tipos";

/**
 * Qué cambió en una recomendación del Reino Unido (spec, 28.8), a partir de
 * la línea con que el FCDO describe cada cambio:
 *
 *   "Updated information about the Mayon Volcano alert level ('Safety and
 *   security' page)" → actualiza, volcán.
 *
 * El texto no se guarda ni se traduce: de él salen dos datos, qué hizo el
 * FCDO y sobre qué temas, y el título los dice con el diccionario del idioma
 * de la página. Un tema afirma solo que el cambio lo nombra. El detalle —dónde,
 * cuándo, qué tan grave— está en el enlace.
 *
 * Las palabras salieron de los 3.214 cambios que el FCDO publicó entre enero
 * de 2025 y diciembre de 2026 para todos los países. Su API trae el historial
 * de cada uno (`details.change_history` de la página del país): si hay que
 * tocar esta tabla, conviene probarla contra eso y no contra un ejemplo.
 */

/** Las palabras de cada tema. Un cambio puede nombrar varios. */
const ASUNTOS: readonly (readonly [Tema, RegExp])[] = [
  ["terremoto", /\bearthquakes?\b/],
  ["tsunami", /\btsunamis?\b/],
  ["volcan", /\bvolcan(?:o|oes|os|ic)\b/],
  ["ciclon", /\b(?:hurricanes?|cyclones?|typhoons?|tropical storms?)\b/],
  ["inundaciones", /\b(?:floods?|flooding)\b/],
  ["incendios", /\b(?:wild|forest |bush)fires?\b/],
  [
    "clima",
    /\b(?:severe|extreme|adverse|bad|unpredictable) weather\b|\bheavy (?:rain|rainfall|snow|snowfall)\b|\bheat ?waves?\b|\b(?:el|la) ni(?:n|ñ|n\u0303)[oa]\b/,
  ],
  // "Strikes" solo es ambiguo: también son ataques militares.
  [
    "huelga",
    /\bstrike action\b|\bindustrial action\b|\b(?:general|national|nationwide|transport|rail|train|airport) strikes?\b/,
  ],
  ["protestas", /\b(?:protests?|demonstrations?|riots?|unrest)\b/],
  ["elecciones", /\b(?:elections?|referendum)\b/],
  [
    "emergencia",
    /\bstates? of (?:\w+ )?(?:emergency|exception)\b|\bmartial law\b/,
  ],
  ["toque-de-queda", /\bcurfews?\b/],
  ["terrorismo", /\b(?:terrorism|terrorists?|terror attacks?)\b/],
  ["explosion", /\bexplosions?\b/],
  [
    "conflicto",
    /\bhostilities\b|\barmed conflict\b|\bair ?strikes?\b|\bmilitary (?:strikes?|action|operations?)\b|\bmissiles?\b|\bceasefire\b/,
  ],
  ["tensiones", /\bregional (?:tensions?|escalation)\b/],
  [
    "delitos",
    /\b(?:crimes?|robbery|robberies|thefts?|muggings?|kidnap(?:s|ping|pings)?|scams?|drink spiking)\b/,
  ],
  [
    "enfermedades",
    /\b(?:outbreaks?|ebola|cholera|dengue|measles|yellow fever|marburg|mpox|polio|malaria|chikungunya|oropouche|zika|hantavirus|coronavirus|covid(?:-19)?|cases of illness)\b/,
  ],
  ["metanol", /\bmethanol\b/],
  ["drogas", /\b(?:illegal|recreational) drugs?\b|\bcannabis\b/],
  ["vapeadores", /\b(?:vapes?|vaping|e-cigarettes?)\b/],
  ["medicamentos", /\b(?:medicines?|medications?)\b/],
  [
    "vuelos",
    /\b(?:flights?|airspace|air traffic|air travel)\b|\bairport (?:closures?|disruptions?)\b/,
  ],
  ["fronteras", /\bborders?\b/],
  ["combustible", /\b(?:fuel|petrol|gasoline)\b/],
  [
    "electricidad",
    /\bpower (?:outages?|cuts?)\b|\bblackouts?\b|\belectricity\b/,
  ],
  [
    "agua",
    /\bwater (?:shortages?|supply|supplies)\b|\band water\b|\bdrought\b/,
  ],
];

/**
 * Las páginas de la recomendación, para cuando el cambio no nombra ninguno de
 * los temas de arriba: el FCDO casi siempre dice cuál tocó.
 */
const PAGINAS: readonly (readonly [Tema, RegExp])[] = [
  ["advertencias", /\bwarnings? (?:and|&) insurance\b/],
  ["entrada", /\bentry requirements?\b/],
  ["seguridad", /\bsafety (?:and|&) security\b/],
  ["zonas", /\bregional risks?\b/],
  ["salud", /'health'|\bhealth(?:'| page| section)/],
  ["ayuda", /\bgetting help\b/],
];

/** Más de tres temas ya no es un título, es una lista. */
export const TEMAS_POR_AVISO = 3;

/** Los temas de la tabla que nombra el texto, en el orden en que aparecen. */
function losQueNombra(
  texto: string,
  tabla: readonly (readonly [Tema, RegExp])[],
): Tema[] {
  return tabla
    .map(([tema, palabras]) => ({ tema, donde: texto.search(palabras) }))
    .filter(({ donde }) => donde >= 0)
    .sort((a, b) => a.donde - b.donde)
    .map(({ tema }) => tema);
}

/**
 * Qué hizo el FCDO. "Consejo" es lo más importante: cambió a dónde desaconseja
 * viajar, para más o para menos. "Nueva" y "retira" solo si es lo único que
 * hizo; un cambio que suma una cosa y saca otra es una actualización.
 */
function queHizo(texto: string): Cambio {
  if (/\b(?:now|no longer) advis(?:es?|ing)\b/.test(texto)) return "consejo";

  const suma = /\b(?:new|addition|added|additional)\b/.test(texto);
  const saca = /\b(?:removal|removed|removing|deletion)\b/.test(texto);
  const cambia = /\b(?:updat\w*|amend\w*|clarif\w*|edits?|revis\w*)\b/.test(
    texto,
  );

  if (saca && !suma && !cambia) return "retira";
  if (suma && !saca && !cambia) return "nueva";
  return "actualiza";
}

export function queCambio(descripcion: string): {
  cambio: Cambio;
  temas: Tema[];
} {
  const texto = descripcion
    .toLowerCase()
    // El FCDO mezcla comillas rectas y tipográficas de una línea a otra.
    .replace(/[‘’“”"]/g, "'")
    .replace(/\s+/g, " ");

  const asuntos = losQueNombra(texto, ASUNTOS);

  return {
    cambio: queHizo(texto),
    temas: (asuntos.length > 0 ? asuntos : losQueNombra(texto, PAGINAS)).slice(
      0,
      TEMAS_POR_AVISO,
    ),
  };
}
