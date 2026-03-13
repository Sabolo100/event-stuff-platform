/**
 * POST /api/email/webhook
 *
 * Google Cloud Pub/Sub push notification endpoint.
 * Activated after Vercel deployment by setting up Gmail push notifications.
 *
 * Setup (after deployment):
 *   1. Google Cloud Console → Pub/Sub → Create topic
 *   2. Grant gmail-api-push@system.gserviceaccount.com publish rights on topic
 *   3. Create subscription with push endpoint:
 *      https://your-vercel-app.vercel.app/api/email/webhook
 *   4. Call Gmail API: users.watch({ userId:'me', topicName:'projects/...' })
 *
 * Payload format (base64-encoded):
 *   { "emailAddress": "...", "historyId": "..." }
 *
 * We use historyId to fetch new messages since last known state.
 */

import { NextRequest, NextResponse } from "next/server";
import { createLogger } from "@/lib/logger";
import { getGmailClient } from "@/lib/gmail";
import { processInboundEmail } from "@/lib/email-processor";

export const runtime = "nodejs";

const logger = createLogger("api/email/webhook");

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    // Pub/Sub push notification has a "message" field with base64-encoded data
    const pubsubMessage = body?.message;
    if (!pubsubMessage?.data) {
      logger.warn("Webhook received without Pub/Sub message data");
      // Return 200 to prevent Pub/Sub from retrying invalid payloads
      return NextResponse.json({ ok: true });
    }

    // Decode the notification
    const decoded = Buffer.from(pubsubMessage.data, "base64").toString("utf-8");
    let notification: { emailAddress?: string; historyId?: string };
    try {
      notification = JSON.parse(decoded);
    } catch {
      logger.warn("Failed to parse Pub/Sub notification payload", { decoded });
      return NextResponse.json({ ok: true });
    }

    logger.info("Webhook notification received", {
      emailAddress: notification.emailAddress,
      historyId: notification.historyId,
    });

    if (!process.env.GMAIL_REFRESH_TOKEN) {
      logger.error("Gmail not configured");
      return NextResponse.json({ ok: true }); // 200 to stop retries
    }

    const historyId = notification.historyId;
    if (!historyId) {
      return NextResponse.json({ ok: true });
    }

    // Fetch messages added since this historyId
    const gmail = getGmailClient();
    const historyRes = await gmail.users.history.list({
      userId: "me",
      startHistoryId: historyId,
      historyTypes: ["messageAdded"],
      labelId: "INBOX",
    });

    const history = historyRes.data.history ?? [];
    const messageIds = new Set<string>();

    for (const record of history) {
      for (const added of record.messagesAdded ?? []) {
        if (added.message?.id) {
          messageIds.add(added.message.id);
        }
      }
    }

    logger.info(`Processing ${messageIds.size} new message(s) from webhook`);

    const results: Array<{ messageId: string; action: string; error?: string }> = [];
    for (const messageId of messageIds) {
      try {
        const result = await processInboundEmail(messageId);
        results.push({ messageId, ...result });
      } catch (e: any) {
        logger.error("Failed to process message", {
          messageId,
          error: e.message,
        });
        results.push({ messageId, action: "error", error: e.message });
      }
    }

    logger.info("Webhook processing complete", { count: results.length });

    // Always return 200 — non-200 causes Pub/Sub retries
    return NextResponse.json({ ok: true, processed: results.length, results });
  } catch (e: any) {
    logger.error("Webhook handler error", { error: e.message });
    // Return 200 to prevent Pub/Sub from flooding us with retries
    return NextResponse.json({ ok: true });
  }
}
