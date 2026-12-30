import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";

import { AvoidTable } from "@/components/preparar/avoid-table";
import { ChecklistSections } from "@/components/preparar/checklist-sections";
import { CitySwitcher } from "@/components/preparar/city-switcher";
import { ClimateBars } from "@/components/preparar/climate-bars";
import { FaqList } from "@/components/preparar/faq-list";
import { MonthCards } from "@/components/preparar/month-cards";
import { MonthStrip } from "@/components/preparar/month-strip";
import { PackingTips } from "@/components/preparar/packing-tips";
import { Button } from "@/components/ui/button";
import { getGuide } from "@/content/guias";
import { resolveClimateYear, summarizeYear } from "@/lib/prepare/climate-year";
import {
  getClimateProfiles,
  getClimateThresholds,
  getDestinationsByCorridor,
  getPackingCatalog,
  getPrecipThresholds,
  pickDestination,
} from "@/lib/supabase/cached";
import { TEXTOS_DE_LA_GUIA } from "@/i18n/guia";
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
 * Página 3 — "Condiciones actuales" (spec, sección 9).
 *
 * Va entre la guía y el planificador. La guía dice a qué país vas; esta dice
 * cuándo conviene ir y qué clima te toca cada mes. Recién después se eligen
 * fechas.
 *
 * ES POR CIUDAD, no por país (11.4). Antes mostraba siempre la ciudad base, así
 * que alguien leía "el mejor mes es mayo" pensando en Ushuaia y estaba leyendo
 * Buenos Aires. La ciudad va en la URL —`?ciudad=ushuaia`— para que la elección
 * se pueda compartir y para que el enlace al planificador la arrastre.
 *
 * DINÁMICA, no prerenderizada (9.4). La guía sí es estática porque su
 * contenido vive en el repo; esta lee cuatro tablas de Supabase. Con
 * generateStaticParams, un hipo de Supabase durante el build no rompe una
 * request: rompe el deploy entero.
 *
 * Leer `?ciudad=` la hace dinámica por request, así que el `revalidate` de
 * abajo no cachea la página. Lo que se cachea son las lecturas de la base
 * (src/lib/supabase/cached.ts): una hora, y un fallo no queda guardado.
 */
export const revalidate = 3600;

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/guia/[slug]/preparar">) {
  const { slug } = await params;
  const guia = getGuide(slug);

  if (!guia) return {};

  // El título nombra la ciudad: al compartir el link de Cusco, la vista previa
  // tiene que decir Cusco. Para Google, en cambio, la dirección principal es
  // una sola, sin `?ciudad=` (src/lib/sitio/metadatos.ts).
  const { ciudad } = await searchParams;
  const destinos = await getDestinationsByCorridor(guia.slug);
  const destino = pickDestination(
    destinos,
    typeof ciudad === "string" ? ciudad : undefined,
  );

  const t = (await textos(TEXTOS_DE_LA_GUIA)).metadatos.preparar;
  const pais = guia.country;
  const ruta = `/guia/${guia.slug}/preparar` as const;

  // Sin ciudad no hay clima que prometer: la página muestra el resto.
  if (!destino) {
    return metadatosDePagina({
      titulo: t.sinCiudad.titulo(pais),
      descripcion: t.sinCiudad.descripcion(pais),
      ruta,
    });
  }

  const { types } = guia.preparation.plug;
  const enchufe = types.charAt(0).toLowerCase() + types.slice(1);

  return metadatosDePagina({
    titulo: laQueEntre(t.titulos(destino.name, pais), LARGO_DEL_TITULO),
    descripcion: laQueEntre(
      t.descripciones(destino.name, pais, enchufe),
      LARGO_DE_LA_DESCRIPCION,
    ),
    ruta,
  });
}

