/**
 * Configuración del formulario (solo servidor). Las variables privadas
 * nunca llegan al cliente; solo TURNSTILE_SITE_KEY es pública.
 */
import { isEmailAddress, isSafeAddress } from './validate';

export interface TurnstileConfig {
  /** Clave pública del widget (se incluye en el HTML). */
  siteKey: string | undefined;
  /** Clave secreta (solo servidor). Si falta, la verificación no se realiza. */
  secret: string | undefined;
}

export interface ContactConfig {
  apiKey: string | undefined;
  from: string;
  to: string;
  turnstile: TurnstileConfig;
}

export const DEFAULT_TO = 'honomedics@gmail.com';
export const DEFAULT_FROM = 'Honomedics <contacto@honomedics.com>';

type EnvLike = Record<string, string | undefined>;

export function loadTurnstileConfig(env: EnvLike = import.meta.env as EnvLike): TurnstileConfig {
  return {
    siteKey: env.TURNSTILE_SITE_KEY?.trim() || undefined,
    secret: env.TURNSTILE_SECRET_KEY?.trim() || undefined,
  };
}

/** Clave pública del widget para las páginas prerenderizadas. */
export function loadTurnstileSiteKey(env: EnvLike = import.meta.env as EnvLike): string | undefined {
  return loadTurnstileConfig(env).siteKey;
}

export function loadContactConfig(env: EnvLike = import.meta.env as EnvLike): ContactConfig {
  const to = env.CONTACT_TO?.trim() || DEFAULT_TO;
  const from = env.CONTACT_FROM?.trim() || DEFAULT_FROM;
  const apiKey = env.RESEND_API_KEY?.trim() || undefined;

  if (!isEmailAddress(to) || !isSafeAddress(to)) {
    throw new Error('CONTACT_TO debe ser una dirección de correo válida.');
  }
  if (!isSafeAddress(from) || !from.includes('@')) {
    throw new Error('CONTACT_FROM debe incluir una dirección de correo válida.');
  }

  const turnstile = loadTurnstileConfig(env);
  if (turnstile.secret && /[\r\n\s]/.test(turnstile.secret)) {
    throw new Error('TURNSTILE_SECRET_KEY no es válida.');
  }
  if (turnstile.siteKey && !turnstile.secret) {
    throw new Error('TURNSTILE_SITE_KEY requiere TURNSTILE_SECRET_KEY; el captcha no puede verificarse sin ella.');
  }

  return { apiKey, from, to, turnstile };
}
