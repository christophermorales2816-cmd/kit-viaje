/**
 * Carga los avisos del panel de noticias desde las tres fuentes oficiales
 * (spec, 28.2): las cancillerías del Reino Unido y de Estados Unidos, y GDACS.
 * Lo corre .github/workflows/avisos.yml: a mano, o programado como respaldo de
 * la carga de cada hora, que dispara Supabase contra el sitio (spec, 28.7).
 *
 *   npx tsx herramientas/avisos/cargar.ts
 *
 * Con --si-hace-falta carga solo las fuentes que no cargaron en las últimas
 * HORAS_PARA_EL_RESPALDO (src/lib/avisos/carga.ts), y si todas están al día no
 * hace nada. Es lo que usa la corrida programada.
 *
 * Escribe en la base con SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY. Con
 * --salida archivo.json, en cambio, deja los avisos en ese archivo y no toca
 * ninguna base: para probar.
 *
 * Cada fuente va por separado: si una falla, las otras se cargan igual y la
 * que falló queda con lo de la vez anterior. Sale con error, y GitHub le avisa
 * a quien mantiene el sitio, solo si esa fuente lleva más de HORAS_SIN_CARGAR
 * sin cargar (src/lib/avisos/carga.ts): una caída de un rato queda como
 * advertencia en el log, y la corrida siguiente la pone al día.
 */
import { writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";

import { createClient } from "@supabase/supabase-js";

import { HORAS_SIN_CARGAR } from "@/lib/avisos/carga";
import { correr, fuentesAtrasadas, type Lector } from "@/lib/avisos/corrida";
import { lectoresDeLaRed } from "@/lib/avisos/lectores";
import { baseDeSupabase } from "@/lib/avisos/supabase";
import type { Fuente } from "@/lib/avisos/tipos";

/** Un minuto por fuente: acá no hay una función de Vercel que corte antes. */
const FUENTES = lectoresDeLaRed(60_000);

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      salida: { type: "string" },
      "si-hace-falta": { type: "boolean", default: false },
    },
  });

  const ahora = new Date();
  const url = process.env.SUPABASE_URL;
  const clave = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!values.salida && (!url || !clave)) {
    throw new Error(
      "Faltan SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY (o --salida, para probar sin base).",
    );
  }

  if (values.salida) {
    // Sin base: solo leer, para ver qué traería cada fuente.
    const leidos: Partial<Record<Fuente, unknown>> = {};
    const fallaron: Fuente[] = [];

    for (const [fuente, leer] of Object.entries(FUENTES) as [
      Fuente,
      Lector,
    ][]) {
      try {
        const { avisos, sinDatos } = await leer(ahora);
        leidos[fuente] = avisos;
        console.log(
          `${fuente}: ${avisos.length} avisos leídos, sin tocar la base.`,
        );
        if (sinDatos.length > 0) {
          console.log(`${fuente}: no trajo nada para ${sinDatos.join(", ")}.`);
        }
      } catch (error) {
        fallaron.push(fuente);
        console.error(
          `${fuente}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    }

    await writeFile(values.salida, JSON.stringify(leidos, null, 2));
    if (fallaron.length > 0)
      throw new Error(`Fallaron: ${fallaron.join(", ")}.`);
    return;
  }

  const base = baseDeSupabase(
    createClient(url!, clave!, {
      auth: { persistSession: false, autoRefreshToken: false },
    }),
  );

  let lectores: Partial<Record<Fuente, Lector>> = FUENTES;

  if (values["si-hace-falta"]) {
    const atrasadas = await fuentesAtrasadas(
      base,
      Object.keys(FUENTES) as Fuente[],
      ahora,
    );

    if (atrasadas.length === 0) {
      console.log(
        "Las tres fuentes cargaron hace poco: la carga de cada hora anda y el respaldo no hace falta.",
      );
      return;
    }

    console.log(
      `::warning::Sin cargar en las últimas horas: ${atrasadas.join(", ")}. La carga de cada hora (Supabase → el sitio) no las puso al día; el respaldo las carga.`,
    );
    lectores = Object.fromEntries(
      atrasadas.map((fuente) => [fuente, FUENTES[fuente]]),
    );
  }

  const { caidas } = await correr(base, lectores, ahora, {
    info: (mensaje) => console.log(mensaje),
    // Una anotación de GitHub: se ve en el resumen de la corrida.
    advertencia: (mensaje) => console.log(`::warning::${mensaje}`),
    error: (mensaje) => console.error(mensaje),
  });

  if (caidas.length > 0) {
    throw new Error(
      `Sin cargar hace más de ${HORAS_SIN_CARGAR} horas: ${caidas.join(", ")}. Esas fuentes siguen con lo último que cargaron.`,
    );
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
