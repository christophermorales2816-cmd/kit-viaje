import { describe, expect, it } from "vitest";

import { allGuides } from "@/content/guias";

import { CODIGOS_DE_LOS_PAISES } from "./paises";

describe("los códigos de los países", () => {
  it("están todas las guías, y ninguna más", () => {
    expect(Object.keys(CODIGOS_DE_LOS_PAISES).sort()).toEqual(
      allGuides()
        .map((guia) => guia.slug)
        .sort(),
    );
  });

  it("cada guía tiene al menos un código ISO, para GDACS", () => {
    for (const [slug, { iso3 }] of Object.entries(CODIGOS_DE_LOS_PAISES)) {
      expect(iso3.length, slug).toBeGreaterThan(0);
    }
  });

  it("tienen la forma de cada fuente", () => {
    for (const [slug, { iso3, fcdo }] of Object.entries(
      CODIGOS_DE_LOS_PAISES,
    )) {
      for (const codigo of iso3) expect(codigo, slug).toMatch(/^[A-Z]{3}$/);
      for (const codigo of fcdo)
        expect(codigo, slug).toMatch(/^[a-z]+(-[a-z]+)*$/);
    }
  });

  it("un código es de una sola guía", () => {
    for (const tipo of ["iso3", "fcdo"] as const) {
      const todos = Object.values(CODIGOS_DE_LOS_PAISES).flatMap(
        (codigos) => codigos[tipo],
      );
      expect(new Set(todos).size, tipo).toBe(todos.length);
    }
  });
});
