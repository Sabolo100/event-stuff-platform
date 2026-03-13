import { NextRequest, NextResponse } from "next/server";
import { generateText } from "ai";
import { getModel } from "@/lib/ai";
import { FOLLOWUP_SYSTEM_PROMPT } from "@/lib/prompts";
import { createServerClient } from "@/lib/supabase";
import { sendFollowUp } from "@/lib/email";
import { formatDistanceToNow, parseISO } from "date-fns";
import { hu } from "date-fns/locale";
import type { FollowUpSuggestion } from "@/types/lead";
import { createLogger } from "@/lib/logger";

const logger = createLogger("api/leads/followup");

/** POST /api/leads/followup — generate or send follow-up for a lead */
export async function POST(req: NextRequest) {
  try {
    // Read body once
    const body = await req.json();
    const { leadId, action, subject, body: emailBody } = body as {
      leadId: string;
      action: "draft" | "send";
      subject?: string;
      body?: string;
    };

    logger.info("Follow-up request", { leadId, action });

    const supabase = createServerClient();

    const { data: lead, error } = await supabase
      .from("leads")
      .select("*")
      .eq("id", leadId)
      .single();

    if (error || !lead) {
      logger.warn("Lead not found", { leadId });
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    if (action === "draft") {
      const daysSinceContact = lead.last_contact_at
        ? formatDistanceToNow(parseISO(lead.last_contact_at), { locale: hu })
        : "ismeretlen ideje";

      const context = `
Lead context:
- Client name: ${lead.client_name}
- Company: ${lead.client_company ?? "N/A"}
- Event: ${lead.event_name ?? "N/A"}
- Event date: ${lead.event_date ?? "N/A"}
- Current status: ${lead.status}
- Last contact: ${daysSinceContact} ago
- Notes: ${lead.notes ?? "None"}
      `.trim();

      logger.info("Generating AI follow-up draft", { leadId });

      const { text } = await generateText({
        model: getModel(),
        system: FOLLOWUP_SYSTEM_PROMPT,
        prompt: context,
      });

      let suggestion: FollowUpSuggestion;
      try {
        suggestion = JSON.parse(text);
      } catch {
        logger.warn("AI returned non-JSON for follow-up", { leadId });
        suggestion = {
          subject: `Emlékeztető — ${lead.event_name ?? "rendezvény igényfelmérő"}`,
          body: text,
          reason: "AI response was not structured JSON",
        };
      }

      logger.info("Follow-up draft generated", { leadId });
      return NextResponse.json(suggestion);
    }

    if (action === "send") {
      if (!lead.client_email) {
        logger.warn("Lead has no email", { leadId });
        return NextResponse.json(
          { error: "Lead has no email address" },
          { status: 400 }
        );
      }

      if (!subject || !emailBody) {
        logger.warn("Missing subject or body for send", { leadId });
        return NextResponse.json(
          { error: "Subject and body required" },
          { status: 400 }
        );
      }

      logger.info("Sending follow-up email", { leadId, to: lead.client_email });

      const success = await sendFollowUp(lead.client_email, subject, emailBody);

      await supabase.from("follow_up_logs").insert({
        lead_id: leadId,
        subject,
        body: emailBody,
        status: success ? "sent" : "failed",
        sent_at: success ? new Date().toISOString() : null,
      });

      if (success) {
        await supabase
          .from("leads")
          .update({
            status: "followup_needed",
            last_contact_at: new Date().toISOString(),
          })
          .eq("id", leadId);
        logger.info("Follow-up email sent", { leadId });
      } else {
        logger.error("Follow-up email send failed", { leadId });
      }

      return NextResponse.json({ success });
    }

    logger.warn("Invalid action", { action });
    return NextResponse.json({ error: "Invalid action" }, { status: 400 });
  } catch (e: any) {
    logger.error("Unhandled error", { message: e.message, stack: e.stack });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
