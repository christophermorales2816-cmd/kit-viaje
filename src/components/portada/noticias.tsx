import { CloudLightning, ExternalLink, Megaphone } from "lucide-react";
import { PHASE_PRODUCTION_BUILD } from "next/constants";

import { getGuide } from "@/content/guias";
import { TEXTOS_DE_LOS_AVISOS, type TextosDeLosAvisos } from "@/i18n/avisos";
import { TEXTOS_DE_LA_PORTADA, type TextosDeLaPortada } from "@/i18n/portada";
import { textos } from "@/i18n/servidor";
import { avisosDelPanel } from "@/lib/avisos/base";
import type { Aviso } from "@/lib/avisos/tipos";
import { tituloDelAviso } from "@/lib/avisos/titulo";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import { EncabezadoDeSeccion } from "./encabezado-de-seccion";

/**
 * Noticias para viajeros (spec, 19.6 y 28): lo primero debajo del hero.
 *
 * Por ahora tiene los avisos (28.2), en dos columnas: las alertas de clima y
 * desastres de GDACS, que son lo urgente, y los cambios en las
 * recomendaciones de las cancillerías, que llegan de a varios por día. En una
 * sola lista, un ciclón de hace tres días quedaría debajo de diez
 * actualizaciones del Reino Unido. Los artículos del blog son el paso
 * siguiente (28.5).
 *
 * Los del Reino Unido llevan un resumen de qué cambió, traducido (28.9). Por eso
 * la fuente y la fecha van arriba de cada aviso: el resumen dice "Actualizó…"
 * sin decir quién, y quién es lo primero que se lee.
 *
 * Los avisos se cargan cada hora (src/app/api/avisos/cargar/route.ts, que
 * llama Supabase), y esa carga hace que la portada se vuelva a armar.
 */

/** Cuántos avisos muestra cada columna: los más nuevos. */
export const AVISOS_POR_COLUMNA = 5;

export async function Noticias() {
  const t = (await textos(TEXTOS_DE_LA_PORTADA)).noticias;
  const textosDeLosAvisos = await textos(TEXTOS_DE_LOS_AVISOS);

  return (
    <section aria-labelledby="noticias-titulo" className="bg-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-16 md:py-20">
        <EncabezadoDeSeccion
          id="noticias-titulo"
          antetitulo={t.antetitulo}
          titulo={t.titulo}
        >
          {t.bajada}
        </EncabezadoDeSeccion>

        <PanelDeAvisos
          columnas={await leerLosAvisos()}
          t={t}
          textosDeLosAvisos={textosDeLosAvisos}
        />
      </div>
    </section>
  );
}

/**
 * Los avisos de cada columna, o null si la base no respondió.
 *
 * Al volver a armar la página en producción, una base que falla no llega acá:
 * la caché devuelve los últimos avisos buenos (src/lib/avisos/base.ts). Si no
 * tiene ninguno, el error se deja pasar: Next sigue sirviendo la última portada
 * buena y reintenta en la próxima visita, que es mejor que una hora con "no
 * pudimos leer". Durante el build no hay
 * portada anterior, y un hipo de Supabase no tiene por qué frenar un deploy:
 * ahí la portada sale con el cartel.
 */
async function leerLosAvisos(): Promise<Columnas | null> {
  try {
    const [clima, cancillerias] = await Promise.all([
      avisosDelPanel(["gdacs"], AVISOS_POR_COLUMNA),
      avisosDelPanel(["fcdo", "eeuu"], AVISOS_POR_COLUMNA),
    ]);
    return { clima, cancillerias };
  } catch (error) {
    if (process.env.NEXT_PHASE !== PHASE_PRODUCTION_BUILD) throw error;

    console.warn(
      `Portada: sin avisos en el build. ${error instanceof Error ? error.message : String(error)}`,
    );
    return null;
  }
}

interface Columnas {
  clima: Aviso[];
  cancillerias: Aviso[];
}

const URL_DE_LA_LICENCIA =
  "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/";

/** Qué cambió, si el aviso lo trae: solo los del Reino Unido ya traducidos. */
function resumenDe(aviso: Aviso): string | undefined {
  return aviso.fuente === "fcdo" ? aviso.resumen : undefined;
}

