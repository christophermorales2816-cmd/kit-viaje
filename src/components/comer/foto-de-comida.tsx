import Image from "next/image";

import type { FotoDeComida } from "@/content/comidas/fotos";
import { cn } from "@/lib/utils";

const MINIATURAS = {
  chica: "srcChica",
  mediana: "src",
  grande: "srcGrande",
} as const;

/**
 * Una foto de Wikimedia Commons, servida desde su CDN (spec, 18.6).
 *
 * `unoptimized`: la miniatura ya viene del tamaño justo, y pasarla por el
 * optimizador de Vercel gastaría su cupo sin ganar nada.
 */
export function FotoDeComidaImagen({
  foto,
  alt,
  className,
  prioridad = false,
  tamano = "mediana",
}: {
  foto: FotoDeComida;
  alt: string;
  className?: string;
  prioridad?: boolean;
  /**
   * Qué miniatura: la chica (330) para una lista, la mediana (960) para una
   * tarjeta y la grande (1920) para un encabezado.
   */
  tamano?: keyof typeof MINIATURAS;
}) {
  return (
    <Image
      src={foto[MINIATURAS[tamano]]}
      alt={alt}
      width={foto.ancho}
      height={foto.alto}
      unoptimized
      preload={prioridad}
      className={cn("object-cover", className)}
    />
  );
}
