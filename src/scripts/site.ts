/**
 * Interacciones del sitio (JavaScript mínimo, sin frameworks).
 * El sitio funciona sin este archivo: el formulario envía por POST normal
 * y el servidor responde con una página HTML.
 */

const DESKTOP_QUERY = '(min-width: 64rem)';


/* 1. Menú móvil accesible: cierre con Escape y devolución del foco. */
function setupMenu(): void {
  const button = document.getElementById('menu-boton');
  const menu = document.getElementById('menu-movil');
  if (!button || !menu) return;

  const label = button.querySelector('.sr-only');
  const isOpen = () => button.getAttribute('aria-expanded') === 'true';

  const setOpen = (open: boolean): void => {
    button.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('hidden', !open);
    if (label) label.textContent = open ? 'Cerrar menú' : 'Abrir menú';
  };

  button.addEventListener('click', () => setOpen(!isOpen()));

  const close = (returnFocus: boolean): void => {
    if (!isOpen()) return;
    setOpen(false);
    if (returnFocus) button.focus();
  };

  menu.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close(true);
  });
  button.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') close(true);
  });
  menu.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => setOpen(false)));

  window.matchMedia(DESKTOP_QUERY).addEventListener('change', (event) => {
    if (event.matches) setOpen(false);
  });
}

/* 2. Indicador de sección activa en la navegación. */
function setupActiveNav(): void {
  const links = new Map<string, HTMLElement[]>();
  document.querySelectorAll<HTMLElement>('[data-nav]').forEach((link) => {
    const id = link.dataset.nav;
    if (!id) return;
    links.set(id, [...(links.get(id) ?? []), link]);
  });

  const alias: Record<string, string> = { preguntas: 'conocenos' };
  let current = 'inicio';
  const setActive = (id: string): void => {
    const target = alias[id] ?? id;
    if (target === current) return;
    current = target;
    links.forEach((elements, key) => {
      elements.forEach((element) => {
        if (key === target) element.setAttribute('aria-current', 'true');
        else element.removeAttribute('aria-current');
      });
    });
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) setActive(entry.target.id);
      });
    },
    // Franja estrecha en el centro de la ventana: la sección que la cruza es la activa.
    { rootMargin: '-45% 0px -50% 0px', threshold: 0 },
  );

  ['inicio', 'servicios', 'como-funciona', 'conocenos', 'preguntas', 'contacto'].forEach((id) => {
    const section = document.getElementById(id);
    if (section) observer.observe(section);
  });
}

/* 3. Preselección del asunto desde /?asunto=... (enlaces de servicios). */
function setupSubjectPreselect(): void {
  const select = document.getElementById('asunto');
  if (!(select instanceof HTMLSelectElement)) return;
  const value = new URLSearchParams(window.location.search).get('asunto');
  if (!value) return;
  if (Array.from(select.options).some((option) => option.value === value)) select.value = value;
}

