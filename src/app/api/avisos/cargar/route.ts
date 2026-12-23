import { createHash, timingSafeEqual } from "node:crypto";

import { revalidateTag } from "next/cache";
import { after } from "next/server";

import { ETIQUETA_DE_LOS_AVISOS } from "@/lib/avisos/base";
import { HORAS_SIN_CARGAR } from "@/lib/avisos/carga";
import { correr } from "@/lib/avisos/corrida";
import { lectoresDeLaRed } from "@/lib/avisos/lectores";
import { baseDeSupabase } from "@/lib/avisos/supabase";
import { traductorDelEntorno } from "@/lib/avisos/traductor";
import { urlDelSitio } from "@/lib/sitio/url";
import { adminClient } from "@/lib/supabase/admin";

/**
 * La carga de los avisos de cada hora (spec, 28.7).
 *
 * `POST /api/avisos/cargar`, con `Authorization: Bearer <CRON_SECRET>`.
 *
 * La llama Supabase con pg_cron y pg_net (supabase/cron/avisos.sql): el
 * horario programado de GitHub se salteaba casi todas las corridas (diciembre
 * de 2026: ninguna de doce en un día). El workflow de GitHub queda de
 * respaldo y para correrlo a mano.
 *
 * Escribe con la service role key que el sitio ya tiene en Vercel
 * (src/lib/supabase/admin.ts). Por eso solo atiende a quien trae
 * CRON_SECRET, y si esa variable falta o es corta no atiende a nadie:
 * mejor una carga que no corre que una ruta abierta.
 *
 * Con ANTHROPIC_API_KEY en Vercel, además traduce qué cambió en los avisos
 * nuevos del Reino Unido (spec, 28.9). Sin ella carga igual.
 *
 * Responde 200 si todo quedó bien o con advertencias, y 500 si alguna fuente
 * lleva más de HORAS_SIN_CARGAR sin cargar. El cuerpo trae el log de la
 * corrida; Supabase lo guarda unas horas en net._http_response, y Vercel en
 * sus logs. Esta ruta no manda mails: los manda el workflow de respaldo.
 */

/**
 * Lo máximo que la función puede correr. Sesenta segundos entran en cualquier
 * plan de Vercel. Cada fuente tiene ESPERA_POR_FUENTE_MS para contestar y se
 * leen a la vez. Las traducciones, todas juntas, tienen ESPERA_POR_TRADUCIR_MS
 * desde que carga el Reino Unido. Lo que sobra alcanza para escribir en la base.
 */
export const maxDuration = 60;

const ESPERA_POR_FUENTE_MS = 40_000;

const ESPERA_POR_TRADUCIR_MS = 15_000;

/** Lo mínimo que se le pide al secreto: 32 caracteres, como 16 bytes en hex. */
const LARGO_MINIMO_DEL_SECRETO = 32;

/** Compara sin que el tiempo de respuesta delate cuántos caracteres acertó. */
function mismoSecreto(dado: string, esperado: string): boolean {
  const resumen = (texto: string) =>
    createHash("sha256").update(texto).digest();
  return timingSafeEqual(resumen(dado), resumen(esperado));
}

function respuesta(status: number, cuerpo: object): Response {
  return Response.json(cuerpo, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

/**
 * Visita la portada para que se rearme ahora. Una página vencida se rearma con
 * la primera visita, y a esa visita le toca todavía la anterior: en un sitio
 * con pocas visitas, la de hace muchas horas. Mejor que le toque a la carga.
 *
 * Si falla no pasa nada: la rearma la próxima visita. En local no hay dominio
 * y no se hace.
 */
async function rearmarLaPortada(): Promise<void> {
  const sitio = urlDelSitio();
  if (!sitio) return;

  try {
    const portada = await fetch(sitio, { signal: AbortSignal.timeout(8_000) });
    await portada.body?.cancel();
  } catch (error) {
    console.warn(
      `Avisos: no se pudo visitar la portada. ${error instanceof Error ? error.message : String(error)}`,
    );
  }
}

export async function POST(request: Request): Promise<Response> {
  const secreto = process.env.CRON_SECRET?.trim() ?? "";

  if (secreto.length < LARGO_MINIMO_DEL_SECRETO) {
    console.error(
      `Avisos: CRON_SECRET falta en Vercel o tiene menos de ${LARGO_MINIMO_DEL_SECRETO} caracteres. La carga no corre (docs/administrar.md).`,
    );
    return respuesta(503, { error: "La carga no está configurada." });
  }

  const autorizacion = request.headers.get("authorization") ?? "";
  const dado = autorizacion.startsWith("Bearer ")
    ? autorizacion.slice("Bearer ".length).trim()
    : "";

  if (!mismoSecreto(dado, secreto)) {
    return respuesta(401, { error: "No autorizado." });
  }

  const lineas: string[] = [];
  const { caidas } = await correr(
    baseDeSupabase(adminClient()),
    lectoresDeLaRed(ESPERA_POR_FUENTE_MS),
    new Date(),
    {
      info(mensaje) {
        lineas.push(mensaje);
        console.log(`Avisos: ${mensaje}`);
      },
      advertencia(mensaje) {
        lineas.push(`Advertencia: ${mensaje}`);
        console.warn(`Avisos: ${mensaje}`);
      },
      error(mensaje) {
        lineas.push(`Error: ${mensaje}`);
        console.error(`Avisos: ${mensaje}`);
      },
    },
    traductorDelEntorno(ESPERA_POR_TRADUCIR_MS),
  );

  // La portada se rearma con lo que se acaba de cargar. Va aunque una fuente
  // haya fallado, porque las otras cargaron.
  revalidateTag(ETIQUETA_DE_LOS_AVISOS, "max");
  after(rearmarLaPortada);

  if (caidas.length > 0) {
    const mensaje = `Sin cargar hace más de ${HORAS_SIN_CARGAR} horas: ${caidas.join(", ")}.`;
    console.error(`Avisos: ${mensaje}`);
    return respuesta(500, { error: mensaje, caidas, lineas });
  }

  return respuesta(200, { caidas, lineas });
}
