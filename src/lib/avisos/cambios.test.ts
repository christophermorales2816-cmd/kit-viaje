import { describe, expect, it } from "vitest";

import { TEXTOS_DE_LOS_AVISOS } from "@/i18n/avisos";

import { queCambio, TEMAS_POR_AVISO } from "./cambios";
import { TEMAS } from "./tipos";

/** Líneas reales del FCDO, de 2025 y 2026, con sus comillas y sus errores. */
describe("qué cambió en una recomendación del Reino Unido", () => {
  it.each([
    [
      "Updated information about the Mayon Volcano alert level (‘Safety and security’ page).",
      "actualiza",
      ["volcan"],
    ],
    [
      "New information about El Niño and water shortages in Papua New Guinea (‘Safety and security’ page).",
      "nueva",
      ["clima", "agua"],
    ],
    [
      "Removal of information about an earthquake in Panama ('Warnings and insurance' page).\n\n",
      "retira",
      ["terremoto"],
    ],
    [
      "Updated information about taking vapes into Thailand (See ‘Taking cigarettes or vapes into Thailand’ on ‘Entry requirements’ page)",
      "actualiza",
      ["vapeadores"],
    ],
    [
      "Information on the 7.0 magnitude earthquake in Mindanao and associated tsunami risk.",
      "actualiza",
      ["terremoto", "tsunami"],
    ],
  ] as const)("%s", (descripcion, cambio, temas) => {
    expect(queCambio(descripcion)).toEqual({ cambio, temas });
  });

  it("sin un asunto concreto, dice qué página cambió", () => {
    expect(
      queCambio(
        "Updated information about entry and exit requirements (‘Entry requirements’ page). ",
      ).temas,
    ).toEqual(["entrada"]);
    expect(
      queCambio(
        "Updated emergency services contact details in Iraq and the Kurdistan region of Iraq (‘Health’ and 'Getting help' pages).",
      ).temas,
    ).toEqual(["salud", "ayuda"]);
  });

  it("reconoce cuándo cambió a dónde desaconseja viajar, para más o para menos", () => {
    for (const descripcion of [
      "FCDO now advises against all travel to the Catatumbo region of Norte de Santander Department ('Warnings and insurance' page).",
      "FCDO no longer advises against all travel to the province of Kasaï Oriental.",
    ]) {
      expect(queCambio(descripcion).cambio).toBe("consejo");
    }

    // Repite el consejo que ya tenía: no lo cambió.
    expect(
      queCambio(
        "Updated information about ongoing protests and road blockades. FCDO continues to advise against all travel to the department of La Paz (‘Warnings and insurance’ page).",
      ),
    ).toEqual({ cambio: "actualiza", temas: ["protestas"] });
  });

  it("si suma una cosa y saca otra, es una actualización", () => {
    expect(
      queCambio(
        "Removal of expired road emergency declaration and addition of information on access to Cayambe volcano ('Warnings and insurance' and 'Safety and security' pages).",
      ).cambio,
    ).toBe("actualiza");
  });

  it("no confunde los ataques militares con una huelga", () => {
    expect(
      queCambio("Updated information about Russian missile and drone strikes")
        .temas,
    ).toEqual(["conflicto"]);
    expect(
      queCambio(
        "New information on strike action ('Warnings and insurance' page).",
      ).temas,
    ).toEqual(["huelga"]);
  });

  it("no pasa de tres temas", () => {
    const { temas } = queCambio(
      "This travel advice has been reviewed for accuracy with changes made throughout, including protests in Cuba, power outages and fuel and water shortages, crime",
    );

    expect(temas).toEqual(["protestas", "electricidad", "combustible"]);
    expect(temas).toHaveLength(TEMAS_POR_AVISO);
  });

  it("sin nada que reconocer, no inventa un tema", () => {
    expect(queCambio("")).toEqual({ cambio: "actualiza", temas: [] });
    expect(
      queCambio("Removal of information about Pope Leo XIV’s visit to Peru."),
    ).toEqual({ cambio: "retira", temas: [] });
  });

  it("cada tema tiene su texto en cada idioma, y ninguno sobra", () => {
    for (const t of Object.values(TEXTOS_DE_LOS_AVISOS)) {
      expect(Object.keys(t.temas).sort()).toEqual([...TEMAS].sort());
    }
  });
});
