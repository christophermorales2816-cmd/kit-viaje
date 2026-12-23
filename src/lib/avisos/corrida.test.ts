import { describe, expect, it } from "vitest";

import type { BaseDeAvisos } from "./carga";
import {
  correr,
  fuentesAtrasadas,
  type Lector,
  type Registro,
} from "./corrida";
import type { Aviso, Fuente } from "./tipos";
import type { Traductor } from "./traductor";

const AHORA = new Date("2026-12-07T12:00:00Z");

function aviso(fuente: "fcdo" | "eeuu"): Aviso {
  return fuente === "fcdo"
    ? {
        id: "fcdo:peru:x",
        fuente,
        pais: "peru",
        publicado: "2026-12-01T00:00:00.000Z",
        enlace: "https://www.gov.uk/foreign-travel-advice/peru",
        vigente: true,
        cambio: "actualiza",
        temas: [],
      }
    : {
        id: "eeuu:PER:x",
        fuente,
        pais: "peru",
        publicado: "2026-12-01T00:00:00.000Z",
        enlace: "https://travel.state.gov/destination.per.html",
        vigente: true,
        nivel: 2,
      };
}

/** Una base en memoria, con la última lectura de cada fuente. */
function baseDePrueba(
  lecturas: Partial<Record<Fuente, string>>,
  { fallaBorrar = false, fallaLectura = false } = {},
) {
  const anotadas: Partial<Record<Fuente, string>> = {};
  const resumenes: Record<string, string> = {};

  const base: BaseDeAvisos = {
    async subir() {},
    async retirar() {},
    async borrar() {
      if (fallaBorrar) throw new Error("No se pudo borrar los avisos viejos.");
    },
    async anotarLectura(fuente, leida) {
      anotadas[fuente] = leida;
    },
    async ultimaLectura(fuente) {
      if (fallaLectura) throw new Error("No se pudo leer la última lectura.");
      return lecturas[fuente] ?? null;
    },
    async conResumen() {
      return new Set();
    },
    async guardarResumen(id, resumen) {
      resumenes[id] = resumen;
    },
  };

  return { base, anotadas, resumenes };
}

function registroDePrueba() {
  const lineas: string[] = [];
  const registro: Registro = {
    info: (m) => lineas.push(`info ${m}`),
    advertencia: (m) => lineas.push(`advertencia ${m}`),
    error: (m) => lineas.push(`error ${m}`),
  };
  return { registro, lineas };
}

const anda =
  (fuente: "fcdo" | "eeuu"): Lector =>
  async () => ({ avisos: [aviso(fuente)], sinDatos: [] });

const sinAlertas: Lector = async () => ({ avisos: [], sinDatos: [] });

const cae: Lector = async () => {
  throw new Error("respondió 503.");
};

describe("una corrida", () => {
  it("con todo andando, carga las tres y anota cada lectura", async () => {
    const { base, anotadas } = baseDePrueba({});
    const { registro, lineas } = registroDePrueba();

    const { caidas } = await correr(
      base,
      { fcdo: anda("fcdo"), eeuu: anda("eeuu"), gdacs: sinAlertas },
      AHORA,
      registro,
    );

    expect(caidas).toEqual([]);
    expect(Object.keys(anotadas).sort()).toEqual(["eeuu", "fcdo", "gdacs"]);
    expect(lineas.filter((l) => !l.startsWith("info"))).toEqual([]);
  });

  it("una fuente caída un rato no corta a las otras ni manda un mail", async () => {
    const { base, anotadas } = baseDePrueba({
      gdacs: "2026-12-07T09:00:00.000Z",
    });
    const { registro, lineas } = registroDePrueba();

    const { caidas } = await correr(
      base,
      { fcdo: anda("fcdo"), eeuu: anda("eeuu"), gdacs: cae },
      AHORA,
      registro,
    );

    expect(caidas).toEqual([]);
    expect(anotadas.gdacs).toBeUndefined();
    expect(anotadas.fcdo).toBe(AHORA.toISOString());
    expect(lineas).toContain("error gdacs: respondió 503.");
    expect(lineas.some((l) => l.startsWith("advertencia gdacs falló"))).toBe(
      true,
    );
  });

  it("más de 12 horas sin cargar, la corrida falla", async () => {
    const { base } = baseDePrueba({ fcdo: "2026-12-06T20:00:00.000Z" });
    const { registro } = registroDePrueba();

    const { caidas } = await correr(
      base,
      { fcdo: cae, eeuu: anda("eeuu"), gdacs: sinAlertas },
      AHORA,
      registro,
    );

    expect(caidas).toEqual([
      "fcdo (última carga buena: 2026-12-06T20:00:00.000Z)",
    ]);
  });

  it("una fuente que nunca cargó y falla, también", async () => {
    const { base } = baseDePrueba({});
    const { registro } = registroDePrueba();

    const { caidas } = await correr(
      base,
      { fcdo: anda("fcdo"), eeuu: anda("eeuu"), gdacs: cae },
      AHORA,
      registro,
    );

    expect(caidas).toEqual(["gdacs (última carga buena: ninguna)"]);
  });

  it("si la base no dice cuándo cargó, se avisa", async () => {
    const { base } = baseDePrueba(
      { fcdo: "2026-12-07T11:00:00.000Z" },
      { fallaLectura: true },
    );
    const { registro } = registroDePrueba();

    const { caidas } = await correr(
      base,
      { fcdo: cae, eeuu: anda("eeuu"), gdacs: sinAlertas },
      AHORA,
      registro,
    );

    expect(caidas).toEqual(["fcdo (última carga buena: ninguna)"]);
  });

  it("si borrar lo viejo falla, queda como advertencia", async () => {
    const { base } = baseDePrueba({}, { fallaBorrar: true });
    const { registro, lineas } = registroDePrueba();

    const { caidas } = await correr(
      base,
      { fcdo: anda("fcdo"), eeuu: anda("eeuu"), gdacs: sinAlertas },
      AHORA,
      registro,
    );

    expect(caidas).toEqual([]);
    expect(lineas).toContain(
      "advertencia No se pudo borrar los avisos viejos.",
    );
  });

  it("los países que la fuente no trajo quedan como advertencia", async () => {
    const { base } = baseDePrueba({});
    const { registro, lineas } = registroDePrueba();

    await correr(
      base,
      {
        fcdo: async () => ({ avisos: [], sinDatos: ["peru"] }),
        eeuu: anda("eeuu"),
        gdacs: sinAlertas,
      },
      AHORA,
      registro,
    );

    expect(
      lineas.some((l) =>
        l.startsWith("advertencia fcdo: no trajo nada para peru"),
      ),
    ).toBe(true);
  });

  it("lee las fuentes a la vez: una lenta no demora a las otras", async () => {
    const { base } = baseDePrueba({});
    const { registro, lineas } = registroDePrueba();
    const empezadas: string[] = [];

    let soltarFcdo!: () => void;
    const fcdo: Lector = () => {
      empezadas.push("fcdo");
      return new Promise((resolver) => {
        soltarFcdo = () => resolver({ avisos: [aviso("fcdo")], sinDatos: [] });
      });
    };
    const eeuu: Lector = async () => {
      empezadas.push("eeuu");
      return { avisos: [aviso("eeuu")], sinDatos: [] };
    };

    const corrida = correr(
      base,
      { fcdo, eeuu, gdacs: sinAlertas },
      AHORA,
      registro,
    );
    await Promise.resolve();
    expect(empezadas).toEqual(["fcdo", "eeuu"]);

    soltarFcdo();
    await corrida;

    // El log, igual, en el orden de las fuentes.
    expect(lineas.map((l) => l.split(":")[0])).toEqual([
      "info fcdo",
      "info eeuu",
      "info gdacs",
    ]);
  });

  it("puede cargar solo algunas fuentes", async () => {
    const { base, anotadas } = baseDePrueba({});
    const { registro } = registroDePrueba();

    await correr(base, { gdacs: sinAlertas }, AHORA, registro);

    expect(Object.keys(anotadas)).toEqual(["gdacs"]);
  });
});

