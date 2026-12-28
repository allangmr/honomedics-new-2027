import { describe, expect, it, vi } from 'vitest';
import { handleContact, type ContactDeps } from '../src/lib/contact/handler';
import { SlidingWindowRateLimiter } from '../src/lib/contact/rateLimit';
import type { Mailer, MailInput } from '../src/lib/contact/mailer';
import { composeMail, escapeHtml } from '../src/lib/contact/message';
import { loadContactConfig, loadTurnstileConfig } from '../src/lib/contact/config';
import { TURNSTILE_FIELD, verifyTurnstile, type TurnstileFetcher } from '../src/lib/contact/turnstile';

function createDeps(overrides: Partial<ContactDeps> & { nowMs?: number } = {}) {
  const sent: MailInput[] = [];
  const mailer: Mailer = {
    send: vi.fn(async (input) => {
      sent.push(input);
      return { id: 'correo-123' };
    }),
  };
  let clock = overrides.nowMs ?? 1_700_000_000_000;
  return {
    sent,
    mailer,
    deps: {
      mailer,
      config: {
        apiKey: 're_test',
        from: 'Honomedics <contacto@honomedics.com>',
        to: 'honomedics@gmail.com',
        turnstile: { siteKey: 'site-key', secret: undefined },
      },
      limiter: new SlidingWindowRateLimiter(5, 60_000),
      now: () => clock,
      ...overrides,
    } satisfies ContactDeps,
    advance: (ms: number) => {
      clock += ms;
    },
  };
}

const PAGE_LOADED_AT = 1_699_999_995_000; // 5 s antes del "ahora" del reloj

function post(body: Record<string, string>, headers: Record<string, string> = {}, raw?: string) {
  return new Request('https://honomedics.com/api/contacto', {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      accept: 'application/json',
      ...headers,
    },
    body: raw ?? new URLSearchParams({ inicio: String(PAGE_LOADED_AT), ...body }).toString(),
  });
}

const validBody = { nombre: 'Ana Ríos', email: 'ana@example.com', asunto: 'aseguradoras', mensaje: 'Tengo un reclamo' };

describe('handleContact · envío correcto', () => {
  it('envía el correo y responde éxito solo si el proveedor aceptó', async () => {
    const { deps, sent } = createDeps();
    const response = await handleContact(post(validBody), '190.1.2.3', deps);
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ ok: true, message: 'Gracias. Recibimos su solicitud.' });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({
      to: 'honomedics@gmail.com',
      from: 'Honomedics <contacto@honomedics.com>',
      replyTo: 'ana@example.com',
    });
  });

  it('el asunto de la cabecera lo controla el servidor y el del visitante va en el cuerpo', async () => {
    const { deps, sent } = createDeps();
    await handleContact(post(validBody), 'ip', deps);
    expect(sent[0].subject).toBe('Nueva solicitud de contacto · Sitio web Honomedics');
    expect(sent[0].text).toContain('Asunto: Reclamos a aseguradoras');
    expect(sent[0].html).toContain('Reclamos a aseguradoras');
  });

  it('escapa los valores en la versión HTML del correo', async () => {
    const { deps, sent } = createDeps();
    await handleContact(post({ ...validBody, nombre: "Ana O'Brien-Ríos", mensaje: '<script>alert(1)</script>' }), 'ip', deps);
    expect(sent[0].html).not.toContain('<script>');
    expect(sent[0].html).toContain('&lt;script&gt;');
    expect(sent[0].html).toContain('Ana O&#39;Brien-Ríos');
    expect(sent[0].text).toContain('<script>alert(1)</script>');
  });

  it('sin JavaScript responde una página HTML con el mismo resultado', async () => {
    const { deps, sent } = createDeps();
    const response = await handleContact(post(validBody, { accept: 'text/html' }), 'ip', deps);
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toContain('text/html');
    expect(await response.text()).toContain('Gracias. Recibimos su solicitud.');
    expect(sent).toHaveLength(1);
  });
});

