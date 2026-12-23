import Anthropic from "@anthropic-ai/sdk";
import { betaJSONSchemaOutputFormat } from "@anthropic-ai/sdk/helpers/beta/json-schema";

/**
 * La traducción de la línea con que el Reino Unido describe cada cambio (spec,
 * 28.9), con la API de Claude.
 *
 * Nadie revisa la traducción antes de que salga, y quien la lee decide un viaje
 * con ella. Por eso pasa por `problemaDe`, que compara con el original lo que
 * se puede comparar sin entender el texto: las cifras, y las palabras que dan
 * vuelta un consejo. Si algo no coincide, el aviso sale sin resumen, con el
 * título de siempre: mejor un dato menos que uno equivocado.
 *
 * Sin "server-only", como ./lectores.ts: el script de GitHub corre fuera de
 * Next. La clave no está acá, la pasa quien llama.
 */

export interface Traductor {
  /** La línea en español. Rechaza si no hay una traducción en la que confiar. */
  traducir(pais: string, original: string, senal: AbortSignal): Promise<string>;
  /** Lo máximo que pueden tardar todas las traducciones de una carga, juntas. */
  esperaMs: number;
}

const MODELO = "claude-opus-5-6";

/**
 * Lo más largo que se traduce y lo más largo que se guarda. En 2026 la línea
 * más larga tuvo 747 caracteres y la mediana 107. El español ocupa más que el
 * inglés; el tope de la tabla es el mismo (migración de los resúmenes).
 */
export const LARGO_MAXIMO_DEL_ORIGINAL = 800;
export const LARGO_MAXIMO_DEL_RESUMEN = 1200;

const INSTRUCCIONES = `Traduces al español los cambios que publica la cancillería del Reino Unido (FCDO) en sus recomendaciones de viaje, para un sitio de viajes latinoamericano. Quien lee decide un viaje con esto y nadie revisa tu traducción antes de que se publique: tiene que decir lo mismo que el original, ni más ni menos.

Cada pedido trae el país y la línea que describe el cambio. Junto a tu traducción, el sitio ya muestra que la fuente es el Reino Unido, el país y la fecha.

- Empieza por el verbo, en pasado y sin nombrar al Reino Unido ni al FCDO: «Updated information about…» es «Actualizó la información sobre…»; «New information about…» y «Addition of information about…» son «Agregó información sobre…»; «Removal of information about…» es «Retiró la información sobre…». Si la línea cuenta un hecho y no un cambio en la recomendación, traduce el hecho.
- «Now advises against» es «Ahora desaconseja», «continues to advise against» es «Sigue desaconsejando» y «no longer advises against» es «Ya no desaconseja». «All travel» es «todo viaje» y «all but essential travel» es «todo viaje que no sea esencial». Usa siempre esas palabras.
- Las cifras quedan con los mismos dígitos y las mismas unidades, sin convertir millas ni horarios. Los números escritos en letras quedan en letras. En las fechas, el mes va en palabras, y no agregas el año si el original no lo trae.
- Los lugares van con su nombre en español si es el usual; si no, como están en el original.
- Deja afuera la referencia a la página de la recomendación, como «('Safety and security' page)». Si el original no dice nada más concreto que la página, nómbrala en español: «Actualizó la página de salud».
- Español neutro, en una sola oración si el original es una, sin dirigirte a quien lee y sin comentarios tuyos.`;

const FORMATO = betaJSONSchemaOutputFormat({
  type: "object",
  properties: {
    traduccion: {
      type: "string",
      description: "La línea traducida al español, sin nada más.",
    },
  },
  required: ["traduccion"],
  additionalProperties: false,
} as const);

/**
 * Las palabras que dan vuelta un consejo: si el original las dice, la
 * traducción también. Son las que piden las instrucciones.
 */
const NO_SE_PUEDE_PERDER: readonly (readonly [RegExp, RegExp, string])[] = [
  [/\bno longer advis/i, /\bya no desaconseja/i, "«ya no desaconseja»"],
  [/\badvis(?:es?|ing) against\b/i, /\bdesaconseja/i, "«desaconseja»"],
  [/\ball but essential\b/i, /\bque no sean? esencial/i, "«no esencial»"],
];

