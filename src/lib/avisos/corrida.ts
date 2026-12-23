import {
  type BaseDeAvisos,
  borrarLosViejos,
  cargarAvisos,
  estaAlDia,
  HORAS_SIN_CARGAR,
  hayQueAvisar,
} from "./carga";
import { resumirLosQueFaltan } from "./resumenes";
import type { Fuente, Lectura } from "./tipos";
import type { Traductor } from "./traductor";

/**
 * Una carga de los avisos en la base (spec, 28.2 y 28.7): la que dispara
 * Supabase cada hora contra el sitio, o la del workflow de GitHub.
 *
 * Cada fuente va por separado: si una falla, las otras se cargan igual y la
 * que falló queda con lo que cargó la última vez. Devuelve las fuentes que
 * merecen un mail —las que llevan más de HORAS_SIN_CARGAR sin cargar—, y la
 * corrida termina con error solo si hay alguna. Lo demás queda como
 * advertencia en el log: la corrida siguiente lo pone al día.
 *
 * Las fuentes se leen a la vez y se cargan de a una, en orden. Leer es lo que
 * tarda (GDACS a veces más de un minuto); a la vez, la corrida dura lo que la
 * fuente más lenta y no la suma de las tres. Cargar es rápido, y de a una el
 * log sale siempre en el mismo orden.
 *
 * Los resúmenes (spec, 28.9) se traducen apenas carga la fuente que los trae,
 * mientras se espera a las otras, por lo mismo. Que fallen no es una fuente
 * caída: el aviso ya está cargado y sale con el título de siempre.
 */

export type Lector = (ahora: Date) => Promise<Lectura>;

/** Lo que la corrida escribe en el log. En GitHub, `advertencia` es una anotación. */
export interface Registro {
  info(mensaje: string): void;
  advertencia(mensaje: string): void;
  error(mensaje: string): void;
}

function mensajeDe(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Las fuentes que el respaldo de GitHub tiene que cargar: las que no cargaron
 * en las últimas HORAS_PARA_EL_RESPALDO (./carga.ts). Si la base no contesta
 * cuándo cargó una, se la carga: mejor cargar de más que dejarla atrasada.
 */
export async function fuentesAtrasadas(
  base: BaseDeAvisos,
  fuentes: readonly Fuente[],
  ahora: Date,
): Promise<Fuente[]> {
  const atrasadas: Fuente[] = [];

  for (const fuente of fuentes) {
    const ultima = await base.ultimaLectura(fuente).catch(() => null);
    if (!estaAlDia(ultima, ahora)) atrasadas.push(fuente);
  }

  return atrasadas;
}

/** Traduce los resúmenes que faltan y devuelve qué escribir en el log. No rechaza. */
async function resumir(
  base: BaseDeAvisos,
  fuente: Fuente,
  lectura: Lectura,
  traductor: Traductor,
  ahora: Date,
): Promise<{ info: string[]; advertencias: string[] }> {
  try {
    const { guardados, fallas } = await resumirLosQueFaltan(
      base,
      lectura,
      traductor,
      ahora,
    );

    // Una clave vencida falla igual en todos: se dice una vez, con los países.
    const porMotivo = Map.groupBy(fallas, ({ motivo }) => motivo);

    return {
      info: guardados > 0 ? [`${fuente}: ${guardados} resúmenes nuevos.`] : [],
      advertencias: [...porMotivo].map(
        ([motivo, suyas]) =>
          `${fuente}: sin resumen para ${suyas.map(({ pais }) => pais).join(", ")}: ${motivo}. Salen con el título de siempre, y la próxima carga lo intenta de nuevo.`,
      ),
    };
  } catch (error) {
    return {
      info: [],
      advertencias: [`${fuente}: sin resúmenes nuevos. ${mensajeDe(error)}`],
    };
  }
}

export async function correr(
  base: BaseDeAvisos,
  lectores: Readonly<Partial<Record<Fuente, Lector>>>,
  ahora: Date,
  registro: Registro,
  /** Null si no hay clave de la API: los avisos se cargan sin resumen. */
  traductor: Traductor | null = null,
): Promise<{ caidas: string[] }> {
  const caidas: string[] = [];
  const resumenes: ReturnType<typeof resumir>[] = [];
  const fuentes = Object.entries(lectores) as [Fuente, Lector][];

  // Una promesa que no rechaza: el error se mira abajo, fuente por fuente.
  const lecturas = fuentes.map(([, leer]) =>
    leer(ahora).then(
      (lectura) => ({ ok: true as const, lectura }),
      (error: unknown) => ({ ok: false as const, error }),
    ),
  );

  for (const [indice, [fuente]] of fuentes.entries()) {
    try {
      const leida = await lecturas[indice];
      if (!leida.ok) throw leida.error;
      const { avisos, sinDatos } = leida.lectura;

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

      if (traductor && leida.lectura.originales) {
        resumenes.push(resumir(base, fuente, leida.lectura, traductor, ahora));
      }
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
          `${fuente} falló esta vez y sigue con lo que cargó el ${ultima}. La carga falla recién si pasa ${HORAS_SIN_CARGAR} horas sin cargar.`,
        );
      }
    }
  }

  for (const { info, advertencias } of await Promise.all(resumenes)) {
    for (const linea of info) registro.info(linea);
    for (const linea of advertencias) registro.advertencia(linea);
  }

  // Si falla, la corrida siguiente lo vuelve a intentar, y el panel no muestra
  // lo de más de 90 días aunque siga en la base (./base.ts): no merece un mail.
  await borrarLosViejos(base, ahora).catch((error: unknown) => {
    registro.advertencia(mensajeDe(error));
  });

  return { caidas };
}
