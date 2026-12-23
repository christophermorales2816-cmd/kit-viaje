import { describe, expect, it } from "vitest";

import {
  avisosDeEeuu,
  avisosDeGdacs,
  avisosDelFcdo,
  MINIMO_DE_PAISES,
  urlDeGdacs,
} from "./fuentes";

/**
 * Las formas de las respuestas son las de las APIs en diciembre de 2026,
 * recortadas a los campos que se leen (spec, 28.6).
 */

/** Relleno hasta el mínimo de países, con países que no tienen guía. */
function relleno<T>(cuantos: number, uno: (i: number) => T): T[] {
  return Array.from({ length: cuantos }, (_, i) => uno(i));
}

function paisDelFcdo(
  slug: string,
  publicado: string,
  cambio = "Updated information about protests (‘Safety and security’ page).",
) {
  return {
    base_path: `/foreign-travel-advice/${slug}`,
    details: { change_description: cambio, country: { name: slug, slug } },
    public_updated_at: publicado,
    web_url: `https://www.gov.uk/foreign-travel-advice/${slug}`,
  };
}

function indiceDelFcdo(...paises: ReturnType<typeof paisDelFcdo>[]) {
  return {
    links: {
      children: [
        ...paises,
        ...relleno(MINIMO_DE_PAISES, (i) =>
          paisDelFcdo(`sin-guia-${i}`, "2026-12-01T10:00:00Z"),
        ),
      ],
    },
  };
}

describe("avisosDelFcdo", () => {
  it("toma el último cambio de cada país con guía", () => {
    const { avisos } = avisosDelFcdo(
      indiceDelFcdo(paisDelFcdo("peru", "2026-11-26T10:26:20Z")),
    );

    expect(avisos).toEqual([
      {
        id: "fcdo:peru:2026-11-26T10:26:20.000Z",
        fuente: "fcdo",
        pais: "peru",
        publicado: "2026-11-26T10:26:20.000Z",
        enlace: "https://www.gov.uk/foreign-travel-advice/peru",
        vigente: true,
        cambio: "actualiza",
        temas: ["protestas"],
      },
    ]);
  });

  it("trae la línea de cada cambio, limpia, para traducirla", () => {
    const { avisos, originales } = avisosDelFcdo(
      indiceDelFcdo(
        paisDelFcdo(
          "peru",
          "2026-11-26T10:26:20Z",
          "New information  about protests (‘Safety and security’ page).\r\n\r\n ",
        ),
      ),
    );

    expect([...(originales ?? [])]).toEqual([
      [
        avisos[0].id,
        "New information about protests (‘Safety and security’ page).",
      ],
    ]);
  });

  it("sin la descripción del cambio, el aviso entra igual", () => {
    const peru = paisDelFcdo("peru", "2026-11-26T10:26:20Z");
    const { avisos } = avisosDelFcdo(
      indiceDelFcdo({
        ...peru,
        details: { country: peru.details.country } as typeof peru.details,
      }),
    );

    expect(avisos[0]).toMatchObject({ cambio: "actualiza", temas: [] });
  });

  it("junta en una guía los países que la fuente separa", () => {
    const { avisos } = avisosDelFcdo(
      indiceDelFcdo(
        paisDelFcdo("israel", "2026-12-01T09:00:00Z"),
        paisDelFcdo("palestine", "2026-12-02T09:00:00Z"),
      ),
    );

    expect(avisos.map((aviso) => aviso.pais)).toEqual([
      "israel-y-palestina",
      "israel-y-palestina",
    ]);
  });

  it("dice qué guías no trajo, por si la fuente cambió un nombre", () => {
    const { sinDatos } = avisosDelFcdo(
      indiceDelFcdo(paisDelFcdo("peru", "2026-11-26T10:26:20Z")),
    );

    expect(sinDatos).toContain("argentina");
    expect(sinDatos).not.toContain("peru");
    // Sin página propia del FCDO: no es un nombre que cambió.
    expect(sinDatos).not.toContain("puerto-rico");
    expect(sinDatos).not.toContain("reino-unido");
  });

  it("no da por bueno un índice roto", () => {
    expect(() => avisosDelFcdo({ links: { children: [] } })).toThrow(
      /Parece roto/,
    );
    expect(() => avisosDelFcdo("<html>")).toThrow(/Parece roto/);
  });
});

