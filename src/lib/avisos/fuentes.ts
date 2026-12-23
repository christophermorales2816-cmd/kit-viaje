import { queCambio } from "./cambios";
import { CODIGOS_DE_LOS_PAISES } from "./paises";
import {
  type Alerta,
  type Aviso,
  EVENTOS,
  type Evento,
  type Lectura,
  type Nivel,
} from "./tipos";

/**
 * Los avisos de cada fuente, a partir de lo que devuelve su API (spec, 28.2).
 * Funciones puras: bajar los datos es cosa de herramientas/avisos/cargar.ts.
 *
 * Qué publica cada fuente y cómo marca que un aviso dejó de estar vigente se
 * verificó en diciembre de 2026 contra las APIs (spec, 28.6):
 *
 * - FCDO: el índice del Content API de GOV.UK trae una entrada por país con
 *   la fecha de su último cambio (`public_updated_at`, que solo se mueve con
 *   los cambios importantes, no con una coma corregida). El cambio vigente es
 *   el último: cuando publica otro, el anterior deja de estarlo. Trae también
 *   una línea que lo describe, de la que salen qué hizo y sobre qué temas
 *   (./cambios.ts). Licencia: Open Government Licence v3.0, que pide citar la
 *   fuente.
 * - Estados Unidos: la API del Departamento de Estado trae una recomendación
 *   por país, con su nivel y su fecha. Igual que el FCDO, la vigente es la
 *   última. Es dominio público: es una obra del gobierno federal.
 * - GDACS: su API trae los eventos con su nivel de alerta y `iscurrent`, que
 *   dice si el evento sigue en curso: ese es el vigente. No publica una
 *   licencia; sus términos dicen que sus alertas son estimaciones automáticas
 *   que hay que confirmar con las autoridades locales, y el panel lo dice.
 *
 * De ninguna se guarda el texto original: solo los datos con que se arma el
 * título, la fecha y el enlace. La línea del FCDO sale en `originales`, para
 * que la carga la traduzca (./resumenes.ts).
 */

export const URL_DEL_FCDO =
  "https://www.gov.uk/api/content/foreign-travel-advice";

export const URL_DE_EEUU = "https://cadataapi.state.gov/api/TravelAdvisories";

/** Cuánto vive un aviso en la base: se borra a los 90 días (spec, 28.2). */
export const DIAS_DE_VIDA = 90;

const DIA = 24 * 60 * 60 * 1000;

/** El primer momento que entra en la ventana de DIAS_DE_VIDA. */
export function inicioDeLaVentana(ahora: Date): Date {
  return new Date(ahora.getTime() - DIAS_DE_VIDA * DIA);
}

/**
 * Los eventos naranjas y rojos de los últimos DIAS_DE_VIDA. GDACS filtra por
 * nivel; la fecha la vuelve a mirar avisosDeGdacs, porque el filtro de GDACS
 * deja pasar eventos largos que empezaron antes (una sequía de 2022).
 */
export function urlDeGdacs(ahora: Date, pagina = 1): string {
  const dia = (fecha: Date) => fecha.toISOString().slice(0, 10);
  const url = new URL(
    "https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH",
  );
  url.searchParams.set("alertlevel", "Orange;Red");
  url.searchParams.set("fromDate", dia(inicioDeLaVentana(ahora)));
  url.searchParams.set("toDate", dia(ahora));
  url.searchParams.set("pageNumber", String(pagina));
  return url.toString();
}

/** GDACS devuelve los eventos de a 100: si una página trae 100, hay que pedir la siguiente. */
export const EVENTOS_POR_PAGINA = 100;

/**
 * Por debajo de esto, la respuesta de una cancillería se toma como rota: las
 * dos cubren a más de 200 países, y un índice con menos de 100 no es un
 * índice, es un error en el camino. Si se cargara, todos los avisos vigentes
 * pasarían a no vigentes de golpe.
 */
export const MINIMO_DE_PAISES = 100;

/** Código de la fuente → slug de la guía, para cada tipo de código. */
function indice(tipo: "iso3" | "fcdo"): Map<string, string> {
  const mapa = new Map<string, string>();
  for (const [slug, codigos] of Object.entries(CODIGOS_DE_LOS_PAISES)) {
    for (const codigo of codigos[tipo]) mapa.set(codigo, slug);
  }
  return mapa;
}

const POR_ISO3 = indice("iso3");
const POR_FCDO = indice("fcdo");

