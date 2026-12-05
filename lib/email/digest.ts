import "server-only";

import { STATUS_LABELS } from "@/lib/applications/constants";
import { sendMail, type SendResult } from "@/lib/email/mailer";
import { REMINDER_TYPE_LABELS } from "@/lib/reminders/constants";
import { formatInZone } from "@/lib/time";
import type { DigestCandidate } from "@/lib/data/reminders";

/** Escapes text before it goes into the HTML body of an email. */
function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export type DigestGroup = {
  user: DigestCandidate["application"]["user"];
  overdue: DigestCandidate[];
  dueToday: DigestCandidate[];
};

function line(reminder: DigestCandidate, timezone: string): string {
  const { application } = reminder;
  const when = formatInZone(reminder.dueAt, timezone);
  const note = reminder.note ? ` — ${reminder.note}` : "";

  return `${REMINDER_TYPE_LABELS[reminder.type]}: ${application.company} · ${application.role} (${STATUS_LABELS[application.status]}) — ${when}${note}`;
}

function htmlItem(reminder: DigestCandidate, timezone: string, baseUrl: string): string {
  const { application } = reminder;
  const url = `${baseUrl}/applications/${application.id}`;

  return `<li style="margin:0 0 10px">
  <a href="${escapeHtml(url)}" style="color:#1d4ed8;font-weight:600;text-decoration:none">${escapeHtml(application.company)}</a>
  <span style="color:#52525b"> · ${escapeHtml(application.role)}</span>
  <br />
  <span style="color:#71717a;font-size:13px">
    ${escapeHtml(REMINDER_TYPE_LABELS[reminder.type])} · ${escapeHtml(formatInZone(reminder.dueAt, timezone))} · ${escapeHtml(STATUS_LABELS[application.status])}
  </span>
  ${reminder.note ? `<br /><span style="color:#3f3f46;font-size:13px">${escapeHtml(reminder.note)}</span>` : ""}
</li>`;
}

function section(
  title: string,
  reminders: DigestCandidate[],
  timezone: string,
  baseUrl: string,
): string {
  if (reminders.length === 0) {
    return "";
  }

  return `<h2 style="font-size:14px;letter-spacing:.04em;text-transform:uppercase;color:#71717a;margin:24px 0 8px">${escapeHtml(title)}</h2>
<ul style="list-style:none;margin:0;padding:0">${reminders.map((r) => htmlItem(r, timezone, baseUrl)).join("")}</ul>`;
}

/** Subject and both bodies for one user's digest. */
export function renderDigest(group: DigestGroup, baseUrl: string) {
  const { user, overdue, dueToday } = group;
  const timezone = user.timezone;
  const total = overdue.length + dueToday.length;

  const subject =
    overdue.length > 0
      ? `HireTrack: ${overdue.length} overdue, ${dueToday.length} due today`
      : `HireTrack: ${total} reminder${total === 1 ? "" : "s"} due today`;

  const greeting = user.name ? `Hi ${user.name},` : "Hi,";

  const text = [
    greeting,
    "",
    ...(overdue.length > 0
      ? ["Overdue", ...overdue.map((r) => `  - ${line(r, timezone)}`), ""]
      : []),
    ...(dueToday.length > 0
      ? ["Due today", ...dueToday.map((r) => `  - ${line(r, timezone)}`), ""]
      : []),
    `Open your board: ${baseUrl}/reminders`,
    "",
    `Times are shown in ${timezone}. Turn this email off in Settings: ${baseUrl}/settings`,
  ].join("\n");

  const html = `<!doctype html>
<html lang="en"><body style="margin:0;padding:24px;background:#fafafa;font-family:ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif">
  <div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e4e4e7;border-radius:12px;padding:24px">
    <p style="margin:0 0 4px;font-size:18px;font-weight:600;color:#18181b">Your follow-ups</p>
    <p style="margin:0;color:#71717a;font-size:14px">${escapeHtml(greeting)}</p>

    ${section("Overdue", overdue, timezone, baseUrl)}
    ${section("Due today", dueToday, timezone, baseUrl)}

    <p style="margin:28px 0 0">
      <a href="${escapeHtml(`${baseUrl}/reminders`)}" style="display:inline-block;background:#18181b;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:500">Open HireTrack</a>
    </p>

    <p style="margin:24px 0 0;color:#a1a1aa;font-size:12px">
      Times shown in ${escapeHtml(timezone)}.
      <a href="${escapeHtml(`${baseUrl}/settings`)}" style="color:#a1a1aa">Turn these emails off</a>.
    </p>
  </div>
</body></html>`;

  return { subject, text, html };
}

export async function sendDigest(group: DigestGroup, baseUrl: string): Promise<SendResult> {
  const { subject, text, html } = renderDigest(group, baseUrl);

  return sendMail({ to: group.user.email, subject, text, html });
}