/** El panel en sí, sin leer nada: así se prueba sin base. */
export function PanelDeAvisos({
  columnas,
  t,
  textosDeLosAvisos,
}: {
  columnas: Columnas | null;
  t: TextosDeLaPortada["noticias"];
  textosDeLosAvisos: TextosDeLosAvisos;
}) {
  return (
    <div className="flex flex-col gap-4">
      {columnas === null ? (
        <p className="rounded-3xl border border-slate-200 bg-slate-50 p-6 text-sm text-slate-600">
          {t.sinDatos}
        </p>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          <Columna
            id="avisos-clima"
            icono={CloudLightning}
            titulo={t.clima.titulo}
            vacio={t.clima.vacio}
            avisos={columnas.clima}
            t={t}
            textosDeLosAvisos={textosDeLosAvisos}
          />
          <Columna
            id="avisos-cancillerias"
            icono={Megaphone}
            titulo={t.cancillerias.titulo}
            vacio={t.cancillerias.vacio}
            avisos={columnas.cancillerias}
            t={t}
            textosDeLosAvisos={textosDeLosAvisos}
          />
        </div>
      )}

      <p className="max-w-3xl text-xs text-pretty text-slate-500">
        {t.nota}
        {columnas?.cancillerias.some(resumenDe) ? (
          <>
            {" "}
            {t.licencia}{" "}
            <a
              href={URL_DE_LA_LICENCIA}
              target="_blank"
              rel="noopener noreferrer"
              className="underline underline-offset-2 hover:text-orange-700"
            >
              {t.nombreDeLaLicencia}
            </a>
            .
          </>
        ) : null}
      </p>
    </div>
  );
}

function Columna({
  id,
  icono: Icono,
  titulo,
  vacio,
  avisos,
  t,
  textosDeLosAvisos,
}: {
  id: string;
  icono: typeof Megaphone;
  titulo: string;
  vacio: string;
  avisos: Aviso[];
  t: TextosDeLaPortada["noticias"];
  textosDeLosAvisos: TextosDeLosAvisos;
}) {
  // Un aviso de una guía que ya no está no tiene nombre de país con qué
  // armar el título: se deja afuera.
  const conPais = avisos.flatMap((aviso) => {
    const guia = getGuide(aviso.pais);
    return guia ? [{ aviso, pais: guia.country }] : [];
  });

  return (
    <section
      aria-labelledby={id}
      className="flex flex-col gap-4 rounded-3xl border border-slate-200 bg-slate-50 p-6"
    >
      <h3
        id={id}
        className="flex items-center gap-2 text-base font-semibold text-slate-950"
      >
        <span className="flex size-8 items-center justify-center rounded-xl bg-slate-950 text-white">
          <Icono aria-hidden className="size-4" strokeWidth={1.75} />
        </span>
        {titulo}
      </h3>

      {conPais.length === 0 ? (
        <p className="text-sm text-slate-600">{vacio}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-slate-200">
          {conPais.map(({ aviso, pais }) => (
            <li
              key={aviso.id}
              className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0"
            >
              <p className="text-xs text-slate-500">
                {textosDeLosAvisos.fuentes[aviso.fuente]} ·{" "}
                <time dateTime={aviso.publicado}>
                  {formatDate(aviso.publicado.slice(0, 10))}
                </time>
              </p>
              <a
                href={aviso.enlace}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex items-start gap-1.5 text-sm font-medium text-pretty text-slate-900 hover:text-orange-700"
              >
                {aviso.fuente === "gdacs" ? (
                  <span
                    role="img"
                    aria-label={
                      aviso.alerta === "roja" ? t.alertaRoja : t.alertaNaranja
                    }
                    className={cn(
                      "mt-1.5 size-2 shrink-0 rounded-full",
                      aviso.alerta === "roja" ? "bg-red-600" : "bg-orange-500",
                    )}
                  />
                ) : null}
                <span>
                  {tituloDelAviso(aviso, textosDeLosAvisos, pais)}
                  <span className="sr-only"> {t.abreLaFuente}</span>
                </span>
                <ExternalLink
                  aria-hidden
                  className="mt-0.5 size-3.5 shrink-0 text-slate-400 group-hover:text-orange-700"
                />
              </a>
              {resumenDe(aviso) ? (
                <>
                  <p className="text-sm text-pretty text-slate-700">
                    {resumenDe(aviso)}
                  </p>
                  <p className="text-xs text-slate-500">
                    {t.traduccion} ·{" "}
                    <a
                      href={aviso.enlace}
                      hrefLang="en"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline underline-offset-2 hover:text-orange-700"
                    >
                      {t.verElOriginal}
                      <span className="sr-only">: {pais}</span>
                    </a>
                  </p>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
