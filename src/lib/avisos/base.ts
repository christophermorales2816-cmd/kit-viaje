import "server-only";

import { unstable_cache } from "next/cache";

import { referenceClient } from "@/lib/supabase/client";
import { BUILD_ID } from "@/lib/version";

import { avisoDeLaFila } from "./filas";
import { inicioDeLaVentana } from "./fuentes";
import type { Aviso, Fuente } from "./tipos";

/**
 * Si un aviso va en el panel (spec, 28.8). Quedan afuera los cambios del Reino
 * Unido que son solo de requisitos de entrada: valen para el pasaporte
 * británico, y los requisitos por pasaporte están fuera del panel (28.1). El 18
 * de diciembre de 2026 publicó el mismo para los 29 países de Schengen, en diez
 * minutos: alcanza para llenar la columna seis veces.
 *
 * Si el cambio nombra algo más concreto, como la prohibición de vapeadores en
 * Tailandia, ese es su tema y entra (./cambios.ts).
 */
export function vaEnElPanel(aviso: Aviso): boolean {
  return !(
    aviso.fuente === "fcdo" &&
    aviso.temas.length === 1 &&
    aviso.temas[0] === "entrada"
  );
}

/**
 * Los avisos vigentes de unas fuentes que van en el panel, los más nuevos
 * primero (spec, 28.2). Se leen con la anon key: son públicos.
 *
 * Los trae todos y elige acá: son a lo sumo uno por país y fuente, unas 200
 * filas cortas, una vez por hora. Y pide `*` a propósito: Vercel puede armar
 * la portada antes de que el workflow Migraciones agregue una columna, y
 * nombrar una que no existe es un error; sin nombrarla, el aviso sale con el
 * título de siempre (./filas.ts).
 *
 * Vuelve a filtrar los de más de 90 días aunque la carga los borre: si la
 * carga deja de correr, el panel no muestra avisos viejos como si fueran
 * de hoy.
 */
export async function avisosVigentes(
  fuentes: readonly Fuente[],
  cuantos: number,
  ahora = new Date(),
): Promise<Aviso[]> {
  const { data, error } = await referenceClient()
    .from("avisos")
    .select("*")
    .eq("vigente", true)
    .in("fuente", [...fuentes])
    .gte("publicado", inicioDeLaVentana(ahora).toISOString())
    .order("publicado", { ascending: false })
    .order("id")
    .overrideTypes<unknown[], { merge: false }>();

  if (error)
    throw new Error(`No se pudieron leer los avisos: ${error.message}`);

  return (data ?? [])
    .flatMap((fila) => avisoDeLaFila(fila) ?? [])
    .filter(vaEnElPanel)
    .slice(0, cuantos);
}

/** La etiqueta que la carga vence cuando trae avisos nuevos (spec, 28.8). */
export const ETIQUETA_DE_LOS_AVISOS = "avisos";

/**
 * Los avisos del panel, con caché: lo que lee la portada.
 *
 * La caché no es por la velocidad, es por la etiqueta y por lo que pasa cuando
 * la base falla. Al vencer la etiqueta, la portada se rearma en segundo plano y
 * espera el dato nuevo; si la base no contesta, usa el último que tenía. Con
 * `revalidatePath("/")`, que no conserva nada, una base caída entre la carga y
 * la visita siguiente hacía que la portada entera respondiera 500.
 *
 * El id del build va en la clave, como en src/lib/supabase/cached.ts: la caché
 * sobrevive a los deploys, y un código nuevo no tiene que leer lo que guardó
 * uno viejo.
 */
export const avisosDelPanel = unstable_cache(
  (fuentes: readonly Fuente[], cuantos: number) =>
    avisosVigentes(fuentes, cuantos),
  ["avisos-del-panel", BUILD_ID],
  { revalidate: 3600, tags: [ETIQUETA_DE_LOS_AVISOS] },
);