/**
 * Las guías con códigos de ese tipo para las que la fuente no trajo ninguno.
 * Ninguno y no alguno: Israel y Palestina tiene cuatro códigos y ninguna
 * fuente usa los cuatro.
 */
function faltantes(tipo: "iso3" | "fcdo", vistos: Set<string>): string[] {
  return Object.entries(CODIGOS_DE_LOS_PAISES)
    .filter(
      ([, codigos]) =>
        codigos[tipo].length > 0 &&
        codigos[tipo].every((codigo) => !vistos.has(codigo)),
    )
    .map(([slug]) => slug);
}

/** Una fecha de la fuente en ISO y UTC, o null si no es una fecha. */
function fecha(valor: unknown): string | null {
  if (typeof valor !== "string" || valor === "") return null;
  const date = new Date(valor);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function registro(valor: unknown): Record<string, unknown> | null {
  return typeof valor === "object" && valor !== null && !Array.isArray(valor)
    ? (valor as Record<string, unknown>)
    : null;
}

function texto(valor: unknown): string | null {
  return typeof valor === "string" && valor !== "" ? valor : null;
}

/** El índice de recomendaciones del Reino Unido. */
export function avisosDelFcdo(json: unknown): Lectura {
  const hijos = registro(registro(json)?.links)?.children;

  if (!Array.isArray(hijos) || hijos.length < MINIMO_DE_PAISES) {
    throw new Error(
      `El índice del FCDO trajo ${Array.isArray(hijos) ? hijos.length : "algo que no es una lista de"} países. Parece roto: no se toca lo que había.`,
    );
  }

  const avisos: Aviso[] = [];
  const originales = new Map<string, string>();
  const vistos = new Set<string>();

  for (const hijo of hijos) {
    const entrada = registro(hijo);
    const detalles = registro(entrada?.details);
    const slug = texto(registro(detalles?.country)?.slug);
    const publicado = fecha(entrada?.public_updated_at);
    const enlace = texto(entrada?.web_url);

    if (!slug) continue;
    vistos.add(slug);

    const pais = POR_FCDO.get(slug);
    if (!pais || !publicado || !enlace?.startsWith("https://")) continue;

    const id = `fcdo:${slug}:${publicado}`;
    // Vienen con saltos de línea y espacios de más, al final y en el medio.
    const descripcion = (texto(detalles?.change_description) ?? "")
      .replace(/\s+/g, " ")
      .trim();
    if (descripcion !== "") originales.set(id, descripcion);

    avisos.push({
      id,
      fuente: "fcdo",
      pais,
      publicado,
      enlace,
      vigente: true,
      ...queCambio(descripcion),
    });
  }

  return { avisos, sinDatos: faltantes("fcdo", vistos), originales };
}

/**
 * Las recomendaciones de Estados Unidos. El país sale de la dirección
 * (`destination.per.html`), que lleva el ISO alfa-3; el campo `Category`
 * trae otro código (FIPS 10-4), que no se usa. Las pocas entradas que tienen
 * una dirección vieja, sin código, se dejan afuera: en diciembre de 2026 eran
 * dos, una repetida de Tonga y las Antillas Francesas.
 */
export function avisosDeEeuu(json: unknown): Lectura {
  if (!Array.isArray(json) || json.length < MINIMO_DE_PAISES) {
    throw new Error(
      `La API de Estados Unidos trajo ${Array.isArray(json) ? json.length : "algo que no es una lista de"} recomendaciones. Parece rota: no se toca lo que había.`,
    );
  }

  const porCodigo = new Map<string, Aviso>();
  const vistos = new Set<string>();

  for (const item of json) {
    const entrada = registro(item);
    const enlace = texto(entrada?.Link);
    const codigo = enlace
      ?.match(/\/destination\.([a-z]{3})\.html$/i)?.[1]
      ?.toUpperCase();
    const nivel = Number(
      texto(entrada?.Title)?.match(/\bLevel ([1-4])\b/)?.[1],
    );
    const publicado = fecha(entrada?.Published);

    if (!codigo) continue;
    vistos.add(codigo);

    const pais = POR_ISO3.get(codigo);
    if (!pais || !publicado || !nivel || !enlace?.startsWith("https://")) {
      continue;
    }

    const anterior = porCodigo.get(codigo);
    if (anterior && anterior.publicado >= publicado) continue;

    porCodigo.set(codigo, {
      id: `eeuu:${codigo}:${publicado}`,
      fuente: "eeuu",
      pais,
      publicado,
      enlace,
      vigente: true,
      nivel: nivel as Nivel,
    });
  }

  const sinDatos = faltantes("iso3", vistos).filter(
    (slug) => !SIN_RECOMENDACION_DE_EEUU.has(slug),
  );

  return { avisos: [...porCodigo.values()], sinDatos };
}

/**
 * Las guías sin recomendación de Estados Unidos, que no son un nombre que
 * cambió: Estados Unidos no se aconseja a sí mismo, Puerto Rico es suyo, y
 * las Islas Cook no tienen una propia (diciembre de 2026).
 */
const SIN_RECOMENDACION_DE_EEUU = new Set([
  "estados-unidos",
  "puerto-rico",
  "islas-cook",
]);

const ALERTAS: Record<string, Alerta> = { Orange: "naranja", Red: "roja" };

/**
 * Los países de un evento de GDACS, en ISO alfa-3: los afectados o, si esa
 * lista viene vacía, el país que GDACS le pone al evento (`iso3`).
 *
 * La lista vacía no quiere decir alta mar: ahí `iso3` también viene vacío. El
 * terremoto del 19 de diciembre de 2026 en Turquía llegó en naranja y en
 * curso, con `iso3: "TUR"` y sin afectados. Era la única alerta vigente del
 * mundo, y el panel decía que no había ninguna.
 */
function codigosDelEvento(p: Record<string, unknown>): string[] {
  const afectados = Array.isArray(p.affectedcountries)
    ? p.affectedcountries.map((afectado) => texto(registro(afectado)?.iso3))
    : [];

  const codigos = afectados.filter((codigo) => codigo !== null);
  if (codigos.length > 0) return codigos;

  const propio = texto(p.iso3);
  return propio ? [propio] : [];
}

/**
 * Los eventos de GDACS, uno por país con guía afectado. Lo que pasa en alta
 * mar no tiene países y queda afuera, y un sismo chico no llega a naranja
 * (spec, 28.1).
 *
 * Un evento es un aviso aunque cambie de nivel: si un ciclón pasa de naranja a
 * roja, el aviso se actualiza y el título lo dice. Para GDACS el cambio que se
 * publica es el evento, no cada una de sus actualizaciones, que llegan varias
 * por día mientras dura.
 *
 * `json` es null cuando GDACS responde sin cuerpo: así dice que no hay
 * eventos. Si son varias páginas, van juntas en un solo `features`.
 */
export function avisosDeGdacs(json: unknown, ahora: Date): Lectura {
  if (json === null) return { avisos: [], sinDatos: [] };

  const eventos = registro(json)?.features;
  if (!Array.isArray(eventos)) {
    throw new Error("GDACS trajo algo que no es una lista de eventos.");
  }

  const desde = inicioDeLaVentana(ahora).toISOString();
  const avisos: Aviso[] = [];

  for (const item of eventos) {
    const p = registro(registro(item)?.properties);
    const evento = texto(p?.eventtype);
    const id = p?.eventid;
    const alerta = ALERTAS[texto(p?.alertlevel) ?? ""];
    // GDACS da las fechas en UTC sin decirlo: "2026-10-22T14:33:40".
    const inicio = texto(p?.fromdate);
    const publicado = fecha(
      inicio && !/Z|[+-]\d\d:\d\d$/.test(inicio) ? `${inicio}Z` : inicio,
    );
    const enlace = texto(registro(p?.url)?.report)?.replace(
      /^http:\/\//,
      "https://",
    );

    if (
      !p ||
      !evento ||
      !EVENTOS.includes(evento as Evento) ||
      (typeof id !== "number" && typeof id !== "string") ||
      !alerta ||
      !publicado ||
      publicado < desde ||
      !enlace?.startsWith("https://")
    ) {
      continue;
    }

    const paises = new Set(
      codigosDelEvento(p).flatMap((codigo) => POR_ISO3.get(codigo) ?? []),
    );

    for (const pais of paises) {
      avisos.push({
        id: `gdacs:${evento}${id}:${pais}`,
        fuente: "gdacs",
        pais,
        publicado,
        enlace,
        vigente: p.iscurrent === true || p.iscurrent === "true",
        evento: evento as Evento,
        alerta,
      });
    }
  }

  return { avisos, sinDatos: [] };
}
