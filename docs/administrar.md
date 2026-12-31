# Administrar Kit de viaje

Esta guía es para el dueño del proyecto. No hace falta saber programar para
seguirla: son pantallas de GitHub, Vercel y Supabase, y qué tocar en cada una.

La idea de fondo es una sola: **nada cambia en producción si no pasa por un
pull request con el CI en verde.** Ni vos apurado, ni alguien a quien le diste
acceso, ni una IA. Todo lo que sigue sirve para que esa regla no dependa de la
buena voluntad de nadie.

---

## 1. Las llaves del proyecto

Hay cuatro cuentas. Quien entra a cualquiera de ellas puede cambiar el sitio:

| Cuenta       | Qué controla                                       | Si alguien entra, puede…                           |
| ------------ | -------------------------------------------------- | -------------------------------------------------- |
| **GitHub**   | El código, los workflows y los secrets de CI       | Cambiar el sitio y aplicar migraciones a la base   |
| **Vercel**   | Los deploys, el dominio y las variables de entorno | Leer la service role key y publicar cualquier cosa |
| **Supabase** | La base de datos                                   | Leer, cambiar o borrar todo                        |
| **Tu email** | La recuperación de contraseña de las otras tres    | Entrar a las otras tres                            |

El email es la llave de las llaves: protegelo igual que al resto.

## 2. Lo que se hace una sola vez

Una tarde, en este orden. Cada punto cierra una puerta concreta.

### En las cuatro cuentas

- [ ] **Verificación en dos pasos (2FA)** con una app autenticadora o una llave
      física. No por SMS: un SMS se puede desviar a otro chip.
- [ ] **Códigos de recuperación** guardados fuera del teléfono (impresos o en
      un gestor de contraseñas).
- [ ] **Contraseñas distintas** en cada una, en un gestor de contraseñas.

### GitHub (repo `kit-viaje` → Settings)

- [ ] **Branches → Add rule** (o _Rules → Rulesets_) para `main`:
  - _Require a pull request before merging_ — sin aprobaciones obligatorias si
    sos la única persona: si no, no podrías mergear tus propios PRs.
  - _Require status checks to pass_: marcá **Lint, tipos, tests y build** y
    **Migraciones y RLS**.
  - _Block force pushes_ y _Restrict deletions_.
  - _Do not allow bypassing the above settings_ (en los rulesets: que la lista
    de _bypass_ quede vacía). Sin esto, el dueño del repo —y cualquier
    herramienta que actúe con su cuenta— puede saltearse todo lo anterior.
  - Con esto, nadie —tampoco vos— puede mandar código a producción sin que el
    CI lo apruebe.
- [ ] **Actions → General → Workflow permissions**: _Read repository contents
      and packages permissions_. Los workflows ya piden solo lectura, esto lo
      fija como default.
- [ ] **Actions → General → Fork pull request workflows**: que pidan aprobación
      para colaboradores externos. El repo es público: cualquiera puede abrir un
      PR, y su código no tiene que correr sin que lo mires.
- [ ] **Code security**: activar _Dependabot alerts_, _Dependabot security
      updates_, _Secret scanning_ y _Push protection_. Son gratis en repos
      públicos, y el último frena un push si alguien intenta subir una clave.
- [ ] **Collaborators**: que no haya nadie con permiso de escritura que no lo
      necesite hoy.
- [ ] **Secrets and variables → Actions**: los tres de Supabase
      (`SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD`)
      como _Repository secrets_. Ya están; no los copies a ningún otro lado.
- [ ] **Secrets and variables → Actions**: `SUPABASE_SERVICE_ROLE_KEY`, el
      mismo valor que en Vercel (Supabase → Settings → API), también como
      _Repository secret_. Lo usa el workflow que carga los lugares de "Qué
      comer" una vez por día (abajo). Hasta que esté, ese workflow falla
      avisando qué falta y el mapa sigue con Overpass.

### Vercel (proyecto → Settings)

