/**
 * Adaptador del SDK oficial de Resend. Solo se importa en el servidor.
 */
import { Resend } from 'resend';
import type { MailInput } from './message';

export type { MailInput } from './message';

export interface Mailer {
  send(input: MailInput): Promise<{ id: string }>;
}

export class MailerError extends Error {
  constructor(
    message: string,
    readonly cause: unknown,
  ) {
    super(message);
    this.name = 'MailerError';
  }
}

export function createResendMailer(apiKey: string): Mailer {
  const resend = new Resend(apiKey);

  return {
    async send(input) {
      const { data, error } = await resend.emails.send({
        from: input.from,
        to: [input.to],
        replyTo: input.replyTo,
        subject: input.subject,
        text: input.text,
        html: input.html,
        tags: [{ name: 'origen', value: 'formulario-web' }],
      });
      if (error) {
        throw new MailerError('Resend rechazó el envío', error);
      }
      return { id: data?.id ?? '' };
    },
  };
}
