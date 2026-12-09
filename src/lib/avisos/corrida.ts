import {
  type BaseDeAvisos,
  borrarLosViejos,
  cargarAvisos,
  HORAS_SIN_CARGAR,
  hayQueAvisar,
} from "./carga";
import type { Fuente, Lectura } from "./tipos";

/**
 * Una corrida del workflow de avisos, con la base (spec, 28.2 y 28.7).
 *
 * Cada fuente va por separado: si una falla, las otras se cargan igual y la
 * que falló queda con lo que cargó la última vez. Devuelve las fuentes que
 * merecen un mail —las que llevan más de HORAS_SIN_CARGAR sin cargar—, y la
 * corrida termina con error solo si hay alguna. Lo demás queda como
 * advertencia en el log: la corrida siguiente lo pone al día.
 */

export type Lector = (ahora: Date) => Promise<Lectura>;

/** Lo que la corrida escribe en el log. `advertencia` es una anotación de GitHub. */
export interface Registro {
  info(mensaje: string): void;
  advertencia(mensaje: string): void;
  error(mensaje: string): void;
}

function mensajeDe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function correr(
  base: BaseDeAvisos,
  lectores: Readonly<Record<Fuente, Lector>>,
  ahora: Date,
  registro: Registro,
): Promise<{ caidas: string[] }> {
  const caidas: string[] = [];

  for (const [fuente, leer] of Object.entries(lectores) as [Fuente, Lector][]) {
    try {
      const { avisos, sinDatos } = await leer(ahora);

      if (sinDatos.length > 0) {
        // No es un error: puede ser un país que la fuente dejó de cubrir.
        // Casi siempre es un nombre que cambió, y se corrige en
        // src/lib/avisos/paises.ts.
        registro.advertencia(
          `${fuente}: no trajo nada para ${sinDatos.join(", ")}. Si la fuente les cambió el nombre, va en src/lib/avisos/paises.ts.`,
        );
      }

      const { subidos, vigentes } = await cargarAvisos(
        base,
        fuente,
        avisos,
        ahora,
      );
      registro.info(
        `${fuente}: ${subidos} avisos de los últimos 90 días, ${vigentes} vigentes.`,
      );
    } catch (error) {
      registro.error(`${fuente}: ${mensajeDe(error)}`);

      // Si tampoco se sabe cuándo cargó, se avisa: puede ser la base.
      const ultima = await base.ultimaLectura(fuente).catch((otro: unknown) => {
        registro.error(`${fuente}: ${mensajeDe(otro)}`);
        return null;
      });

      if (hayQueAvisar(ultima, ahora)) {
        caidas.push(`${fuente} (última carga buena: ${ultima ?? "ninguna"})`);
      } else {
        registro.advertencia(
          `${fuente} falló esta vez y sigue con lo que cargó el ${ultima}. El workflow falla recién si pasa ${HORAS_SIN_CARGAR} horas sin cargar.`,
        );
      }
    }
  }

  // Si falla, la corrida siguiente lo vuelve a intentar, y el panel no muestra
  // lo de más de 90 días aunque siga en la base (./base.ts): no merece un mail.
  await borrarLosViejos(base, ahora).catch((error: unknown) => {
    registro.advertencia(mensajeDe(error));
  });

  return { caidas };
}
