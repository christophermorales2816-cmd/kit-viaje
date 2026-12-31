import { NOMBRE_DEL_SITIO } from "@/lib/sitio/marca";
import { urlDelSitio } from "@/lib/sitio/url";

/**
 * Los datos que un buscador lee sin interpretar la página, en el vocabulario
 * de schema.org (spec, 19.10). Los dibuja <DatosEstructurados>.
 *
 * Solo lo que Google usa hoy y es cierto: el nombre del sitio, su logo y el
 * camino hasta cada página. No hay puntajes ni reseñas: los de las guías son
 * una opinión nuestra, y marcarlos como reseñas de usuarios va contra las
 * reglas de Google.
 */
export type DatosDeSchema = Record<string, unknown> & { "@type": string };

/** Un paso del camino: "Destinos", en /destinos. */
export interface Miga {
  nombre: string;
  ruta: `/${string}`;
}

/** El camino desde la portada, que Google muestra en lugar de la URL. */
export function migasDePan(
  migas: readonly Miga[],
  sitio: string = urlDelSitio() ?? "",
): DatosDeSchema {
  const pasos: Miga[] = [{ nombre: NOMBRE_DEL_SITIO, ruta: "/" }, ...migas];

  return {
    "@type": "BreadcrumbList",
    itemListElement: pasos.map(({ nombre, ruta }, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: nombre,
      item: `${sitio}${ruta}`,
    })),
  };
}

/** Quién es el sitio. Va solo en la portada. */
export function elSitio(
  descripcion: string,
  idioma: string,
  sitio: string = urlDelSitio() ?? "",
): DatosDeSchema[] {
  const url = `${sitio}/`;
  const marca = `${url}#marca`;

  return [
    {
      "@type": "Organization",
      "@id": marca,
      name: NOMBRE_DEL_SITIO,
      url,
      logo: `${sitio}/apple-icon.png`,
    },
    {
      "@type": "WebSite",
      name: NOMBRE_DEL_SITIO,
      url,
      description: descripcion,
      inLanguage: idioma,
      publisher: { "@id": marca },
    },
  ];
}
