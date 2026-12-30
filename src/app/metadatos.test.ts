import type { Metadata } from "next";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { allCatalogos } from "@/content/comidas";
import { allGuides } from "@/content/guias";
import { CONTINENTES } from "@/content/guias/continentes";
import { TEMAS_DE_IMPERDIBLES } from "@/content/portada";
import {
  LARGO_DE_LA_DESCRIPCION,
  LARGO_DEL_TITULO,
  SUFIJO_DEL_TITULO,
} from "@/lib/sitio/metadatos";
import { voseoEn } from "@/test/voseo";

import sitemap from "./sitemap";

/**
 * Lo que ve Google de cada página del sitemap, con el contenido de verdad
 * (spec, 19.10). Un país o un plato nuevo entra solo.
 *
 * Las ciudades salen de la guía y no de la base, con la destacada primero: es
 * la que la página muestra por defecto.
 */
const sinCiudades = vi.hoisted(() => ({ valor: false }));

vi.mock("@/lib/supabase/cached", async () => {
  const { getGuide } = await import("@/content/guias");

  return {
    getDestinationsByCorridor: async (slug: string) =>
      sinCiudades.valor
        ? []
        : [...getGuide(slug)!.places]
            .sort((a, b) => Number(b.featured ?? 0) - Number(a.featured ?? 0))
            .map((lugar) => ({ slug: lugar.id, name: lugar.name })),
    pickDestination: (destinos: { slug: string }[], ciudad?: string) =>
      destinos.find(({ slug }) => slug === ciudad) ?? destinos[0],
  };
});

type Pagina = {
  generateMetadata: (props: never) => Promise<Metadata> | Metadata;
};

async function leer(
  pagina: Pagina,
  params: Record<string, string> = {},
  searchParams: Record<string, string> = {},
) {
  return pagina.generateMetadata({
    params: Promise.resolve(params),
    searchParams: Promise.resolve(searchParams),
  } as never);
}

const PAGINAS = new Map<string, Metadata>();
let preparar: Pagina;

beforeAll(async () => {
  const [
    portada,
    destinos,
    continente,
    tema,
    nosotros,
    vuelos,
    comidas,
    comidaDelPais,
    plato,
    guia,
    prepararPage,
  ] = await Promise.all([
    import("./page"),
    import("./destinos/page"),
    import("./destinos/[continente]/page"),
    import("./imperdibles/[tema]/page"),
    import("./nosotros/page"),
    import("./vuelos/page"),
    import("./que-comer/page"),
    import("./que-comer/[slug]/page"),
    import("./que-comer/[slug]/[plato]/page"),
    import("./guia/[slug]/page"),
    import("./guia/[slug]/preparar/page"),
  ]);
  preparar = prepararPage;

  PAGINAS.set("/", await leer(portada));
  PAGINAS.set("/destinos", await leer(destinos));
  PAGINAS.set("/nosotros", await leer(nosotros));
  PAGINAS.set("/vuelos", await leer(vuelos));
  PAGINAS.set("/que-comer", await leer(comidas));

  for (const { id } of CONTINENTES) {
    PAGINAS.set(`/destinos/${id}`, await leer(continente, { continente: id }));
  }
  for (const { id } of TEMAS_DE_IMPERDIBLES) {
    PAGINAS.set(`/imperdibles/${id}`, await leer(tema, { tema: id }));
  }
  for (const { slug, platos } of allCatalogos()) {
    PAGINAS.set(`/que-comer/${slug}`, await leer(comidaDelPais, { slug }));
    for (const { id } of platos) {
      PAGINAS.set(
        `/que-comer/${slug}/${id}`,
        await leer(plato, { slug, plato: id }),
      );
    }
  }
  for (const { slug } of allGuides()) {
    PAGINAS.set(`/guia/${slug}`, await leer(guia, { slug }));
    PAGINAS.set(`/guia/${slug}/preparar`, await leer(preparar, { slug }));
  }
});

function tituloDe({ title }: Metadata): string {
  return typeof title === "string"
    ? title
    : (title as { absolute: string }).absolute;
}

/** Los valores que aparecen más de una vez. */
function repetidos(valores: string[]): string[] {
  return valores.filter((valor, i) => valores.indexOf(valor) !== i);
}

describe("lo que ve un buscador", () => {
  it("están todas las páginas del sitemap", () => {
    // En los tests no hay dominio: las direcciones salen sin él.
    const rutas = sitemap().map(({ url }) => url);

    expect([...PAGINAS.keys()].sort()).toEqual(rutas.sort());
  });

  it("cada una dice cuál es su dirección principal", () => {
    for (const [ruta, { alternates }] of PAGINAS) {
      expect(alternates?.canonical, ruta).toBe(ruta);
    }
  });

  it("la dirección principal del clima no cambia con la ciudad, el título sí", async () => {
    const cusco = await leer(preparar, { slug: "peru" }, { ciudad: "cusco" });

    expect(tituloDe(cusco)).toContain("Cusco");
    expect(cusco.alternates?.canonical).toBe("/guia/peru/preparar");
  });

  it("sin ciudades en la base, no promete el clima", async () => {
    sinCiudades.valor = true;

    for (const { slug } of allGuides()) {
      const metadata = await leer(preparar, { slug });
      const texto = `${tituloDe(metadata)} ${metadata.description}`;

      expect(texto, slug).not.toMatch(/clima/i);
      expect(tituloDe(metadata).length, slug).toBeLessThanOrEqual(
        LARGO_DEL_TITULO,
      );
      expect(metadata.description!.length, slug).toBeLessThanOrEqual(
        LARGO_DE_LA_DESCRIPCION,
      );
    }

    sinCiudades.valor = false;
  });

  it("no hay dos títulos ni dos descripciones iguales", () => {
    const paginas = [...PAGINAS.values()];

    expect(repetidos(paginas.map(tituloDe))).toEqual([]);
    expect(repetidos(paginas.map((p) => p.description!))).toEqual([]);
  });

  it("las descripciones entran enteras y dicen algo", () => {
    for (const [ruta, { description }] of PAGINAS) {
      expect(description!.length, ruta).toBeLessThanOrEqual(
        LARGO_DE_LA_DESCRIPCION,
      );
      expect(description!.length, ruta).toBeGreaterThan(50);
    }
  });

  it("los títulos entran enteros, con el nombre del sitio si lo llevan", () => {
    for (const [ruta, { title }] of PAGINAS) {
      const visible =
        typeof title === "string"
          ? title + SUFIJO_DEL_TITULO
          : (title as { absolute: string }).absolute;

      expect(visible.length, `${ruta}: ${visible}`).toBeLessThanOrEqual(
        LARGO_DEL_TITULO,
      );
    }
  });

  it("hablan de tú", () => {
    for (const [ruta, metadata] of PAGINAS) {
      expect(
        voseoEn(`${tituloDe(metadata)} ${metadata.description}`),
        ruta,
      ).toEqual([]);
    }
  });
});
