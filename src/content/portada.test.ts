import { describe, expect, it } from "vitest";

import { allGuides } from "@/content/guias";
import { IDIOMAS } from "@/i18n/idiomas";
import { TEXTOS_DE_LA_PORTADA } from "@/i18n/portada";

import { IMPERDIBLES } from "./imperdibles";
import { TEMAS_DE_IMPERDIBLES } from "./portada";

/** Las tarjetas de la portada y lo que hay detrás de cada una (spec, 19.6). */

const GUIAS = new Map(allGuides().map((guia) => [guia.slug, guia]));

/** La frase de "Qué tener en cuenta" en las guías con aviso (spec, 15.8). */
const DESACONSEJADO = /gobiernos desaconsejan/;

const ELEGIDOS = Object.entries(IMPERDIBLES).flatMap(([tema, lugares]) =>
  lugares.map((elegido) => ({ tema, ...elegido })),
);

describe("temas de los imperdibles", () => {
  it("no repiten id: es su dirección", () => {
    const ids = TEMAS_DE_IMPERDIBLES.map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("tienen su tarjeta, y cada tarjeta lleva a una lista con lugares", () => {
    expect(TEMAS_DE_IMPERDIBLES.map(({ id }) => id).sort()).toEqual(
      Object.keys(IMPERDIBLES).sort(),
    );

    for (const [tema, lugares] of Object.entries(IMPERDIBLES)) {
      expect(lugares.length, tema).toBe(12);
    }
  });

  it("tienen su título y su descripción en cada idioma", () => {
    for (const idioma of IDIOMAS) {
      const { tarjetas } = TEXTOS_DE_LA_PORTADA[idioma];

      for (const { id } of TEMAS_DE_IMPERDIBLES) {
        expect(tarjetas[id].titulo, `${idioma}: ${id}`).toBeTruthy();
        expect(tarjetas[id].descripcion, `${idioma}: ${id}`).toBeTruthy();
      }
    }
  });
});

describe("los lugares elegidos", () => {
  it("están en su guía: la tarjeta lleva ahí", () => {
    for (const { tema, guia, lugar } of ELEGIDOS) {
      const ids = GUIAS.get(guia)?.places.map(({ id }) => id) ?? [];
      expect(ids, `${tema}: ${guia}/${lugar}`).toContain(lugar);
    }
  });

  it("no se repiten dentro de un tema", () => {
    for (const [tema, lugares] of Object.entries(IMPERDIBLES)) {
      const claves = lugares.map(({ guia, lugar }) => `${guia}/${lugar}`);
      expect(new Set(claves).size, tema).toBe(claves.length);
    }
  });

  it("no son de un país que su propia guía manda a pensar dos veces", () => {
    // Si nadie cumple el patrón, la frase cambió y este test no cuida nada.
    const conAviso = [...GUIAS.values()].filter((guia) =>
      DESACONSEJADO.test(JSON.stringify(guia)),
    );
    expect(conAviso.length).toBeGreaterThan(10);

    const slugs = new Set(conAviso.map(({ slug }) => slug));
    expect(ELEGIDOS.filter(({ guia }) => slugs.has(guia))).toEqual([]);
  });

  it("dicen por qué, en una línea y en el tuteo del sitio", () => {
    for (const { tema, guia, lugar, porque } of ELEGIDOS) {
      const donde = `${tema}: ${guia}/${lugar}`;
      expect(porque.length, donde).toBeLessThanOrEqual(110);
      expect(porque, donde).toMatch(/^[A-ZÁÉÍÓÚÑ].*\.$/);
      expect(porque, donde).not.toMatch(/\b(vos|llevá|mirá|tenés|podés)\b/i);
    }
  });
});
