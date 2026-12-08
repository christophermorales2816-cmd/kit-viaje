-- Los avisos del panel de noticias de la portada (spec, 28.2).
--
-- Los carga cada 6 horas el workflow de avisos (.github/workflows/avisos.yml)
-- desde tres fuentes oficiales: las cancillerías del Reino Unido (FCDO) y de
-- Estados Unidos, y GDACS para clima y desastres. Son datos públicos: se leen
-- con la anon key, y solo los escribe ese proceso, con la service role.
--
-- UN AVISO ES UN CAMBIO, NO EL ESTADO DE UN PAÍS
--
-- Una fila es algo que la fuente publicó, con su fecha: "el Reino Unido
-- actualizó su recomendación para Perú el 26 de noviembre". Si la fuente
-- publica otro cambio, es otra fila. La fila no guarda el título: se arma al
-- mostrarla, con estos datos y el diccionario del idioma de la página
-- (src/lib/avisos/titulo.ts). Tampoco guarda el texto de la fuente: el
-- detalle está en el enlace.

create table avisos (
  -- Arma el id el proceso (src/lib/avisos/): la fuente, el país y la fecha o
  -- el evento. Cargar dos veces lo mismo no lo duplica.
  id        text        primary key,
  fuente    text        not null check (fuente in ('fcdo', 'eeuu', 'gdacs')),
  -- El slug de la guía del país.
  pais      text        not null check (pais ~ '^[a-z]+(-[a-z]+)*$'),
  -- Cuándo lo publicó la fuente. A los 90 días se borra (spec, 28.2).
  publicado timestamptz not null,
  -- El texto original, donde está el detalle.
  enlace    text        not null check (enlace ~ '^https://'),
  -- Si la fuente lo sigue considerando vigente: lo decide cada corrida.
  vigente   boolean     not null,
  -- La última corrida que lo leyó en la fuente.
  leido     timestamptz not null,

  -- Estados Unidos: el nivel de su recomendación, del 1 al 4.
  nivel     smallint    check (nivel between 1 and 4),
  -- GDACS: qué pasó y con qué gravedad. Los códigos son los de GDACS:
  -- terremoto, ciclón tropical, inundación, volcán, incendio forestal, sequía
  -- y tsunami.
  evento    text        check (evento in ('EQ', 'TC', 'FL', 'VO', 'WF', 'DR', 'TS')),
  alerta    text        check (alerta in ('naranja', 'roja')),

  -- Cada fuente lleva sus datos, y solo los suyos.
  check ((fuente = 'eeuu') = (nivel is not null)),
  check ((fuente = 'gdacs') = (evento is not null)),
  check ((fuente = 'gdacs') = (alerta is not null))
);

-- Lo que lee el panel: los vigentes de una fuente, los más nuevos primero.
create index avisos_vigentes on avisos (fuente, publicado desc) where vigente;

alter table avisos enable row level security;

create policy "lectura pública de avisos"
  on avisos for select to anon, authenticated using (true);

revoke insert, update, delete, truncate on avisos from anon, authenticated;

grant select on avisos to anon, authenticated;

grant all on avisos to service_role;