describe("los resúmenes de una corrida", () => {
  const conLinea: Lector = async () => ({
    avisos: [aviso("fcdo")],
    sinDatos: [],
    originales: new Map([["fcdo:peru:x", "Updated information"]]),
  });
  const con = (traducir: Traductor["traducir"]): Traductor => ({
    traducir,
    esperaMs: 1_000,
  });

  it("traduce lo que trajo el Reino Unido", async () => {
    const { base, resumenes } = baseDePrueba({});
    const { registro, lineas } = registroDePrueba();

    await correr(
      base,
      { fcdo: conLinea, eeuu: anda("eeuu") },
      AHORA,
      registro,
      con(async () => "Actualizó la información"),
    );

    expect(resumenes).toEqual({ "fcdo:peru:x": "Actualizó la información" });
    expect(lineas.at(-1)).toBe("info fcdo: 1 resúmenes nuevos.");
  });

  it("que falle la traducción no es una fuente caída", async () => {
    const { base, anotadas, resumenes } = baseDePrueba({});
    const { registro, lineas } = registroDePrueba();

    const { caidas } = await correr(
      base,
      { fcdo: conLinea },
      AHORA,
      registro,
      con(async () => {
        throw new Error("la clave no sirve");
      }),
    );

    expect(caidas).toEqual([]);
    expect(anotadas.fcdo).toBe(AHORA.toISOString());
    expect(resumenes).toEqual({});
    expect(lineas.at(-1)).toContain(
      "advertencia fcdo: sin resumen para peru: la clave no sirve.",
    );
  });

  it("si la base no dice cuáles faltan, tampoco", async () => {
    const { base } = baseDePrueba({});
    base.conResumen = async () => {
      throw new Error("no existe la columna.");
    };
    const { registro, lineas } = registroDePrueba();

    const { caidas } = await correr(
      base,
      { fcdo: conLinea },
      AHORA,
      registro,
      con(async () => "x"),
    );

    expect(caidas).toEqual([]);
    expect(lineas.at(-1)).toBe(
      "advertencia fcdo: sin resúmenes nuevos. no existe la columna.",
    );
  });
});

describe("fuentesAtrasadas", () => {
  it("son las que no cargaron en las últimas 2 horas", async () => {
    const { base } = baseDePrueba({
      fcdo: "2026-12-07T11:41:00.000Z",
      eeuu: "2026-12-07T09:41:00.000Z",
    });

    expect(
      await fuentesAtrasadas(base, ["fcdo", "eeuu", "gdacs"], AHORA),
    ).toEqual(["eeuu", "gdacs"]);
  });

  it("si la base no contesta, todas", async () => {
    const { base } = baseDePrueba(
      { fcdo: "2026-12-07T11:41:00.000Z" },
      { fallaLectura: true },
    );

    expect(await fuentesAtrasadas(base, ["fcdo", "eeuu"], AHORA)).toEqual([
      "fcdo",
      "eeuu",
    ]);
  });
});
