import nodemailer, { Transporter } from 'nodemailer';
import { env } from '../config/environment';
import { logger } from '../config/logger';

let transporter: Transporter | null = null;
let initialized = false;

/**
 * Lazily build a nodemailer transport from SMTP_* env vars. Returns null when
 * email is not configured, so callers can degrade gracefully instead of
 * throwing (e.g. password reset still works in dev via the logged token).
 */
function getTransporter(): Transporter | null {
  if (initialized) return transporter;
  initialized = true;

  if (!env.SMTP_HOST || !env.SMTP_PORT || !env.SMTP_USER || !env.SMTP_PASS) {
    logger.warn('SMTP is not fully configured — outbound email is disabled.');
    return null;
  }

  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465, // implicit TLS for 465, STARTTLS otherwise
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  return transporter;
}

export function isEmailEnabled(): boolean {
  return getTransporter() !== null;
}

interface MailOptions {
  to: string;
  subject: string;
  html: string;
  text: string;
}

async function sendMail(opts: MailOptions): Promise<boolean> {
  const tx = getTransporter();
  if (!tx) return false;
  try {
    await tx.sendMail({
      from: env.FROM_EMAIL || env.SMTP_USER,
      ...opts,
    });
    return true;
  } catch (error) {
    logger.error('Failed to send email', { error: (error as Error).message, to: opts.to });
    return false;
  }
}

export async function sendVerificationEmail(to: string, verifyUrl: string): Promise<boolean> {
  return sendMail({
    to,
    subject: 'Verify your Finance Tracker email',
    text:
      `Welcome to Finance Tracker!\n\n` +
      `Confirm your email address using this link (valid for 24 hours):\n${verifyUrl}\n\n` +
      `If you didn't create an account, you can safely ignore this email.`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;color:#1f2937">
        <h2 style="color:#10b981">Verify your email</h2>
        <p>Welcome to Finance Tracker! Confirm your email address to secure your account.</p>
        <p>
          <a href="${verifyUrl}"
             style="display:inline-block;padding:12px 20px;background:#10b981;color:#fff;
                    text-decoration:none;border-radius:8px;font-weight:600">
            Verify email
          </a>
        </p>
        <p style="color:#6b7280;font-size:13px">This link is valid for 24 hours. If you didn't
        create an account, you can safely ignore this email.</p>
      </div>`,
  });
}

export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<boolean> {
  return sendMail({
    to,
    subject: 'Reset your Finance Tracker password',
    text:
      `We received a request to reset your password.\n\n` +
      `Reset it using this link (valid for 1 hour):\n${resetUrl}\n\n` +
      `If you didn't request this, you can safely ignore this email.`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:480px;margin:0 auto;color:#1f2937">
        <h2 style="color:#6366f1">Reset your password</h2>
        <p>We received a request to reset your Finance Tracker password.</p>
        <p>
          <a href="${resetUrl}"
             style="display:inline-block;padding:12px 20px;background:#6366f1;color:#fff;
                    text-decoration:none;border-radius:8px;font-weight:600">
            Reset password
          </a>
        </p>
        <p style="color:#6b7280;font-size:13px">This link is valid for 1 hour. If you didn't
        request a password reset, you can safely ignore this email.</p>
      </div>`,
  });
}
