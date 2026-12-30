import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { FichaDePlato } from "@/components/comer/ficha-de-plato";
import { getCatalogo, getPlato, guiaDelCatalogo } from "@/content/comidas";
import { datosDelPlato, parametrosDePlatos } from "@/lib/comidas/datos";
import { TEXTOS_DE_COMIDAS } from "@/i18n/comidas";
import { textos } from "@/i18n/servidor";
import { DatosEstructurados } from "@/components/sitio/datos-estructurados";
import { migasDePan } from "@/lib/sitio/datos-estructurados";
import {
  LARGO_DE_LA_DESCRIPCION,
  LARGO_DEL_TITULO,
  laQueEntre,
  metadatosDePagina,
} from "@/lib/sitio/metadatos";

/**
 * La página de un plato (spec, 18.3).
 *
 * Es adonde llega un link compartido, quien recarga con la ficha abierta y
 * quien no tiene JavaScript. Desde el catálogo, la misma ficha se abre en una
 * ventana (@ficha/(.)[plato]). También es la que encuentra un buscador: "qué es
 * el takoyaki" tiene respuesta en una página propia.
 */

export function generateStaticParams() {
  return parametrosDePlatos();
}

export const dynamicParams = false;

export const revalidate = 86400;

export async function generateMetadata({
  params,
}: PageProps<"/que-comer/[slug]/[plato]">): Promise<Metadata> {
  const { slug, plato: id } = await params;
  const catalogo = getCatalogo(slug);
  const plato = catalogo && getPlato(catalogo, id);

  if (!catalogo || !plato) return {};

  const { country } = guiaDelCatalogo(catalogo);

  const t = (await textos(TEXTOS_DE_COMIDAS)).plato;

  return metadatosDePagina({
    titulo: laQueEntre(t.titulos(plato.nombre, country), LARGO_DEL_TITULO),
    descripcion: laQueEntre(
      t.descripciones(plato.resumen, country),
      LARGO_DE_LA_DESCRIPCION,
    ),
    ruta: `/que-comer/${catalogo.slug}/${plato.id}`,
  });
}

export default async function PaginaDelPlato({
  params,
}: PageProps<"/que-comer/[slug]/[plato]">) {
  const { slug, plato: id } = await params;
  const { catalogo, guia, plato, mencionesDelPlato } = await datosDelPlato(
    slug,
    id,
  );
  const t = await textos(TEXTOS_DE_COMIDAS);

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-6 py-12">
      <DatosEstructurados
        datos={migasDePan([
          { nombre: t.indice.titulo, ruta: "/que-comer" },
          { nombre: guia.country, ruta: `/que-comer/${catalogo.slug}` },
          {
            nombre: plato.nombre,
            ruta: `/que-comer/${catalogo.slug}/${plato.id}`,
          },
        ])}
      />
      <Link
        href={`/que-comer/${catalogo.slug}`}
        className="text-muted-foreground hover:text-foreground flex w-fit items-center gap-2 text-sm transition-colors"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {t.plato.volver(guia.country)}
      </Link>

      <FichaDePlato
        catalogo={catalogo}
        pais={guia.country}
        plato={plato}
        menciones={mencionesDelPlato}
        enVentana={false}
      />
    </main>
  );
}
