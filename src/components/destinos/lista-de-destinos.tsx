import Link from "next/link";

import { FotoDeComidaImagen } from "@/components/comer/foto-de-comida";
import {
  rasgoDeLaGuia,
  type GuiasDeUnaZona,
} from "@/content/guias/continentes";
import { fotoDeLaGuia } from "@/content/guias/fotos";

/**
 * Las guías de una o varias zonas, en tarjetas (spec, 19.3).
 *
 * Es la lista que estaba en la portada bajo "Elegí tu destino". Se mudó a
 * /destinos y a la página de cada continente: la portada ahora invita a
 * explorar, y la lista completa vive en su propia página.
 *
 * Al lado del nombre va el primer número de la guía, lo que más cambia cómo se
 * prepara ese viaje ("3.600 m sobre el mar en La Paz").
 */
export function ListaDeDestinos({
  grupos,
  nivel,
}: {
  grupos: GuiasDeUnaZona[];
  /** El nivel del título de cada zona, según dónde esté la lista. */
  nivel: 2 | 3;
}) {
  const Titulo = nivel === 2 ? "h2" : "h3";

  return (
    <div className="flex flex-col gap-10">
      {grupos.map(({ zona, guias }) => (
        <div key={zona} className="flex flex-col gap-4">
          <Titulo className="text-muted-foreground text-xs font-semibold tracking-wide uppercase">
            {zona}
          </Titulo>

          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {guias.map((guia) => {
              const foto = fotoDeLaGuia(guia.image);

              return (
                <li key={guia.slug}>
                  <Link
                    href={`/guia/${guia.slug}`}
                    className="group hover:bg-muted focus-visible:ring-ring/50 flex h-full min-h-24 overflow-hidden rounded-xl border transition-colors outline-none focus-visible:ring-[3px]"
                  >
                    {foto && (
                      // Al costado y no arriba: así una lista con fotos a medio
                      // completar no deja tarjetas vacías al lado de las altas.
                      // Sin alt, porque el nombre está al lado; el crédito está
                      // en la guía, que es adonde lleva.
                      <span className="bg-muted relative w-28 shrink-0 overflow-hidden">
                        <FotoDeComidaImagen
                          foto={foto}
                          alt=""
                          tamano="chica"
                          className="absolute inset-0 h-full w-full transition-transform duration-300 group-hover:scale-105 motion-reduce:transition-none"
                        />
                      </span>
                    )}
                    <span className="flex flex-col justify-center gap-1 p-4">
                      <span className="font-medium">{guia.country}</span>
                      <span className="text-muted-foreground text-sm text-pretty">
                        {rasgoDeLaGuia(guia)}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
