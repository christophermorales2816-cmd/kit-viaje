import { afterEach, describe, expect, it, vi } from "vitest";

import {
  problemaDe,
  traductorDeClaude,
  traductorDelEntorno,
} from "./traductor";

const SERBIA =
  "Updated information about the explosion in Barič on 12 December";
const SERBIA_EN_ESPANOL =
  "Actualizó la información sobre la explosión en Barič del 12 de diciembre";

/** Una respuesta de la API con la forma de verdad: el pensamiento y el JSON. */
function respuesta(texto: string, stop_reason = "end_turn"): Response {
  return Response.json({
    id: "msg_1",
    type: "message",
    role: "assistant",
    model: "claude-opus-5-6",
    content: [
      { type: "thinking", thinking: "", signature: "x" },
      { type: "text", text: texto, citations: null },
    ],
    stop_reason,
    stop_sequence: null,
    usage: { input_tokens: 700, output_tokens: 60 },
  });
}

function traducirCon(red: typeof fetch, original = SERBIA) {
  return traductorDeClaude("clave-de-prueba", 1_000, red).traducir(
    "serbia",
    original,
    AbortSignal.timeout(1_000),
  );
}

afterEach(() => vi.unstubAllEnvs());

describe("problemaDe", () => {
  it("acepta una traducción que dice lo mismo", () => {
    expect(problemaDe(SERBIA, SERBIA_EN_ESPANOL)).toBeNull();
    expect(
      problemaDe(
        "FCDO no longer advises against all but essential travel to areas within 10km of the border",
        "Ya no desaconseja todo viaje que no sea esencial a las zonas a menos de 10 km de la frontera",
      ),
    ).toBeNull();
    // El separador de miles cambia con el idioma; la cifra, no.
    expect(
      problemaDe("More than 1,500 cases", "Más de 1.500 casos"),
    ).toBeNull();
  });

  it("rechaza una cifra que cambió, que falta o que sobra", () => {
    for (const traduccion of [
      "Actualizó la información sobre la explosión en Barič del 13 de diciembre",
      "Actualizó la información sobre la explosión en Barič",
      "Actualizó la información sobre la explosión en Barič del 12 de diciembre de 2026",
    ]) {
      expect(problemaDe(SERBIA, traduccion)).toContain("cifras");
    }
  });

  it("rechaza un consejo dado vuelta", () => {
    expect(
      problemaDe(
        "FCDO no longer advises against all travel to Tyre",
        "Ahora desaconseja todo viaje a Tiro",
      ),
    ).toContain("ya no desaconseja");
    expect(
      problemaDe(
        "FCDO now advises against all but essential travel to Tyre",
        "Ahora desaconseja todo viaje a Tiro",
      ),
    ).toContain("no esencial");
    expect(
      problemaDe(
        "FCDO now advises against all travel to Tyre",
        "Actualizó la información sobre Tiro",
      ),
    ).toContain("desaconseja");
  });

  it("rechaza lo que no es una línea de texto", () => {
    expect(problemaDe("Updated", "")).toContain("vacía");
    expect(problemaDe("Updated", "Mira https://ejemplo.com")).not.toBeNull();
    expect(problemaDe("Updated", "<b>Actualizó</b>")).not.toBeNull();
    expect(problemaDe("Updated", "a".repeat(2_000))).toContain("larga");
  });
});

describe("traductorDeClaude", () => {
  it("manda el país y la línea, y devuelve la traducción", async () => {
    const red = vi.fn<typeof fetch>(async () =>
      respuesta(JSON.stringify({ traduccion: ` ${SERBIA_EN_ESPANOL} ` })),
    );

    expect(await traducirCon(red)).toBe(SERBIA_EN_ESPANOL);

    const [url, pedido] = red.mock.calls[0];
    const cuerpo = JSON.parse(String(pedido?.body));
    expect(String(url)).toContain("https://api.anthropic.com/v1/messages");
    expect(new Headers(pedido?.headers).get("authorization")).toBe(
      "Bearer clave-de-prueba",
    );
    expect(cuerpo.messages).toEqual([
      { role: "user", content: `País: serbia\nCambio: ${SERBIA}` },
    ]);
    expect(cuerpo.output_config.format.schema).toMatchObject({
      required: ["traduccion"],
      additionalProperties: false,
    });
  });

  it("no publica una traducción que no pasa los controles", async () => {
    await expect(
      traducirCon(async () =>
        respuesta(JSON.stringify({ traduccion: "Hubo 40 explosiones" })),
      ),
    ).rejects.toThrow("no tiene las mismas cifras");
  });

  it("no usa una respuesta sin terminar, aunque traiga texto", async () => {
    for (const final of ["refusal", "schema_enforcement_failed"]) {
      await expect(
        traducirCon(async () =>
          respuesta(JSON.stringify({ traduccion: SERBIA_EN_ESPANOL }), final),
        ),
      ).rejects.toThrow(`no terminó la traducción (${final})`);
    }
    // Un JSON cortado.
    await expect(
      traducirCon(async () => respuesta('{"traduccion": "Actua', "max_tokens")),
    ).rejects.toThrow();
  });

  it("dice qué pasó cuando la API falla", async () => {
    const error = (status: number, type: string) => async () =>
      Response.json(
        { type: "error", error: { type, message: "x" } },
        { status, headers: { "x-should-retry": "false" } },
      );

    await expect(
      traducirCon(error(401, "authentication_error")),
    ).rejects.toThrow("no acepta la clave");
    await expect(traducirCon(error(429, "rate_limit_error"))).rejects.toThrow(
      "límite",
    );
    await expect(traducirCon(error(500, "api_error"))).rejects.toThrow(
      "respondió 500",
    );
  });

  it("corta cuando se acaba el tiempo", async () => {
    const nuncaContesta: typeof fetch = (_url, pedido) =>
      new Promise((_, rechazar) => {
        pedido?.signal?.addEventListener("abort", () =>
          rechazar(new DOMException("cortado", "AbortError")),
        );
      });

    await expect(
      traductorDeClaude("clave", 20, nuncaContesta).traducir(
        "serbia",
        SERBIA,
        AbortSignal.timeout(20),
      ),
    ).rejects.toThrow("no contestó a tiempo");
  });
});

describe("traductorDelEntorno", () => {
  it("sin clave no hay traductor", () => {
    vi.stubEnv("ANTHROPIC_API_KEY", " ");
    expect(traductorDelEntorno(1_000)).toBeNull();

    vi.stubEnv("ANTHROPIC_API_KEY", "clave");
    expect(traductorDelEntorno(1_000)).not.toBeNull();
  });
});
