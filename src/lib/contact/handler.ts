/**
 * Manejador del envío del formulario. Desacoplado de Astro y de Resend para
 * poder probarlo con un proveedor simulado.
 *
 * Respuestas:
 *   - JSON cuando el cliente acepta application/json (envío con JavaScript).
 *   - HTML en caso contrario (envío sin JavaScript).
 */
import { composeMail } from './message';
import type { Mailer } from './mailer';
import type { ContactConfig } from './config';
import type { SlidingWindowRateLimiter } from './rateLimit';
import { LIMITS, isEmailAddress, validateContact } from './validate';
import { TURNSTILE_FIELD, verifyTurnstile, type TurnstileFetcher } from './turnstile';

export interface ContactDeps {
  mailer: Mailer | null;
  config: ContactConfig;
  limiter: SlidingWindowRateLimiter;
  now?: () => number;
  /** Cliente de red para la verificación de Turnstile (se puede sustituir en pruebas). */
  turnstileFetch?: TurnstileFetcher;
}

export class BodyTooLargeError extends Error {
  constructor() {
    super('Cuerpo demasiado grande');
    this.name = 'BodyTooLargeError';
  }
}

/** Lee el cuerpo como texto con un límite de bytes, aunque falte Content-Length. */
export async function readBodyLimited(request: Request, limit: number): Promise<string> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (Number.isFinite(declared) && declared > limit) throw new BodyTooLargeError();
  if (!request.body) return '';

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    received += value.byteLength;
    if (received > limit) {
      await reader.cancel();
      throw new BodyTooLargeError();
    }
    chunks.push(value);
  }
  const merged = new Uint8Array(received);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder().decode(merged);
}

/** Tiempo mínimo (ms) entre la carga de la página y el envío; los bots suelen enviar al instante. */
const MIN_FILL_TIME_MS = 3000;
const MAX_FILL_TIME_MS = 6 * 60 * 60 * 1000;

