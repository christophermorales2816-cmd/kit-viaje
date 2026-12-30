import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

import { allGuides, type GuidePlace } from "@/content/guias";
import { IMPERDIBLES } from "@/content/imperdibles";
import {
  rutaDelTema,
  TEMAS_DE_IMPERDIBLES,
  type TarjetaDeLaPortada,
} from "@/content/portada";
import { TEXTOS_DE_IMPERDIBLES } from "@/i18n/imperdibles";
import { TEXTOS_DE_LA_PORTADA } from "@/i18n/portada";
import { textos } from "@/i18n/servidor";
import { DatosEstructurados } from "@/components/sitio/datos-estructurados";
import { migasDePan } from "@/lib/sitio/datos-estructurados";
import { metadatosDePagina } from "@/lib/sitio/metadatos";

/**
 * Los imperdibles de un tema (spec, 19.6): adonde lleva cada tarjeta de la
 * portada. Doce lugares elegidos a mano, cada uno con el enlace a la guía de su
 * país.
 */

export function generateStaticParams() {
  return TEMAS_DE_IMPERDIBLES.map(({ id }) => ({ tema: id }));
}

export const dynamicParams = false;

const TOTAL_DE_LUGARES = allGuides().reduce(
  (suma, guia) => suma + guia.places.length,
  0,
);

function getTema(id: string): TarjetaDeLaPortada | undefined {
  return TEMAS_DE_IMPERDIBLES.find((tema) => tema.id === id);
}

interface LugarDelTema {
  lugar: GuidePlace;
  pais: string;
  href: string;
  porque: string;
}

/** Los lugares del tema con los datos de su guía. Que existan lo cuida el test. */
function lugaresDe(tema: TarjetaDeLaPortada): LugarDelTema[] {
  const guias = new Map(allGuides().map((guia) => [guia.slug, guia]));

  return IMPERDIBLES[tema.id].flatMap((elegido) => {
    const guia = guias.get(elegido.guia);
    const lugar = guia?.places.find(({ id }) => id === elegido.lugar);

    return guia && lugar
      ? [
          {
            lugar,
            pais: guia.country,
            href: `/guia/${guia.slug}`,
            porque: elegido.porque,
          },
        ]
      : [];
  });
}

export async function generateMetadata({
  params,
}: PageProps<"/imperdibles/[tema]">) {
  const tema = getTema((await params).tema);

  if (!tema) return {};

  const t = await textos(TEXTOS_DE_IMPERDIBLES);
  const { titulo, descripcion } = (await textos(TEXTOS_DE_LA_PORTADA)).tarjetas[
    tema.id
  ];

  const cantidad = IMPERDIBLES[tema.id].length;

  return metadatosDePagina({
    titulo: t.tituloParaBuscadores(titulo, cantidad),
    descripcion: t.descripcion(cantidad, descripcion),
    ruta: rutaDelTema(tema.id),
  });
}

export default async function ImperdiblesDelTema({
  params,
}: PageProps<"/imperdibles/[tema]">) {
  const tema = getTema((await params).tema);

  if (!tema) notFound();

  const t = await textos(TEXTOS_DE_IMPERDIBLES);
  const { tarjetas } = await textos(TEXTOS_DE_LA_PORTADA);
  const { titulo, descripcion } = tarjetas[tema.id];
  const lugares = lugaresDe(tema);

  return (
    <main className="flex flex-1 flex-col">
      <DatosEstructurados
        datos={migasDePan([{ nombre: titulo, ruta: rutaDelTema(tema.id) }])}
      />
      <header className="bg-slate-950 py-14 text-slate-100 md:py-20">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6">
          <nav aria-label={t.rutaDeNavegacion}>
            <ol className="flex flex-wrap items-center gap-2 text-sm text-slate-400">
              <li>
                <Link
                  href="/#imperdibles"
                  className="rounded-sm underline-offset-4 outline-none hover:text-white hover:underline focus-visible:ring-2 focus-visible:ring-orange-400/60"
                >
                  {t.imperdibles}
                </Link>
              </li>
              <li aria-hidden>/</li>
              <li aria-current="page" className="text-slate-200">
                {titulo}
              </li>
            </ol>
          </nav>

          <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-6xl">
            {titulo}
          </h1>
          <p className="max-w-2xl text-lg text-pretty text-slate-300">
            {descripcion}
          </p>
          <p className="text-sm text-slate-400">
            {t.seleccion(lugares.length, TOTAL_DE_LUGARES)}
          </p>
        </div>
      </header>

      <section
        aria-label={titulo}
        className="mx-auto flex w-full max-w-5xl flex-col gap-8 px-6 py-14"
      >
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {lugares.map(({ lugar, pais, href, porque }) => (
            <li key={`${href}/${lugar.id}`}>
              <Link
                href={href}
                className="group hover:bg-muted focus-visible:ring-ring/50 flex h-full flex-col gap-2 rounded-xl border p-5 transition-colors outline-none focus-visible:ring-[3px]"
              >
                <span className="text-xs font-semibold tracking-wide text-orange-700 uppercase">
                  {pais}
                </span>
                <h2 className="text-lg font-semibold tracking-tight">
                  {lugar.name}
                </h2>
                <p className="text-muted-foreground text-sm text-pretty">
                  {porque}
                </p>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-2 text-sm font-medium">
                  {t.verLaGuia(pais)}
                  <ArrowRight
                    aria-hidden
                    className="size-4 transition-transform group-hover:translate-x-0.5 motion-reduce:transition-none"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="text-muted-foreground max-w-3xl text-sm text-pretty">
          {t.antesDeReservar}
        </p>
      </section>

      <nav
        aria-label={t.otrosTemas}
        className="mx-auto flex w-full max-w-5xl flex-col gap-4 border-t px-6 py-10"
      >
        <h2 className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
          {t.otrosTemas}
        </h2>
        <ul className="flex flex-wrap gap-2">
          {TEMAS_DE_IMPERDIBLES.filter(({ id }) => id !== tema.id).map(
            ({ id }) => (
              <li key={id}>
                <Link
                  href={rutaDelTema(id)}
                  className="hover:bg-muted focus-visible:ring-ring/50 inline-flex items-center rounded-full border px-4 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-[3px]"
                >
                  {tarjetas[id].titulo}
                </Link>
              </li>
            ),
          )}
        </ul>
      </nav>
    </main>
  );
}
