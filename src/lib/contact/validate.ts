/**
 * Validación de la solicitud de contacto (servidor).
 * Se aplica a un URLSearchParams ya limitado en tamaño por el manejador.
 */
import { subjects } from '../site';

export const LIMITS = {
  nombreMax: 80,
  emailMax: 120,
  mensajeMax: 2000,
  /** Tamaño máximo del cuerpo de la petición (bytes). */
  bodyBytes: 16 * 1024,
} as const;

export type FieldErrors = Partial<Record<'nombre' | 'email' | 'asunto' | 'mensaje', string>>;

export interface ContactInput {
  nombre: string;
  email: string;
  /** Clave del asunto (permitida) o cadena vacía. */
  asunto: string;
  mensaje: string;
}

export type ValidationResult = { ok: true; data: ContactInput } | { ok: false; errors: FieldErrors };

const ALLOWED_SUBJECTS = new Set(subjects.map((s) => s.value));
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const NAME_PATTERN = /^[\p{L}\p{M}][\p{L}\p{M} .,'\-]*$/u;
const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g;

const clean = (value: string | null | undefined): string => {
  if (value == null) return '';
  return value.replace(CONTROL_CHARS, '').replace(/\r\n?/g, '\n').trim();
};

export function validateContact(form: URLSearchParams): ValidationResult {
  const errors: FieldErrors = {};

  // Un mismo campo enviado varias veces se considera inválido.
  for (const name of ['nombre', 'email', 'asunto', 'mensaje']) {
    if (form.getAll(name).length > 1) {
      errors[name as keyof FieldErrors] = 'Envíe el formulario de nuevo.';
    }
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };

  const nombre = clean(form.get('nombre'));
  if (!nombre) errors.nombre = 'Ingrese su nombre.';
  else if (nombre.length < 2) errors.nombre = 'El nombre es demasiado corto.';
  else if (nombre.length > LIMITS.nombreMax) errors.nombre = 'El nombre supera el límite de 80 caracteres.';
  else if (!NAME_PATTERN.test(nombre)) errors.nombre = 'Use solo letras, espacios y signos de puntuación habituales.';

  // El correo se usa en la cabecera Reply-To: se rechazan saltos de línea.
  const emailRaw = form.get('email') ?? '';
  const email = emailRaw.trim();
  if (!email) errors.email = 'Ingrese su correo electrónico.';
  else if (/[\r\n]/.test(emailRaw) || /[\s,;<>]/.test(email)) errors.email = 'Ingrese un correo electrónico válido.';
  else if (email.length > LIMITS.emailMax) errors.email = 'El correo es demasiado largo.';
  else if (!EMAIL_PATTERN.test(email)) errors.email = 'Ingrese un correo electrónico válido.';

  const asunto = clean(form.get('asunto'));
  if (asunto && asunto.length > 40) errors.asunto = 'Seleccione una opción válida.';
  else if (asunto && !ALLOWED_SUBJECTS.has(asunto)) errors.asunto = 'Seleccione una opción válida.';

  const mensaje = clean(form.get('mensaje'));
  if (mensaje.length > LIMITS.mensajeMax) errors.mensaje = 'El mensaje supera el límite de 2000 caracteres.';

  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return { ok: true, data: { nombre, email, asunto, mensaje } };
}

/** ¿La dirección es aceptable como destinatario o remitente configurado? */
export function isSafeAddress(value: string): boolean {
  return value.length > 0 && value.length <= 320 && !/[\r\n]/.test(value);
}

/** Formato simple de correo para el destinatario configurable. */
export function isEmailAddress(value: string): boolean {
  return EMAIL_PATTERN.test(value);
}
