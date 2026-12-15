import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { BaseDeAvisos } from "@/lib/avisos/carga";
import type { Lector } from "@/lib/avisos/corrida";
import type { Fuente } from "@/lib/avisos/tipos";

const SECRETO = "a".repeat(64);

const lectores = vi.fn<() => Record<Fuente, Lector>>();
const base: BaseDeAvisos = {
  subir: vi.fn(async () => {}),
  retirar: vi.fn(async () => {}),
  borrar: vi.fn(async () => {}),
  anotarLectura: vi.fn(async () => {}),
  ultimaLectura: vi.fn(async () => null),
};

vi.mock("@/lib/supabase/admin", () => ({ adminClient: () => ({}) }));
vi.mock("@/lib/avisos/supabase", () => ({ baseDeSupabase: () => base }));
vi.mock("@/lib/avisos/lectores", () => ({
  lectoresDeLaRed: () => lectores(),
}));

import { POST } from "./route";

const vacio: Lector = async () => ({ avisos: [], sinDatos: [] });
const cae: Lector = async () => {
  throw new Error("respondió 503.");
};

function pedir(autorizacion?: string) {
  return POST(
    new Request("http://localhost/api/avisos/cargar", {
      method: "POST",
      headers: autorizacion ? { authorization: autorizacion } : {},
    }),
  );
}

beforeEach(() => {
  vi.stubEnv("CRON_SECRET", SECRETO);
  lectores.mockReturnValue({ fcdo: vacio, eeuu: vacio, gdacs: vacio });
  vi.spyOn(console, "log").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe("POST /api/avisos/cargar", () => {
  it("con el secreto, carga las tres fuentes", async () => {
    const respuesta = await pedir(`Bearer ${SECRETO}`);
    const cuerpo = await respuesta.json();

    expect(respuesta.status).toBe(200);
    expect(respuesta.headers.get("cache-control")).toBe("no-store");
    expect(cuerpo.caidas).toEqual([]);
    expect(base.anotarLectura).toHaveBeenCalledTimes(3);
  });

  it("sin el secreto, o con otro, no toca nada", async () => {
    for (const autorizacion of [
      undefined,
      SECRETO,
      `Bearer ${SECRETO.slice(1)}`,
      `Bearer ${SECRETO}x`,
      "Bearer ",
    ]) {
      const respuesta = await pedir(autorizacion);
      expect(respuesta.status).toBe(401);
    }

    expect(lectores).not.toHaveBeenCalled();
    expect(base.anotarLectura).not.toHaveBeenCalled();
  });

  it("si CRON_SECRET falta o es corto, no atiende a nadie", async () => {
    for (const valor of ["", "corto"]) {
      vi.stubEnv("CRON_SECRET", valor);
      const respuesta = await pedir(`Bearer ${valor}`);
      expect(respuesta.status).toBe(503);
    }

    expect(lectores).not.toHaveBeenCalled();
  });

  it("una fuente que nunca cargó y falla responde 500, y las otras cargan igual", async () => {
    lectores.mockReturnValue({ fcdo: vacio, eeuu: vacio, gdacs: cae });

    const respuesta = await pedir(`Bearer ${SECRETO}`);
    const cuerpo = await respuesta.json();

    expect(respuesta.status).toBe(500);
    expect(cuerpo.caidas).toEqual(["gdacs (última carga buena: ninguna)"]);
    expect(cuerpo.lineas).toContain("Error: gdacs: respondió 503.");
    expect(base.anotarLectura).toHaveBeenCalledTimes(2);
  });
});
