# Seguridad

Qué protege a Kit de viaje, contra qué, y dónde está cada control. Pensado para
quien tenga que auditarlo o extenderlo. La guía operativa para el dueño está en
[`administrar.md`](administrar.md).

## Qué hay que proteger

La app no tiene cuentas, pagos ni datos personales: un viaje son fechas, una
ciudad y dos listas. Lo que sí tiene valor:

| Activo                              | Por qué importa                                                                                                         |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| El `edit_token` de cada viaje       | Es la única llave de edición: quien lo tiene, edita                                                                     |
| La service role key                 | Saltea toda la RLS: lee y escribe cualquier tabla                                                                       |
| Las credenciales de CI              | Aplican migraciones a la base de producción y cargan los lugares de comida                                              |
| La disponibilidad y el costo        | La base es gratuita/limitada: llenarla o saturarla tiene costo                                                          |
| La integridad de los datos maestros | Un precio en la moneda equivocada da un presupuesto falso sin error                                                     |
| El acceso a adsb.lol                | Es gratis y con límite: si el sitio lo satura, nos corta y el radar se apaga                                            |
| El acceso a Overpass                | Igual, para el mapa de lugares de "Qué comer" mientras no hay datos propios, y para los servicios del mapa de cada guía |
| Los lugares de comida en la base    | Si se vacían o se ensucian, el mapa de cada plato muestra mal o nada                                                    |

## Modelo de acceso

```
Navegador ──(HTML, Server Actions, /api)──> Next.js en Vercel ──(service role)──> Supabase
                                          │
                                          └──(anon key, solo lectura)──> Supabase
```

- **El navegador nunca habla con Supabase.** Ni la URL ni la anon key llegan
  al bundle del cliente (verificado en el build). Toda lectura y escritura pasa
  por el servidor.
- **Los mapas y las fotos son lo único que el navegador pide afuera**: los
  mosaicos de las guías a CARTO, los del radar y de "Qué comer" a OpenFreeMap,
  y las fotos de los platos y de los países a Wikimedia Commons. Ven la IP de quien mira, como
  cualquier mapa o imagen en la web, y nada más. A adsb.lol y a Overpass les
  pide solo el servidor, y los extractos de OpenStreetMap los baja un workflow
  de GitHub, una vez por día.
- **Los lugares de comida** (`lugares_de_comida`, `extractos_de_comida`): como
  las tablas de referencia, solo lectura para `anon`. Los escribe únicamente el
  workflow de lugares, con la service role key, que en GitHub vive como secret
  y solo se usa en corridas desde main, por horario o a mano: nunca en un PR,
  donde el código todavía no se revisó. Antes de cada país mide lo que ocupa la
  base (`tamano_de_la_base()`, solo para la service role) y no la deja pasar de
  400 MB: llenarla pasaría a solo lectura también los viajes.
- **Tablas de referencia** (destinos, clima, precios, catálogo): RLS con
  `select using (true)` y **solo** el privilegio SELECT para `anon` y
  `authenticated`.
- **Tablas de sesión** (viajes y sus ítems) y **cupos**: RLS habilitada, cero
  políticas y todos los privilegios revocados para `anon` y `authenticated`.
  Solo la service role las toca.
- **Escrituras**: únicamente por Server Actions (`src/lib/trips/actions.ts`),
  que resuelven el `edit_token` contra la base antes de escribir y validan que
  lo que se escribe pertenece al viaje.

## Amenazas y controles

