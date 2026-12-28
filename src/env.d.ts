/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** Clave de API de Resend (solo servidor). */
  readonly RESEND_API_KEY?: string;
  /** Remitente del correo (solo servidor). */
  readonly CONTACT_FROM?: string;
  /** Destinatario del correo (solo servidor). */
  readonly CONTACT_TO?: string;
  /** Clave pública del widget de Cloudflare Turnstile. */
  readonly TURNSTILE_SITE_KEY?: string;
  /** Clave secreta de Cloudflare Turnstile (solo servidor). */
  readonly TURNSTILE_SECRET_KEY?: string;
}

/** API pública del widget de Cloudflare Turnstile (cargado de forma diferida). */
interface Window {
  turnstile?: { reset: () => void };
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
