import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import fondo from "@/assets/portada/mar.jpg";
import { ExploradorDelGlobo } from "@/components/landing/explorador-del-globo";
import { Imperdibles } from "@/components/portada/imperdibles";
import { Noticias } from "@/components/portada/noticias";
import { PlanificaTuViaje } from "@/components/portada/planifica-tu-viaje";
import { PorContinente } from "@/components/portada/por-continente";
import { Button } from "@/components/ui/button";
import { allGuides, type DestinationGuide } from "@/content/guias";
import { continenteDeLaZona, rasgoDeLaGuia } from "@/content/guias/continentes";
import { TEXTOS_DE_LA_PORTADA } from "@/i18n/portada";
import { idiomaActual, textos } from "@/i18n/servidor";
import { TEXTOS_DEL_SITIO } from "@/i18n/sitio";
import { DatosEstructurados } from "@/components/sitio/datos-estructurados";
import { elSitio } from "@/lib/sitio/datos-estructurados";
import { metadatosDePagina } from "@/lib/sitio/metadatos";

/**
 * Página 1 — bienvenida (spec, sección 8.1).
 *
 * No habla del país. Esa es toda la idea: primero el mundo y el gesto de
 * elegir, después el destino. Quien llega acá todavía no pidió información de
 * Argentina; pedirle que lea sobre un país antes de haberlo elegido invierte
 * el orden natural.
 *
 * El fondo es una foto del mar (spec, 19.5), que la provee el dueño del sitio
 * y está en el repo sin metadatos. Entró detrás de la banda oscura sin rehacer
 * el layout, como estaba previsto (8.6), con un velo para que el texto blanco
 * se lea sobre el cielo, que es claro.
 *
 * Debajo del hero van las secciones (spec, 19.6), y todas funcionan: lo que
 * todavía no existe no se anuncia. La lista de destinos por zona está en
 * /destinos.
 */

/**
 * La portada se vuelve a armar cuando la carga trae los avisos del panel de
 * noticias, cada hora (spec, 28.8; src/app/api/avisos/cargar/route.ts). Esta
 * hora de vigencia es el respaldo, para cuando los carga el workflow de GitHub,
 * que no puede avisarle al sitio.
 */
export const revalidate = 3600;

const GUIAS = allGuides();

/**
 * El marcador de cada país sale de su destino destacado, que es la ciudad para
 * la que están calibrados los cálculos. No hace falta un campo nuevo: el test
 * de contenido ya garantiza que hay exactamente uno por guía.
 */
function base(guia: DestinationGuide) {
  return guia.places.find((place) => place.featured) ?? guia.places[0];
}

const DESTINOS = GUIAS.map((guia) => ({
  slug: guia.slug,
  href: `/guia/${guia.slug}`,
  label: guia.country,
  coords: base(guia).coords,
  zona: guia.subregion,
  detalle: rasgoDeLaGuia(guia),
}));

/**
 * Adónde mira el globo al cargar, antes de empezar a girar (spec, 14.9).
 *
 * La longitud es el promedio de los países de América y Europa: cae en el
 * Atlántico, y desde ahí se ven los dos continentes enteros. Es también lo que
 * ve quien entra sin JavaScript, para quien el globo no gira.
 *
 * La latitud no es un promedio sino el punto medio entre el marcador más al
 * norte y el más al sur. Queda fija mientras gira, y así los dos extremos
 * —Islandia y Nueva Zelanda, hoy— pasan a la misma distancia del centro,
 * unos 50°.
 * El promedio de todos caía en 29° norte, y el Río de la Plata giraba a 64°,
 * pegado al borde del disco.
 */
const INICIO: [number, number] = (() => {
  const lats = DESTINOS.map((destino) => destino.coords[0]);
  const atlanticos = GUIAS.filter((guia) =>
    ["america", "europa"].includes(continenteDeLaZona(guia.subregion).id),
  ).map((guia) => base(guia).coords[1]);

  return [
    (Math.max(...lats) + Math.min(...lats)) / 2,
    atlanticos.reduce((a, lon) => a + lon, 0) / atlanticos.length,
  ];
})();