| Amenaza                                                                          | Control                                                                                                                                                                                                        | Dónde                                                                           |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Leer los `edit_token` de todos los viajes con la anon key                        | Tablas de sesión sin políticas ni privilegios                                                                                                                                                                  | `20260826120200_rls_policies.sql`; smoke test                                   |
| Adivinar un `edit_token`                                                         | 122 bits aleatorios de `gen_random_uuid()` (RNG del sistema operativo)                                                                                                                                         | `20260826120100_session_tables.sql`                                             |
| Escribir en un viaje ajeno                                                       | El `trip_id` sale del token, nunca del cliente; upsert acotado por la PK                                                                                                                                       | `src/lib/trips/mutate.ts`                                                       |
| Meter en un viaje propio un gasto de otro país                                   | Se valida contra los precios de la ciudad del viaje                                                                                                                                                            | `src/lib/trips/mutate.ts`; `mutate.test.ts`                                     |
| Crear viajes en masa con un script                                               | Cupo por hora: 30 por conexión, 2.000 en total, contado en Postgres                                                                                                                                            | `20261008120100_cupo_de_creacion.sql`; `src/lib/trips/cupo.ts`                  |
| Clickjacking del dashboard (embeberlo en un iframe)                              | `frame-ancestors 'none'` y `X-Frame-Options: DENY`                                                                                                                                                             | `src/lib/seguridad/headers.ts`                                                  |
| Inyección de scripts de otros dominios                                           | CSP: scripts solo del propio dominio y de Vercel Analytics                                                                                                                                                     | `src/lib/seguridad/headers.ts`                                                  |
| Fuga del link privado por el header Referer                                      | `Referrer-Policy: no-referrer` en `/viaje/*`                                                                                                                                                                   | `next.config.ts`                                                                |
| Fuga del link privado a analytics                                                | Analytics no se monta en `/viaje/*`, y `beforeSend` borra tokens de cualquier URL                                                                                                                              | `src/components/analytics.tsx`; `src/lib/seguridad/privacidad.ts`               |
| Indexación de viajes por buscadores                                              | `noindex` en la página, `X-Robots-Tag` y `Disallow: /viaje/`                                                                                                                                                   | páginas de viaje; `next.config.ts`; `src/app/robots.ts`                         |
| Guardar o filtrar dónde está cada visitante de `/vuelos`                         | La ubicación se usa en la request y se descarta; la búsqueda se redacta en analytics                                                                                                                           | `src/lib/vuelos/ubicacion.ts`; `src/lib/seguridad/privacidad.ts`                |
| Encabezados de ubicación falsificados                                            | En Vercel los pone la plataforma; igual se validan rango y forma                                                                                                                                               | `src/lib/vuelos/ubicacion.ts`; `ubicacion.test.ts`                              |
| Una cookie `origen` adulterada                                                   | Se valida contra la lista en cada lectura; lo que no es un aeropuerto se ignora                                                                                                                                | `src/lib/vuelos/origen.ts`; `actions.ts`                                        |
| Usar el sitio para saturar a adsb.lol                                            | Zonas solo de la grilla; CDN de 15 s y caché de datos; con un 429, todos esperan un minuto                                                                                                                     | `src/lib/vuelos/zona.ts`; `adsb.ts`; `src/app/api/vuelos/en-vivo/route.ts`      |
| Mostrar aviones que pidieron no aparecer                                         | Se filtran los de la lista LADD y las direcciones PIA                                                                                                                                                          | `src/lib/vuelos/adsb.ts`; `adsb.test.ts`                                        |
| Texto raro en un transpondedor (un "vuelo" `<script>`)                           | Solo se aceptan vuelos, modelos y matrículas con su forma; se muestran como texto                                                                                                                              | `src/lib/vuelos/adsb.ts`                                                        |
| Usar el sitio para hacerle a Overpass cualquier consulta                         | La consulta sale del contenido del repo; la URL solo elige un plato del catálogo y una celda de la grilla dentro del país                                                                                      | `src/lib/comidas/osm.ts`; `celdas.ts`; `src/app/api/que-comer/lugares/route.ts` |
| Usar la API de servicios para preguntarle a Overpass por cualquier lugar         | La consulta es fija y sale del repo; la URL solo elige una guía y una celda de la grilla a menos de 150 km de alguno de sus destinos                                                                           | `src/lib/servicios/osm.ts`; `servicios.ts`; `src/app/api/servicios/route.ts`    |
| Usar los servicios para saturar a Overpass                                       | Se piden solo cuando alguien los prende y el mapa está cerca; una semana de caché por celda; CDN; el mismo turno y la misma pausa que los lugares de comida                                                    | `src/lib/servicios/overpass.ts`; `src/app/api/servicios/route.ts`               |
| Un servicio de OpenStreetMap con texto o enlaces armados para atacar             | El popup se arma con nodos y texto; la web pasa por `webSegura` (solo http o https) y el teléfono, por `hrefDeTelefono` (solo dígitos)                                                                         | `src/components/guia/servicios-cerca.tsx`; `src/lib/servicios/servicios.ts`     |
| Usar el sitio para saturar a Overpass                                            | Celdas fijas; doce horas de caché por celda y búsqueda; CDN; dos pedidos a la vez por instancia; con un 429 o un 504, nadie le pregunta un minuto; con un 403 o un 406, quince                                 | `src/lib/comidas/overpass.ts`; `route.ts`                                       |
| Un extracto roto o adulterado vacía o ensucia el mapa                            | Si un país trae menos de la mitad de los lugares de la vez anterior, no se toca nada y el workflow falla; los lugares pasan por las mismas reglas que con Overpass (webs solo http o https, textos como texto) | `src/lib/comidas/carga.ts`; `extracto.ts`; `osm.ts`                             |
| Robar la service role key desde el workflow de avisos                            | Igual que el de lugares: solo desde main, por horario o a mano, nunca en un PR; acciones fijadas por SHA; la clave no se imprime                                                                               | `.github/workflows/avisos.yml`                                                  |
| Alguien dispara la carga de avisos desde afuera                                  | La ruta pide `CRON_SECRET` (comparado en tiempo constante) y, si falta o es corto, no atiende a nadie; solo escribe lo que leyó de las fuentes                                                                 | `src/app/api/avisos/cargar/route.ts`                                            |
| Una fuente de avisos comprometida mete un texto o un enlace | El título se arma con datos validados (nivel de 1 a 4, códigos de evento y de tema fijos) y el diccionario; el enlace tiene que ser https, en el código y en la tabla. El único texto que se publica es el resumen de los avisos del Reino Unido, traducido: sale como texto, sin HTML, y se descarta si trae un enlace o marcas, si es demasiado largo o si sus cifras no son las del original | `src/lib/avisos/fuentes.ts`; `filas.ts`; `traductor.ts`; migraciones de avisos |
| Gastar o robar la clave de la API de Claude | Vive en Vercel (Sensitive) y en GitHub Secrets, y la usa solo la carga de los avisos, que pide `CRON_SECRET` o corre desde main; diez traducciones por carga como mucho, y ninguna se repite; la clave tiene un límite de gasto en la consola | `src/lib/avisos/resumenes.ts`; `traductor.ts`; `docs/administrar.md` |
| Una respuesta rota de una cancillería vacía el panel                             | Con menos de 100 países se toma como rota y no se toca nada; cada fuente se carga por separado                                                                                                                 | `src/lib/avisos/fuentes.ts` (`MINIMO_DE_PAISES`)                                |
| Robar la service role key desde el workflow de lugares                           | Corre solo desde main, por horario o a mano, nunca en un PR; acciones fijadas por SHA; la clave no se imprime                                                                                                  | `.github/workflows/lugares.yml`                                                 |
| Un lugar de OpenStreetMap con un `<script>` en el nombre o una web `javascript:` | Los nombres se muestran como texto; la web solo pasa si es http o https, con `rel="nofollow ugc"`                                                                                                              | `src/lib/comidas/osm.ts` (`webSegura`); `mapa-de-lugares.tsx`                   |
| Exponer quién editó cada lugar en OpenStreetMap                                  | De lo que trae Overpass solo sale lo que el mapa muestra; el usuario que editó no                                                                                                                              | `src/lib/comidas/osm.ts`; `osm.test.ts`                                         |
| Una foto con una licencia que no permite el uso                                  | El script de fotos solo acepta dominio público, CC0, CC BY y CC BY-SA; un test exige que toda foto haya pasado por él                                                                                          | `herramientas/comidas/fotos.py`; `comidas.test.ts`                              |
| Saturar la búsqueda de aeropuertos                                               | Consulta recortada a 60 caracteres, en memoria y sin base; respuestas en la CDN                                                                                                                                | `src/lib/vuelos/buscar.ts`; `src/app/api/aeropuertos/route.ts`                  |
| CSRF contra las Server Actions                                                   | Next compara `Origin` con `Host` en cada Server Action                                                                                                                                                         | Next.js (nativo)                                                                |
| Texto de Postgres en pantalla (nombres de tablas y columnas)                     | Mensajes fijos para el usuario; el detalle va a los logs                                                                                                                                                       | `src/lib/trips/errors.ts`; `mutate.ts`                                          |
| Una tabla nueva expuesta por olvido                                              | Privilegios por defecto revocados; CI falla si una tabla de `public` no tiene RLS                                                                                                                              | `20261008120000_endurecer_permisos.sql`; smoke test                             |
| Una función nueva expuesta como endpoint RPC                                     | CI falla si `anon` puede ejecutar cualquier función de `public`                                                                                                                                                | smoke test                                                                      |
| Fórmulas en el CSV exportado                                                     | Celdas que empiezan con `= + - @`, tab o CR se neutralizan                                                                                                                                                     | `src/lib/export/csv.ts`                                                         |
| Fuente de cotizaciones colgada                                                   | Timeout de 5 s; la página sigue con un aviso                                                                                                                                                                   | `src/lib/quotes/fetch.ts`                                                       |
| Dependencia vulnerable                                                           | Dependabot semanal; `npm audit` sin hallazgos en producción                                                                                                                                                    | `.github/dependabot.yml`                                                        |
| Action de CI comprometida                                                        | Actions fijadas por SHA, CLI de Supabase con versión fija, token de solo lectura                                                                                                                               | `.github/workflows/`                                                            |
| Precio cargado en otra moneda (a mano, en Studio)                                | Trigger que lo rechaza; chequeo de integridad en CI y mensual                                                                                                                                                  | `20261008120200_moneda_coherente.sql`; `supabase/tests/integridad.sql`          |

