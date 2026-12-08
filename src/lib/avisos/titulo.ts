import type { TextosDeLosAvisos } from "@/i18n/avisos";

import type { Aviso } from "./tipos";

/**
 * El título de un aviso en el idioma de la página (spec, 28.2): se arma con
 * los datos del aviso y el diccionario, no se traduce. `pais` es el nombre
 * del país en ese idioma.
 */
export function tituloDelAviso(
  aviso: Aviso,
  t: TextosDeLosAvisos,
  pais: string,
): string {
  switch (aviso.fuente) {
    case "fcdo":
      return t.titulos.fcdo(pais);
    case "eeuu":
      return t.titulos.eeuu(pais, aviso.nivel, t.niveles[aviso.nivel]);
    case "gdacs":
      return t.titulos.gdacs(
        t.alertas[aviso.alerta],
        t.eventos[aviso.evento],
        pais,
      );
  }
}
