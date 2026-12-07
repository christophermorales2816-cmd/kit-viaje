import "server-only";

import { referenceClient } from "@/lib/supabase/client";

import { avisoDeLaFila } from "./filas";
import { inicioDeLaVentana } from "./fuentes";
import type { Aviso, Fuente } from "./tipos";

/**
 * Los avisos vigentes de unas fuentes, los más nuevos primero (spec, 28.2).
 * Se leen con la anon key: son públicos.
 *
 * Vuelve a filtrar los de más de 90 días aunque la carga los borre: si el
 * workflow deja de correr, el panel no muestra avisos viejos como si fueran
 * de hoy.
 */
export async function avisosVigentes(
  fuentes: readonly Fuente[],
  cuantos: number,
  ahora = new Date(),
): Promise<Aviso[]> {
  const { data, error } = await referenceClient()
    .from("avisos")
    .select(
      "id, fuente, pais, publicado, enlace, vigente, nivel, evento, alerta",
    )
    .eq("vigente", true)
    .in("fuente", [...fuentes])
    .gte("publicado", inicioDeLaVentana(ahora).toISOString())
    .order("publicado", { ascending: false })
    .order("id")
    .limit(cuantos)
    .overrideTypes<unknown[], { merge: false }>();

  if (error)
    throw new Error(`No se pudieron leer los avisos: ${error.message}`);

  return (data ?? []).flatMap((fila) => {
    const aviso = avisoDeLaFila(fila);
    return aviso ? [aviso] : [];
  });
}
