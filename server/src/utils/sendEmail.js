import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export async function sendEmail({ to, subject, html }) {
  if (!env.email.host || !env.email.user || !env.email.pass) {
    console.warn('[Email] SMTP is not configured. Skipping email send.');
    return;
  }

  const transporter = nodemailer.createTransport({
    host: env.email.host,
    port: env.email.port,
    secure: env.email.port === 465,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 8000,
    auth: {
      user: env.email.user,
      pass: env.email.pass,
    },
  });

  await transporter.sendMail({
    from: env.email.from,
    to,
    subject,
    html,
  });
}
