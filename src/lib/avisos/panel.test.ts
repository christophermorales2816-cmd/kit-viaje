import { describe, expect, it } from "vitest";

import { vaEnElPanel } from "./panel";
import type { Aviso, Tema } from "./tipos";

function delReinoUnido(...temas: Tema[]): Aviso {
  return {
    id: "x",
    fuente: "fcdo",
    pais: "francia",
    publicado: "2026-12-18T16:35:32.000Z",
    enlace: "https://www.gov.uk/foreign-travel-advice/france",
    vigente: true,
    cambio: "actualiza",
    temas,
  };
}

describe("qué avisos van en el panel", () => {
  it("deja afuera los que son solo de requisitos de entrada", () => {
    expect(vaEnElPanel(delReinoUnido("entrada"))).toBe(false);
  });

  it("deja entrar los que dicen algo más, o no dicen de qué son", () => {
    expect(vaEnElPanel(delReinoUnido("entrada", "seguridad"))).toBe(true);
    expect(vaEnElPanel(delReinoUnido("vapeadores"))).toBe(true);
    expect(vaEnElPanel(delReinoUnido())).toBe(true);
  });

  it("no toca los de las otras fuentes", () => {
    const { id, pais, publicado, enlace } = delReinoUnido();
    const comun = { id, pais, publicado, enlace, vigente: true };

    expect(vaEnElPanel({ ...comun, fuente: "eeuu", nivel: 3 })).toBe(true);
    expect(
      vaEnElPanel({
        ...comun,
        fuente: "gdacs",
        evento: "EQ",
        alerta: "naranja",
      }),
    ).toBe(true);
  });
});