describe('handleContact · validación y límites', () => {
  it('responde 400 con errores por campo', async () => {
    const { deps, sent } = createDeps();
    const response = await handleContact(post({ email: 'malo' }), 'ip', deps);
    expect(response.status).toBe(400);
    const payload = (await response.json()) as { errors: Record<string, string> };
    expect(payload.errors.nombre).toBeTruthy();
    expect(payload.errors.email).toBeTruthy();
    expect(sent).toHaveLength(0);
  });

  it('rechaza cuerpos demasiado grandes (413)', async () => {
    const { deps, sent } = createDeps();
    const response = await handleContact(post({ ...validBody, mensaje: 'x'.repeat(20_000) }), 'ip', deps);
    expect(response.status).toBe(413);
    expect(sent).toHaveLength(0);
  });

  it('rechaza tipos de contenido distintos (415)', async () => {
    const { deps } = createDeps();
    const response = await handleContact(
      new Request('https://honomedics.com/api/contacto', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json', accept: 'application/json' } }),
      'ip',
      deps,
    );
    expect(response.status).toBe(415);
  });

  it('campo trampa relleno: no envía el correo', async () => {
    const { deps, sent } = createDeps();
    const response = await handleContact(post({ ...validBody, sitio_web: 'http://spam.example' }), 'ip', deps);
    expect(response.status).toBe(200);
    expect(sent).toHaveLength(0);
  });

  it('envío demasiado rápido: no envía el correo', async () => {
    const { deps, sent } = createDeps();
    const response = await handleContact(post({ ...validBody, inicio: String(1_700_000_000_000 - 500) }), 'ip', deps);
    expect(response.status).toBe(200);
    expect(sent).toHaveLength(0);
  });

  it('limita la tasa por dirección IP (429) y respeta el límite en otra IP', async () => {
    const { deps, sent } = createDeps();
    for (let i = 0; i < 5; i++) {
      expect((await handleContact(post(validBody), '190.1.2.3', deps)).status).toBe(200);
    }
    const blocked = await handleContact(post(validBody), '190.1.2.3', deps);
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get('retry-after')).toBeTruthy();
    expect(sent).toHaveLength(5);
    expect((await handleContact(post(validBody), '190.1.2.4', deps)).status).toBe(200);
  });
});

describe('handleContact · errores del proveedor y configuración', () => {
  it('sin API key responde 503 y nunca simula éxito', async () => {
    const { deps, sent } = createDeps({
      config: {
        apiKey: undefined,
        from: 'Honomedics <contacto@honomedics.com>',
        to: 'honomedics@gmail.com',
        turnstile: { siteKey: undefined, secret: undefined },
      },
      mailer: null,
    });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const response = await handleContact(post(validBody), 'ip', deps);
    expect(response.status).toBe(503);
    expect(((await response.json()) as { ok: boolean }).ok).toBe(false);
    expect(sent).toHaveLength(0);
    warn.mockRestore();
  });

  it('si el proveedor falla responde 502 sin registrar el mensaje', async () => {
    const sent: MailInput[] = [];
    const failing: Mailer = {
      send: async (input) => {
        sent.push(input);
        throw new Error('detalle interno con datos sensibles');
      },
    };
    const { deps } = createDeps({ mailer: failing });
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const response = await handleContact(post({ ...validBody, mensaje: 'SECRETO-DE-PACIENTE' }), 'ip', deps);
    expect(response.status).toBe(502);
    const logged = error.mock.calls.map((call) => String(call[0])).join(' ');
    expect(logged).not.toContain('SECRETO-DE-PACIENTE');
    expect(logged).not.toContain('re_test');
    error.mockRestore();
  });
});

