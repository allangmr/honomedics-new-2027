import { describe, expect, it } from 'vitest';
import { isEmailAddress, isSafeAddress, validateContact } from '../src/lib/contact/validate';

const valid = () => new URLSearchParams({ nombre: 'Ana Ríos', email: 'ana@example.com', asunto: 'aseguradoras', mensaje: 'Hola' });

describe('validateContact', () => {
  it('acepta una solicitud válida y normaliza los campos', () => {
    const form = valid();
    form.set('nombre', '  Ana Ríos  ');
    const result = validateContact(form);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.nombre).toBe('Ana Ríos');
      expect(result.data.email).toBe('ana@example.com');
      expect(result.data.asunto).toBe('aseguradoras');
    }
  });

  it('requiere nombre y correo; asunto y mensaje son opcionales', () => {
    const form = new URLSearchParams({ nombre: 'Ana Ríos', email: 'ana@example.com' });
    const result = validateContact(form);
    expect(result.ok).toBe(true);

    const missing = validateContact(new URLSearchParams());
    expect(missing.ok).toBe(false);
    if (!missing.ok) {
      expect(missing.errors.nombre).toBeTruthy();
      expect(missing.errors.email).toBeTruthy();
    }
  });

  it('rechaza correos con formato inválido', () => {
    for (const email of ['ana', 'ana@', 'ana @example.com', 'ana@example', 'ana,bot@example.com']) {
      const form = valid();
      form.set('email', email);
      expect(validateContact(form).ok, email).toBe(false);
    }
  });

  it('rechaza saltos de línea en el correo (inyección de cabeceras)', () => {
    const form = valid();
    form.set('email', 'ana@example.com\r\nBcc: otro@example.com');
    const result = validateContact(form);
    expect(result.ok).toBe(false);
  });

  it('aplica límites de longitud', () => {
    const longName = valid();
    longName.set('nombre', 'A'.repeat(81));
    expect(validateContact(longName).ok).toBe(false);

    const longMessage = valid();
    longMessage.set('mensaje', 'x'.repeat(2001));
    const result = validateContact(longMessage);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.mensaje).toMatch(/2000/);

    const maxMessage = valid();
    maxMessage.set('mensaje', 'x'.repeat(2000));
    expect(validateContact(maxMessage).ok).toBe(true);
  });

  it('solo acepta asuntos de la lista permitida', () => {
    const form = valid();
    form.set('asunto', 'gratis');
    expect(validateContact(form).ok).toBe(false);
    form.set('asunto', 'referencias');
    expect(validateContact(form).ok).toBe(true);
    form.set('asunto', '');
    expect(validateContact(form).ok).toBe(true);
  });

  it('rechaza campos duplicados', () => {
    const form = valid();
    form.append('email', 'otro@example.com');
    expect(validateContact(form).ok).toBe(false);
  });

  it('elimina caracteres de control del mensaje', () => {
    const form = valid();
    form.set('mensaje', 'Hola\u0000\u0007 mundo');
    const result = validateContact(form);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.data.mensaje).toBe('Hola mundo');
  });
});

describe('isSafeAddress / isEmailAddress', () => {
  it('detecta direcciones seguras para cabeceras', () => {
    expect(isSafeAddress('honomedics@gmail.com')).toBe(true);
    expect(isSafeAddress('a@b.com\r\nBcc: x@y.com')).toBe(false);
    expect(isSafeAddress('')).toBe(false);
  });

  it('valida formato de correo', () => {
    expect(isEmailAddress('honomedics@gmail.com')).toBe(true);
    expect(isEmailAddress('Honomedics <contacto@honomedics.com>')).toBe(false);
  });
});
