import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { DatosEstructurados } from "@/components/sitio/datos-estructurados";

import { elSitio, migasDePan } from "./datos-estructurados";

const SITIO = "https://ejemplo.com";

describe("migasDePan", () => {
  it("arranca en la portada y numera los pasos con su dirección completa", () => {
    const migas = migasDePan([{ nombre: "Perú", ruta: "/guia/peru" }], SITIO);

    expect(migas.itemListElement).toEqual([
      {
        "@type": "ListItem",
        position: 1,
        name: "GlobalSunstone",
        item: `${SITIO}/`,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Perú",
        item: `${SITIO}/guia/peru`,
      },
    ]);
  });
});

describe("elSitio", () => {
  it("el sitio apunta a la marca que lo publica", () => {
    const [marca, sitio] = elSitio("Algo.", "es", SITIO);

    expect(sitio.publisher).toEqual({ "@id": marca["@id"] });
    expect(marca.logo).toBe(`${SITIO}/apple-icon.png`);
  });
});

describe("DatosEstructurados", () => {
  it("un texto no puede cerrar la etiqueta", () => {
    const html = renderToStaticMarkup(
      <DatosEstructurados
        datos={{ "@type": "Thing", name: "</script><b>hola</b>" }}
      />,
    );

    expect(html.match(/<\/script>/g)).toHaveLength(1);
    expect(html).not.toContain("<b>");

    const json = html.replace(/^<script[^>]*>|<\/script>$/g, "");
    expect(JSON.parse(json)["@graph"][0].name).toBe("</script><b>hola</b>");
  });
});