/** Los mismos destinos, cada uno con el enlace a su planificador. */
const PLANIFICABLES = DESTINOS.map(({ label, href, zona }) => ({
  label,
  zona,
  href: `${href}/planificar`,
}));

export async function generateMetadata(): Promise<Metadata> {
  const t = (await textos(TEXTOS_DEL_SITIO)).metadatos;

  return metadatosDePagina({
    titulo: t.titulo,
    descripcion: t.descripcion,
    ruta: "/",
  });
}

export default async function Home() {
  // Sin guías no hay adónde ir, y es mejor que falle al construir que en la
  // cara del visitante.
  if (GUIAS.length === 0) {
    throw new Error("No hay ninguna guía en src/content/guias.");
  }

  const t = (await textos(TEXTOS_DE_LA_PORTADA)).hero;
  const { metadatos } = await textos(TEXTOS_DEL_SITIO);

  return (
    <main className="flex flex-1 flex-col">
      <DatosEstructurados
        datos={elSitio(metadatos.descripcion, await idiomaActual())}
      />
      {/*
        `-mt-16` sube el hero por debajo de la barra, que en la portada arranca
        transparente (spec, 19.1); el padding de arriba le devuelve ese lugar al
        contenido.

        `overflow-x-clip`: nada del globo puede correr la página de costado en
        el teléfono.

        Los números que cerraban esta banda se mudaron a /nosotros (19.4):
        debajo del hero ahora van las noticias.
      */}
      <section className="relative isolate -mt-16 overflow-x-clip text-white">
        <Image
          src={fondo}
          alt=""
          fill
          priority
          placeholder="blur"
          sizes="100vw"
          className="-z-20 object-cover object-[center_42%]"
        />
        {/*
          El velo: en el teléfono, parejo, porque el texto va centrado sobre el
          cielo; en la pantalla grande, más oscuro del lado del texto y más
          claro del lado del globo, para que se vea el mar.
        */}
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-slate-950/60 md:bg-transparent md:bg-linear-to-r md:from-slate-950/85 md:via-slate-950/55 md:to-slate-950/25"
        />
        <div
          aria-hidden
          className="absolute inset-x-0 bottom-0 -z-10 h-32 bg-linear-to-t from-slate-950/60 to-transparent"
        />

        <div className="mx-auto flex w-full max-w-6xl flex-col items-center gap-10 px-6 pt-28 pb-14 md:flex-row md:items-center md:justify-between md:gap-12 md:pt-32 md:pb-20">
          <div className="flex max-w-lg flex-col items-center gap-6 text-center md:items-start md:text-left">
            <h1 className="text-4xl font-semibold tracking-tight text-balance drop-shadow-sm md:text-6xl">
              {t.titulo}
            </h1>

            <p className="text-lg text-pretty text-white/90">{t.bajada}</p>

            <p className="text-sm text-pretty text-white/75">{t.detalle}</p>

            {/*
              Sobre la foto, el primario por defecto se perdería: `bg-primary`
              es oscuro en el tema claro. Se invierte a blanco en vez de usar
              el naranja del marcador, que en el globo significa "acá hay un
              destino".
            */}
            <Button
              asChild
              size="lg"
              className="bg-white text-slate-950 shadow-lg hover:bg-slate-200"
            >
              <Link href="/destinos">{t.elegirEntre(GUIAS.length)}</Link>
            </Button>
          </div>

          <ExploradorDelGlobo destinos={DESTINOS} inicio={INICIO} />
        </div>
      </section>

      {/*
        Debajo del hero, en este orden (spec, 19.6): primero las noticias, que
        reemplazan a la lista de destinos (ahora en /destinos), y después lo
        que invita a explorar. El planificador, que es la franja oscura, va
        antes que los continentes para no quedar pegado al pie.
      */}
      <Noticias />
      <Imperdibles />
      <PlanificaTuViaje destinos={PLANIFICABLES} />
      <PorContinente guias={GUIAS} />
    </main>
  );
}
