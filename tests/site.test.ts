import { describe, expect, it } from 'vitest';
import { about, contact, faqs, hero, nav, services, site, subjects, contactHref } from '../src/lib/site';

describe('datos del sitio', () => {
  it('los datos de contacto coinciden con los publicados por Honomedics', () => {
    expect(contact.email).toBe('honomedics@gmail.com');
    expect(contact.phoneDisplay).toBe('+507 6349-1425');
    expect(contact.phoneHref).toBe('tel:+50763491425');
    expect(contact.whatsappHref).toBe('https://wa.me/50763491425');
  });

  it('el SEO describe una gestión de cobros, no un centro médico', () => {
    expect(site.locale).toBe('es-PA');
    expect(site.title).toBe('Cobro de honorarios médicos en Panamá | Honomedics');
    expect(site.description).toMatch(/honorarios/i);
    expect(site.description).not.toMatch(/centro de atención|clínica|cita médica/i);
  });

  it('la portada usa un único titular en tres líneas y solo la última es serif', () => {
    expect(hero.title.map((l) => l.text)).toEqual(['Usted atiende.', 'Nosotros gestionamos', 'sus cobros.']);
    expect(hero.title.filter((l) => l.serif)).toHaveLength(1);
  });

  it('los enlaces de servicios preseleccionan asuntos permitidos', () => {
    for (const service of services) {
      expect(subjects.some((s) => s.value === service.id)).toBe(true);
      expect(contactHref(service.id)).toBe(`/?asunto=${service.id}#contacto`);
    }
  });

  it('los textos no inventan porcentajes, garantías ni certificaciones', () => {
    const all = JSON.stringify({ about, faqs, hero, services });
    expect(all).not.toMatch(/\d+\s?%/);
    expect(all).not.toMatch(/garantiz/i);
    expect(all).not.toMatch(/certific/i);
  });

  it('la navegación apunta a secciones existentes', () => {
    expect(nav.map((n) => n.id)).toEqual(['inicio', 'servicios', 'como-funciona', 'conocenos']);
    for (const item of nav) expect(item.href).toBe(`/#${item.id}`);
  });
});

describe('año del pie', () => {
  it('el pie muestra el año en curso', async () => {
    const { readFile } = await import('node:fs/promises');
    const footer = await readFile(new URL('../src/components/Footer.astro', import.meta.url), 'utf8');
    expect(footer).toContain('new Date().getFullYear()');
    expect(footer).toContain('data-ano');
  });
});