- [ ] **Environment Variables**: `SUPABASE_SERVICE_ROLE_KEY` marcada como
      _Sensitive_ (no se puede volver a leer desde el panel). Las otras dos son
      públicas por diseño.
- [ ] **Environment Variables**: `CRON_SECRET`, también _Sensitive_, el mismo
      valor que guarda Supabase Vault. Lo pide la carga de los avisos de cada
      hora (abajo, "Los avisos de la portada").
- [ ] **Environment Variables**: `ANTHROPIC_API_KEY`, también _Sensitive_ y solo
      en _Production_. Es opcional: traduce los avisos del Reino Unido (abajo,
      "Las traducciones de los avisos").
- [ ] **Deployment Protection**: protección activa para los _Preview
      Deployments_. Los previews usan la misma base que producción; no tienen
      por qué estar abiertos al mundo.
- [ ] **Members**: solo quien lo necesita.

### Supabase (proyecto → dashboard)

- [ ] **Authentication → Sign In / Providers**: desactivar _Allow new users to
      sign up_. La app no tiene cuentas, así que nadie tiene por qué poder
      crear usuarios con la clave pública.
- [ ] **Database → Settings**: contraseña larga y aleatoria, y _Enforce SSL_
      activado.
- [ ] **Advisors → Security Advisor**: correrlo. Tiene que dar cero errores.
- [ ] **Organization → Members**: solo quien lo necesita.

### adsb.lol (los aviones del radar)

