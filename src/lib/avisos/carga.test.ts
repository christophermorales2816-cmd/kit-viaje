import { describe, expect, it } from "vitest";

import {
  type BaseDeAvisos,
  borrarLosViejos,
  cargarAvisos,
  estaAlDia,
  hayQueAvisar,
} from "./carga";
import type { Aviso } from "./tipos";

const AHORA = new Date("2026-12-07T12:00:00Z");

function aviso(pais: string, publicado: string, vigente = true): Aviso {
  return {
    id: `fcdo:${pais}:${publicado}`,
    fuente: "fcdo",
    pais,
    publicado,
    enlace: `https://www.gov.uk/foreign-travel-advice/${pais}`,
    vigente,
    cambio: "actualiza",
    temas: [],
  };
}

function baseDePrueba() {
  const llamadas: string[] = [];
  const subidos: Aviso[] = [];

  const base: BaseDeAvisos = {
    async subir(avisos, leido) {
      llamadas.push(`subir ${avisos.length} ${leido}`);
      subidos.push(...avisos);
    },
    async retirar(fuente, leido) {
      llamadas.push(`retirar ${fuente} ${leido}`);
    },
    async borrar(antesDe) {
      llamadas.push(`borrar ${antesDe}`);
    },
    async anotarLectura(fuente, leida) {
      llamadas.push(`anotar ${fuente} ${leida}`);
    },
    async ultimaLectura() {
      return null;
    },
    async conResumen() {
      return new Set();
    },
    async guardarResumen() {},
  };

  return { base, llamadas, subidos };
}

describe("cargarAvisos", () => {
  it("sube lo de los últimos 90 días y retira lo que la fuente ya no trae", async () => {
    const { base, llamadas, subidos } = baseDePrueba();

    const resultado = await cargarAvisos(
      base,
      "fcdo",
      [
        aviso("peru", "2026-11-26T10:26:20.000Z"),
        aviso("chile", "2026-09-08T12:00:00.000Z"), // Justo 90 días.
        aviso("bolivia", "2026-09-08T11:59:59.000Z"), // Uno de más.
      ],
      AHORA,
    );

    expect(subidos.map((a) => a.pais)).toEqual(["peru", "chile"]);
    expect(llamadas).toEqual([
      "subir 2 2026-12-07T12:00:00.000Z",
      "retirar fcdo 2026-12-07T12:00:00.000Z",
      "anotar fcdo 2026-12-07T12:00:00.000Z",
    ]);
    expect(resultado).toEqual({ subidos: 2, vigentes: 2 });
  });

  it("sin avisos nuevos, igual retira los que dejaron de estar", async () => {
    const { base, llamadas } = baseDePrueba();

    await cargarAvisos(base, "gdacs", [], AHORA);

    // Sin alertas también es una lectura buena: se anota igual.
    expect(llamadas).toEqual([
      "retirar gdacs 2026-12-07T12:00:00.000Z",
      "anotar gdacs 2026-12-07T12:00:00.000Z",
    ]);
  });

  it("no carga avisos de otra fuente", async () => {
    const { base, llamadas } = baseDePrueba();

    await expect(
      cargarAvisos(
        base,
        "eeuu",
        [aviso("peru", "2026-12-01T00:00:00.000Z")],
        AHORA,
      ),
    ).rejects.toThrow(/no se toca nada/);
    expect(llamadas).toEqual([]);
  });
});

describe("borrarLosViejos", () => {
  it("borra lo publicado hace más de 90 días", async () => {
    const { base, llamadas } = baseDePrueba();

    await borrarLosViejos(base, AHORA);

    expect(llamadas).toEqual(["borrar 2026-09-08T12:00:00.000Z"]);
  });
});

describe("hayQueAvisar", () => {
  it("una caída de un rato no merece un mail", () => {
    expect(hayQueAvisar("2026-12-07T11:00:00.000Z", AHORA)).toBe(false);
    expect(hayQueAvisar("2026-12-07T00:00:00.000Z", AHORA)).toBe(false); // 12 h justas.
  });

  it("más de 12 horas sin cargar, sí", () => {
    expect(hayQueAvisar("2026-12-06T23:59:59.000Z", AHORA)).toBe(true);
  });

  it("si nunca cargó o no se sabe cuándo, también", () => {
    expect(hayQueAvisar(null, AHORA)).toBe(true);
    expect(hayQueAvisar("no es una fecha", AHORA)).toBe(true);
  });

  it("lee la fecha como la devuelve Postgres", () => {
    expect(hayQueAvisar("2026-12-07 11:00:00+00", AHORA)).toBe(false);
  });
});

describe("estaAlDia", () => {
  it("cargó hace menos de 2 horas: el respaldo no hace falta", () => {
    expect(estaAlDia("2026-12-07T11:00:00.000Z", AHORA)).toBe(true);
    expect(estaAlDia("2026-12-07T10:00:01.000Z", AHORA)).toBe(true);
  });

  it("2 horas o más, o sin fecha que se entienda, sí", () => {
    expect(estaAlDia("2026-12-07T10:00:00.000Z", AHORA)).toBe(false);
    expect(estaAlDia(null, AHORA)).toBe(false);
    expect(estaAlDia("no es una fecha", AHORA)).toBe(false);
  });
});
