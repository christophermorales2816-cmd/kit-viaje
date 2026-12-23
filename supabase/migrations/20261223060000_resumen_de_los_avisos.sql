-- Qué cambió en cada aviso del Reino Unido, en español (spec, 28.9).
--
-- Es la línea con que el FCDO describe el cambio, traducida con la API de
-- Claude (src/lib/avisos/traductor.ts). El original en inglés no se guarda:
-- está en el enlace.
--
-- Queda en null hasta que se traduce, y para siempre si no hay clave de la API
-- o si la traducción no pasa los controles: el aviso sale igual, con el título
-- de siempre. La carga de cada hora sube los avisos sin esta columna, así que
-- no borra lo que ya está traducido (src/lib/avisos/filas.ts).

alter table avisos
  add column resumen text
    -- El mismo tope que LARGO_MAXIMO_DEL_RESUMEN, en el código.
    check (char_length(resumen) between 1 and 1200),
  add check (fuente = 'fcdo' or resumen is null);
