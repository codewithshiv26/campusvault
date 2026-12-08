import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

let transporter: Transporter | null = null;

export function mailConfigured(): boolean {
  return Boolean(process.env.SMTP_HOST);
}

function getTransporter(): Transporter | null {
  if (!mailConfigured()) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT ?? 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined,
    });
  }
  return transporter;
}

export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000").replace(
    /\/+$/,
    "",
  );
}

type MailInput = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export async function sendMail(
  input: MailInput,
): Promise<{ delivered: boolean }> {
  const transport = getTransporter();
  if (!transport) {
    console.info(
      `\n[mail:dev] SMTP is not configured — email not sent.\n  To: ${input.to}\n  Subject: ${input.subject}\n  ${input.text}\n`,
    );
    return { delivered: false };
  }
  try {
    await transport.sendMail({
      from: process.env.SMTP_FROM ?? "CampusVault <no-reply@campusvault.app>",
      ...input,
    });
    return { delivered: true };
  } catch (error) {
    console.error("[mail] Failed to send email:", error);
    return { delivered: false };
  }
}

function layout(body: string): string {
  return `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#18181b">
    <h2 style="margin:0 0 8px">CampusVault</h2>
    <p style="margin:0 0 24px;color:#71717a">Your campus, one search away.</p>
    ${body}
    <hr style="border:none;border-top:1px solid #e4e4e7;margin:24px 0" />
    <p style="font-size:12px;color:#a1a1aa">If you did not request this email, you can safely ignore it.</p>
  </div>`;
}

export function sendVerificationEmail(email: string, token: string) {
  const url = `${appUrl()}/api/auth/verify-email?token=${encodeURIComponent(token)}`;
  return sendMail({
    to: email,
    subject: "Verify your CampusVault email",
    text: `Verify your email: ${url}\n\nThis link expires in 24 hours.`,
    html: layout(
      `<p>Confirm your email address to start sharing notes and PYQs.</p>
       <p style="margin:24px 0"><a href="${url}" style="background:#18181b;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">Verify email</a></p>
       <p style="font-size:13px;color:#71717a;word-break:break-all">${url}</p>`,
    ),
  });
}

export function sendPasswordResetEmail(email: string, token: string) {
  const url = `${appUrl()}/reset-password?token=${encodeURIComponent(token)}`;
  return sendMail({
    to: email,
    subject: "Reset your CampusVault password",
    text: `Reset your password: ${url}\n\nThis link expires in 60 minutes.`,
    html: layout(
      `<p>We received a request to reset your password.</p>
       <p style="margin:24px 0"><a href="${url}" style="background:#18181b;color:#fff;padding:12px 20px;border-radius:8px;text-decoration:none;display:inline-block">Reset password</a></p>
       <p style="font-size:13px;color:#71717a;word-break:break-all">${url}</p>`,
    ),
  });
}
