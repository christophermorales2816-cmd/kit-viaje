import { describe, expect, it } from "vitest";

import { avisoDeLaFila, filaDelAviso } from "./filas";
import type { Aviso } from "./tipos";

const AVISOS: Aviso[] = [
  {
    id: "fcdo:peru:2026-11-26T10:26:20.000Z",
    fuente: "fcdo",
    pais: "peru",
    publicado: "2026-11-26T10:26:20.000Z",
    enlace: "https://www.gov.uk/foreign-travel-advice/peru",
    vigente: true,
  },
  {
    id: "eeuu:GTM:2026-12-01T00:00:00.000Z",
    fuente: "eeuu",
    pais: "guatemala",
    publicado: "2026-12-01T00:00:00.000Z",
    enlace: "https://travel.state.gov/destination.gtm.html",
    vigente: true,
    nivel: 3,
  },
  {
    id: "gdacs:TC1:filipinas",
    fuente: "gdacs",
    pais: "filipinas",
    publicado: "2026-11-30T00:00:00.000Z",
    enlace: "https://www.gdacs.org/report.aspx?eventid=1",
    vigente: false,
    evento: "TC",
    alerta: "roja",
  },
];

describe("las filas de la base", () => {
  it.each(AVISOS)("$fuente va y vuelve igual", (aviso) => {
    expect(
      avisoDeLaFila(filaDelAviso(aviso, "2026-12-07T12:00:00.000Z")),
    ).toEqual(aviso);
  });

  it("cada fuente lleva solo sus datos", () => {
    const [fcdo, eeuu, gdacs] = AVISOS.map((aviso) => filaDelAviso(aviso, ""));

    expect([fcdo.nivel, fcdo.evento, fcdo.alerta]).toEqual([null, null, null]);
    expect([eeuu.nivel, eeuu.evento, eeuu.alerta]).toEqual([3, null, null]);
    expect([gdacs.nivel, gdacs.evento, gdacs.alerta]).toEqual([
      null,
      "TC",
      "roja",
    ]);
  });

  it("lee la fecha como la devuelve Postgres", () => {
    const fila = {
      ...filaDelAviso(AVISOS[0], ""),
      publicado: "2026-11-26 10:26:20+00",
    };

    expect(avisoDeLaFila(fila)?.publicado).toBe("2026-11-26T10:26:20.000Z");
  });

  it("descarta lo que no tiene forma de aviso", () => {
    const fila = filaDelAviso(AVISOS[1], "");

    expect(avisoDeLaFila(null)).toBeNull();
    expect(avisoDeLaFila({ ...fila, nivel: 5 })).toBeNull();
    expect(avisoDeLaFila({ ...fila, fuente: "otra" })).toBeNull();
    expect(
      avisoDeLaFila({ ...fila, enlace: "javascript:alert(1)" }),
    ).toBeNull();
    expect(
      avisoDeLaFila({ ...filaDelAviso(AVISOS[2], ""), alerta: "verde" }),
    ).toBeNull();
  });
});
