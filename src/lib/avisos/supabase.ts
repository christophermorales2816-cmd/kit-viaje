import type { SupabaseClient } from "@supabase/supabase-js";

import type { BaseDeAvisos } from "./carga";
import { filaDelAviso } from "./filas";

/**
 * La base de los avisos en Supabase. El cliente tiene que tener la service
 * role key: anon solo puede leer `avisos`, y `lecturas_de_avisos` ni eso
 * (supabase/migrations/20261209120000_lecturas_de_avisos.sql).
 *
 * Lo usan la carga del workflow de GitHub, con su propio cliente, y la del
 * sitio, con adminClient() (src/lib/supabase/admin.ts).
 */
export function baseDeSupabase(cliente: SupabaseClient): BaseDeAvisos {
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

    async conResumen(ids) {
      const { data, error } = await cliente
        .from("avisos")
        .select("id")
        .in("id", [...ids])
        .not("resumen", "is", null)
        .overrideTypes<{ id: string }[], { merge: false }>();

      if (error) throw fallo("ver qué avisos ya tienen resumen", error);
      return new Set((data ?? []).map(({ id }) => id));
    },

    async guardarResumen(id, resumen) {
      const { error } = await cliente
        .from("avisos")
        .update({ resumen })
        .eq("id", id);

      if (error) throw fallo("guardar un resumen", error);
    },
  };
}
