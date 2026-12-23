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
    cambio: "nueva",
    temas: ["protestas", "vuelos"],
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
    expect([fcdo.cambio, fcdo.temas]).toEqual([
      "nueva",
      ["protestas", "vuelos"],
    ]);
    for (const otra of [eeuu, gdacs]) {
      expect([otra.cambio, otra.temas]).toEqual([null, null]);
    }
  });

  it("el resumen se lee de la base, y volver a subir el aviso no lo pisa", () => {
    const conResumen = {
      ...AVISOS[0],
      resumen: "Agregó información.",
    } as Aviso;
    const fila = filaDelAviso(conResumen, "");

    expect(fila).not.toHaveProperty("resumen");
    expect(avisoDeLaFila({ ...fila, resumen: "Agregó información." })).toEqual(
      conResumen,
    );
    expect(avisoDeLaFila({ ...fila, resumen: null })).toEqual(AVISOS[0]);
  });

  it("un aviso del Reino Unido de antes de los temas sigue siendo un aviso", () => {
    const fila = filaDelAviso(AVISOS[0], "");
    const generico = { cambio: "actualiza", temas: [] };

    expect(avisoDeLaFila({ ...fila, cambio: null, temas: null })).toMatchObject(
      generico,
    );
    // La base todavía sin las columnas.
    expect(
      avisoDeLaFila({ ...fila, cambio: undefined, temas: undefined }),
    ).toMatchObject(generico);
    // Un tema que este código no conoce.
    expect(
      avisoDeLaFila({ ...fila, temas: ["marcianos", "vuelos"] }),
    ).toMatchObject({ temas: ["vuelos"] });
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
