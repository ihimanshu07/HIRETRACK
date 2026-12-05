import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

import { env, isMailConfigured } from "@/lib/env";

/**
 * Outgoing mail.
 *
 * With `SMTP_URL` unset nothing is delivered: the message is written to the
 * server log instead. That is the right default locally and in CI — it keeps
 * the whole digest path exercisable without an SMTP account, and it cannot
 * quietly mail a real person from a development database.
 */

export type Mail = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

export type SendResult =
  | { delivered: true; messageId: string }
  | { delivered: false; reason: "not-configured" | "failed"; error?: string };

let cached: Transporter | null = null;

function transport(): Transporter {
  // Reused across invocations so a warm serverless function does not open a
  // fresh SMTP connection per email. Add `?pool=true` to SMTP_URL to keep the
  // connection open between messages, which the digest benefits from.
  cached ??= nodemailer.createTransport(env.SMTP_URL as string);

  return cached;
}

export async function sendMail(mail: Mail): Promise<SendResult> {
  if (!isMailConfigured) {
    console.info(
      `[email] SMTP_URL is not set, so nothing was sent.\n  to: ${mail.to}\n  subject: ${mail.subject}\n${mail.text}`,
    );

    return { delivered: false, reason: "not-configured" };
  }

  try {
    const info = await transport().sendMail({
      from: env.EMAIL_FROM,
      to: mail.to,
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
    });

    return { delivered: true, messageId: info.messageId };
  } catch (error) {
    // Never thrown onwards: one user's bad address must not abort the run for
    // everybody else in the digest.
    const message = error instanceof Error ? error.message : String(error);
    console.error(`[email] send to ${mail.to} failed: ${message}`);

    return { delivered: false, reason: "failed", error: message };
  }
}
