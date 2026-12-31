import type { DestinationGuide } from "@/content/guias";
import { CreditoDeFoto } from "@/components/comer/credito-de-foto";
import { FotoDeComidaImagen } from "@/components/comer/foto-de-comida";
import { fotoDeLaGuia } from "@/content/guias/fotos";

/**
 * El nombre del país y su bajada, sobre la foto si la guía tiene una (spec,
 * 8.6).
 *
 * Sin foto es solo texto, como fue siempre: un degradé acá no diría nada que
 * el título no diga.
 */
export function CabeceraDeLaGuia({ guia }: { guia: DestinationGuide }) {
  const foto = fotoDeLaGuia(guia.image);

  if (!foto) {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-5xl">
          {guia.country}
        </h1>

        <p className="text-muted-foreground max-w-2xl text-lg text-pretty">
          {guia.subhead}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="relative isolate flex min-h-96 flex-col justify-end overflow-hidden rounded-2xl bg-slate-950 md:min-h-[30rem]">
        <FotoDeComidaImagen
          foto={foto}
          alt={guia.image?.alt ?? ""}
          prioridad
          tamano="grande"
          className="absolute inset-0 -z-10 h-full w-full"
        />

        {/* El velo es el fondo del texto y no de la foto: crece con la bajada,
            que en el teléfono ocupa seis renglones. Así el texto se lee sobre
            cualquier foto (4,5 a 1 la bajada, 3 a 1 el título). Está medido con
            una foto toda blanca: si lo cambias, mídelo igual, con un nombre de
            tres renglones como el de Emiratos Árabes Unidos. */}
        <div className="flex flex-col gap-3 bg-linear-to-t from-black/85 via-black/60 via-72% to-transparent p-6 pt-28 text-white md:p-10 md:pt-32">
          <h1 className="text-5xl font-semibold tracking-tight text-balance md:text-7xl">
            {guia.country}
          </h1>

          <p className="max-w-2xl text-lg text-pretty text-white/90">
            {guia.subhead}
          </p>
        </div>
      </div>

      <CreditoDeFoto foto={foto} className="text-right" />
    </div>
  );
}