function recomendacion(codigo: string, titulo: string, publicado: string) {
  return {
    Title: titulo,
    Link: `https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.${codigo}.html`,
    Category: "['XX']",
    Published: publicado,
    Updated: publicado,
  };
}

function apiDeEeuu(...items: ReturnType<typeof recomendacion>[]) {
  return [
    ...items,
    ...relleno(MINIMO_DE_PAISES, () =>
      recomendacion(
        "xxx",
        "Nowhere - Level 1: Exercise Normal Precautions",
        "2026-12-01T00:00:00Z",
      ),
    ),
  ];
}

describe("avisosDeEeuu", () => {
  it("saca el país de la dirección y el nivel del título", () => {
    const { avisos } = avisosDeEeuu(
      apiDeEeuu(
        recomendacion(
          "gtm",
          "Guatemala - Level 3: Reconsider Travel",
          "2026-11-30T19:00:00-05:00",
        ),
      ),
    );

    expect(avisos).toEqual([
      {
        id: "eeuu:GTM:2026-12-01T00:00:00.000Z",
        fuente: "eeuu",
        pais: "guatemala",
        publicado: "2026-12-01T00:00:00.000Z",
        enlace:
          "https://travel.state.gov/content/tsg_aem/us/en/home/international-travel/travel-advisories/destination.gtm.html",
        vigente: true,
        nivel: 3,
      },
    ]);
  });

  it("con dos entradas del mismo país, se queda con la última", () => {
    const { avisos } = avisosDeEeuu(
      apiDeEeuu(
        recomendacion(
          "ton",
          "Tonga - Level 1: Exercise Normal Precautions",
          "2026-06-01T00:00:00Z",
        ),
        recomendacion(
          "ton",
          "Tonga - Level 2: Exercise Increased Caution",
          "2026-11-01T00:00:00Z",
        ),
      ),
    );

    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({ pais: "tonga", nivel: 2 });
  });

  it("deja afuera las direcciones viejas, que no traen el código", () => {
    const vieja = {
      ...recomendacion(
        "ton",
        "Tonga - Level 1: Exercise Normal Precautions",
        "2026-06-01T00:00:00Z",
      ),
      Link: "https://travel.state.gov/content/travel/en/traveladvisories/traveladvisories/tonga-travel-advisory.html",
    };

    expect(avisosDeEeuu(apiDeEeuu(vieja)).avisos).toEqual([]);
  });

  it("Gaza y Cisjordania van a la guía de Israel y Palestina", () => {
    const { avisos, sinDatos } = avisosDeEeuu(
      apiDeEeuu(
        recomendacion(
          "xgz",
          "Gaza - Level 4: Do Not Travel",
          "2026-10-01T00:00:00Z",
        ),
      ),
    );

    expect(avisos[0]).toMatchObject({ pais: "israel-y-palestina", nivel: 4 });
    expect(sinDatos).not.toContain("israel-y-palestina");
  });

  it("no reclama recomendaciones que Estados Unidos no tiene", () => {
    const { sinDatos } = avisosDeEeuu(apiDeEeuu());

    expect(sinDatos).toContain("argentina");
    expect(sinDatos).not.toContain("estados-unidos");
    expect(sinDatos).not.toContain("puerto-rico");
    expect(sinDatos).not.toContain("islas-cook");
  });

  it("no da por buena una respuesta rota", () => {
    expect(() => avisosDeEeuu([])).toThrow(/Parece rota/);
    expect(() => avisosDeEeuu({ error: "x" })).toThrow(/Parece rota/);
  });
});

const AHORA = new Date("2026-12-07T12:00:00Z");

function evento(propiedades: Record<string, unknown>) {
  return {
    type: "Feature",
    properties: {
      eventtype: "TC",
      eventid: 1001345,
      alertlevel: "Red",
      iscurrent: "true",
      fromdate: "2026-11-30T00:00:00",
      url: {
        report:
          "https://www.gdacs.org/report.aspx?eventid=1001345&episodeid=10&eventtype=TC",
      },
      iso3: "PHL",
      affectedcountries: [
        { iso2: "PH", iso3: "PHL", countryname: "Philippines" },
      ],
      ...propiedades,
    },
  };
}

