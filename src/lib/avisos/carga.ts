import { inicioDeLaVentana } from "./fuentes";
import type { Aviso, Fuente } from "./tipos";

/**
 * La carga de los avisos de una fuente en la base, cada 6 horas (spec, 28.2).
 *
 * 1. Sube lo que la fuente publicó en los últimos 90 días, marcado con la
 *    hora de esta lectura. Lo que ya estaba se actualiza: un aviso no se
 *    duplica por leerlo de nuevo.
 * 2. Los avisos de esa fuente que esta lectura no trajo dejan de estar
 *    vigentes: la fuente publicó otro cambio para ese país, o el evento ya no
 *    está entre los naranjas y rojos.
 *
 * Si leer la fuente falla, no se llega acá y no se toca nada: el panel sigue
 * con lo de la vez anterior. Lo de más de 90 días se borra aparte, para todas
 * las fuentes juntas (borrarLosViejos).
 */

/** Lo que la carga necesita de la base. Así se prueba sin Supabase. */
export interface BaseDeAvisos {
  /** Sube o actualiza los avisos, con la hora de la lectura que los trajo. */
  subir(avisos: readonly Aviso[], leido: string): Promise<void>;
  /** Marca como no vigentes los avisos de la fuente leídos antes de `leido`. */
  retirar(fuente: Fuente, leido: string): Promise<void>;
  /** Borra los avisos publicados antes de `antesDe`, de todas las fuentes. */
  borrar(antesDe: string): Promise<void>;
}

export async function cargarAvisos(
  base: BaseDeAvisos,
  fuente: Fuente,
  avisos: readonly Aviso[],
  ahora: Date,
): Promise<{ subidos: number; vigentes: number }> {
  const otra = avisos.find((aviso) => aviso.fuente !== fuente);
  if (otra) {
    throw new Error(
      `Se iban a cargar como de ${fuente} avisos de ${otra.fuente}: no se toca nada.`,
    );
  }

  const desde = inicioDeLaVentana(ahora).toISOString();
  const recientes = avisos.filter((aviso) => aviso.publicado >= desde);
  const leido = ahora.toISOString();

  if (recientes.length > 0) await base.subir(recientes, leido);
  await base.retirar(fuente, leido);

  return {
    subidos: recientes.length,
    vigentes: recientes.filter((aviso) => aviso.vigente).length,
  };
}

/** Borra lo publicado hace más de 90 días, siga vigente o no (spec, 28.2). */
export async function borrarLosViejos(
  base: BaseDeAvisos,
  ahora: Date,
): Promise<void> {
  await base.borrar(inicioDeLaVentana(ahora).toISOString());
}
