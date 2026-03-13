import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";
import { computeUrgencyScore } from "@/lib/utils";
import {
  sendBriefConfirmationToClient,
  sendBriefNotificationToStaff,
} from "@/lib/email";
import type { EventBrief } from "@/types/intake";
import { createLogger } from "@/lib/logger";

const logger = createLogger("api/intake/submit");

/** POST /api/intake/submit — submit a completed brief from the smart form */
export async function POST(req: NextRequest) {
  try {
    const brief = (await req.json()) as EventBrief;

    if (!brief.clientName || !brief.clientEmail || !brief.eventName) {
      logger.warn("Missing required fields", {
        hasName: !!brief.clientName,
        hasEmail: !!brief.clientEmail,
        hasEvent: !!brief.eventName,
      });
      return NextResponse.json(
        { error: "Missing required fields" },
        { status: 400 }
      );
    }

    logger.info("Submitting brief", { client: brief.clientName, event: brief.eventName });

    const supabase = createServerClient();

    const { data: session, error: sessionError } = await supabase
      .from("intake_sessions")
      .insert({
        session_token: crypto.randomUUID(),
        status: "completed",
        completed_at: new Date().toISOString(),
        client_name: brief.clientName,
        client_email: brief.clientEmail,
        client_phone: brief.clientPhone,
        client_company: brief.clientCompany ?? null,
        messages: [],
        brief,
      })
      .select("id")
      .single();

    if (sessionError) {
      logger.error("Session insert failed", { error: sessionError.message });
      return NextResponse.json({ error: sessionError.message }, { status: 500 });
    }

    const { error: leadError } = await supabase.from("leads").insert({
      client_name: brief.clientName,
      client_email: brief.clientEmail,
      client_phone: brief.clientPhone,
      client_company: brief.clientCompany ?? null,
      event_name: brief.eventName,
      event_date: brief.eventDate || null,
      venue: brief.venueName || null,
      status: "inquiry",
      priority_score: computeUrgencyScore(brief.eventDate || null),
      intake_session_id: session.id,
      brief,
    });

    if (leadError) {
      logger.error("Lead insert failed", { error: leadError.message });
      return NextResponse.json({ error: leadError.message }, { status: 500 });
    }

    logger.info("Brief submitted successfully", { sessionId: session.id, client: brief.clientName });

    sendBriefConfirmationToClient(brief, session.id).catch((e) =>
      logger.error("Client email failed", { error: e.message })
    );
    sendBriefNotificationToStaff(brief, session.id).catch((e) =>
      logger.error("Staff email failed", { error: e.message })
    );

    return NextResponse.json({ success: true, sessionId: session.id });
  } catch (e: any) {
    logger.error("Unhandled error", { message: e.message, stack: e.stack });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
