/**
 * Ruta antigua /conocenos/ → redirección permanente (308) a /#conocenos.
 */
import type { APIRoute } from 'astro';

export const prerender = false;

const redirect = () =>
  new Response(null, {
    status: 308,
    headers: { Location: '/#conocenos' },
  });

export const GET: APIRoute = redirect;
export const POST: APIRoute = redirect;
