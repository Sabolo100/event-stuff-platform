/**
 * Gmail API client — OAuth2 with refresh token.
 * All functions are server-side only (Node.js runtime).
 */

import { google } from "googleapis";
import type { gmail_v1 } from "googleapis";

// ── Types ──────────────────────────────────────────────────────────────────

export interface ParsedAttachment {
  filename: string;
  mimeType: string;
  data: string; // base64-encoded
}

export interface ParsedMessage {
  id: string; // Gmail message ID
  threadId: string; // Gmail thread ID
  rfc822MessageId: string; // Value of Message-ID header
  fromEmail: string;
  fromName: string;
  subject: string;
  bodyText: string;
  bodyHtml: string;
  attachments: ParsedAttachment[];
  internalDate: number; // Unix ms timestamp
}

// ── Client factory ─────────────────────────────────────────────────────────

export function getGmailClient(): gmail_v1.Gmail {
  const oauth2Client = new google.auth.OAuth2(
    process.env.GMAIL_CLIENT_ID,
    process.env.GMAIL_CLIENT_SECRET
  );
  oauth2Client.setCredentials({
    refresh_token: process.env.GMAIL_REFRESH_TOKEN,
  });
  return google.gmail({ version: "v1", auth: oauth2Client });
}

// ── List unread messages ───────────────────────────────────────────────────

export async function listUnreadMessages(
  gmail: gmail_v1.Gmail
): Promise<gmail_v1.Schema$Message[]> {
  const res = await gmail.users.messages.list({
    userId: "me",
    q: "is:unread in:inbox",
    maxResults: 50,
  });
  return res.data.messages ?? [];
}

// ── Get single message ─────────────────────────────────────────────────────

export async function getMessage(
  gmail: gmail_v1.Gmail,
  id: string
): Promise<gmail_v1.Schema$Message> {
  const res = await gmail.users.messages.get({
    userId: "me",
    id,
    format: "full",
  });
  return res.data;
}

// ── Mark as read ───────────────────────────────────────────────────────────

export async function markAsRead(
  gmail: gmail_v1.Gmail,
  id: string
): Promise<void> {
  await gmail.users.messages.modify({
    userId: "me",
    id,
    requestBody: { removeLabelIds: ["UNREAD"] },
  });
}

// ── Send reply in thread ───────────────────────────────────────────────────

/**
 * Encodes a header value containing non-ASCII characters (RFC 2047 B-encoding).
 * ASCII-only values are returned as-is.
 */
function encodeHeader(value: string): string {
  if (/^[\x00-\x7F]*$/.test(value)) return value;
  const b64 = Buffer.from(value, "utf-8").toString("base64");
  return `=?UTF-8?B?${b64}?=`;
}

export async function sendReply(
  gmail: gmail_v1.Gmail,
  threadId: string,
  replyToMessageId: string, // The RFC 822 Message-ID header of the email we reply to
  to: string,
  subject: string,
  body: string,
  cc?: string
): Promise<void> {
  const fromEmail = process.env.GMAIL_USER ?? "esceoffer@arworks.com";
  const replySubject = subject.startsWith("Re:") ? subject : `Re: ${subject}`;

  // Build RFC 2822 message — non-ASCII headers must be RFC 2047 encoded
  const headers = [
    `From: ${encodeHeader("Event Stuff")} <${fromEmail}>`,
    `To: ${to}`,
    `Subject: ${encodeHeader(replySubject)}`,
    `In-Reply-To: ${replyToMessageId}`,
    `References: ${replyToMessageId}`,
    `Content-Type: text/plain; charset=utf-8`,
    `MIME-Version: 1.0`,
    ...(cc ? [`Cc: ${cc}`] : []),
  ].join("\r\n");

  const rawMessage = `${headers}\r\n\r\n${body}`;
  const encoded = Buffer.from(rawMessage).toString("base64url");

  await gmail.users.messages.send({
    userId: "me",
    requestBody: { raw: encoded, threadId },
  });
}

// ── Parse message ──────────────────────────────────────────────────────────

/**
 * Parses a full Gmail API message into a structured object.
 * Recursively traverses multipart MIME trees.
 */
export function parseMessage(raw: gmail_v1.Schema$Message): ParsedMessage {
  const headers = raw.payload?.headers ?? [];
  const getHeader = (name: string) =>
    headers.find((h) => h.name?.toLowerCase() === name.toLowerCase())?.value ?? "";

  const fromHeader = getHeader("From");
  const { email: fromEmail, name: fromName } = parseFromHeader(fromHeader);

  let bodyText = "";
  let bodyHtml = "";
  const attachments: ParsedAttachment[] = [];

  traverseParts(raw.payload, bodyText, bodyHtml, attachments, (text, html) => {
    bodyText = text;
    bodyHtml = html;
  });

  return {
    id: raw.id ?? "",
    threadId: raw.threadId ?? "",
    rfc822MessageId: getHeader("Message-ID"),
    fromEmail,
    fromName,
    subject: getHeader("Subject"),
    bodyText: bodyText || stripHtml(bodyHtml),
    bodyHtml,
    attachments,
    internalDate: parseInt(raw.internalDate ?? "0", 10),
  };
}

function parseFromHeader(from: string): { email: string; name: string } {
  // Formats: "Name <email>" or "email"
  const match = from.match(/^(.*?)\s*<(.+?)>\s*$/);
  if (match) {
    return { name: match[1].replace(/^"|"$/g, "").trim(), email: match[2].trim() };
  }
  return { name: "", email: from.trim() };
}

function traverseParts(
  payload: gmail_v1.Schema$MessagePart | undefined,
  currentText: string,
  currentHtml: string,
  attachments: ParsedAttachment[],
  onUpdate: (text: string, html: string) => void
): void {
  if (!payload) return;

  const mimeType = payload.mimeType ?? "";

  if (mimeType === "text/plain" && payload.body?.data) {
    currentText += Buffer.from(payload.body.data, "base64").toString("utf-8");
    onUpdate(currentText, currentHtml);
  } else if (mimeType === "text/html" && payload.body?.data) {
    currentHtml += Buffer.from(payload.body.data, "base64").toString("utf-8");
    onUpdate(currentText, currentHtml);
  } else if (mimeType.startsWith("image/") && payload.body?.data) {
    attachments.push({
      filename: payload.filename ?? `image.${mimeType.split("/")[1]}`,
      mimeType,
      data: payload.body.data,
    });
  } else if (mimeType === "application/pdf" && payload.body?.data) {
    attachments.push({
      filename: payload.filename ?? "attachment.pdf",
      mimeType,
      data: payload.body.data,
    });
  }

  // Recurse into parts
  for (const part of payload.parts ?? []) {
    traverseParts(part, currentText, currentHtml, attachments, onUpdate);
  }
}

function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
    .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s{2,}/g, " ")
    .trim();
}
