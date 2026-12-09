/**
 * Carga los avisos del panel de noticias desde las tres fuentes oficiales
 * (spec, 28.2): las cancillerías del Reino Unido y de Estados Unidos, y GDACS.
 * Lo corre cada hora .github/workflows/avisos.yml.
 *
 *   npx tsx herramientas/avisos/cargar.ts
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

import { type BaseDeAvisos, HORAS_SIN_CARGAR } from "@/lib/avisos/carga";
import { correr, type Lector } from "@/lib/avisos/corrida";
import { filaDelAviso } from "@/lib/avisos/filas";
import {
  avisosDeEeuu,
  avisosDeGdacs,
  avisosDelFcdo,
  EVENTOS_POR_PAGINA,
  URL_DE_EEUU,
  URL_DEL_FCDO,
  urlDeGdacs,
} from "@/lib/avisos/fuentes";
import type { Fuente } from "@/lib/avisos/tipos";

/** Cómo se presenta el proceso ante cada fuente. */
const AGENTE = "kit-viaje/1.0 (+https://kit-viaje.vercel.app)";

/** El JSON de una URL, o null si la respuesta viene sin cuerpo (204). */
async function bajar(url: string): Promise<unknown> {
  const respuesta = await fetch(url, {
    headers: { accept: "application/json", "user-agent": AGENTE },
    signal: AbortSignal.timeout(60_000),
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
async function bajarDeGdacs(ahora: Date): Promise<unknown> {
  const features: unknown[] = [];

  for (let pagina = 1; pagina <= 10; pagina++) {
    const json = await bajar(urlDeGdacs(ahora, pagina));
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

const FUENTES: Record<Fuente, Lector> = {
  fcdo: async () => avisosDelFcdo(await bajar(URL_DEL_FCDO)),
  eeuu: async () => avisosDeEeuu(await bajar(URL_DE_EEUU)),
  gdacs: async (ahora) => avisosDeGdacs(await bajarDeGdacs(ahora), ahora),
};

function baseDeSupabase(url: string, clave: string): BaseDeAvisos {
  const cliente = createClient(url, clave, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const fallo = (que: string, error: { message: string }) =>
    new Error(`No se pudo ${que}: ${error.message}`);

  return {
    async subir(avisos, leido) {
      const { error } = await cliente.from("avisos").upsert(
        avisos.map((aviso) => filaDelAviso(aviso, leido)),
        {
          onConflict: "id",
        },
      );

      if (error) throw fallo("subir los avisos", error);
    },

    async retirar(fuente, leido) {
      const { error } = await cliente
        .from("avisos")
        .update({ vigente: false })
        .eq("fuente", fuente)
        .eq("vigente", true)
        .lt("leido", leido);

      if (error) throw fallo("retirar los avisos que ya no están", error);
    },

    async borrar(antesDe) {
      const { error } = await cliente
        .from("avisos")
        .delete()
        .lt("publicado", antesDe);

      if (error) throw fallo("borrar los avisos viejos", error);
    },

    async anotarLectura(fuente, leida) {
      const { error } = await cliente
        .from("lecturas_de_avisos")
        .upsert({ fuente, leida }, { onConflict: "fuente" });

      if (error) throw fallo("anotar la lectura", error);
    },

    async ultimaLectura(fuente) {
      const { data, error } = await cliente
        .from("lecturas_de_avisos")
        .select("leida")
        .eq("fuente", fuente)
        .maybeSingle<{ leida: string }>();

      if (error) throw fallo("leer la última lectura", error);
      return data?.leida ?? null;
    },
  };
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: { salida: { type: "string" } },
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

  const { caidas } = await correr(
    baseDeSupabase(url!, clave!),
    FUENTES,
    ahora,
    {
      info: (mensaje) => console.log(mensaje),
      // Una anotación de GitHub: se ve en el resumen de la corrida.
      advertencia: (mensaje) => console.log(`::warning::${mensaje}`),
      error: (mensaje) => console.error(mensaje),
    },
  );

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
