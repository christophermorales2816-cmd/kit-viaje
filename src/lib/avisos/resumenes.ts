import type { BaseDeAvisos } from "./carga";
import { inicioDeLaVentana } from "./fuentes";
import { vaEnElPanel } from "./panel";
import type { Aviso, Lectura } from "./tipos";
import { LARGO_MAXIMO_DEL_ORIGINAL, type Traductor } from "./traductor";

/**
 * Los resúmenes de los avisos del Reino Unido (spec, 28.9): qué cambió, en
 * español. Es la línea con que la fuente describe el cambio, traducida.
 *
 * Cada aviso se traduce una vez: el resumen queda en la base, y las cargas
 * siguientes no lo vuelven a pedir. (Si el FCDO corrige la línea sin cambiarle
 * la fecha al cambio, queda la traducción de la primera.) Y se traduce solo lo que se puede ver: los
 * AVISOS_A_RESUMIR más nuevos de los que van en el panel. Son unos 98 por mes
 * (2026), y ese tope también es lo máximo que puede gastar una carga: el 1 de
 * diciembre el FCDO publicó 39 cambios en una hora. Si uno de los que quedaron
 * afuera después sube, porque la fuente reemplazó a los de arriba, le toca en
 * la carga siguiente.
 */

/** El doble de los que muestra la columna (AVISOS_POR_COLUMNA en la portada). */
export const AVISOS_A_RESUMIR = 10;

export interface PorResumir {
  aviso: Aviso;
  /** La línea de la fuente, en inglés. */
  original: string;
}

/** Los avisos más nuevos que van en el panel y tienen una línea que traducir. */
export function losQueSeResumen(
  { avisos, originales }: Lectura,
  ahora: Date,
  cuantos = AVISOS_A_RESUMIR,
): PorResumir[] {
  const desde = inicioDeLaVentana(ahora).toISOString();

  return avisos
    .filter((a) => a.vigente && a.publicado >= desde && vaEnElPanel(a))
    .toSorted(
      (a, b) =>
        b.publicado.localeCompare(a.publicado) || a.id.localeCompare(b.id),
    )
    .slice(0, cuantos)
    .flatMap((aviso) => {
      const original = originales?.get(aviso.id);
      return original && original.length <= LARGO_MAXIMO_DEL_ORIGINAL
        ? [{ aviso, original }]
        : [];
    });
}

export interface Resumido extends PorResumir {
  /** La traducción, o por qué no hay. */
  resultado: { resumen: string } | { motivo: string };
}

/** Traduce unos avisos, todos a la vez y en `esperaMs` como mucho. No rechaza. */
export function traducirAvisos(
  porResumir: readonly PorResumir[],
  traductor: Traductor,
): Promise<Resumido[]> {
  const senal = AbortSignal.timeout(traductor.esperaMs);

  return Promise.all(
    porResumir.map(async ({ aviso, original }) => ({
      aviso,
      original,
      resultado: await traductor
        .traducir(aviso.pais.replaceAll("-", " "), original, senal)
        .then(
          (resumen) => ({ resumen }),
          (error: unknown) => ({
            motivo: error instanceof Error ? error.message : String(error),
          }),
        ),
    })),
  );
}

/**
 * Traduce y guarda los resúmenes que faltan de lo que trajo una lectura.
 *
 * Primero le pregunta a la base cuáles ya están: si no contesta —o la columna
 * todavía no existe, porque Vercel publicó antes que el workflow Migraciones—,
 * falla ahí, sin haber gastado en traducir algo que no se va a poder guardar.
 */
export async function resumirLosQueFaltan(
  base: BaseDeAvisos,
  lectura: Lectura,
  traductor: Traductor,
  ahora: Date,
): Promise<{ guardados: number; fallas: { pais: string; motivo: string }[] }> {
  const candidatos = losQueSeResumen(lectura, ahora);
  if (candidatos.length === 0) return { guardados: 0, fallas: [] };

  const listos = await base.conResumen(candidatos.map(({ aviso }) => aviso.id));
  const resumidos = await traducirAvisos(
    candidatos.filter(({ aviso }) => !listos.has(aviso.id)),
    traductor,
  );

  const fallas: { pais: string; motivo: string }[] = [];
  let guardados = 0;

  for (const { aviso, resultado } of resumidos) {
    if ("motivo" in resultado) {
      fallas.push({ pais: aviso.pais, motivo: resultado.motivo });
      continue;
    }
    try {
      await base.guardarResumen(aviso.id, resultado.resumen);
      guardados++;
    } catch (error) {
      // Que falle uno no tira los demás, que ya se pagaron.
      fallas.push({
        pais: aviso.pais,
        motivo: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return { guardados, fallas };
}