describe('composeMail / escapeHtml', () => {
  it('escapa los caracteres especiales de HTML', () => {
    expect(escapeHtml(`<a href="x">&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&#39;&lt;/a&gt;');
  });

  it('indica cuando no hay mensaje ni asunto', () => {
    const mail = composeMail({ nombre: 'Ana', email: 'ana@example.com', asunto: '', mensaje: '' }, 'to@x.com', 'from@x.com');
    expect(mail.text).toContain('Asunto: No especificado');
    expect(mail.text).toContain('(Sin mensaje)');
  });
});

describe('loadContactConfig', () => {
  it('usa honomedics@gmail.com como destinatario por defecto', () => {
    const config = loadContactConfig({});
    expect(config.to).toBe('honomedics@gmail.com');
    expect(config.from).toBe('Honomedics <contacto@honomedics.com>');
    expect(config.apiKey).toBeUndefined();
  });

  it('permite configurar el destinatario y rechaza valores inseguros', () => {
    expect(loadContactConfig({ CONTACT_TO: 'otro@correo.com' }).to).toBe('otro@correo.com');
    expect(() => loadContactConfig({ CONTACT_TO: 'x@y.com\r\nBcc: z@w.com' })).toThrow();
    expect(() => loadContactConfig({ CONTACT_FROM: 'sin arroba' })).toThrow();
  });
});

describe('Cloudflare Turnstile', () => {
  const turnstileDeps = (secret: string | undefined, fetcher?: TurnstileFetcher) => {
    const sent: MailInput[] = [];
    const mailer: Mailer = {
      send: async (input) => {
        sent.push(input);
        return { id: 'correo-123' };
      },
    };
    return {
      sent,
      fetcher,
      deps: {
        mailer,
        config: {
          apiKey: 're_test',
          from: 'Honomedics <contacto@honomedics.com>',
          to: 'honomedics@gmail.com',
          turnstile: { siteKey: secret ? 'site-key' : undefined, secret },
        },
        limiter: new SlidingWindowRateLimiter(5, 60_000),
        now: () => 1_700_000_000_000,
        turnstileFetch: fetcher,
      } satisfies ContactDeps,
    };
  };

  it('sin clave secreta la verificación se omite (captcha desactivado)', async () => {
    const { deps, sent } = turnstileDeps(undefined);
    const response = await handleContact(post(validBody), 'ip', deps);
    expect(response.status).toBe(200);
    expect(sent).toHaveLength(1);
  });

  it('con clave secreta, un envío sin token se rechaza con 400 y no envía correo', async () => {
    const { deps, sent } = turnstileDeps('secret');
    const response = await handleContact(post(validBody), 'ip', deps);
    expect(response.status).toBe(400);
    const payload = (await response.json()) as { error: string; errors: Record<string, string> };
    expect(payload.error).toBe('captcha');
    expect(payload.errors.captcha).toBeTruthy();
    expect(sent).toHaveLength(0);
  });

  it('un token inválido se rechaza con 400 y no envía correo', async () => {
    const fetcher: TurnstileFetcher = async () =>
      new Response(JSON.stringify({ success: false, 'error-codes': ['invalid-input-response'] }), { status: 200 });
    const { deps, sent } = turnstileDeps('secret', fetcher as never);
    const body = new URLSearchParams({ ...validBody, [TURNSTILE_FIELD]: 'token-malo', inicio: String(PAGE_LOADED_AT) }).toString();
    const response = await handleContact(post(validBody, {}, body), 'ip', deps);
    expect(response.status).toBe(400);
    expect(sent).toHaveLength(0);
  });

  it('un token válido permite el envío y se envía la clave secreta a Cloudflare', async () => {
    const seen: { body: FormData | null } = { body: null };
    const fetcher: TurnstileFetcher = async (_input, init) => {
      seen.body = init?.body as FormData;
      return new Response(JSON.stringify({ success: true }), { status: 200 });
    };
    const { deps, sent } = turnstileDeps('secret', fetcher as never);
    const body = new URLSearchParams({ ...validBody, [TURNSTILE_FIELD]: 'token-bueno', inicio: String(PAGE_LOADED_AT) }).toString();
    const response = await handleContact(post(validBody, {}, body), '190.1.2.3', deps);
    expect(response.status).toBe(200);
    expect(sent).toHaveLength(1);
    expect(seen.body?.get('secret')).toBe('secret');
    expect(seen.body?.get('response')).toBe('token-bueno');
    expect(seen.body?.get('remoteip')).toBe('190.1.2.3');
  });

  it('sin respuesta de Cloudflare el envío se rechaza (nunca se acepta a ciegas)', async () => {
    const fetcher: TurnstileFetcher = async () => {
      throw new Error('fallo de red');
    };
    const { deps, sent } = turnstileDeps('secret', fetcher as never);
    const body = new URLSearchParams({ ...validBody, [TURNSTILE_FIELD]: 'token', inicio: String(PAGE_LOADED_AT) }).toString();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const response = await handleContact(post(validBody, {}, body), 'ip', deps);
    expect(response.status).toBe(503);
    expect(sent).toHaveLength(0);
    warn.mockRestore();
  });
});

describe('verifyTurnstile', () => {
  it('devuelve invalid para un token rechazado y unavailable para errores de configuración', async () => {
    const invalid = await verifyTurnstile('t', 's', { fetch: async () => new Response(JSON.stringify({ success: false, 'error-codes': ['invalid-input-response'] })) });
    expect(invalid).toEqual({ ok: false, reason: 'invalid', codes: ['invalid-input-response'] });
    const unavailable = await verifyTurnstile('t', 's', { fetch: async () => new Response(JSON.stringify({ success: false, 'error-codes': ['invalid-input-secret'] })) });
    expect('reason' in unavailable && unavailable.reason).toBe('unavailable');
  });

  it('un error HTTP de Cloudflare se trata como servicio no disponible', async () => {
    const result = await verifyTurnstile('t', 's', { fetch: async () => new Response('', { status: 500 }) });
    expect(result).toEqual({ ok: false, reason: 'unavailable', codes: ['http_500'] });
  });
});

describe('loadTurnstileConfig / loadContactConfig con Turnstile', () => {
  it('lee las dos claves y exige la secreta si hay clave pública', () => {
    expect(loadTurnstileConfig({})).toEqual({ siteKey: undefined, secret: undefined });
    expect(loadTurnstileConfig({ TURNSTILE_SITE_KEY: ' 0xAAAA ', TURNSTILE_SECRET_KEY: ' 0xBBB ' })).toEqual({ siteKey: '0xAAAA', secret: '0xBBB' });
    expect(() => loadContactConfig({ TURNSTILE_SITE_KEY: '0xAAAA' })).toThrow(/TURNSTILE_SECRET_KEY/);
    expect(() => loadContactConfig({ TURNSTILE_SECRET_KEY: '0xBBB\r\nx' })).toThrow();
    expect(loadContactConfig({}).turnstile).toEqual({ siteKey: undefined, secret: undefined });
  });
});