const MESSAGES = {
  success: 'Gracias. Recibimos su solicitud.',
  invalid: 'Revise los campos marcados e intente de nuevo.',
  tooMany: 'Hemos recibido demasiados envíos. Espere unos minutos e intente de nuevo.',
  tooLarge: 'La solicitud es demasiado grande. Acorte el mensaje e intente de nuevo.',
  notConfigured: 'El formulario no está disponible en este momento.',
  providerError: 'No pudimos enviar su solicitud. Intente de nuevo en unos minutos.',
  wrongType: 'Formato de envío no válido.',
  captchaMissing: 'Confirme que no es un robot y vuelva a enviar el formulario.',
  captchaInvalid: 'No pudimos confirmar que el envío sea legítimo. Vuelva a intentarlo.',
  captchaUnavailable: 'No pudimos verificar el envío en este momento. Intente de nuevo en unos minutos.',
} as const;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** Página mínima para envíos sin JavaScript. */
function htmlPage(status: number, title: string, paragraphs: string[], list: string[] = []): Response {
  const body = [
    '<!doctype html><html lang="es-PA"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width,initial-scale=1">',
    '<meta name="robots" content="noindex">',
    `<title>${escapeHtml(title)} · Honomedics</title>`,
    '<style>body{margin:0;padding:24px;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#2b3b58;background:#fff;line-height:1.6}main{max-width:560px;margin:8vh auto auto;padding:32px;border:1px solid #d9eefb;border-radius:16px;background:#f4faff}h1{color:#082052;font-size:1.5rem;margin:0 0 12px;line-height:1.2}a{color:#002e80;font-weight:700}ul{padding-left:20px}</style>',
    '</head><body><main>',
    `<h1>${escapeHtml(title)}</h1>`,
    ...paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`),
    list.length ? `<ul>${list.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>` : '',
    '</main><p style="text-align:center"><a href="/#contacto">Volver al formulario</a></p></body></html>',
  ].join('');
  return new Response(body, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}

function jsonResponse(status: number, payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export async function handleContact(request: Request, clientAddress: string | undefined, deps: ContactDeps): Promise<Response> {
  const { mailer, config, limiter, turnstileFetch } = deps;
  const now = deps.now ?? (() => Date.now());
  const wantsJson = (request.headers.get('accept') ?? '').includes('application/json');

  const reply = (status: number, payload: Record<string, unknown>, title: string, paragraphs: string[], list?: string[]) =>
    wantsJson
      ? jsonResponse(status, payload)
      : htmlPage(status, title, paragraphs, list ?? []);

  const contentType = (request.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
  if (contentType !== 'application/x-www-form-urlencoded') {
    return reply(415, { ok: false, error: 'unsupported_media_type' }, 'Formato no válido', [MESSAGES.wrongType]);
  }

  // Límite por IP (y global) antes de leer el cuerpo.
  const ipKey = clientAddress || 'unknown';
  const limit = limiter.check(ipKey, now());
  if (!limit.allowed) {
    const retryAfter = String(limit.retryAfterSeconds);
    const response = reply(429, { ok: false, error: 'rate_limited' }, 'Demasiados envíos', [MESSAGES.tooMany]);
    response.headers.set('retry-after', retryAfter);
    return response;
  }

  let form: URLSearchParams;
  try {
    const text = await readBodyLimited(request, LIMITS.bodyBytes);
    form = new URLSearchParams(text);
  } catch (error) {
    if (error instanceof BodyTooLargeError) {
      return reply(413, { ok: false, error: 'too_large' }, 'Solicitud demasiado grande', [MESSAGES.tooLarge]);
    }
    throw error;
  }

  const result = validateContact(form);
  if (!result.ok) {
    return reply(
      400,
      { ok: false, error: 'validation', errors: result.errors },
      'Revise el formulario',
      [MESSAGES.invalid],
      Object.values(result.errors),
    );
  }

  // Protección contra spam: campo trampa y tiempo mínimo de llenado.
  const honeypot = form.get('sitio_web') ?? '';
  const startedAt = Number(form.get('inicio') ?? '');
  if (honeypot.trim() !== '') {
    return reply(200, { ok: true, message: MESSAGES.success }, 'Gracias. Recibimos su solicitud.', []);
  }
  if (Number.isFinite(startedAt) && startedAt > 0) {
    const elapsed = now() - startedAt;
    if (elapsed < MIN_FILL_TIME_MS || elapsed > MAX_FILL_TIME_MS) {
      return reply(200, { ok: true, message: MESSAGES.success }, 'Gracias. Recibimos su solicitud.', []);
    }
  }

  // Cloudflare Turnstile: si hay clave secreta, el token es obligatorio y se
  // valida con Cloudflare. Sin respuesta de Cloudflare no se acepta el envío.
  const { secret: turnstileSecret } = config.turnstile;
  if (turnstileSecret) {
    const token = (form.get(TURNSTILE_FIELD) ?? '').trim();
    if (!token) {
      return reply(400, { ok: false, error: 'captcha', errors: { captcha: MESSAGES.captchaMissing } }, 'Confirmación necesaria', [
        MESSAGES.captchaMissing,
      ]);
    }
    const check = await verifyTurnstile(token, turnstileSecret, {
      remoteIp: ipKey === 'unknown' ? undefined : ipKey,
      fetch: turnstileFetch,
    });
    if (!check.ok) {
      // Nunca se registra el token ni la clave.
      console.warn(`[contacto] Turnstile rechazó el envío (${check.reason}): ${check.codes.join(', ') || 'sin detalle'}`);
      if (check.reason === 'unavailable') {
        return reply(503, { ok: false, error: 'captcha_unavailable' }, 'No pudimos verificar el envío', [
          MESSAGES.captchaUnavailable,
        ]);
      }
      return reply(400, { ok: false, error: 'captcha', errors: { captcha: MESSAGES.captchaInvalid } }, 'Confirmación necesaria', [
        MESSAGES.captchaInvalid,
      ]);
    }
  }

  // Sin configuración del proveedor nunca se simula un envío correcto.
  if (!mailer || !config.apiKey) {
    console.warn('[contacto] RESEND_API_KEY no está configurada; envío rechazado con 503.');
    return reply(503, { ok: false, error: 'not_configured' }, 'Formulario no disponible', [MESSAGES.notConfigured]);
  }
  if (!isEmailAddress(config.to)) {
    console.error('[contacto] CONTACT_TO no es una dirección válida; envío rechazado con 500.');
    return reply(500, { ok: false, error: 'config' }, 'No pudimos enviar su solicitud', [MESSAGES.providerError]);
  }

  try {
    const mail = composeMail(result.data, config.to, config.from);
    await mailer.send(mail);
  } catch (error) {
    // Nunca se registran el cuerpo del mensaje ni las credenciales.
    console.error('[contacto] El proveedor de correo rechazó el envío:', error instanceof Error ? error.name : 'Error');
    return reply(502, { ok: false, error: 'provider' }, 'No pudimos enviar su solicitud', [MESSAGES.providerError]);
  }

  return reply(200, { ok: true, message: MESSAGES.success }, 'Gracias. Recibimos su solicitud.', [
    'Puede cerrar esta página y volver al sitio.',
  ]);
}
