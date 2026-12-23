import {
  type Aviso,
  type Cambio,
  CAMBIOS,
  EVENTOS,
  type Evento,
  FUENTES,
  type Fuente,
  type Tema,
  TEMAS,
} from "./tipos";

/**
 * Lo que la carga sube de cada aviso a la tabla `avisos`
 * (supabase/migrations/20261207120000_avisos.sql y
 * 20261222210000_cambios_de_los_avisos.sql).
 *
 * La tabla tiene además `resumen`, que no va acá a propósito: la carga vuelve a
 * subir cada aviso todas las horas, y con esa columna borraría la traducción
 * que ya está. Se guarda aparte (`guardarResumen`, en ./supabase.ts).
 */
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
  cambio: string | null;
  temas: string[] | null;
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
    cambio: aviso.fuente === "fcdo" ? aviso.cambio : null,
    temas: aviso.fuente === "fcdo" ? aviso.temas : null,
  };
}

/**
 * El aviso de una fila leída de la base, o null si la fila no tiene forma de
 * aviso. La base ya lo garantiza con sus checks; esto es para que el panel no
 * se rompa si algún día no.
 */
export function avisoDeLaFila(valor: unknown): Aviso | null {
  const fila = valor as Partial<
    Record<keyof FilaDeAviso | "resumen", unknown>
  > | null;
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
      // Sin cambio ni temas —un aviso cargado antes de que existieran—, o con
      // un tema que este código no conoce, queda el título de siempre: que la
      // recomendación se actualizó es cierto igual.
      return {
        ...comun,
        fuente: "fcdo",
        cambio: CAMBIOS.includes(fila.cambio as Cambio)
          ? (fila.cambio as Cambio)
          : "actualiza",
        temas: Array.isArray(fila.temas)
          ? fila.temas.filter((tema): tema is Tema => TEMAS.includes(tema))
          : [],
        ...(typeof fila.resumen === "string" && fila.resumen !== ""
          ? { resumen: fila.resumen }
          : {}),
      };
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
