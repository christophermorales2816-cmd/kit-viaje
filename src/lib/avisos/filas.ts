import {
  type Aviso,
  EVENTOS,
  type Evento,
  FUENTES,
  type Fuente,
} from "./tipos";

/** Una fila de la tabla `avisos` (supabase/migrations/20261207120000_avisos.sql). */
export interface FilaDeAviso {
  id: string;
  fuente: Fuente;
  pais: string;
  publicado: string;
  enlace: string;
  vigente: boolean;
  leido: string;
  nivel: number | null;
  evento: string | null;
  alerta: string | null;
}

export function filaDelAviso(aviso: Aviso, leido: string): FilaDeAviso {
  const { id, fuente, pais, publicado, enlace, vigente } = aviso;

  return {
    id,
    fuente,
    pais,
    publicado,
    enlace,
    vigente,
    leido,
    nivel: aviso.fuente === "eeuu" ? aviso.nivel : null,
    evento: aviso.fuente === "gdacs" ? aviso.evento : null,
    alerta: aviso.fuente === "gdacs" ? aviso.alerta : null,
  };
}

/**
 * El aviso de una fila leída de la base, o null si la fila no tiene forma de
 * aviso. La base ya lo garantiza con sus checks; esto es para que el panel no
 * se rompa si algún día no.
 */
export function avisoDeLaFila(valor: unknown): Aviso | null {
  const fila = valor as Partial<Record<keyof FilaDeAviso, unknown>> | null;
  if (typeof fila !== "object" || fila === null) return null;

  const { id, fuente, pais, publicado, enlace, vigente } = fila;
  if (
    typeof id !== "string" ||
    !FUENTES.includes(fuente as Fuente) ||
    typeof pais !== "string" ||
    typeof publicado !== "string" ||
    Number.isNaN(new Date(publicado).getTime()) ||
    typeof enlace !== "string" ||
    !enlace.startsWith("https://") ||
    typeof vigente !== "boolean"
  ) {
    return null;
  }

  const comun = {
    id,
    pais,
    publicado: new Date(publicado).toISOString(),
    enlace,
    vigente,
  };

  switch (fuente as Fuente) {
    case "fcdo":
      return { ...comun, fuente: "fcdo" };
    case "eeuu":
      return fila.nivel === 1 ||
        fila.nivel === 2 ||
        fila.nivel === 3 ||
        fila.nivel === 4
        ? { ...comun, fuente: "eeuu", nivel: fila.nivel }
        : null;
    case "gdacs":
      return EVENTOS.includes(fila.evento as Evento) &&
        (fila.alerta === "naranja" || fila.alerta === "roja")
        ? {
            ...comun,
            fuente: "gdacs",
            evento: fila.evento as Evento,
            alerta: fila.alerta,
          }
        : null;
  }
}
