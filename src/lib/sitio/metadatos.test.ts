import { describe, expect, it } from "vitest";

import {
  conLosQueEntren,
  LARGO_DE_LA_DESCRIPCION,
  laQueEntre,
  metadatosDePagina,
} from "./metadatos";

const pagina = (titulo: string) =>
  metadatosDePagina({ titulo, descripcion: "Algo.", ruta: "/guia/peru" });

describe("metadatosDePagina", () => {
  it("deja que la plantilla agregue el nombre del sitio cuando entra", () => {
    expect(pagina("Viajar a Perú").title).toBe("Viajar a Perú");
  });

  it("lo saca cuando el título ya es largo", () => {
    const largo = "Clima en Lima (Perú) mes a mes: cuándo ir y qué llevar";

    expect(pagina(largo).title).toEqual({ absolute: largo });
  });

  it("no repite el nombre del sitio", () => {
    expect(pagina("Qué es GlobalSunstone").title).toEqual({
      absolute: "Qué es GlobalSunstone",
    });
  });

  it("da la dirección principal", () => {
    expect(pagina("x").alternates).toEqual({ canonical: "/guia/peru" });
  });

  it("no define openGraph: la página perdería la imagen del layout", () => {
    expect(pagina("x")).not.toHaveProperty("openGraph");
  });
});

describe("laQueEntre", () => {
  it("elige la primera que entra, y si no entra ninguna, la última", () => {
    expect(laQueEntre(["abcdef", "abc", "a"], 3)).toBe("abc");
    expect(laQueEntre(["abcdef", "abcd"], 3)).toBe("abcd");
  });
});

describe("conLosQueEntren", () => {
  const armar = (lista: string) => `Lugares: ${lista}.`;
  const yMas = (cantidad: number) => `${cantidad} más`;

  it("nombra todos si entran", () => {
    expect(conLosQueEntren(["Lima", "Cusco"], armar, yMas)).toBe(
      "Lugares: Lima y Cusco.",
    );
  });

  it("si no, cuenta los que quedaron afuera", () => {
    const nombres = Array.from({ length: 30 }, (_, i) => `Ciudad ${i + 1}`);
    const texto = conLosQueEntren(nombres, armar, yMas);
    const nombrados = texto.match(/Ciudad \d+/g)!.length;

    expect(texto.length).toBeLessThanOrEqual(LARGO_DE_LA_DESCRIPCION);
    expect(texto).toContain(` y ${30 - nombrados} más.`);
  });
});
