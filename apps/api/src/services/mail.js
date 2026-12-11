// Sends emails (password reset, email verification).
// With SMTP_URL set, mail goes out through that server (e.g. Brevo, Gmail SMTP).
// Without it, in development the email is printed to the server log so you can
// click the link; in tests it is kept in `outbox`. In production without SMTP
// nothing is sent and a warning is logged (links are never written to logs there).
import nodemailer from 'nodemailer';
import { config } from '../config.js';

export const outbox = [];

let transport = null;
if (config.smtpUrl) transport = nodemailer.createTransport(config.smtpUrl);

export async function sendMail({ to, subject, text, html }) {
  if (config.isTest) {
    outbox.push({ to, subject, text });
    return;
  }
  if (!transport) {
    if (config.isProduction) {
      console.warn(`Email not sent (SMTP_URL is not set): "${subject}" to ${to}`);
      return;
    }
    console.log(`\n--- DEV EMAIL (set SMTP_URL to really send) ---\nTo: ${to}\nSubject: ${subject}\n\n${text}\n---\n`);
    return;
  }
  try {
    await transport.sendMail({ from: config.mailFrom, to, subject, text, html });
  } catch (err) {
    // Never fail the request because of email; the person can ask again.
    console.error(`Email to ${to} failed: ${err.message}`);
  }
}

const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const wrap = (body) => `<div style="font-family:system-ui,sans-serif;max-width:520px;margin:auto;color:#0f172a">${body}
<p style="color:#64748b;font-size:12px;margin-top:24px">If you did not ask for this, you can ignore this email.</p></div>`;

const button = (href, label) =>
  `<p><a href="${esc(href)}" style="background:#0ea5e9;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;display:inline-block">${label}</a></p>`;

export const templates = {
  passwordReset: (name, link) => ({
    subject: 'Reset your Skill Nova password',
    text: `Hi ${name},\n\nUse this link to choose a new password (valid for 1 hour, works once):\n${link}\n\nIf you did not ask for this, ignore this email; your password stays the same.`,
    html: wrap(`<p>Hi ${esc(name)},</p><p>Use the button below to choose a new password. The link works once and expires in 1 hour.</p>${button(link, 'Choose a new password')}`),
  }),
  verifyEmail: (name, link) => ({
    subject: 'Confirm your Skill Nova email',
    text: `Hi ${name},\n\nPlease confirm your email address (link valid for 24 hours):\n${link}`,
    html: wrap(`<p>Hi ${esc(name)},</p><p>Please confirm your email address for Skill Nova.</p>${button(link, 'Confirm my email')}`),
  }),
};