## Auditoría del 2026-10-08

Lo que se encontró y cómo quedó:

| #   | Hallazgo                                                              | Gravedad                       | Estado                                                                                 |
| --- | --------------------------------------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------- |
| 1   | Next.js 16.3.3 con avisos de seguridad publicados (uno crítico)       | Crítica                        | Actualizado a 16.3.8; `npm audit` de producción en cero                                |
| 2   | Sin headers de seguridad: el dashboard se podía embeber en otro sitio | Alta                           | CSP, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, HSTS, COOP |
| 3   | Creación de viajes sin límite                                         | Media                          | Cupo por hora en la base                                                               |
| 4   | El link privado de cada viaje viajaba a Vercel Analytics              | Media                          | Analytics fuera de `/viaje/*` y URLs redactadas                                        |
| 5   | El texto de los errores de Postgres llegaba a la pantalla             | Baja                           | Mensajes fijos; el detalle va a los logs                                               |
| 6   | Un viaje aceptaba gastos de otras ciudades                            | Baja                           | Validación contra la ciudad del viaje                                                  |
| 7   | `anon` conservaba TRUNCATE, REFERENCES y TRIGGER sobre la referencia  | Baja                           | Revocados; solo SELECT                                                                 |
| 8   | Workflow con credenciales de producción instalaba el CLI "latest"     | Baja                           | Versión fija y actions por SHA                                                         |
| 9   | Sin timeout a la API de cotizaciones                                  | Baja                           | 5 s                                                                                    |
| 10  | HTML sin escapar en los popups del mapa                               | Informativa (contenido propio) | Escapado                                                                               |

