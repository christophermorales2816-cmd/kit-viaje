-- La carga de los avisos de cada hora (spec, 28.7): Supabase llama al sitio.
--
-- pg_cron corre este trabajo cada hora, y pg_net hace el POST a
-- /api/avisos/cargar con el secreto que guarda Vault. La ruta
-- (src/app/api/avisos/cargar/route.ts) lee las tres fuentes y escribe en la
-- base. El workflow de GitHub queda de respaldo: su horario se salteaba casi
-- todas las corridas.
--
-- NO ES UNA MIGRACIÓN. Se corre a mano, una vez, en Supabase → SQL Editor,
-- después de crear el secreto (docs/administrar.md, "Los avisos de la
-- portada"). Correrlo de nuevo no duplica nada: cron.schedule con el mismo
-- nombre reemplaza el trabajo. Afuera de migrations/ por dos razones: CI aplica
-- las migraciones a un Postgres sin pg_cron ni pg_net, y la URL es la de
-- producción, que no tiene que llamar ninguna otra base.
--
-- La URL es el dominio de producción, no el alias de Vercel: el alias responde
-- con una redirección (src/lib/sitio/url.ts), y pg_net no la sigue. Si cambia
-- el dominio, se cambia acá y se vuelve a correr.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

do $$
begin
  if not exists (
    select 1 from vault.decrypted_secrets where name = 'avisos_cron_secret'
  ) then
    raise exception 'Falta el secreto avisos_cron_secret en Vault. Crealo primero (docs/administrar.md).';
  end if;
end
$$;

-- Minuto 11: lejos del 41 del workflow de respaldo.
select cron.schedule(
  'avisos',
  '11 * * * *',
  $job$
  select net.http_post(
    url := 'https://www.globalsunstone.com/api/avisos/cargar',
    headers := jsonb_build_object(
      'Authorization',
      'Bearer ' || (
        select decrypted_secret
        from vault.decrypted_secrets
        where name = 'avisos_cron_secret'
      )
    ),
    -- La ruta corta a los 60 segundos (maxDuration); esto le da margen.
    timeout_milliseconds := 90000
  );
  $job$
);
