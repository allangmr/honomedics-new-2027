# Honomedics · Cobro de honorarios médicos en Panamá

Sitio institucional de Honomedics construido con **Astro 7**, **TypeScript estricto** y **Tailwind CSS 4**. Las páginas se prerenderizan (HTML estático); solo el formulario de contacto y las redirecciones de rutas antiguas se ejecutan bajo demanda en Node con el SDK oficial de Resend.

> Honomedics gestiona el cobro de honorarios médicos ante aseguradoras y hospitales. No es un centro de atención médica ni brinda servicios clínicos.

## Requisitos

- **Node.js ≥ 22.23.4** (requisito de Astro 7; recomendado Node 24 LTS, versión fijada en `.nvmrc`) y npm.
- Una cuenta de [Resend](https://resend.com) con un dominio verificado para el envío real de correos (solo en producción).

Compruebe la versión con `node -v`.

## Instalación

```bash
npm install
cp .env.example .env
```

Edite `.env` con sus valores (ver [Variables de entorno](#variables-de-entorno)). Sin `.env`, el sitio funciona por completo, pero el formulario responde un error **503** (nunca simula un envío correcto).

## Desarrollo

```bash
npm run dev
```

Abra http://localhost:4321 . El servidor de desarrollo incluye la ruta `POST /api/contacto`.

## Variables de entorno

Todas son **privadas**: solo las lee el servidor y nunca se incluyen en el HTML ni en el JavaScript del navegador.

| Variable | Obligatoria | Descripción |
| --- | --- | --- |
| `RESEND_API_KEY` | Sí, para enviar | Clave de API de Resend con permiso de envío ([API Keys](https://resend.com/api-keys)). |
| `CONTACT_TO` | No | Destinatario de las solicitudes. Valor propuesto: `honomedics@gmail.com`. |
| `CONTACT_FROM` | No | Remitente. Debe pertenecer a un **dominio verificado** en Resend. Valor propuesto: `Honomedics <contacto@honomedics.com>`. |
| `TURNSTILE_SITE_KEY` | No | Clave pública del widget de Cloudflare Turnstile (se incluye en el HTML). |
| `TURNSTILE_SECRET_KEY` | No | Clave secreta de Turnstile. Si falta, el widget no se muestra y la verificación se omite; si hay clave del sitio, esta es obligatoria. |
| `HOST`, `PORT` | No | Solo para el servidor Node en producción (por defecto `0.0.0.0:4321`). |

### Verificar el dominio y configurar el remitente

1. En Resend, abra **Domains → Add domain** e ingrese `honomedics.com`.
2. Añada en su proveedor de DNS los registros DNS que indique Resend (SPF, DKIM y Return-Path) y espere a que el estado sea **Verified**.
3. Use en `CONTACT_FROM` una dirección de ese dominio, por ejemplo `Honomedics <contacto@honomedics.com>`. Gmail no permite enviar en su nombre: no use `@gmail.com` como remitente.
4. El destinatario (`CONTACT_TO`) sí puede ser `honomedics@gmail.com`. El correo validado del visitante se asigna a **Reply-To**, de modo que el equipo puede responder directamente desde Gmail.

## Protección contra bots (Cloudflare Turnstile)

1. En Cloudflare, abra **Turnstile** y pulse **Add widget**.
2. En *Widget name* escriba `Honomedics — formulario`. En *Hostname Management* añada `honomedics.com`, `www.honomedics.com` y, mientras prueba, `honomedics-new-2027.vercel.app`.
3. En *Widget Mode* elija **Managed** (Cloudflare decide cuándo pedir una comprobación).
4. Copie la **Site Key** en `TURNSTILE_SITE_KEY` y la **Secret Key** en `TURNSTILE_SECRET_KEY`.

El widget se carga de forma diferida y su token se valida en el servidor con Cloudflare antes de enviar el correo. Si Cloudflare no responde, el envío se rechaza (nunca se acepta sin comprobar). Cada cambio de estas variables requiere un despliegue nuevo; Vercel lo hace automáticamente al guardarlas.

Para desarrollo local, Cloudflare publica claves de prueba que no requieren dominio: clave del sitio `1x00000000000000000000AA` y clave secreta `1x0000000000000000000000000000000AA` (aceptan cualquier token). No las use en producción.

## Comprobaciones y pruebas

```bash
npm run check   # astro check: tipos de TypeScript y plantillas Astro
npm test        # vitest: validación, manejador del formulario con Resend simulado y datos del sitio
npm run build   # compilación de producción en dist/
```

Las pruebas automáticas cubren: envío correcto (con un proveedor simulado), validación por campo, inyección de cabeceras, límites de longitud, campo trampa, envío demasiado rápido, token de Turnstile ausente, inválido, válido o sin respuesta de Cloudflare, límite de solicitudes (429), cuerpo demasiado grande (413), tipo de contenido no admitido (415), configuración ausente (503), error del proveedor (502) y respuesta HTML para envíos sin JavaScript.

## Despliegue

### Servidor Node (`@astrojs/node` en modo `standalone`)

```bash
npm ci
npm run build
HOST=0.0.0.0 PORT=4321 node dist/server/entry.mjs
```

- Sirva `dist/server/entry.mjs` con un administrador de procesos (PM2, systemd) detrás de un proxy inverso con HTTPS (Nginx, Caddy).
- El límite de solicitudes del formulario se guarda **en memoria**. Con varias instancias del servidor, cada instancia lleva su propio contador; si necesita un límite compartido, sustituya `SlidingWindowRateLimiter` por un almacén compartido (por ejemplo, Redis).
- Las rutas antiguas `/conocenos/`, `/contacto/` y `/contacto-honorarios-medicos/` responden **308** hacia `/#conocenos` y `/#contacto` desde este servidor.

### Vercel (recomendado si usa esta plataforma)

La configuración elige automáticamente el adaptador de Vercel (`@astrojs/vercel`) cuando detecta la plataforma, y el de Node en cualquier otro caso.

1. En Vercel, **Add New → Project** e importe el repositorio `honomedics-new-2027`. Vercel detecta Astro; no hace falta cambiar el comando de compilación (`npm run build`).
2. En **Settings → Environment Variables**, añada `RESEND_API_KEY`, `CONTACT_FROM` y `CONTACT_TO` para los entornos Production y Preview.
3. Despliegue de nuevo. Cada envío a `main` publica automáticamente una versión nueva.

En Vercel el formulario y las redirecciones se ejecutan como funciones serverless. El límite de solicitudes se guarda en la memoria de cada función, así que es aproximado: cada instancia lleva su propio contador.

### Otros alojamientos

**Servidor Node**: el proyecto funciona sin cambios en cualquier servidor con Node.js.

**Netlify, Cloudflare Pages, etc.**: las páginas de contenido son estáticas, pero el formulario necesita el adaptador correspondiente de Astro (por ejemplo `@astrojs/netlify` o `@astrojs/cloudflare`) en lugar del de Node. En ese caso, configure también las redirecciones permanentes con el mecanismo del alojamiento, por ejemplo `_redirects` en Netlify:

```
/conocenos/                     /#conocenos   301
/contacto/                      /#contacto    301
/contacto-honorarios-medicos/   /#contacto    301
```

### Comprobar la recepción real en Gmail y la respuesta al remitente

Procedimiento de aceptación del formulario (se considera completo cuando los correos llegan a `honomedics@gmail.com` y la respuesta desde Gmail llega al remitente). Una vez configurado el dominio y las variables en el servidor:

1. Abra el sitio publicado, complete el formulario con su nombre y un correo que pueda consultar y envíelo. Debe aparecer «Gracias. Recibimos su solicitud.».
2. En Gmail (`honomedics@gmail.com`), compruebe la recepción del correo «Nueva solicitud de contacto · Sitio web Honomedics». Si no aparece, revise la carpeta de spam y, en Resend, **Logs** para ver el estado del envío.
3. En Gmail, pulse **Responder** y envíe una respuesta de prueba. Debe llegar al correo que escribió en el formulario (campo Reply-To).
4. Repita con el campo trampa rellenado de forma manual (inspeccionando el formulario) para confirmar que no se envía ningún correo.

## Estructura del proyecto

```
src/
  assets/            Logo oficial (original y copia recortada) y fotografía del hero
  components/        Cabecera, hero, servicios, cómo funciona, conócenos, FAQ, contacto, pie
  fonts/             DM Sans y DM Serif Display (woff2 locales) con sus licencias OFL
  layouts/           Base: metadatos SEO, Open Graph, datos estructurados y fuentes
  lib/
    site.ts          Textos y datos de contacto (única fuente del contenido)
    contact/         Validación, límite de solicitudes, composición del correo y manejador
  pages/             index.astro, rutas antiguas (308) y api/contacto.ts
  scripts/           JavaScript mínimo del cliente (menú, sección activa, formulario)
  styles/            Sistema de diseño (tokens, tipografía, componentes)
scripts/
  prepare-assets.mjs Recorta el logo, mide sus colores y genera favicons e imagen OG
  capturas.mjs       Capturas de verificación en seis anchos (requiere Google Chrome)
tests/               Pruebas con Vitest
docs/capturas/       Capturas de escritorio, tableta y móvil
docs/referencias/    Referencias visuales entregadas (desktop.png, mobile.png)
```

## Sistema de diseño

- **Tipografía**: DM Sans (variable, 400–700) para navegación, textos y titulares; DM Serif Display Italic para «sus cobros.». Ambas alojadas localmente bajo licencia SIL Open Font License.
- **Color**: azul marino `#002E80` (botones, iconos), `#082052` (titulares), cian `#009FE3` (líneas y acentos), `#0072B5` (texto de acento sobre fondos claros), superficies `#EAF6FF` / `#F4FAFF`. Los tonos provienen del logotipo oficial (`#002C84`, `#00A0E4`).
- **Cuadrícula**: contenedor de 1360 px, márgenes fluidos de 20 px (móvil) a 96 px, cabecera de 104 px en escritorio y 72 px en móvil.
- **Accesibilidad**: contraste WCAG AA comprobado para todos los pares de color, foco visible, navegación por teclado, `prefers-reduced-motion`, elementos nativos para las preguntas frecuentes y textos alternativos vacíos en imágenes decorativas.

## Contenido

Los textos proceden de las páginas públicas de Honomedics y de las especificaciones del proyecto. No se incluyen testimonios, estadísticas, certificaciones, porcentajes de comisión ni tiempos de respuesta que no estén verificados. El retrato del hero es ilustrativo. Para modificar textos, datos de contacto o preguntas frecuentes, edite `src/lib/site.ts`.

## Rendimiento

Medido con Lighthouse 13 sobre la compilación de producción servida por Node (valores de referencia; dependen del equipo y de la red):

| Modo | Rendimiento | Accesibilidad | Buenas prácticas | SEO |
| --- | --- | --- | --- | --- |
| Móvil | 100 | 100 | 100 | 100 |
| Escritorio | 100 | 100 | 100 | 100 |

## Pruebas realizadas y pendientes

**Realizadas**

- `astro check` sin errores; 32 pruebas de Vitest correctas; compilación de producción correcta.
- Revisión visual en 375, 390, 768, 1024, 1440 y 1920 px sin desbordamiento horizontal; comparación con las referencias `desktop.png` y `mobile.png`.
- En el navegador: navegación por anclas sin que la cabecera oculte los títulos, sección activa, menú móvil (apertura, cierre con Escape), asunto preseleccionado desde los enlaces de servicios, estados de envío, éxito y error del formulario, doble envío y errores por campo.
- En el servidor: respuestas 400, 413, 415, 429, 503 y 308 verificadas con peticiones reales; el campo trampa no envía correo; el modo sin JavaScript responde una página HTML.
- Lighthouse 100 en las cuatro categorías (móvil y escritorio) sobre la compilación de producción.

**Pendientes (requieren credenciales o el alojamiento real)**

- Envío real con Resend y recepción en `honomedics@gmail.com` (ver el procedimiento anterior).
- Verificación del dominio en Resend y configuración de `CONTACT_FROM`.
- Despliegue en el alojamiento definitivo y comprobación de las redirecciones 308 en ese entorno.
- Prueba con lectores de pantalla y ampliación al 200 % en dispositivos reales.
