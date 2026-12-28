/**
 * Verificación del token de Cloudflare Turnstile (solo servidor).
 * El token lo genera el widget en el navegador y se valida una sola vez aquí.
 */
export const TURNSTILE_FIELD = 'cf-turnstile-response';
const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const TIMEOUT_MS = 5000;

export type TurnstileResult =
  | { ok: true }
  | { ok: false; reason: 'invalid' | 'unavailable'; codes: string[] };

export interface TurnstileFetcher {
  (input: string | URL, init?: RequestInit): Promise<Response>;
}

export async function verifyTurnstile(
  token: string,
  secret: string,
  options: { remoteIp?: string; fetch?: TurnstileFetcher } = {},
): Promise<TurnstileResult> {
  const fetcher = options.fetch ?? fetch;
  const body = new FormData();
  body.set('secret', secret);
  body.set('response', token);
  if (options.remoteIp) body.set('remoteip', options.remoteIp);

  try {
    const response = await fetcher(SITEVERIFY_URL, { method: 'POST', body, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (!response.ok) return { ok: false, reason: 'unavailable', codes: [`http_${response.status}`] };
    const data = (await response.json()) as { success?: unknown; 'error-codes'?: unknown };
    if (data.success === true) return { ok: true };
    const codes = Array.isArray(data['error-codes']) ? data['error-codes'].map(String) : [];
    // `timeout-or-duplicate` y `invalid-input-response` son tokens no válidos;
    // el resto suele indicar un problema de configuración o de servicio.
    const configCodes = new Set(['bad-request', 'invalid-input-secret', 'missing-input-secret', 'internal-error']);
    const unavailable = codes.length > 0 && codes.every((code) => configCodes.has(code));
    return { ok: false, reason: unavailable ? 'unavailable' : 'invalid', codes };
  } catch (error) {
    // Sin respuesta de Cloudflare no se acepta el envío (se falla de forma cerrada).
    const code = error instanceof Error ? error.name : 'Error';
    return { ok: false, reason: 'unavailable', codes: [code] };
  }
}
