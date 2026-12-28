/**
 * Textos y datos de contacto del sitio. Única fuente de verdad del contenido:
 * los componentes y el formulario leen de aquí para evitar inconsistencias.
 */

export const site = {
  name: 'Honomedics',
  url: 'https://honomedics.com',
  locale: 'es-PA',
  title: 'Cobro de honorarios médicos en Panamá | Honomedics',
  description:
    'Honomedics tramita sus reclamos y da seguimiento al cobro de sus honorarios médicos ante aseguradoras y hospitales en Panamá. Usted atiende, nosotros gestionamos sus cobros.',
  ogImage: '/og-honomedics.jpg',
} as const;

export const contact = {
  phoneDisplay: '+507 6349-1425',
  phoneHref: 'tel:+50763491425',
  whatsappHref: 'https://wa.me/50763491425',
  email: 'honomedics@gmail.com',
  hours: {
    days: 'Lunes a viernes',
    time: '8:00 a. m. a 5:00 p. m.',
    note: 'Hora de Panamá',
  },
} as const;

export type NavItem = { id: string; label: string; href: string };

export const nav: readonly NavItem[] = [
  { id: 'inicio', label: 'Inicio', href: '/#inicio' },
  { id: 'servicios', label: 'Servicios', href: '/#servicios' },
  { id: 'como-funciona', label: 'Cómo funciona', href: '/#como-funciona' },
  { id: 'conocenos', label: 'Conócenos', href: '/#conocenos' },
] as const;

export const hero = {
  eyebrow: 'Honorarios médicos en Panamá',
  title: [
    { text: 'Usted atiende.', serif: false },
    { text: 'Nosotros gestionamos', serif: false },
    { text: 'sus cobros.', serif: true },
  ] as const,
  lead:
    'Tramitamos sus reclamos y damos seguimiento al cobro de sus honorarios ante aseguradoras y hospitales.',
  primaryCta: { label: 'Solicitar información', href: '/#contacto' },
  secondaryCta: { label: 'WhatsApp', href: contact.whatsappHref },
  experience: { strong: 'Más de 10 años', rest: 'de experiencia' },
} as const;

export type ServiceId = 'aseguradoras' | 'cuentas' | 'diferencias';

export const services: readonly {
  id: ServiceId;
  icon: 'claim' | 'hospital' | 'wallet';
  title: string;
  description: string;
}[] = [
  {
    id: 'aseguradoras',
    icon: 'claim',
    title: 'Reclamos a aseguradoras',
    description:
      'Tramitamos los reclamos de sus honorarios ante las compañías de seguro y hacemos el seguimiento de cada caso hasta su resolución.',
  },
  {
    id: 'cuentas',
    icon: 'hospital',
    title: 'Cuentas privadas y hospitalarias',
    description:
      'Gestionamos sus cuentas privadas y realizamos las diligencias de cobro ante los hospitales donde usted atiende.',
  },
  {
    id: 'diferencias',
    icon: 'wallet',
    title: 'Diferencias de honorarios',
    description:
      'Damos seguimiento a los montos que el seguro no cubrió y que suelen quedar pendientes de cobro.',
  },
] as const;

/** Asuntos permitidos en el formulario. El servidor solo acepta estas claves. */
export const subjects: readonly { value: string; label: string }[] = [
  { value: 'aseguradoras', label: 'Reclamos a aseguradoras' },
  { value: 'cuentas', label: 'Cuentas privadas y hospitalarias' },
  { value: 'diferencias', label: 'Diferencias de honorarios' },
  { value: 'condiciones', label: 'Condiciones y comisión' },
  { value: 'referencias', label: 'Referencias médicas' },
  { value: 'otro', label: 'Otro asunto' },
] as const;

/** Enlace al formulario con el asunto preseleccionado (editable por el visitante). */
export function contactHref(subject?: string): string {
  return subject ? `/?asunto=${encodeURIComponent(subject)}#contacto` : '/#contacto';
}

export const steps: readonly { title: string; description: string }[] = [
  {
    title: 'Revisamos su consulta',
    description:
      'Cuéntenos qué cuenta necesita gestionar. Revisamos la información que nos comparte y le explicamos cómo podemos ayudarle.',
  },
  {
    title: 'Tramitamos la cuenta',
    description:
      'Presentamos el reclamo o gestionamos la cuenta ante la aseguradora o el hospital, según los requisitos de cada entidad.',
  },
  {
    title: 'Damos seguimiento al pago',
    description:
      'Hacemos seguimiento al cobro y le mantenemos al tanto del estado de cada cuenta que nos delegó.',
  },
] as const;

export const commission = {
  title: 'Nuestra comisión se calcula sobre los pagos recibidos.',
  description:
    'No publicamos porcentajes: las condiciones se acuerdan directamente con el equipo, según el tipo de cuenta.',
} as const;

export const faqs: readonly { question: string; answer: string }[] = [
  {
    question: '¿Qué tipos de cuenta pueden gestionar?',
    answer:
      'Tramitamos reclamos ante aseguradoras, gestionamos cuentas privadas y hospitalarias, y damos seguimiento a diferencias de honorarios que el seguro no cubrió. Si su caso es distinto, consulte al equipo.',
  },
  {
    question: '¿Cómo se calcula la comisión?',
    answer:
      'Nuestra comisión se calcula sobre los pagos recibidos. Las condiciones exactas se explican directamente con el equipo; solicítelas a través del formulario, por teléfono o por WhatsApp.',
  },
  {
    question: '¿Puedo hablar con médicos que ya usan el servicio?',
    answer:
      'Sí. A solicitud podemos referirle médicos que han trabajado con Honomedics y que podrán contarle su experiencia con el servicio.',
  },
  {
    question: '¿Cómo es el primer contacto?',
    answer:
      'Escríbanos por el formulario, WhatsApp, teléfono o correo y cuéntenos qué necesita gestionar. El equipo revisa su consulta y le indica cómo continuar.',
  },
  {
    question: '¿Debo compartir información de mis pacientes?',
    answer:
      'No incluya nombres, diagnósticos ni expedientes clínicos en el formulario ni en WhatsApp. Al contactar al equipo, él le indicará qué información de facturación necesita para cada trámite.',
  },
  {
    question: '¿Cuánto tarda un cobro?',
    answer:
      'Depende de la aseguradora o el hospital y del tipo de cuenta, por eso no publicamos tiempos estimados. Consulte su caso con el equipo.',
  },
] as const;

export const about = {
  title: 'Vimos de cerca por qué algunos médicos dejan de cobrar parte de sus honorarios.',
  paragraphs: [
    'Al acudir a las compañías de seguro y a los hospitales para tramitar cuentas y retirar cheques, percibimos que muchos médicos dejaban de percibir el pago por la atención que prestaron.',
    'Ese hallazgo nos motivó a crear un servicio dedicado a que el cobro de sus honorarios se realice de la mejor forma posible.',
    'Nuestra mejor carta de presentación es la experiencia de los médicos con quienes hemos trabajado: podemos referirle colegas que le contarán cómo ha sido su experiencia con el servicio.',
  ],
  facts: [
    'Más de 10 años de experiencia',
    'Trámites ante aseguradoras y hospitales',
    'Referencias médicas a solicitud',
  ],
  referenceCta: 'Solicitar referencias médicas',
} as const;
