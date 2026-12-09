import { inicioDeLaVentana } from "./fuentes";
import type { Aviso, Fuente } from "./tipos";

/**
 * La carga de los avisos de una fuente en la base, cada hora (spec, 28.2).
 *
 * 1. Sube lo que la fuente publicó en los últimos 90 días, marcado con la
 *    hora de esta lectura. Lo que ya estaba se actualiza: un aviso no se
 *    duplica por leerlo de nuevo.
 * 2. Los avisos de esa fuente que esta lectura no trajo dejan de estar
 *    vigentes: la fuente publicó otro cambio para ese país, o el evento ya no
 *    está entre los naranjas y rojos.
 * 3. Anota que la fuente cargó bien a esta hora (ver hayQueAvisar).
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
  /** Anota que la fuente cargó bien a esa hora. */
  anotarLectura(fuente: Fuente, leida: string): Promise<void>;
  /** La última vez que la fuente cargó bien; null si nunca. */
  ultimaLectura(fuente: Fuente): Promise<string | null>;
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
  await base.anotarLectura(fuente, leido);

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

/**
 * Cuánto puede pasar una fuente sin cargar antes de que el workflow falle y
 * GitHub mande un mail.
 *
 * El workflow corre cada hora, y una fuente caída un rato no es un problema:
 * el panel sigue con lo de antes y la próxima corrida lo pone al día. Fallar
 * por eso mandaría un mail por hora. Doce horas sin cargar, en cambio, ya no
 * es un hipo: casi siempre es que la fuente cambió su API.
 *
 * Se mide desde la última carga buena, no por corridas fallidas: GitHub a
 * veces se saltea corridas programadas, y así eso no cambia la cuenta.
 */
export const HORAS_SIN_CARGAR = 12;

/**
 * Si una fuente que esta vez falló merece un aviso: si nunca cargó, si no se
 * sabe cuándo cargó por última vez, o si fue hace más de HORAS_SIN_CARGAR.
 */
export function hayQueAvisar(
  ultimaLectura: string | null,
  ahora: Date,
): boolean {
  if (ultimaLectura === null) return true;

  const ultima = new Date(ultimaLectura).getTime();
  if (Number.isNaN(ultima)) return true;

  return ahora.getTime() - ultima > HORAS_SIN_CARGAR * 60 * 60 * 1000;
}
