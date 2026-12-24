import { Landmark, Mountain } from "lucide-react";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  IMPERDIBLES_DE_CULTURA,
  IMPERDIBLES_DE_NATURALEZA,
  type TarjetaDeLaPortada,
} from "@/content/portada";
import { TEXTOS_DE_LA_PORTADA, type TextosDeLaPortada } from "@/i18n/portada";
import { textos } from "@/i18n/servidor";

import { EncabezadoDeSeccion } from "./encabezado-de-seccion";
import { TarjetaDeLaPortadaVista } from "./tarjeta-de-la-portada";

/**
 * Imperdibles (spec, 19.6): lo mejor de los destinos, por tema, en dos pestañas
 * —Cultura y Naturaleza— para que la sección no sea una pared de tarjetas. Cada
 * una lleva a la lista de su tema, elegida a mano (src/content/imperdibles.ts).
 *
 * El `id` es adonde vuelve la página de cada tema.
 */
export async function Imperdibles() {
  const t = await textos(TEXTOS_DE_LA_PORTADA);

  return (
    <section
      id="imperdibles"
      aria-labelledby="imperdibles-titulo"
      className="scroll-mt-16 bg-slate-50"
    >
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-16 md:py-20">
        <EncabezadoDeSeccion
          id="imperdibles-titulo"
          antetitulo={t.imperdibles.antetitulo}
          titulo={t.imperdibles.titulo}
        >
          {t.imperdibles.bajada}
        </EncabezadoDeSeccion>

        <Tabs defaultValue="cultura" className="gap-6">
          <TabsList
            aria-label={t.imperdibles.porTema}
            className="h-11 bg-slate-200/70"
          >
            <TabsTrigger value="cultura" className="px-5 text-[0.95rem]">
              <Landmark aria-hidden />
              {t.imperdibles.cultura}
            </TabsTrigger>
            <TabsTrigger value="naturaleza" className="px-5 text-[0.95rem]">
              <Mountain aria-hidden />
              {t.imperdibles.naturaleza}
            </TabsTrigger>
          </TabsList>

          <TabsContent value="cultura">
            <Tarjetas
              tarjetas={IMPERDIBLES_DE_CULTURA}
              textosDeCadaUna={t.tarjetas}
            />
          </TabsContent>

          <TabsContent value="naturaleza">
            <Tarjetas
              tarjetas={IMPERDIBLES_DE_NATURALEZA}
              textosDeCadaUna={t.tarjetas}
            />
          </TabsContent>
        </Tabs>
      </div>
    </section>
  );
}

function Tarjetas({
  tarjetas,
  textosDeCadaUna,
}: {
  tarjetas: TarjetaDeLaPortada[];
  textosDeCadaUna: TextosDeLaPortada["tarjetas"];
}) {
  return (
    <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {tarjetas.map((tarjeta) => (
        <li key={tarjeta.id}>
          <TarjetaDeLaPortadaVista
            tarjeta={tarjeta}
            texto={textosDeCadaUna[tarjeta.id]}
            sizes="(min-width: 1024px) 360px, (min-width: 640px) 50vw, 100vw"
            className="aspect-[16/10] sm:aspect-[4/3]"
          />
        </li>
      ))}
    </ul>
  );
}
