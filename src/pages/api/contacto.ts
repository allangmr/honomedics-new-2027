/**
 * POST /api/contacto — Procesa el formulario de contacto en el servidor.
 * El SDK de Resend y las credenciales nunca llegan al cliente.
 */
import type { APIRoute } from 'astro';
import { createResendMailer } from '../../lib/contact/mailer';
import { loadContactConfig } from '../../lib/contact/config';
import { handleContact } from '../../lib/contact/handler';
import { SlidingWindowRateLimiter } from '../../lib/contact/rateLimit';

export const prerender = false;

// 5 envíos por dirección IP cada 10 minutos.
const limiter = new SlidingWindowRateLimiter(5, 10 * 60 * 1000);

export const POST: APIRoute = async ({ request, clientAddress }) => {
  try {
    const config = loadContactConfig();
    const mailer = config.apiKey ? createResendMailer(config.apiKey) : null;
    return await handleContact(request, clientAddress, { mailer, config, limiter });
  } catch (error) {
    console.error('[contacto] Error inesperado:', error instanceof Error ? error.name : 'Error');
    return new Response(JSON.stringify({ ok: false, error: 'server' }), {
      status: 500,
      headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
    });
  }
};
