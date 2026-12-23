import type { Aviso } from "./tipos";

/**
 * Si un aviso va en el panel (spec, 28.8). Quedan afuera los cambios del Reino
 * Unido que son solo de requisitos de entrada: valen para el pasaporte
 * británico, y los requisitos por pasaporte están fuera del panel (28.1). El 18
 * de diciembre de 2026 publicó el mismo para los 29 países de Schengen, en diez
 * minutos: alcanza para llenar la columna seis veces.
 *
 * Si el cambio nombra algo más concreto, como la prohibición de vapeadores en
 * Tailandia, ese es su tema y entra (./cambios.ts).
 *
 * Va en su propio archivo porque lo usan la portada (./base.ts, que es
 * "server-only") y la carga, que también corre fuera de Next (./resumenes.ts).
 */
export function vaEnElPanel(aviso: Aviso): boolean {
  return !(
    aviso.fuente === "fcdo" &&
    aviso.temas.length === 1 &&
    aviso.temas[0] === "entrada"
  );
}
