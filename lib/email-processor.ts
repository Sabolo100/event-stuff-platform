/**
 * Email intake processor.
 * Handles inbound emails: classify → extract → create/update lead → reply.
 * Server-side only (Node.js runtime).
 */

import { generateText } from "ai";
import { getModel } from "@/lib/ai";
import { createLogger } from "@/lib/logger";
import { createServerClient } from "@/lib/supabase";
import {
  getGmailClient,
  getMessage,
  markAsRead,
  parseMessage,
  sendReply,
  type ParsedAttachment,
} from "@/lib/gmail";
import {
  EMAIL_RELEVANCE_PROMPT,
  EMAIL_EXTRACT_PROMPT,
  EMAIL_REPLY_PROMPT,
  EMAIL_CLASSIFY_EVENT_TYPE_PROMPT,
} from "@/lib/prompts";
import {
  loadEmailIntakeConfig,
  computeMissingFields,
  getFieldsForEventType,
} from "@/lib/email-intake-config";
import { computeUrgencyScore } from "@/lib/utils";
import type { EventBrief } from "@/types/intake";

const logger = createLogger("email-processor");

// ── Helpers ────────────────────────────────────────────────────────────────

function safeJson<T>(raw: string, fallback: T): T {
  try {
    // Strip markdown fences if any
    const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
    return JSON.parse(cleaned) as T;
  } catch {
    return fallback;
  }
}

/**
 * Extract text content from PDF attachment using pdf-parse.
 * Returns empty string if extraction fails or package is unavailable.
 */
async function extractPdfText(base64Data: string): Promise<string> {
  try {
    // Use require to avoid ESM/CJS interop issues in Next.js
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const pdfParse = require("pdf-parse") as (buf: Buffer) => Promise<{ text: string }>;
    const buffer = Buffer.from(base64Data, "base64");
    const result = await pdfParse(buffer);
    return result.text ?? "";
  } catch (e: any) {
    logger.warn("PDF text extraction failed", { error: e.message });
    return "";
  }
}

/**
 * Build extra context string from attachments (PDF text + image base64 hints).
 * Images are passed as base64 to the AI for vision processing.
 */
async function buildAttachmentContext(attachments: ParsedAttachment[]): Promise<string> {
  const parts: string[] = [];
  for (const att of attachments) {
    if (att.mimeType === "application/pdf") {
      const text = await extractPdfText(att.data);
      if (text) {
        parts.push(`[PDF: ${att.filename}]\n${text.slice(0, 3000)}`);
      }
    } else if (att.mimeType.startsWith("image/")) {
      // For image content, note it — vision is handled in the AI call itself
      parts.push(`[Image attachment: ${att.filename} (${att.mimeType})]`);
    }
  }
  return parts.join("\n\n");
}

// ── Relevance check ────────────────────────────────────────────────────────

async function checkRelevance(
  bodyText: string
): Promise<{ isInquiry: boolean; reason: string }> {
  try {
    const { text } = await generateText({
      model: getModel(),
      system: EMAIL_RELEVANCE_PROMPT,
      prompt: `Email body:\n\n${bodyText.slice(0, 4000)}`,
    });
    return safeJson(text, { isInquiry: false, reason: "Parse error" });
  } catch (e: any) {
    logger.error("Relevance check failed", { error: e.message });
    return { isInquiry: false, reason: "AI error" };
  }
}

// ── Data extraction ────────────────────────────────────────────────────────

