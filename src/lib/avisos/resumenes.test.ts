import { describe, expect, it, vi } from "vitest";

import type { BaseDeAvisos } from "./carga";
import {
  AVISOS_A_RESUMIR,
  losQueSeResumen,
  resumirLosQueFaltan,
} from "./resumenes";
import type { Aviso, Lectura, Tema } from "./tipos";
import type { Traductor } from "./traductor";

const AHORA = new Date("2026-12-22T12:00:00Z");

function aviso(pais: string, publicado: string, temas: Tema[] = []): Aviso {
  return {
    id: `fcdo:${pais}`,
    fuente: "fcdo",
    pais,
    publicado,
    enlace: `https://www.gov.uk/foreign-travel-advice/${pais}`,
    vigente: true,
    cambio: "actualiza",
    temas,
  };
}

function lectura(...avisos: Aviso[]): Lectura {
  return {
    avisos,
    sinDatos: [],
    originales: new Map(avisos.map(({ id, pais }) => [id, `About ${pais}`])),
  };
}

const PERU = aviso("peru", "2026-12-20T00:00:00.000Z");
const CHILE = aviso("chile", "2026-12-21T00:00:00.000Z");

function baseDePrueba(listos: string[] = []) {
  const guardados: Record<string, string> = {};
  const base = {
    conResumen: vi.fn(async () => new Set(listos)),
    guardarResumen: vi.fn(async (id: string, resumen: string) => {
      guardados[id] = resumen;
    }),
  } satisfies Partial<BaseDeAvisos>;
  return { base: base as typeof base & BaseDeAvisos, guardados };
}

function traductorDePrueba() {
  const traducir = vi.fn<Traductor["traducir"]>(
    async (pais) => `Sobre ${pais}`,
  );
  return { traducir, esperaMs: 1_000 };
}

describe("losQueSeResumen", () => {
  it("son los más nuevos que van en el panel, del más nuevo al más viejo", () => {
    const paises = (l: Lectura) =>
      losQueSeResumen(l, AHORA).map(({ aviso: { pais } }) => pais);

    expect(
      paises(
        lectura(
          PERU,
          // Solo de requisitos de entrada: no va en el panel (28.8).
          aviso("francia", "2026-12-22T00:00:00.000Z", ["entrada"]),
          CHILE,
          // De hace más de 90 días.
          aviso("cuba", "2026-01-01T00:00:00.000Z"),
          { ...aviso("fiyi", "2026-12-22T00:00:00.000Z"), vigente: false },
        ),
      ),
    ).toEqual(["chile", "peru"]);
  });

  it("tiene un tope por carga", () => {
    const muchos = Array.from({ length: 39 }, (_, i) =>
      aviso(`pais-${i}`, "2026-12-01T11:00:00.000Z"),
    );
    expect(losQueSeResumen(lectura(...muchos), AHORA)).toHaveLength(
      AVISOS_A_RESUMIR,
    );
  });

  it("deja afuera lo que no tiene línea, o una demasiado larga", () => {
    const sin = { ...lectura(PERU), originales: new Map<string, string>() };
    const larga = {
      ...lectura(PERU),
      originales: new Map([[PERU.id, "a".repeat(900)]]),
    };
    expect(losQueSeResumen(sin, AHORA)).toEqual([]);
    expect(losQueSeResumen(larga, AHORA)).toEqual([]);
  });
});

describe("resumirLosQueFaltan", () => {
  it("traduce y guarda solo lo que todavía no está", async () => {
    const { base, guardados } = baseDePrueba([CHILE.id]);
    const traductor = traductorDePrueba();

    const resultado = await resumirLosQueFaltan(
      base,
      lectura(PERU, CHILE),
      traductor,
      AHORA,
    );

    expect(resultado).toEqual({ guardados: 1, fallas: [] });
    expect(guardados).toEqual({ [PERU.id]: "Sobre peru" });
    expect(traductor.traducir).toHaveBeenCalledTimes(1);
    expect(traductor.traducir.mock.calls[0].slice(0, 2)).toEqual([
      "peru",
      "About peru",
    ]);
  });

  it("si la base no contesta, no gasta en traducir", async () => {
    const { base } = baseDePrueba();
    base.conResumen.mockRejectedValue(new Error("no existe la columna"));
    const traductor = traductorDePrueba();

    await expect(
      resumirLosQueFaltan(base, lectura(PERU), traductor, AHORA),
    ).rejects.toThrow("no existe la columna");
    expect(traductor.traducir).not.toHaveBeenCalled();
  });

  it("que falle uno, al traducir o al guardar, no tira los demás", async () => {
    const { base, guardados } = baseDePrueba();
    const traductor = traductorDePrueba();
    traductor.traducir.mockImplementation(async (pais) => {
      if (pais === "chile") throw new Error("no contestó");
      return `Sobre ${pais}`;
    });
    base.guardarResumen.mockImplementationOnce(async () => {
      throw new Error("no se pudo guardar");
    });

    const resultado = await resumirLosQueFaltan(
      base,
      lectura(PERU, CHILE, aviso("fiyi", "2026-12-19T00:00:00.000Z")),
      traductor,
      AHORA,
    );

    expect(resultado).toEqual({
      guardados: 1,
      fallas: [
        { pais: "chile", motivo: "no contestó" },
        { pais: "peru", motivo: "no se pudo guardar" },
      ],
    });
    expect(guardados).toEqual({ "fcdo:fiyi": "Sobre fiyi" });
  });
});