function gdacs(...eventos: ReturnType<typeof evento>[]) {
  return { type: "FeatureCollection", features: eventos };
}

describe("avisosDeGdacs", () => {
  it("un evento naranja o rojo es un aviso por país con guía", () => {
    const { avisos } = avisosDeGdacs(gdacs(evento({})), AHORA);

    expect(avisos).toEqual([
      {
        id: "gdacs:TC1001345:filipinas",
        fuente: "gdacs",
        pais: "filipinas",
        publicado: "2026-11-30T00:00:00.000Z",
        enlace:
          "https://www.gdacs.org/report.aspx?eventid=1001345&episodeid=10&eventtype=TC",
        vigente: true,
        evento: "TC",
        alerta: "roja",
      },
    ]);
  });

  it("vigente es lo que GDACS da como en curso", () => {
    const { avisos } = avisosDeGdacs(
      gdacs(evento({ iscurrent: "false", alertlevel: "Orange" })),
      AHORA,
    );

    expect(avisos[0]).toMatchObject({ vigente: false, alerta: "naranja" });
  });

  it("reparte un evento de varios países, sin repetir una guía", () => {
    const { avisos } = avisosDeGdacs(
      gdacs(
        evento({
          affectedcountries: [
            { iso3: "PHL" },
            { iso3: "JPN" },
            { iso3: "GUM" }, // Sin guía.
            { iso3: "ISR" },
            { iso3: "PSE" }, // La misma guía que Israel.
          ],
        }),
      ),
      AHORA,
    );

    expect(avisos.map((aviso) => aviso.pais)).toEqual([
      "filipinas",
      "japon",
      "israel-y-palestina",
    ]);
  });

  it("sin países afectados, usa el que GDACS le pone al evento", () => {
    // El terremoto de Turquía del 19 de diciembre de 2026, tal como llegó.
    const { avisos } = avisosDeGdacs(
      gdacs(
        evento({
          eventtype: "EQ",
          eventid: 1583419,
          alertlevel: "Orange",
          fromdate: "2026-12-19T21:36:22",
          iso3: "TUR",
          affectedcountries: [],
        }),
      ),
      new Date("2026-12-22T20:00:00Z"),
    );

    expect(avisos).toHaveLength(1);
    expect(avisos[0]).toMatchObject({
      id: "gdacs:EQ1583419:turquia",
      pais: "turquia",
      vigente: true,
      alerta: "naranja",
    });
  });

  it("deja afuera lo de alta mar, lo verde y lo de hace más de 90 días", () => {
    const { avisos } = avisosDeGdacs(
      gdacs(
        evento({ affectedcountries: [], iso3: "" }),
        evento({ alertlevel: "Green" }),
        evento({ eventtype: "DR", fromdate: "2022-09-21T00:00:00" }),
      ),
      AHORA,
    );

    expect(avisos).toEqual([]);
  });

  it("pasa el enlace a https", () => {
    const { avisos } = avisosDeGdacs(
      gdacs(
        evento({
          url: {
            report: "http://www.gdacs.org/report.aspx?eventtype=EQ&eventid=1",
          },
        }),
      ),
      AHORA,
    );

    expect(avisos[0].enlace).toBe(
      "https://www.gdacs.org/report.aspx?eventtype=EQ&eventid=1",
    );
  });

  it("sin cuerpo, GDACS dice que no hay eventos", () => {
    expect(avisosDeGdacs(null, AHORA).avisos).toEqual([]);
  });

  it("no da por buena una respuesta que no es una lista de eventos", () => {
    expect(() => avisosDeGdacs({ error: "x" }, AHORA)).toThrow();
  });

  it("pide los naranjas y rojos de los últimos 90 días, por página", () => {
    const url = new URL(urlDeGdacs(AHORA, 2));

    expect(url.searchParams.get("alertlevel")).toBe("Orange;Red");
    expect(url.searchParams.get("fromDate")).toBe("2026-09-08");
    expect(url.searchParams.get("toDate")).toBe("2026-12-07");
    expect(url.searchParams.get("pageNumber")).toBe("2");
  });
});
