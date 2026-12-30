import type { Metadata } from "next";

import { enumerar } from "@/lib/comidas/etiquetas";
import { NOMBRE_DEL_SITIO } from "@/lib/sitio/marca";

/**
 * Lo que un buscador llega a mostrar. No son límites de Google, que corta por
 * píxeles: son los largos desde los que suele recortar.
 */
export const LARGO_DEL_TITULO = 60;
export const LARGO_DE_LA_DESCRIPCION = 160;

/** Lo que la plantilla del layout le agrega a cada título. */
export const SUFIJO_DEL_TITULO = ` — ${NOMBRE_DEL_SITIO}`;

/**
 * La metadata de una página pública (spec, 19.10).
 *
 * `ruta` es la dirección principal de la página, sin parámetros: es la que
 * Google guarda cuando la misma página responde en varias. El clima de un país
 * tiene una por ciudad (`?ciudad=cusco`) y comparten casi dos tercios del
 * texto; sin esto, cada una compite con las demás.
 *
 * El nombre del sitio va al final del título solo si entra. Si no, Google
 * recorta lo que la persona buscaba para mostrar la marca, que igual sale
 * arriba del resultado.
 *
 * La vista previa al compartir no se arma acá: Next copia el título y la
 * descripción, y la imagen es la del layout raíz (src/app/opengraph-image.jpg).
 * Una página que defina su propio `openGraph` pierde esa imagen.
 */
export function metadatosDePagina({
  titulo,
  descripcion,
  ruta,
}: {
  titulo: string;
  descripcion: string;
  ruta: `/${string}`;
}): Metadata {
  const entraElNombre =
    !titulo.includes(NOMBRE_DEL_SITIO) &&
    titulo.length + SUFIJO_DEL_TITULO.length <= LARGO_DEL_TITULO;

  return {
    title: entraElNombre ? titulo : { absolute: titulo },
    description: descripcion,
    alternates: { canonical: ruta },
  };
}

/**
 * La primera opción que entra, de la más completa a la más corta. Si no entra
 * ninguna, la última.
 */
export function laQueEntre(opciones: readonly string[], largo: number): string {
  return opciones.find((texto) => texto.length <= largo) ?? opciones.at(-1)!;
}

/**
 * Una descripción con todos los nombres que entren, y cuántos quedan afuera:
 * "Lima, Cusco, Machu Picchu y 6 más". Con nombres propios de cada página, dos
 * descripciones que salen del mismo molde no dicen lo mismo.
 */
export function conLosQueEntren(
  nombres: readonly string[],
  armar: (lista: string) => string,
  yMas: (cantidad: number) => string,
): string {
  const opciones = nombres.map((_, afuera) => {
    const elegidos = nombres.slice(0, nombres.length - afuera);

    return armar(enumerar(afuera > 0 ? [...elegidos, yMas(afuera)] : elegidos));
  });

  return laQueEntre(opciones, LARGO_DE_LA_DESCRIPCION);
}
