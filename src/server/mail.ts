import { createTransport } from 'nodemailer';
import type { Env } from './env.ts';

export interface Mailer { send(to: string, subject: string, text: string): Promise<void> }
export function smtpMailer(env: Env): Mailer | null {
  if (!env.SMTP_URL) return null;
  const t = createTransport(env.SMTP_URL);
  return { send: async (to, subject, text) => { await t.sendMail({ from: env.MAIL_FROM, to, subject, text }); } };
}
/** Email must never break an order, so failures are logged. Says whether it was sent, so the site never claims it was when it wasn't. */
export async function trySend(mail: Mailer | null, to: string, subject: string, text: string) {
  if (!mail || !to) return false;
  try { await mail.send(to, subject.replace(/[\r\n]+/g, ' '), `${text}\n\nBURGER KONG!`); return true; } catch (e) { console.error(JSON.stringify({ level: 'error', msg: 'email failed', err: String(e) })); return false; }
}
