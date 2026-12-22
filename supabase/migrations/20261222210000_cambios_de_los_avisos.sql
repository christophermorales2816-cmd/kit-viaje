-- Qué cambió en cada aviso del Reino Unido (spec, 28.8).
--
-- Hasta ahora un aviso del FCDO decía solo que hubo un cambio. La fuente
-- publica además una línea que lo describe; de ahí la carga saca dos datos,
-- qué hizo el FCDO y sobre qué temas (src/lib/avisos/cambios.ts), y el título
-- los dice en el idioma de la página. El texto en sí no se guarda, como en el
-- resto de la tabla.
--
-- Los avisos que ya están quedan en null hasta la próxima carga, que los
-- vuelve a leer y los completa. Por eso null es válido también para el FCDO.

alter table avisos
  add column cambio text
    check (cambio in ('consejo', 'nueva', 'retira', 'actualiza')),
  -- Los códigos de tema viven en TEMAS (src/lib/avisos/tipos.ts) y no en un
  -- check: la lista crece con lo que publica la fuente, y un tema nuevo no
  -- tiene por qué ser una migración. El sitio descarta los que no conoce.
  add column temas text[]
    check (array_position(temas, null) is null and cardinality(temas) <= 3),
  -- Como el nivel y la alerta: cada fuente lleva solo sus datos.
  add check (fuente = 'fcdo' or (cambio is null and temas is null));