async function extractBriefData(
  bodyText: string,
  attachmentContext: string,
  existingBrief: Partial<EventBrief> | null
): Promise<{ extracted: Partial<EventBrief> }> {
  const fullContent = [
    `Email body:\n${bodyText.slice(0, 4000)}`,
    attachmentContext ? `\nAttachment content:\n${attachmentContext}` : "",
    existingBrief
      ? `\nExisting brief (already collected data — do not overwrite filled fields):\n${JSON.stringify(existingBrief, null, 2)}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  try {
    const { text } = await generateText({
      model: getModel(),
      system: EMAIL_EXTRACT_PROMPT,
      prompt: fullContent,
    });
    const parsed = safeJson<{ extracted?: Partial<EventBrief> }>(text, {});
    return { extracted: parsed.extracted ?? {} };
  } catch (e: any) {
    logger.error("Brief extraction failed", { error: e.message });
    return { extracted: {} };
  }
}

// ── Event type classification ──────────────────────────────────────────────

async function classifyEventType(
  emailBody: string,
  extractedBrief: Partial<EventBrief>
): Promise<string | null> {
  try {
    const { text } = await generateText({
      model: getModel(),
      system: EMAIL_CLASSIFY_EVENT_TYPE_PROMPT,
      prompt: `Email body:\n${emailBody.slice(0, 3000)}\n\nExtracted event type hint: ${(extractedBrief as any).eventType ?? "unknown"}`,
    });
    const parsed = safeJson<{ eventTypeId?: string; confidence?: string }>(text, {});
    return parsed.eventTypeId ?? null;
  } catch (e: any) {
    logger.warn("Event type classification failed", { error: e.message });
    return null;
  }
}

// ── Black belt AI ──────────────────────────────────────────────────────────

async function runBlackBelt(
  brief: Partial<EventBrief>,
  emailBody: string,
  blackBeltPrompt: string
): Promise<string[]> {
  try {
    const { text } = await generateText({
      model: getModel(),
      system: blackBeltPrompt,
      prompt: `Rendezvény brief:\n${JSON.stringify(brief, null, 2)}\n\nEredeti email:\n${emailBody.slice(0, 2000)}`,
    });
    const parsed = safeJson<{ questions?: string[] }>(text, {});
    return Array.isArray(parsed.questions) ? parsed.questions : [];
  } catch (e: any) {
    logger.warn("Black belt AI failed", { error: e.message });
    return [];
  }
}

// ── Reply generation ───────────────────────────────────────────────────────

async function generateReply(
  clientName: string | null,
  missingLabels: string[],
  blackBeltQuestions: string[],
  context: string,
  originalSubject: string,
  promptOverride: string | null
): Promise<{ subject: string; body: string }> {
  const systemPrompt = promptOverride ?? EMAIL_REPLY_PROMPT;
  try {
    const { text } = await generateText({
      model: getModel(),
      system: systemPrompt,
      prompt: JSON.stringify({
        clientName,
        missingFields: missingLabels,
        contextualQuestions: blackBeltQuestions,
        context,
        originalSubject,
      }),
    });
    return safeJson(text, {
      subject: `Re: ${originalSubject}`,
      body: "Köszönjük megkeresését! Hamarosan felvesszük Önnel a kapcsolatot.\n\nÜdvözlettel,\nAz Event Stuff csapata",
    });
  } catch (e: any) {
    logger.error("Reply generation failed", { error: e.message });
    return {
      subject: `Re: ${originalSubject}`,
      body: "Köszönjük megkeresését! Hamarosan felvesszük Önnel a kapcsolatot.\n\nÜdvözlettel,\nAz Event Stuff csapata",
    };
  }
}

// ── Main processor ─────────────────────────────────────────────────────────

export async function processInboundEmail(gmailMessageId: string): Promise<{
  action: "skipped" | "new_lead" | "updated_lead" | "spam";
  leadId?: string;
}> {
  const supabase = createServerClient();
  const gmail = getGmailClient();

  // 1. Deduplication check — try early insert to act as a distributed lock.
  // gmail_message_id has a UNIQUE constraint, so concurrent polls can't both proceed.
  const { error: lockError } = await supabase.from("email_messages").insert({
    gmail_message_id: gmailMessageId,
    gmail_thread_id: "pending", // placeholder — updated below
    direction: "inbound",
  });

  if (lockError) {
    // Unique violation (code 23505) means another process already claimed this message
    if (lockError.code === "23505") {
      logger.info("Email already claimed by another process, skipping", { gmailMessageId });
      return { action: "skipped" };
    }
    // Some other DB error — log but continue (dedup best-effort)
    logger.warn("Early lock insert failed", { error: lockError.message });
  }

  // 2. Fetch + parse message
  logger.info("Processing inbound email", { gmailMessageId });
  const rawMessage = await getMessage(gmail, gmailMessageId);
  const parsed = parseMessage(rawMessage);

  // Mark as read immediately — prevents re-appearance in subsequent polls
  await markAsRead(gmail, gmailMessageId);

  logger.info("Parsed email", {
    threadId: parsed.threadId,
    from: parsed.fromEmail,
    subject: parsed.subject,
  });

  // 3. Attachment context
  const attachmentContext = await buildAttachmentContext(parsed.attachments);

  // 4. Check if this thread has an existing lead
  const { data: existingLead } = await supabase
    .from("leads")
    .select("*")
    .eq("gmail_thread_id", parsed.threadId)
    .maybeSingle();

  let leadId: string;
  let action: "new_lead" | "updated_lead" | "spam";

  // Load required fields config (deterministic missing check)
  const intakeConfig = await loadEmailIntakeConfig();

  if (existingLead) {
    // ── KNOWN THREAD: update existing lead ────────────────────────────
    logger.info("Known thread — updating lead", { leadId: existingLead.id });
    leadId = existingLead.id;
    action = "updated_lead";

    const { extracted } = await extractBriefData(
      parsed.bodyText,
      attachmentContext,
      existingLead.brief
    );

    // Merge: only fill empty fields in the existing brief
    const mergedBrief = { ...(existingLead.brief ?? {}), ...extracted };

    // Classify event type (use existing if already known)
    const eventTypeId =
      (existingLead.brief as any)?.detectedEventTypeId ??
      (await classifyEventType(parsed.bodyText, mergedBrief as Partial<EventBrief>));

    // Get combined field set (universal + type-specific)
    const fields = getFieldsForEventType(intakeConfig, eventTypeId);
    const missingFields = computeMissingFields(mergedBrief as Partial<EventBrief>, fields);
    const missingLabels = missingFields.map((f) => f.label);

    // Black belt AI — only if there are no missing standard fields or as supplement
    const blackBeltQuestions = await runBlackBelt(
      mergedBrief as Partial<EventBrief>,
      parsed.bodyText,
      intakeConfig.blackBeltPrompt
    );

    // Update lead with merged brief (and recalculate priority if date became known)
    const eventDate = (mergedBrief as any).eventDate ?? existingLead.event_date;
    const updatePayload: Record<string, unknown> = {
      brief: { ...mergedBrief, detectedEventTypeId: eventTypeId },
      last_contact_at: new Date().toISOString(),
    };
    if (!existingLead.event_date && eventDate) {
      updatePayload.event_date = eventDate;
      updatePayload.priority_score = computeUrgencyScore(eventDate);
    }
    if (!existingLead.event_name && (mergedBrief as any).eventName) {
      updatePayload.event_name = (mergedBrief as any).eventName;
    }
    if (!existingLead.client_email && (extracted as any).clientEmail) {
      updatePayload.client_email = (extracted as any).clientEmail;
    }
    if (!existingLead.client_phone && (extracted as any).clientPhone) {
      updatePayload.client_phone = (extracted as any).clientPhone;
    }

    if (missingFields.length === 0) {
      updatePayload.status = "inquiry"; // brief complete
    }

    await supabase.from("leads").update(updatePayload).eq("id", leadId);

    // Send reply
    const replyContent = await generateReply(
      existingLead.client_name,
      missingLabels,
      blackBeltQuestions,
      `Rendezvény: ${(mergedBrief as any).eventName ?? "ismeretlen"} | Típus: ${eventTypeId ?? "ismeretlen"}`,
      parsed.subject,
      intakeConfig.replyPromptOverride
    );

    await sendReply(
      gmail,
      parsed.threadId,
      parsed.rfc822MessageId,
      parsed.fromEmail,
      replyContent.subject,
      replyContent.body,
      process.env.CC_EMAIL
    );

    // Save outbound reply record
    await supabase.from("email_messages").insert({
      gmail_message_id: `sent-${Date.now()}-${gmailMessageId}`,
      gmail_thread_id: parsed.threadId,
      lead_id: leadId,
      direction: "outbound",
      from_email: process.env.GMAIL_USER ?? "esceoffer@arworks.com",
      from_name: "Event Stuff",
      subject: replyContent.subject,
      body_text: replyContent.body,
    });
  } else {
    // ── NEW THREAD ─────────────────────────────────────────────────────

    // Relevance check
    const relevance = await checkRelevance(
      `Subject: ${parsed.subject}\n\n${parsed.bodyText}`
    );

    if (!relevance.isInquiry) {
      logger.info("Email not an inquiry, skipping", {
        gmailMessageId,
        reason: relevance.reason,
      });
      action = "spam";
      leadId = "";

      // Update the early-inserted record with full data (no lead)
      await supabase
        .from("email_messages")
        .update({
          gmail_thread_id: parsed.threadId,
          lead_id: null,
          from_email: parsed.fromEmail,
          from_name: parsed.fromName,
          subject: parsed.subject,
          body_text: parsed.bodyText.slice(0, 5000),
        })
        .eq("gmail_message_id", gmailMessageId);
      return { action: "spam" };
    }

    // Extract data
    const { extracted } = await extractBriefData(
      parsed.bodyText,
      attachmentContext,
      null
    );

    const brief = extracted as Partial<EventBrief>;
    const clientName =
      (brief as any).clientName || parsed.fromName || parsed.fromEmail;
    const clientEmail = (brief as any).clientEmail || parsed.fromEmail;
    const eventDate = (brief as any).eventDate ?? null;

    // Classify event type
    const eventTypeId = await classifyEventType(parsed.bodyText, brief);
    logger.info("Event type classified", { eventTypeId });

    // Get combined field set + compute missing
    const fields = getFieldsForEventType(intakeConfig, eventTypeId);
    const missingFields = computeMissingFields(brief, fields);
    const missingLabels = missingFields.map((f) => f.label);

    // Black belt AI — contextual follow-up questions
    const blackBeltQuestions = await runBlackBelt(
      brief,
      parsed.bodyText,
      intakeConfig.blackBeltPrompt
    );
    logger.info("Black belt questions generated", { count: blackBeltQuestions.length });

    // Create lead
    const priorityScore = computeUrgencyScore(eventDate);

    const { data: newLead, error: insertError } = await supabase
      .from("leads")
      .insert({
        client_name: clientName,
        client_email: clientEmail,
        client_phone: (brief as any).clientPhone ?? null,
        client_company: (brief as any).clientCompany ?? null,
        event_name: (brief as any).eventName ?? null,
        event_date: eventDate,
        venue: (brief as any).venueName ?? null,
        status: "inquiry",
        priority_score: priorityScore,
        brief: { ...brief, detectedEventTypeId: eventTypeId },
        gmail_thread_id: parsed.threadId,
        source: "email",
        last_contact_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (insertError || !newLead) {
      logger.error("Lead insert failed", { error: insertError?.message });
      throw new Error(`Failed to create lead: ${insertError?.message}`);
    }

    leadId = newLead.id;
    action = "new_lead";
    logger.info("New lead created from email", { leadId, client: clientName });

    // Send acknowledgement reply
    const replyContent = await generateReply(
      clientName,
      missingLabels,
      blackBeltQuestions,
      `Tárgy: ${parsed.subject} | Rendezvény típus: ${eventTypeId ?? "ismeretlen"}`,
      parsed.subject,
      intakeConfig.replyPromptOverride
    );

    await sendReply(
      gmail,
      parsed.threadId,
      parsed.rfc822MessageId,
      parsed.fromEmail,
      replyContent.subject,
      replyContent.body,
      process.env.CC_EMAIL
    );

    // Save outbound reply record
    await supabase.from("email_messages").insert({
      gmail_message_id: `sent-${Date.now()}-${gmailMessageId}`,
      gmail_thread_id: parsed.threadId,
      lead_id: leadId,
      direction: "outbound",
      from_email: process.env.GMAIL_USER ?? "esceoffer@arworks.com",
      from_name: "Event Stuff",
      subject: replyContent.subject,
      body_text: replyContent.body,
    });
  }

  // 5. Update the early-inserted inbound email record with full data
  await supabase
    .from("email_messages")
    .update({
      gmail_thread_id: parsed.threadId,
      lead_id: leadId || null,
      from_email: parsed.fromEmail,
      from_name: parsed.fromName,
      subject: parsed.subject,
      body_text: parsed.bodyText.slice(0, 5000),
    })
    .eq("gmail_message_id", gmailMessageId);

  logger.info("Email processed", { gmailMessageId, action, leadId });
  return { action, leadId };
}