## Riesgos que quedan, a sabiendas

- **`'unsafe-inline'` en `script-src`.** Next necesita scripts inline para
  arrancar, y la alternativa —nonces— obliga a renderizar cada página por
  request (las guías dejarían de ser estáticas). Mitigación: no hay HTML que
  escriba el usuario en ninguna parte de la app.
- **El link es la llave.** Quien recibe el link privado de un viaje puede
  editarlo; es el diseño (sin cuentas). La app lo dice al lado del link.
- **La cookie `origen` no es `httpOnly`.** A propósito: las guías son
  estáticas y la van a leer desde el navegador (spec, 17.3). Guarda tres
  letras públicas, "EZE": un script que la leyera no se llevaría nada.
- **adsb.lol es un servicio gratuito de voluntarios, sin acuerdo.** Puede
  limitar más, pedir clave o caerse. El radar lo dice y el resto de la página
  sigue; la salida de fondo es aportarle datos con una antena (spec, 17.5).
- **OpenStreetMap llega por servicios gratuitos, sin acuerdo.** Los extractos
  de Geofabrik se bajan una vez por día; si un día no responde, el mapa sigue
  con lo del día anterior y su fecha (spec, 18.10).
- **Overpass también es de voluntarios.** Queda como respaldo: el servidor que
  usa el sitio, el de Private.coffee, es gratis y no tiene acuerdo de servicio;
  overpass-api.de ya bloqueó al sitio una vez (spec, 18.4). Si limita o se cae, el mapa muestra lo
  último que tenía, con su fecha, y la ficha del plato sigue entera. No hay un
  cupo propio contado en la base: las celdas fijas y la caché acotan cuánto se
  le pide, y si algún día alguien las recorre a propósito, el freno que falta
  es un cupo como el de los viajes.
- **Los lugares los carga cualquiera.** Un lugar mal cargado en OpenStreetMap
  aparece mal en el mapa hasta que alguien lo corrige; cada uno tiene un link
  para avisar (spec, 18.4).
- **El cupo cuenta por IP.** Una red grande detrás de una sola IP (una
  universidad) comparte el cupo de 30 por hora. Los topes se ajustan en
  `src/lib/trips/cupo.ts` sin migración.
- **`braces` en las dependencias de desarrollo.** Aviso de `npm audit` en la
  cadena de ESLint, sin versión corregida compatible. No llega a producción:
  solo corre en el CI, sobre el código propio.
- **Las cotizaciones vienen de una API de terceros** (dolarapi.com). Si
  devolviera valores falsos, el total convertido sería falso. La app no
  persiste esos valores y los muestra con su hora.

## Cómo verificarlo

```bash
npm audit --omit=dev                      # cero vulnerabilidades en producción
npm test                                  # incluye headers, privacidad, cupo y escrituras
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/rls_smoke.sql
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/integridad.sql
curl -sI https://<dominio>/ | grep -i -E "content-security|x-frame|strict-transport"
```

## Reportar un problema

Si encontrás una vulnerabilidad, no abras un issue público: el repo es público
y el issue también. Escribile al dueño del repositorio por un canal privado.