export default async function PrepararPage({
  params,
  searchParams,
}: PageProps<"/guia/[slug]/preparar">) {
  const { slug } = await params;
  const guia = getGuide(slug);

  if (!guia) notFound();

  const { ciudad } = await searchParams;
  const destinos = await getDestinationsByCorridor(guia.slug);
  const destino = pickDestination(
    destinos,
    typeof ciudad === "string" ? ciudad : undefined,
  );

  // SIN CIUDADES NO SE DEVUELVE 404. El país existe y su guía está publicada:
  // lo que falta son filas en la base, que es un problema nuestro, no un link
  // mal escrito. Un 404 le dice al lector "esto no existe" y esconde la causa;
  // pasó exactamente eso con Bolivia, con la guía en producción y la migración
  // sin aplicar, y el 404 mandaba a una página que además decía que el único
  // corredor era Argentina.
  //
  // Es la misma decisión que la sección 5 tomó para las cotizaciones: se dice
  // que falta el dato y se muestra todo lo demás. Y acá "todo lo demás" es casi
  // toda la página, porque los consejos, las checklists, la tabla de qué evitar
  // y las preguntas frecuentes son del país y no dependen de la base.
  const hayCiudad = destino !== undefined;

  // En paralelo: son lecturas independientes, y cuando la caché está fría
  // encadenarlas sumaría round-trips a Supabase.
  const [perfiles, umbrales, umbralesDeLluvia, catalogo] = hayCiudad
    ? await Promise.all([
        getClimateProfiles(destino.id),
        getClimateThresholds(),
        getPrecipThresholds(),
        getPackingCatalog(),
      ])
    : [[], [], [], []];

  const meses = resolveClimateYear(perfiles, umbrales, umbralesDeLluvia);
  const resumen = summarizeYear(meses);
  const textosDeLaGuia = await textos(TEXTOS_DE_LA_GUIA);
  const t = textosDeLaGuia.preparar;
  return (
    <main className="flex flex-1 flex-col items-center gap-14 px-6 py-12 md:gap-20 md:py-16">
      <DatosEstructurados
        datos={migasDePan([
          { nombre: guia.country, ruta: `/guia/${guia.slug}` },
          {
            nombre: textosDeLaGuia.pagina.cierre.boton,
            ruta: `/guia/${guia.slug}/preparar`,
          },
        ])}
      />
      <header className="flex w-full max-w-5xl flex-col gap-8">
        <Link
          href={`/guia/${guia.slug}`}
          className="text-muted-foreground hover:text-foreground flex w-fit items-center gap-2 text-sm transition-colors"
        >
          <ArrowLeft className="size-4" />
          {textosDeLaGuia.volverALaGuia(guia.country)}
        </Link>

        <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-5xl">
          {t.titulo(destino?.name ?? guia.country)}
        </h1>

        {destino !== undefined && (
          <CitySwitcher
            guideSlug={guia.slug}
            destinations={destinos}
            current={destino}
            regionBySlug={Object.fromEntries(
              guia.places.map((place) => [place.id, place.region]),
            )}
          />
        )}

        <p className="bg-muted/40 rounded-2xl border p-6 text-lg text-pretty">
          {guia.preparation.quickAnswer}
        </p>

        {hayCiudad ? (
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl bg-border md:grid-cols-4">
            <Dato
              termino={t.rangoDelAno}
              valor={
                resumen.tempMin === null || resumen.tempMax === null
                  ? t.sinDato
                  : t.rango(
                      Math.round(resumen.tempMin),
                      Math.round(resumen.tempMax),
                    )
              }
            />
            {/*
            "Ninguno" y "s/d" no son lo mismo, y confundirlos es afirmar que
            falta un dato que sí está: Ushuaia tiene los doce meses cargados y
            ninguno califica como ideal, porque la mínima nunca llega a 10 °C.

            No se elige un "mejor entre los no ideales": cualquier ranking de
            eso sería inventado. La tira de temporadas y los gráficos están
            justo abajo para que el lector decida con los números a la vista.
          */}
            <Dato
              termino={t.mejorMes}
              valor={
                resumen.bestMonth?.longName ??
                (resumen.hasData ? t.ningunoIdeal : t.sinDato)
              }
            />
            <Dato termino={t.mesesIdeales} valor={String(resumen.idealCount)} />
            <Dato termino={t.enchufe} valor={guia.preparation.plug.types} />
          </dl>
        ) : (
          <DatosQueFaltan
            titulo={t.faltaElClima(guia.country)}
            detalle={t.faltaElClimaDetalle}
          />
        )}
      </header>

      <section
        aria-labelledby="claves"
        className="flex w-full max-w-5xl flex-col gap-4"
      >
        <h2 id="claves" className="text-2xl font-semibold tracking-tight">
          {t.claves}
        </h2>

        <ul className="flex flex-col gap-3">
          {guia.preparation.keyPoints.map((punto, i) => (
            <li
              key={i}
              className="text-muted-foreground border-l-2 pl-4 text-pretty"
            >
              {punto}
            </li>
          ))}
        </ul>
      </section>

      {hayCiudad && (
        <>
          <MonthStrip months={meses} />

          <ClimateBars months={meses} />

          <MonthCards
            months={meses}
            catalog={catalogo}
            adviceByBucket={guia.preparation.adviceByBucket}
          />
        </>
      )}

      <PackingTips
        dos={guia.preparation.tips.dos}
        donts={guia.preparation.tips.donts}
        country={guia.country}
      />

      <ChecklistSections sections={guia.preparation.checklists} />

      <AvoidTable rows={guia.preparation.avoid} country={guia.country} />

      <FaqList faq={guia.preparation.faq} country={guia.country} />

      {destino !== undefined && (
        <section className="bg-muted/40 flex w-full max-w-5xl flex-col items-center gap-4 rounded-2xl border p-8 text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-balance">
            {t.creaTuLista(destino.name)}
          </h2>

          <p className="text-muted-foreground max-w-xl text-sm text-pretty">
            {t.yaSabes(destino.name)}
          </p>

          {/*
          La ciudad viaja al planificador en la URL: quien acaba de leer el año
          de Ushuaia no tiene por qué volver a elegirla en la pantalla siguiente.
        */}
          <Button asChild size="lg">
            <Link href={`/guia/${guia.slug}/planificar?ciudad=${destino.slug}`}>
              {t.iniciarGenerador}
            </Link>
          </Button>

          <p className="text-muted-foreground text-xs text-pretty">
            {guia.dataScopeNote}
          </p>
        </section>
      )}
    </main>
  );
}

function Dato({ termino, valor }: { termino: string; valor: string }) {
  return (
    <div className="bg-background flex flex-col gap-1 p-5">
      <dt className="text-muted-foreground text-xs">{termino}</dt>
      <dd className="text-lg font-medium">{valor}</dd>
    </div>
  );
}

/**
 * Lo que se muestra cuando el país está publicado pero su clima no está en la
 * base todavía.
 *
 * Dice qué falta y de quién es el problema. No ofrece "reintentar" ni "volver
 * más tarde": no hay nada que el lector pueda hacer, y fingir que sí lo hay le
 * hace perder el tiempo.
 */
function DatosQueFaltan({
  titulo,
  detalle,
}: {
  titulo: string;
  detalle: string;
}) {
  return (
    <div className="rounded-xl border border-dashed p-6">
      <p className="font-medium">{titulo}</p>
      <p className="text-muted-foreground mt-2 text-sm text-pretty">
        {detalle}
      </p>
    </div>
  );
}
