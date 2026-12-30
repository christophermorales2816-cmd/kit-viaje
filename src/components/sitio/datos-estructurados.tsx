import type { DatosDeSchema } from "@/lib/sitio/datos-estructurados";

/**
 * Los datos para buscadores, en un <script> que el navegador no ejecuta.
 *
 * El `<` se escapa para que un texto con `</script>` adentro no cierre la
 * etiqueta: es lo que pide la guía de Next (guides/json-ld).
 */
export function DatosEstructurados({
  datos,
}: {
  datos: DatosDeSchema | DatosDeSchema[];
}) {
  const json = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [datos].flat(),
  });

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: json.replace(/</g, "\\u003c") }}
    />
  );
}
