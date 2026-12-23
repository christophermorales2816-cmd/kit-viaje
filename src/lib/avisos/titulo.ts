import type { TextosDeLosAvisos } from "@/i18n/avisos";
import { enumerar } from "@/lib/comidas/etiquetas";

import type { Aviso } from "./tipos";

/**
 * El título de un aviso en el idioma de la página (spec, 28.2): se arma con
 * los datos del aviso y el diccionario, no se traduce. `pais` es el nombre
 * del país en ese idioma.
 *
 * Los temas del Reino Unido van al final, después de dos puntos (28.8). El
 * cambio de consejo no los lleva: lo que importa es que cambió a dónde
 * desaconseja viajar, y el tema sería una palabra suelta de la explicación.
 *
 * Si el aviso tiene resumen (28.9), el título es corto, "Serbia: explosiones":
 * qué hizo el Reino Unido lo dice el resumen, que va debajo.
 */
export function tituloDelAviso(
  aviso: Aviso,
  t: TextosDeLosAvisos,
  pais: string,
): string {
  switch (aviso.fuente) {
    case "fcdo":
      if (aviso.resumen) {
        if (aviso.cambio === "consejo")
          return t.titulos.conResumen.consejo(pais);
        return aviso.temas.length === 0
          ? t.titulos.conResumen.sinTemas(pais)
          : t.titulos.conTemas(
              pais,
              enumerar(aviso.temas.map((tema) => t.temas[tema])),
            );
      }

      return aviso.cambio === "consejo" || aviso.temas.length === 0
        ? t.titulos.fcdo[aviso.cambio](pais)
        : t.titulos.conTemas(
            t.titulos.fcdo[aviso.cambio](pais),
            enumerar(aviso.temas.map((tema) => t.temas[tema])),
          );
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
