/**
 * Configuración del formulario (solo servidor). Las variables son privadas y
 * nunca llegan al cliente.
 */
import { isEmailAddress, isSafeAddress } from './validate';

export interface ContactConfig {
  apiKey: string | undefined;
  from: string;
  to: string;
}

export const DEFAULT_TO = 'honomedics@gmail.com';
export const DEFAULT_FROM = 'Honomedics <contacto@honomedics.com>';

type EnvLike = Record<string, string | undefined>;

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

  return { apiKey, from, to };
}