/** Las cifras de un texto, ordenadas y sin separador de miles: "1,000" es "1.000". */
function cifrasDe(texto: string): string {
  return (
    texto.replace(/(?<=\d)[.,\s](?=\d{3}(?!\d))/g, "").match(/\d+/g) ?? []
  )
    .toSorted()
    .join(" ");
}

/** Qué tiene de malo una traducción, o null si se puede publicar. */
export function problemaDe(
  original: string,
  traduccion: string,
): string | null {
  if (traduccion === "") return "vino vacía";
  if (traduccion.length > LARGO_MAXIMO_DEL_RESUMEN) return "es demasiado larga";
  if (/[<>\n]|https?:|www\./i.test(traduccion)) {
    return "trae un enlace o marcas, y es una línea de texto";
  }
  if (cifrasDe(original) !== cifrasDe(traduccion)) {
    return "no tiene las mismas cifras que el original";
  }

  const perdida = NO_SE_PUEDE_PERDER.find(
    ([ingles, espanol]) => ingles.test(original) && !espanol.test(traduccion),
  );
  return perdida ? `perdió ${perdida[2]}` : null;
}

/** Por qué falló un pedido, para el log: de lo más concreto a lo más general. */
function motivoDe(error: unknown): string {
  if (error instanceof Anthropic.AuthenticationError) {
    return "la API de Claude no acepta la clave ANTHROPIC_API_KEY";
  }
  if (error instanceof Anthropic.RateLimitError) {
    return "la API de Claude puso un límite de pedidos o de gasto";
  }
  if (
    error instanceof Anthropic.APIUserAbortError ||
    error instanceof Anthropic.APIConnectionTimeoutError
  ) {
    return "la API de Claude no contestó a tiempo";
  }
  if (error instanceof Anthropic.APIError) {
    return `la API de Claude respondió ${error.status ?? "con un error de red"}: ${error.message}`;
  }
  return error instanceof Error ? error.message : String(error);
}

export function traductorDeClaude(
  clave: string,
  esperaMs: number,
  // Solo para los tests: el pedido se arma y se lee igual que en producción.
  red?: typeof fetch,
): Traductor {
  const cliente = new Anthropic({
    apiKey: clave,
    maxRetries: 1,
    ...(red ? { fetch: red } : {}),
  });

  return {
    esperaMs,

    async traducir(pais, original, senal) {
      const respuesta = await cliente.beta.messages
        .parse(
          {
            model: MODELO,
            max_tokens: 4000,
            system: INSTRUCCIONES,
            messages: [
              { role: "user", content: `País: ${pais}\nCambio: ${original}` },
            ],
            output_config: { effort: "medium", format: FORMATO },
            // Los avisos hablan de atentados y de brotes. Si un filtro de
            // seguridad frena uno, la API lo intenta con otro modelo.
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
          },
          { signal: senal },
        )
        .catch((error: unknown) => {
          throw new Error(motivoDe(error), { cause: error });
        });

      // Cualquier otro final ("refusal", "max_tokens"…) puede traer un pedazo.
      if (respuesta.stop_reason !== "end_turn") {
        throw new Error(
          `la API de Claude no terminó la traducción (${respuesta.stop_reason})`,
        );
      }

      const traduccion = respuesta.parsed_output?.traduccion.trim() ?? "";
      const problema = problemaDe(original, traduccion);
      if (problema) {
        throw new Error(
          `la traducción ${problema} («${original}» → «${traduccion}»)`,
        );
      }

      return traduccion;
    },
  };
}

/**
 * El traductor con la clave del entorno, o null si no hay: sin clave la carga
 * anda igual, y los avisos salen con el título de siempre.
 */
export function traductorDelEntorno(esperaMs: number): Traductor | null {
  const clave = process.env.ANTHROPIC_API_KEY?.trim();
  return clave ? traductorDeClaude(clave, esperaMs) : null;
}
