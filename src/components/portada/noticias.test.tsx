import { describe, expect, it } from "vitest";

import { TEXTOS_DE_LOS_AVISOS } from "@/i18n/avisos";
import { TEXTOS_DE_LA_PORTADA } from "@/i18n/portada";
import type { Aviso } from "@/lib/avisos/tipos";
import { renderizar } from "@/test/renderizar";

import { PanelDeAvisos } from "./noticias";

const t = TEXTOS_DE_LA_PORTADA.es.noticias;
const textosDeLosAvisos = TEXTOS_DE_LOS_AVISOS.es;

const CICLON: Aviso = {
  id: "gdacs:TC1:filipinas",
  fuente: "gdacs",
  pais: "filipinas",
  publicado: "2026-11-30T00:00:00.000Z",
  enlace: "https://www.gdacs.org/report.aspx?eventid=1",
  vigente: true,
  evento: "TC",
  alerta: "roja",
};

const PERU: Aviso = {
  id: "fcdo:peru:2026-11-26T10:26:20.000Z",
  fuente: "fcdo",
  pais: "peru",
  publicado: "2026-11-26T10:26:20.000Z",
  enlace: "https://www.gov.uk/foreign-travel-advice/peru",
  vigente: true,
  cambio: "actualiza",
  temas: ["protestas"],
};

function panel(columnas: Parameters<typeof PanelDeAvisos>[0]["columnas"]) {
  return renderizar(
    <PanelDeAvisos
      columnas={columnas}
      t={t}
      textosDeLosAvisos={textosDeLosAvisos}
    />,
  );
}

describe("el panel de avisos", () => {
  it("muestra cada aviso con su título, su fuente, su fecha y su enlace", async () => {
    const html = await panel({ clima: [CICLON], cancillerias: [PERU] });

    expect(html).toContain("Alerta roja: ciclón tropical en Filipinas");
    expect(html).toContain(
      "Reino Unido actualizó su recomendación de viaje para Perú: protestas",
    );
    expect(html).toContain("Cancillería del Reino Unido (FCDO)");
    expect(html).toContain("26 de noviembre de 2026");
    expect(html).toContain(
      'href="https://www.gov.uk/foreign-travel-advice/peru"',
    );
    expect(html).toContain('rel="noopener noreferrer"');
  });

  it("con resumen, dice qué cambió, que es una traducción y de dónde sale", async () => {
    const html = await panel({
      clima: [],
      cancillerias: [
        { ...PERU, resumen: "Actualizó la información sobre <las protestas>." },
      ],
    });

    expect(html).toContain("Perú: protestas");
    expect(html).not.toContain("Reino Unido actualizó");
    // Es texto de afuera: se escapa.
    expect(html).toContain(
      "Actualizó la información sobre &lt;las protestas&gt;.",
    );
    expect(html).toContain(t.traduccion);
    expect(html).toContain(t.verElOriginal);
    // La atribución que pide la Open Government Licence.
    expect(html).toContain(t.nombreDeLaLicencia);
  });

  it("sin resumen no habla de traducciones ni de su licencia", async () => {
    const html = await panel({ clima: [CICLON], cancillerias: [PERU] });

    expect(html).not.toContain(t.traduccion);
    expect(html).not.toContain(t.nombreDeLaLicencia);
  });

  it("dice cuando una columna no tiene avisos, sin inventar ninguno", async () => {
    const html = await panel({ clima: [], cancillerias: [PERU] });

    expect(html).toContain(t.clima.vacio);
    expect(html).not.toContain(t.cancillerias.vacio);
  });

  it("deja afuera un aviso de un país sin guía", async () => {
    const html = await panel({
      clima: [{ ...CICLON, pais: "atlantida" }],
      cancillerias: [],
    });

    expect(html).toContain(t.clima.vacio);
    expect(html).not.toContain("atlantida");
  });

  it("sin la base, lo dice", async () => {
    const html = await panel(null);

    expect(html).toContain(t.sinDatos);
  });
});
