/**
 * GET /api/email/poll
 *
 * Polls the Gmail inbox for unread messages and processes each one.
 * Protected by a simple bearer token (GMAIL_POLL_SECRET).
 *
 * Called:
 *  - Manually (curl, browser) during development
 *  - Automatically every 5 minutes by scripts/dev.js timer
 *  - By a cron job / Vercel scheduled function in production
 */

import { NextRequest, NextResponse } from "next/server";
import { createLogger } from "@/lib/logger";
import { getGmailClient, listUnreadMessages } from "@/lib/gmail";
import { processInboundEmail } from "@/lib/email-processor";

export const runtime = "nodejs";

const logger = createLogger("api/email/poll");

export async function GET(req: NextRequest) {
  // Auth check
  const secret = process.env.GMAIL_POLL_SECRET;
  if (secret) {
    const authHeader = req.headers.get("authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (token !== secret) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  // Check Gmail is configured
  if (!process.env.GMAIL_REFRESH_TOKEN) {
    return NextResponse.json(
      { error: "Gmail not configured (GMAIL_REFRESH_TOKEN missing)" },
      { status: 503 }
    );
  }

  logger.info("Starting email poll");

  try {
    const gmail = getGmailClient();
    const messages = await listUnreadMessages(gmail);

    if (!messages || messages.length === 0) {
      logger.info("No unread messages found");
      return NextResponse.json({ processed: 0, results: [] });
    }

    logger.info(`Found ${messages.length} unread message(s)`);

    const results: Array<{
      messageId: string;
      action: string;
      leadId?: string;
      error?: string;
    }> = [];

    for (const msg of messages) {
      if (!msg.id) continue;
      try {
        const result = await processInboundEmail(msg.id);
        results.push({ messageId: msg.id, ...result });
      } catch (e: any) {
        logger.error("Failed to process message", {
          messageId: msg.id,
          error: e.message,
        });
        results.push({ messageId: msg.id, action: "error", error: e.message });
      }
    }

    const processed = results.filter((r) => r.action !== "skipped").length;
    logger.info("Poll complete", { total: messages.length, processed });

    return NextResponse.json({
      total: messages.length,
      processed,
      results,
    });
  } catch (e: any) {
    logger.error("Poll failed", { error: e.message });
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
