import { describe, expect, it } from "vitest";

import { TEXTOS_DE_LOS_AVISOS } from "@/i18n/avisos";

import type { Cambio, Tema } from "./tipos";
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
    expect(
      tituloDelAviso(
        { ...COMUN, fuente: "fcdo", cambio: "actualiza", temas: [] },
        t,
        "Perú",
      ),
    ).toBe("Reino Unido actualizó su recomendación de viaje para Perú");
    expect(
      tituloDelAviso(
        { ...COMUN, fuente: "gdacs", evento: "TC", alerta: "roja" },
        t,
        "Filipinas",
      ),
    ).toBe("Alerta roja: ciclón tropical en Filipinas");
  });

  it("dice qué hizo el Reino Unido y sobre qué", () => {
    const titulo = (cambio: Cambio, temas: Tema[], pais: string): string =>
      tituloDelAviso({ ...COMUN, fuente: "fcdo", cambio, temas }, t, pais);

    expect(titulo("actualiza", ["volcan"], "Filipinas")).toBe(
      "Reino Unido actualizó su recomendación de viaje para Filipinas: volcanes",
    );
    expect(titulo("nueva", ["clima", "agua"], "Papúa Nueva Guinea")).toBe(
      "Reino Unido agregó información a su recomendación de viaje para Papúa Nueva Guinea: clima extremo y agua",
    );
    expect(titulo("retira", ["terremoto"], "Panamá")).toBe(
      "Reino Unido retiró información de su recomendación de viaje para Panamá: terremotos",
    );
    // El cambio de consejo no lleva temas.
    expect(titulo("consejo", ["fronteras"], "Colombia")).toBe(
      "Reino Unido cambió dónde desaconseja viajar en Colombia",
    );
  });

  it("con resumen es corto: qué hizo el Reino Unido lo dice el resumen", () => {
    const titulo = (cambio: Cambio, temas: Tema[]): string =>
      tituloDelAviso(
        { ...COMUN, fuente: "fcdo", cambio, temas, resumen: "Actualizó…" },
        t,
        "Serbia",
      );

    expect(titulo("actualiza", ["explosion"])).toBe("Serbia: explosiones");
    expect(titulo("consejo", ["fronteras"])).toBe(
      "Serbia: cambia dónde se desaconseja viajar",
    );
    expect(titulo("nueva", [])).toBe(
      "Serbia: cambios en la recomendación de viaje",
    );
  });

  it("dice el nivel de Estados Unidos con sus palabras", () => {
    expect(
      tituloDelAviso({ ...COMUN, fuente: "eeuu", nivel: 3 }, t, "Guatemala"),
    ).toBe(
      "Estados Unidos actualizó su recomendación de viaje para Guatemala: nivel 3, reconsiderar el viaje",
    );
  });
});
