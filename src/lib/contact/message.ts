/**
 * Composición del correo de notificación. El asunto lo controla el servidor;
 * el asunto del visitante (una clave de la lista permitida) viaja en el cuerpo.
 */

export interface MailInput {
  to: string;
  from: string;
  replyTo: string;
  subject: string;
  text: string;
  html: string;
}

export interface ContactInput {
  nombre: string;
  email: string;
  asunto: string;
  mensaje: string;
}

export const SUBJECT_LABELS: Record<string, string> = {
  aseguradoras: 'Reclamos a aseguradoras',
  cuentas: 'Cuentas privadas y hospitalarias',
  diferencias: 'Diferencias de honorarios',
  condiciones: 'Condiciones y comisión',
  referencias: 'Referencias médicas',
  otro: 'Otro asunto',
};

export const MAIL_SUBJECT = 'Nueva solicitud de contacto · Sitio web Honomedics';

const LABEL_FALLBACK = 'No especificado';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function composeMail(input: ContactInput, to: string, from: string): MailInput {
  const asuntoLabel = SUBJECT_LABELS[input.asunto] ?? LABEL_FALLBACK;
  const mensaje = input.mensaje || '(Sin mensaje)';

  const text = [
    'Nueva solicitud de contacto desde honomedics.com',
    '',
    `Nombre: ${input.nombre}`,
    `Correo: ${input.email}`,
    `Asunto: ${asuntoLabel}`,
    '',
    'Mensaje:',
    mensaje,
    '',
    'Responder directamente a este correo escribe al visitante (Reply-To).',
  ].join('\n');

  const row = (label: string, value: string) =>
    `<tr><th align="left" style="padding:6px 12px 6px 0;color:#52637f;font-weight:600;white-space:nowrap">${escapeHtml(label)}</th>` +
    `<td style="padding:6px 0;color:#0f1f3d">${escapeHtml(value)}</td></tr>`;

  const html = `<!doctype html>
<html lang="es-PA"><body style="margin:0;padding:24px;background:#f4faff;font-family:Arial,Helvetica,sans-serif">
  <div style="max-width:560px;margin:0 auto;background:#ffffff;border-radius:12px;padding:28px;border:1px solid #d9eefb">
    <p style="margin:0 0 16px;font-size:14px;color:#52637f">Nueva solicitud de contacto desde <strong>honomedics.com</strong></p>
    <table style="border-collapse:collapse;font-size:15px;line-height:1.5;width:100%">
      ${row('Nombre', input.nombre)}
      ${row('Correo', input.email)}
      ${row('Asunto', asuntoLabel)}
    </table>
    <p style="margin:20px 0 6px;font-size:14px;color:#52637f">Mensaje</p>
    <p style="margin:0;font-size:15px;line-height:1.6;color:#0f1f3d;white-space:pre-wrap">${escapeHtml(mensaje)}</p>
    <p style="margin:24px 0 0;font-size:12px;color:#52637f">Responda este correo para escribir al visitante.</p>
  </div>
</body></html>`;

  return { to, from, replyTo: input.email, subject: MAIL_SUBJECT, text, html };
}
