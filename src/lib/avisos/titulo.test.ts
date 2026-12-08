import { describe, expect, it } from "vitest";

import { TEXTOS_DE_LOS_AVISOS } from "@/i18n/avisos";

import { tituloDelAviso } from "./titulo";

const t = TEXTOS_DE_LOS_AVISOS.es;

const COMUN = {
  id: "x",
  pais: "x",
  publicado: "2026-12-01T00:00:00.000Z",
  enlace: "https://example.org",
  vigente: true,
};

describe("el título de un aviso", () => {
  it("se arma con los datos, como en los ejemplos de la spec (28.2)", () => {
    expect(tituloDelAviso({ ...COMUN, fuente: "fcdo" }, t, "Perú")).toBe(
      "Reino Unido actualizó su recomendación de viaje para Perú",
    );
    expect(
      tituloDelAviso(
        { ...COMUN, fuente: "gdacs", evento: "TC", alerta: "roja" },
        t,
        "Filipinas",
      ),
    ).toBe("Alerta roja: ciclón tropical en Filipinas");
  });

  it("dice el nivel de Estados Unidos con sus palabras", () => {
    expect(
      tituloDelAviso({ ...COMUN, fuente: "eeuu", nivel: 3 }, t, "Guatemala"),
    ).toBe(
      "Estados Unidos actualizó su recomendación de viaje para Guatemala: nivel 3, reconsiderar el viaje",
    );
  });
});
