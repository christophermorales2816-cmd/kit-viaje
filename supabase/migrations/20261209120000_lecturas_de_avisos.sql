-- Cuándo cargó bien cada fuente de avisos por última vez (spec, 28.7).
--
-- El workflow de avisos corre cada hora. Si una fuente se cae una o dos
-- horas, no es un problema: el panel sigue con lo de antes y la próxima
-- corrida lo pone al día. Que el workflow falle por eso mandaría un mail por
-- hora. Con esta tabla, la carga sabe hace cuánto que una fuente no carga, y
-- recién falla cuando pasa de 12 horas (src/lib/avisos/carga.ts).
--
-- No sirve mirar el `leido` más nuevo de `avisos`: una fuente que leyó bien
-- y no trajo nada —GDACS sin alertas— no deja ninguna fila.
--
-- Solo la usa el workflow, con la service role: la anon key no la ve.

create table lecturas_de_avisos (
  fuente text        primary key check (fuente in ('fcdo', 'eeuu', 'gdacs')),
  leida  timestamptz not null
);

alter table lecturas_de_avisos enable row level security;

revoke all on lecturas_de_avisos from anon, authenticated;

grant all on lecturas_de_avisos to service_role;
