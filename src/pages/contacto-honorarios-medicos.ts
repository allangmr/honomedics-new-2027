/**
 * Ruta antigua /contacto-honorarios-medicos/ → redirección permanente (308) a /#contacto.
 */
import type { APIRoute } from 'astro';

export const prerender = false;

const redirect = () =>
  new Response(null, {
    status: 308,
    headers: { Location: '/#contacto' },
  });

export const GET: APIRoute = redirect;
export const POST: APIRoute = redirect;