- [ ] **Avisarle que el sitio usa su API**, como pide su documentación
      ([api.adsb.lol/docs](https://api.adsb.lol/docs)), por el contacto que
      figura en [adsb.lol](https://adsb.lol). Alcanza con un mensaje corto: qué
      es el sitio y su dirección, qué pide (`/v2/point` y `/0/me`), cada cuánto
      (un pedido por zona cada 15 segundos como mucho, con caché) y que la
      página cita la fuente. Si algo les molesta, saben a quién escribirle antes
      de cortarnos el acceso.

### Los lugares de "Qué comer"

Salen de una base propia que se renueva sola una vez por día: el workflow
**Lugares de comida** (`.github/workflows/lugares.yml`) baja a las 07:23 UTC el
extracto de OpenStreetMap de cada país desde
[Geofabrik](https://download.geofabrik.de), que es gratis y no pide cuenta, y
carga en Supabase los lugares de cada plato (spec, 18.10). Lo único que
necesita es el secret `SUPABASE_SERVICE_ROLE_KEY` en GitHub (arriba).

Para correrlo a mano: GitHub → Actions → **Lugares de comida** → _Run
workflow_. Se le puede decir qué países (separados por espacios; vacío, todos)
y si tiene que cargar aunque traiga mucho menos que la vez anterior.

Mientras un país no tiene datos propios —el workflow todavía no corrió, o le
falta el secret—, o si la base falla, el mapa le pregunta a Overpass.

### Los avisos de la portada

El panel de noticias de la portada muestra los avisos de las cancillerías del
Reino Unido (FCDO) y de Estados Unidos, y las alertas naranjas y rojas de
GDACS en los países con guía (spec, 28.2). Las tres APIs son abiertas y no
piden cuenta. Hay dos cargas (spec, 28.7):

- **La de cada hora**: Supabase, con pg_cron, llama al minuto 11 a
  `/api/avisos/cargar` en el sitio, y el sitio carga. La ruta solo atiende a
  quien trae el secreto `CRON_SECRET`.
- **El respaldo**: el workflow **Avisos** (`.github/workflows/avisos.yml`),
  con los mismos secrets que los lugares. Por horario carga solo las fuentes
  que la de cada hora dejó más de dos horas atrasadas. Es el que manda el
  mail si una fuente pasa 12 horas sin cargar.

La de cada hora se configura una vez, en este orden:

1.  **Crear el secreto**, en Supabase → SQL Editor:

        select vault.create_secret(
          replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''),
          'avisos_cron_secret',
          'CRON_SECRET de Vercel: lo manda pg_cron a /api/avisos/cargar'
        );
        select decrypted_secret from vault.decrypted_secrets where name = 'avisos_cron_secret';

    La segunda consulta lo muestra: 64 letras y números. Copialo de ahí y no
    lo pegues en ningún otro lado que el paso 2.

2.  **Cargarlo en Vercel**: Settings → Environment Variables → `CRON_SECRET`,
    solo en _Production_, marcada como _Sensitive_. Después, Deployments → el
    último → _Redeploy_: una variable nueva no llega a los deploys que ya
    están.

3.  **Programar la llamada**: pegar en el SQL Editor el contenido de
    `supabase/cron/avisos.sql` y correrlo. Prende pg_cron y pg_net si no
    estaban, y falla avisando si el secreto del paso 1 no existe.

4.  **Verificar**, pasado el minuto 11 de la hora siguiente:

        select status, return_message, start_time
        from cron.job_run_details order by start_time desc limit 3;
        select status_code, content, created
        from net._http_response order by created desc limit 3;

    La primera dice que pg_cron hizo el pedido; la segunda, qué contestó el
    sitio: 200 y el log de la carga. Supabase guarda las respuestas unas seis
    horas.

Para cambiar el secreto: `select vault.update_secret((select id from
vault.secrets where name = 'avisos_cron_secret'), '<el nuevo>');` en el SQL
Editor, el mismo valor en Vercel, y _Redeploy_. Para apagar la carga de cada
hora: `select cron.unschedule('avisos');`.

Para correr el respaldo a mano, que carga todo: GitHub → Actions → **Avisos**
→ _Run workflow_. Para ver qué traería sin tocar la base:

    npx tsx herramientas/avisos/cargar.ts --salida avisos.json

Si una fuente le cambia el nombre a un país, la corrida lo dice ("no trajo
nada para …") y el arreglo va en `src/lib/avisos/paises.ts`. Al sumar una
guía, el test de esa tabla pide sus códigos.

#### Las traducciones de los avisos

Debajo de cada aviso del Reino Unido, el panel cuenta en español qué cambió
(spec, 28.9). Lo traduce la API de Claude, que es paga: son unos 98 avisos por
mes, uno o dos dólares según lo estimado en diciembre de 2026. Sin la clave todo
lo demás anda, y esos avisos salen solo con el título.

**En pausa desde el 24 de diciembre de 2026** (spec, 28.9): el paso 2 está hecho
y falta el saldo. La API se paga aparte de la suscripción de Claude: el plan Pro
no la incluye, y se compra desde 5 dólares en
[platform.claude.com/buy_credits](https://platform.claude.com/buy_credits). El
"Buy usage credits" de claude.ai es otra cosa y no sirve para el sitio. Apenas
haya saldo, seguir con el paso 3: la carga de respaldo ya tiene la clave y
publica traducciones por su cuenta.

1.  **Crear la clave** en [platform.claude.com](https://platform.claude.com):
    una cuenta con crédito, un _workspace_ solo para el sitio con un límite de
    gasto de 5 dólares por mes, y ahí una API key. Con el límite, un error o un
    robo cuestan eso como mucho.
2.  **Cargarla en GitHub**: Settings → Secrets and variables → Actions → _New
    repository secret_, `ANTHROPIC_API_KEY`.
3.  **Leer una muestra antes de publicar**: Actions → **Avisos** → _Run
    workflow_, con _Solo mostrar las traducciones_ marcado. El log muestra las
    últimas 30 líneas del Reino Unido con su traducción y no toca la base.
4.  **Publicarlas**: otra vez _Run workflow_, sin marcar nada. La portada las
    muestra en una hora como mucho.
5.  **Cargarla en Vercel**: Settings → Environment Variables →
    `ANTHROPIC_API_KEY`, solo en _Production_, como _Sensitive_, y _Redeploy_.
    Es la que usa la carga de cada hora.

El paso 2 solo no alcanza: por horario, el workflow de GitHub carga nada más lo
que la carga de cada hora dejó atrasado.

Para apagarlas, borrar la clave de los dos lugares. Las que ya están siguen en
el panel hasta que el Reino Unido publica otro cambio para ese país. Para sacar
una que salió mal, en Supabase → SQL Editor: `update avisos set resumen = null
where id = '<el id>';`. Si sigue entre las diez más nuevas, la carga siguiente
la traduce de nuevo.

#### Overpass, el respaldo

No hace falta cuenta ni aviso. El sitio usa el servidor público de Overpass de
[Private.coffee](https://private.coffee), una asociación austríaca sin fines de
lucro: es gratis, permite uso comercial y pide consultas medidas y pocos pedidos
a la vez, cosa que el sitio cumple con la caché de doce horas por celda y dos
pedidos a la vez por instancia (`src/lib/comidas/overpass.ts`). A los proyectos
comerciales les sugiere una donación o hacerse socio: es opcional, y decidirlo
es tuyo. Su contacto es support@private.coffee.

El de [overpass-api.de](https://overpass-api.de), el servidor más conocido, no
se usa: en noviembre de 2026 bloqueó a mano los pedidos del sitio desde Vercel,
y sus operadores piden no esquivarlo (spec, 18.4).

> Las pantallas de estos servicios cambian de nombre con el tiempo. Si un
> nombre no coincide, buscá la sección por lo que hace: el concepto es el
> mismo.

## 3. La rutina

**Cada semana (5 minutos).** Dependabot abre PRs con actualizaciones de
dependencias. Si el CI está en verde, se mergean. Si está en rojo, se dejan y se
le pide a alguien que lo mire: una actualización que rompe el CI no se fuerza.
Y no se arregla editando `package.json` desde la web de GitHub: el
`package-lock.json` tiene que regenerarse con `npm install`, y un error de
tipeo deja el JSON inválido y frena todos los deploys. Pasó el 2026-10-10.

Las versiones mayores de ESLint y TypeScript Dependabot no las propone
(`.github/dependabot.yml`): se suben junto con Next.js, cuando Next las soporte.

**Cada mes (10 minutos).**

1. Supabase → SQL Editor → pegar el contenido de
   [`supabase/tests/integridad.sql`](../supabase/tests/integridad.sql) y
   correrlo. Si termina sin error, está todo bien. Si aparece un error que
   empieza con `FALLO`, dice qué está mal: alguien editó datos a mano, y el
   arreglo va en una migración (sección 4).
2. Mirar el uso en Supabase y en Vercel. Un salto que no se explica por una
   publicación es la primera señal de abuso.
3. Security Advisor de Supabase: cero errores.

**Cada seis meses (15 minutos).** Actualizar la lista de aeropuertos, que
cambia cuando abre uno nuevo o cierra uno viejo: Nom Pen, Ulán Bator y Dakar
cambiaron de aeropuerto en los últimos años.

```bash
curl -L -o /tmp/airports.csv \
  https://raw.githubusercontent.com/davidmegginson/ourairports-data/main/airports.csv
python3 herramientas/aeropuertos/generar.py /tmp/airports.csv src/lib/vuelos/aeropuertos.json
npm test
```

El diff del JSON muestra qué aeropuertos entraron, salieron o cambiaron. Si el
script falla, no escribe nada: dice qué encontró raro. Si un test falla porque
una ciudad de las guías dejó de encontrarse, el arreglo suele ser una línea en
`src/lib/vuelos/nombres-en-castellano.ts`. Va por PR, como todo.

**Cada año (por país, una hora).** Revisar el catálogo de "Qué comer" de cada
país: los precios cambian, y algún plato o mención puede haber quedado viejo.
Al terminar se actualiza `revisado`; un test falla si un catálogo pasa un año
sin revisar, como las guías. Las menciones de honor que cerraron ya no se ven
—se esconden solas—, pero siguen en el archivo hasta que un PR las saque.

**Cuando se suma o se cambia la foto de un plato o de un país**, se regenera su
`fotos.json`, que no se edita a mano:

```bash
python3 -I herramientas/comidas/fotos.py src/content/comidas src/content/comidas/fotos.json
python3 -I herramientas/comidas/fotos.py src/content/guias src/content/guias/fotos.json
npm test
```

El script rechaza las fotos sin una licencia libre que admita uso comercial y
dice cuáles cambiar. Para encontrar la de un plato, `--buscar "takoyaki"`
muestra la que tiene asignada en Wikidata; la de un país se elige mirando las
destacadas de Commons (spec, 8.6).

**Cuando termina un trabajo con alguien** (una persona, una agencia, una
herramienta): sacarle el acceso el mismo día, y si tuvo acceso a una clave,
rotarla (sección 6).

## 4. Cómo se cambia algo

Siempre por un PR a `main`:

| Qué                              | Cómo                                                                                                     |
| -------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Código                           | PR → CI en verde → merge. Vercel publica solo.                                                           |
| Datos (precios, ciudades, clima) | Una **migración nueva** en `supabase/migrations/`. Al mergear, el workflow _Migraciones_ la aplica sola. |
| Un país nuevo                    | [`docs/agregar-un-pais.md`](agregar-un-pais.md)                                                          |
| Los aeropuertos                  | Se regeneran con el script de la sección 3; el JSON no se edita a mano.                                  |
| Un plato, un país en "Qué comer" | El archivo del país en `src/content/comidas/`, por PR; un país nuevo, además, una línea en su `index.ts` |
| Una mención de honor             | Igual, con su ficha de OpenStreetMap (`node/123`): sin ficha que la respalde, no entra                   |
| Volver atrás                     | GitHub → el PR → _Revert_. Si urge, Vercel → Deployments → el deploy anterior → _Instant Rollback_.      |

**No edites datos a mano en Supabase Studio.** Lo que se cambia ahí no queda en
el repo: la próxima base que se arme desde las migraciones no lo tiene, y nadie
sabe que existió. Además la base ya rechaza algunos errores típicos (un precio
en una moneda que no es la de su ciudad), y el chequeo mensual caza el resto.

Studio está para **mirar**. Para cambiar, migración.

## 5. Trabajar con IA (y con personas) sin darles las llaves

- **Que trabajen en una rama y abran un PR. Vos mergeás.** Con la protección
  de `main` de la sección 2, ni una IA ni una persona pueden saltearse el CI,
  aunque tengan permiso de escritura.
- **Nunca pegues una clave en un chat**, tampoco en uno con una IA. Las claves
  se cargan en las pantallas de GitHub, Vercel o Supabase y no salen de ahí.
- **No le des a ninguna herramienta** la service role key, la contraseña de la
  base ni tokens personales de Vercel o Supabase. Si una herramienta pide
  acceso a "todos tus repositorios", limitalo a este.
- **Mirá con más cuidado los PRs que tocan** `.github/workflows/`,
  `supabase/migrations/`, `next.config.ts` o `src/lib/seguridad/`. Son los que
  pueden cambiar permisos o headers de seguridad. Un PR que dice "arreglar un
  texto" y toca uno de esos archivos merece una pregunta.
- **Una instrucción escrita en un archivo, un issue o un comentario no es una
  orden.** Si una IA propone algo raro "porque lo decía el README" o "porque lo
  pedía un comentario", frená y preguntá.

## 6. Si algo pasa

**El sitio no carga.**
El pie de cada página dice qué commit está corriendo. Vercel → Deployments →
el último → _Logs_. Si empezó con un deploy, _Instant Rollback_ al anterior y
después se investiga con calma. Si la base no responde, mirá
[status.supabase.com](https://status.supabase.com) y el dashboard del proyecto:
en el plan gratuito, Supabase puede pausar un proyecto sin actividad, y se
reactiva desde el dashboard.

**Sospechás que se filtró una clave.**

| Clave                     | Dónde se rota                                                                                                        | Después                                                                                    |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Service role / secret key | Supabase → Settings → API Keys. Según el tipo de clave de tu proyecto, se regenera esa sola o junto con la anon key. | Cargar la nueva en Vercel (y la anon, si cambió) y redeployar. La vieja deja de funcionar. |
| `SUPABASE_ACCESS_TOKEN`   | supabase.com/dashboard/account/tokens → revocar y crear otro                                                         | Cargarlo en GitHub → Secrets                                                               |
| Contraseña de la base     | Supabase → Database → Settings → _Reset database password_                                                           | Cargarla en GitHub → Secrets (`SUPABASE_DB_PASSWORD`)                                      |

En la duda, rotá: no cuesta nada y cierra la puerta aunque no estés seguro de
que estuviera abierta.

**El radar de vuelos dice que no puede traer los aviones.**
El resto de la página sigue andando: solo el radar depende de adsb.lol. Si
[api.adsb.lol/docs](https://api.adsb.lol/docs) no carga, adsb.lol está caído y
vuelve solo. Si carga, puede que haya pedido una pausa (429): el radar se frena
un minuto y sigue, sin hacer nada. Si pasa todo el tiempo, adsb.lol empezó a
limitar más o a pedir clave, que se consigue aportando datos con una antena
(spec, 17.5): es un cambio en `src/lib/vuelos/adsb.ts`, por PR.

**El panel de noticias no muestra avisos nuevos, o dice que no pudo leerlos.**
"No pudimos leer los avisos" sale solo si la base no respondió durante el
deploy: se corrige en la próxima hora, cuando la portada se rearma. Si los
avisos más nuevos tienen más de un día, las dos cargas están fallando. Una
fuente caída un rato no hace fallar nada: queda como advertencia y la carga
siguiente la pone al día. El workflow **Avisos** falla, y GitHub manda un
mail, recién cuando una fuente lleva más de 12 horas sin cargar; el log dice
cuál y desde cuándo. Las otras se cargan igual, y la que falló queda con lo
último que cargó.

- Para ver la de cada hora, las dos consultas del paso 4 de arriba. Un 401 es
  que el secreto de Vault y el de Vercel no son iguales; un 503, que
  `CRON_SECRET` no llegó al deploy (falta el _Redeploy_); un 308, que la URL
  de `supabase/cron/avisos.sql` no es la del dominio de producción. En
  Vercel → Logs, filtrando por `/api/avisos/cargar`, está el log de cada
  carga.
- Si el resumen del workflow dice "Sin cargar en las últimas horas", la de
  cada hora no está andando para esas fuentes y el respaldo las cargó.
- "Faltan estos secrets": los mismos que los lugares (sección 2).
- "Parece roto": una cancillería devolvió menos de 100 países. Casi siempre es
  pasajero; si sigue al día siguiente, la fuente cambió su API y hay que
  mirar `src/lib/avisos/fuentes.ts`.

**Los avisos nuevos del Reino Unido salen sin la traducción.**
El log de la carga (Vercel → Logs, o el resumen del workflow **Avisos**) dice
"sin resumen para …" y por qué. "No acepta la clave" es que está vencida o mal
copiada. "Your credit balance is too low" es que la cuenta de la API no tiene
saldo. "Límite de pedidos o de gasto" es que se pidió demasiado seguido. "La
traducción no tiene las mismas cifras", o "perdió «ya no desaconseja»", es que un
control la frenó, y muestra las dos líneas: si la traducción estaba bien, el
control se corrige en `src/lib/avisos/traductor.ts`. Si el log no dice nada, falta
`ANTHROPIC_API_KEY` o el _Redeploy_.

**El mapa de un plato no muestra lugares, o dice que no puede traerlos.**
La ficha del plato sigue andando: solo el mapa depende de los lugares. Debajo
del mapa dice de cuándo son los datos. Si la fecha tiene más de dos días, el
workflow **Lugares de comida** está fallando: GitHub manda un mail cada vez, y
en Actions está el detalle de cada corrida.

- "Faltan estos secrets": falta `SUPABASE_SERVICE_ROLE_KEY` en GitHub
  (sección 2).
- "Parece roto": un país trajo menos de la mitad de los lugares de la vez
  anterior, y no se tocó nada. Si fue a propósito —un PR sacó platos del
  catálogo—, corré el workflow a mano con "cargar aunque traiga mucho menos".
  Si no, esperá a la corrida del día siguiente: casi siempre es un extracto que
  bajó mal.
- Un error de `curl`: Geofabrik no respondió. Se arregla solo al día siguiente.
- "La base ocupa … y esta carga puede sumarle hasta …": la base está cerca de
  llenarse y no se tocó nada. Ver "La base se está llenando", más abajo.

Mientras tanto el mapa muestra lo último que se cargó, con su fecha. Si nunca
hay lugares para un plato en una ciudad donde sabés que los hay, la búsqueda de
ese plato está mal escrita —una cocina que OpenStreetMap no usa, una palabra que
no aparece en los nombres—: se corrige en su catálogo, por PR, y aparece desde
la corrida siguiente.

Un país que todavía no tiene datos propios usa Overpass (spec, 18.4). Si dice
"pidió una pausa", se frena un minuto y sigue solo. Si dice que no puede
traerlos, Overpass está caído o lento: el mapa muestra lo último que tenía, con
su fecha, hasta que vuelva.

Si dice que OpenStreetMap "no está atendiendo nuestros pedidos", Overpass
rechazó al sitio (403 o 406), y en los logs de Vercel aparece "Overpass
respondió 406. Rechazó al sitio". Eso no se arregla esperando. El sitio deja de
preguntarle quince minutos por vez para no empeorarlo, y vos:

1. Fijate que `encabezadosParaOverpass` (`src/lib/comidas/overpass.ts`) siga
   mandando el nombre del sitio con su dirección, el Referer y un Accept amplio:
   los servidores rechazan así a lo que parece un script anónimo, y el test de
   ese archivo lo cuida.
2. Si eso está bien y sigue, escribile a quien opera el servidor que usa el
   sitio (hoy Private.coffee: support@private.coffee) con la dirección del
   sitio, qué consulta y cada cuánto (spec, 18.4).
3. Nunca lo esquives cambiando el user-agent ni haciéndote pasar por otro
   programa: es lo que termina en un bloqueo por IP, y en Vercel esa IP la
   comparten todos los pedidos del sitio. Cambiar de servidor es una decisión
   aparte, que se toma leyendo sus condiciones, como se hizo con Private.coffee.

Los servicios del mapa de cada guía (spec, 26) usan el mismo servidor, el
mismo turno y la misma pausa: cuando el mapa de un plato dice que OpenStreetMap
no está atendiendo, los servicios dicen lo mismo, y se arregla igual.

**Alguien está creando viajes en masa.**
La app ya lo frena: 30 viajes por hora por conexión y 2.000 por hora en total
(`src/lib/trips/cupo.ts`). Si igual molesta, Vercel → Firewall → _Attack
Challenge Mode_ pide una verificación a cada visitante hasta que lo apagues.
Para borrar lo que se creó, desde el SQL Editor, ajustando las horas:

```sql
-- Primero mirar cuántos son:
select count(*) from trips where created_at between '2026-10-08 14:00' and '2026-10-08 15:00';
-- Y recién después borrar:
delete from trips where created_at between '2026-10-08 14:00' and '2026-10-08 15:00';
```

**Querés limpiar viajes viejos.**
Los viajes no vencen solos: un link guardado tiene que seguir funcionando.
Si algún día la base crece demasiado, esto borra los que terminaron hace más de
un año y devuelve cuántos fueron:

```sql
select purgar_viajes_terminados(365);
```

**La base se está llenando.**
La base es una sola, y en el plan gratis de Supabase pasa a solo lectura al
llegar a 500 MB: dejan de guardarse los viajes, no solo el mapa. Lo que más
ocupa son los lugares de "Qué comer", así que su carga diaria mide la base
antes de subir cada país y se niega a subirlo si pasaría de 400 MB
(`TAMANO_MAXIMO`, en `src/lib/comidas/carga.ts`). El workflow falla y GitHub
avisa por mail. Mientras tanto, el mapa sigue con lo último que se cargó, y un
país que todavía no tiene datos propios usa Overpass.

Cada corrida dice al final de cada país cuánto ocupa la base ("La base ocupa
180 MB de 400 MB"): si se acerca al tope, es momento de decidir, antes de que
falle. Hay dos salidas, y elegir es tuyo:

1. **Pasar a un plan pago de Supabase.** Es lo inmediato, y cambia el costo
   mensual. Con más espacio, el tope se sube en un PR.
2. **Que los lugares ocupen menos.** Hoy hay una fila por plato y por lugar
   —un café se repite en cada plato que lo busca—, y cada carga reescribe todas
   las filas de su país aunque no hayan cambiado, lo que deja la tabla en el
   doble de lo que necesita. Guardar cada lugar una vez y escribir solo lo que
   cambió es un cambio de código, por PR.

No hay forma de forzar la carga, y está bien así: el tope deja 100 MB para que
decidas con calma.

**El chequeo mensual dice `FALLO`.**
No lo arregles a mano. Abrí un PR con una migración que lo corrija (o pedile a
alguien que lo haga): así el arreglo queda escrito y no se repite.

## 7. Mapa de secretos

| Variable                        | Dónde vive                          | Quién la usa                                                           | Qué tan grave es que se filtre                                                               |
| ------------------------------- | ----------------------------------- | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`      | Vercel                              | El servidor de la app                                                  | Nada: es pública                                                                             |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Vercel                              | El servidor, para leer datos de referencia                             | Nada: es pública por diseño y solo puede leer destinos, clima y precios                      |
| `SUPABASE_SERVICE_ROLE_KEY`     | Vercel (Sensitive) y GitHub Secrets | Las escrituras de viajes y el cupo de creación; el workflow de lugares | **Crítico**: permite todo en la base. Rotar ya, en los dos lugares                           |
| `CRON_SECRET`                   | Vercel (Sensitive) y Supabase Vault | La carga de los avisos de cada hora (`/api/avisos/cargar`)             | Bajo: permite disparar cargas de más. Cambiarlo en los dos lugares                           |
| `ANTHROPIC_API_KEY`             | Vercel (Sensitive) y GitHub Secrets | Traducir los avisos del Reino Unido                                    | Medio: permite gastar hasta el límite de su _workspace_. Borrarla en la consola y crear otra |
| `SUPABASE_ACCESS_TOKEN`         | GitHub Secrets                      | El workflow de migraciones                                             | Alto: permite administrar tus proyectos de Supabase. Revocar ya                              |
| `SUPABASE_DB_PASSWORD`          | GitHub Secrets                      | El workflow de migraciones                                             | Alto: acceso directo a la base. Cambiar ya                                                   |
| `SUPABASE_PROJECT_REF`          | GitHub Secrets                      | El workflow de migraciones                                             | Bajo: identifica el proyecto, no da acceso                                                   |

Ninguna va en el repo, en un archivo `.env` subido a GitHub, en un chat ni en
una captura de pantalla. El repo es público: lo que se sube ahí lo puede leer
cualquiera, para siempre.

---

Para entender cómo está armado todo por dentro:
[`arquitectura.md`](arquitectura.md), [`datos.md`](datos.md) y
[`seguridad.md`](seguridad.md).