/* 4. Envío del formulario con estados accesibles y sin doble envío. */
function setupForm(): void {
  const form = document.getElementById('formulario-contacto');
  if (!(form instanceof HTMLFormElement)) return;

  const status = form.querySelector<HTMLElement>('[data-form-status]');
  const submit = form.querySelector<HTMLButtonElement>('[data-submit]');
  const submitLabel = form.querySelector<HTMLElement>('[data-submit-label]');
  const startedAt = document.getElementById('inicio');
  const whatsapp = form.dataset.whatsapp ?? 'https://wa.me/50763491425';

  const STATUS_CLASSES = {
    idle: 'rounded-(--radius-control) p-4 leading-relaxed empty:hidden',
    sending: 'rounded-(--radius-control) bg-ice-100 p-4 leading-relaxed text-navy-950',
    success: 'rounded-(--radius-control) border border-emerald-200 bg-emerald-50 p-4 leading-relaxed text-emerald-900',
    error: 'rounded-(--radius-control) border border-red-200 bg-red-50 p-4 leading-relaxed text-red-900',
  } as const;

  const render = (kind: keyof typeof STATUS_CLASSES, message: string, withWhatsApp: boolean): void => {
    if (!status) return;
    status.className = STATUS_CLASSES[kind];
    status.replaceChildren();
    const text = document.createElement('p');
    text.textContent = message;
    status.append(text);
    if (withWhatsApp) {
      const link = document.createElement('a');
      link.href = whatsapp;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.className = 'font-bold underline underline-offset-4';
      link.textContent = 'Escríbanos por WhatsApp';
      status.append(link);
    }
  };

  const clearErrors = (): void => {
    form.querySelectorAll<HTMLElement>('[data-error-for]').forEach((element) => {
      element.textContent = '';
    });
    form.querySelectorAll<HTMLElement>('[aria-invalid]').forEach((element) => {
      element.removeAttribute('aria-invalid');
    });
  };

  /** Muestra los errores por campo y devuelve los mensajes que no corresponden a un campo. */
  const showErrors = (errors: Record<string, string>): string[] => {
    const invalid: HTMLElement[] = [];
    const general: string[] = [];
    Object.entries(errors).forEach(([field, message]) => {
      const control = form.elements.namedItem(field);
      const output = form.querySelector<HTMLElement>(`[data-error-for="${field}"]`);
      if (output) output.textContent = message;
      if (control instanceof HTMLElement) {
        control.setAttribute('aria-invalid', 'true');
        invalid.push(control);
      } else {
        general.push(message);
      }
    });
    invalid[0]?.focus();
    return general;
  };

  // Marca de tiempo de carga: el servidor rechaza envíos demasiado rápidos (bots).
  if (startedAt instanceof HTMLInputElement) startedAt.value = String(Date.now());

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit?.disabled) return; // evita el doble envío
    clearErrors();
    if (submit) submit.disabled = true;
    if (submitLabel) submitLabel.textContent = 'Enviando…';
    render('sending', 'Enviando su solicitud…', false);

    try {
      // Se envía como application/x-www-form-urlencoded, el mismo formato del
      // envío sin JavaScript (FormData lo enviaría como multipart/form-data).
      const fields = new URLSearchParams();
      new FormData(form).forEach((value, key) => {
        fields.append(key, typeof value === 'string' ? value : value.name);
      });
      const response = await fetch(form.action, {
        method: 'POST',
        body: fields,
        headers: { Accept: 'application/json' },
      });
      const data: unknown = await response.json().catch(() => null);
      const payload = typeof data === 'object' && data !== null ? (data as Record<string, unknown>) : {};

      if (response.ok && payload.ok === true) {
        form.reset();
        if (startedAt instanceof HTMLInputElement) startedAt.value = String(Date.now());
        render('success', 'Gracias. Recibimos su solicitud.', false);
      } else if (response.status === 400 && payload.errors) {
        const general = showErrors(payload.errors as Record<string, string>);
        render('error', general.length > 0 ? general.join(' ') : 'Revise los campos marcados.', false);
      } else if (response.status === 429) {
        render('error', 'Hemos recibido demasiados envíos desde su conexión. Espere unos minutos e intente de nuevo.', true);
      } else {
        render(
          'error',
          'No pudimos enviar su solicitud. Sus datos se conservaron: intente de nuevo en unos minutos.',
          true,
        );
      }
    } catch {
      render(
        'error',
        'No pudimos enviar su solicitud. Compruebe su conexión e intente de nuevo; sus datos se conservaron.',
        true,
      );
    } finally {
      if (submit) submit.disabled = false;
      if (submitLabel) submitLabel.textContent = 'Enviar solicitud';
      // Los tokens de Turnstile son de un solo uso: se genera uno nuevo para el reintento.
      window.turnstile?.reset();
    }
  });
}

/* 5. Año del pie siempre actual, aunque el sitio lleve tiempo sin recompilar. */
function setupCurrentYear(): void {
  document.querySelectorAll<HTMLElement>('[data-ano]').forEach((element) => {
    element.textContent = String(new Date().getFullYear());
  });
}

setupMenu();
setupActiveNav();
setupCurrentYear();
setupSubjectPreselect();
setupForm();
