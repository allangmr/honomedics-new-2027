/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** Clave de API de Resend (solo servidor). */
  readonly RESEND_API_KEY?: string;
  /** Remitente del correo (solo servidor). */
  readonly CONTACT_FROM?: string;
  /** Destinatario del correo (solo servidor). */
  readonly CONTACT_TO?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
