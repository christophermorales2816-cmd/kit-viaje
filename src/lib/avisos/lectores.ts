import type { Lector } from "./corrida";
import {
  avisosDeEeuu,
  avisosDeGdacs,
  avisosDelFcdo,
  EVENTOS_POR_PAGINA,
  URL_DE_EEUU,
  URL_DEL_FCDO,
  urlDeGdacs,
} from "./fuentes";
import type { Fuente } from "./tipos";

/**
 * Cómo se lee cada fuente de avisos por la red (spec, 28.2). Lo usan las dos
 * cargas: la del workflow de GitHub (herramientas/avisos/cargar.ts) y la que
 * dispara Supabase cada hora (src/app/api/avisos/cargar/route.ts).
 *
 * Sin "server-only": el script de GitHub corre con tsx, fuera de Next, y ahí
 * ese import tira error. No hay nada secreto acá; las fuentes son públicas.
 */

/** Cómo se presenta el sitio ante cada fuente. */
const AGENTE = "kit-viaje/1.0 (+https://kit-viaje.vercel.app)";

/** El JSON de una URL, o null si la respuesta viene sin cuerpo (204). */
async function bajar(url: string, senal: AbortSignal): Promise<unknown> {
  const respuesta = await fetch(url, {
    headers: { accept: "application/json", "user-agent": AGENTE },
    signal: senal,
  });

  if (!respuesta.ok) {
    throw new Error(`${url} respondió ${respuesta.status}.`);
  }

  const cuerpo = await respuesta.text();
  return cuerpo.trim() === "" ? null : JSON.parse(cuerpo);
}

/**
 * Los eventos de GDACS, página por página. Diez páginas son mil eventos
 * naranjas o rojos en 90 días: muchos más de los que hubo nunca (eran 22 en
 * diciembre de 2026). Si se llega ahí, algo cambió en la API.
 */
async function bajarDeGdacs(ahora: Date, senal: AbortSignal): Promise<unknown> {
  const features: unknown[] = [];

  for (let pagina = 1; pagina <= 10; pagina++) {
    const json = await bajar(urlDeGdacs(ahora, pagina), senal);
    if (json === null) break;

    const pedazo = (json as { features?: unknown }).features;
    if (!Array.isArray(pedazo)) return json; // Que avisosDeGdacs diga qué vino.

    features.push(...pedazo);
    if (pedazo.length < EVENTOS_POR_PAGINA) {
      return { features };
    }
  }

  if (features.length === 0) return null;
  throw new Error(
    `GDACS trajo ${features.length} eventos o más, de a ${EVENTOS_POR_PAGINA} por página: más de lo esperable. No se toca lo que había.`,
  );
}

/**
 * Los lectores de las tres fuentes. `esperaMs` es lo máximo que puede tardar
 * cada fuente entera, con todas sus páginas: pasado eso, esa fuente falla y
 * queda con lo de la vez anterior. GDACS a veces tarda más de un minuto en
 * contestar (diciembre de 2026), y la carga desde el sitio tiene que terminar
 * antes de que Vercel corte la función.
 */
export function lectoresDeLaRed(esperaMs: number): Record<Fuente, Lector> {
  const senal = () => AbortSignal.timeout(esperaMs);

  return {
    fcdo: async () => avisosDelFcdo(await bajar(URL_DEL_FCDO, senal())),
    eeuu: async () => avisosDeEeuu(await bajar(URL_DE_EEUU, senal())),
    gdacs: async (ahora) =>
      avisosDeGdacs(await bajarDeGdacs(ahora, senal()), ahora),
  };
}
