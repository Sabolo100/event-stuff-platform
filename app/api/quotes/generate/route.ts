import { NextRequest, NextResponse } from "next/server";
import { generateText } from "ai";
import { getModel } from "@/lib/ai";
import { QUOTEFORGE_SYSTEM_PROMPT } from "@/lib/prompts";
import { createServerClient } from "@/lib/supabase";
import type { EventBrief } from "@/types/intake";
import type { QuoteTiers } from "@/types/quote";
import { addDays, format } from "date-fns";
import { createLogger } from "@/lib/logger";

const logger = createLogger("api/quotes/generate");

/** POST /api/quotes/generate — generate 3-tier quote from a brief */
export async function POST(req: NextRequest) {
  try {
    const { leadId } = (await req.json()) as { leadId: string };

    logger.info("Quote generation requested", { leadId });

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

    const brief: EventBrief | null = lead.brief;
    if (!brief) {
      logger.warn("Lead has no brief", { leadId });
      return NextResponse.json(
        { error: "Lead has no completed brief" },
        { status: 400 }
      );
    }

    const briefSummary = `
Client Brief:
- Event: ${brief.eventName} (${brief.eventType})
- Date: ${brief.eventDate}
- Guests: ${brief.guestCount}
- Venue: ${brief.venueName}, ${brief.venueAddress} (Floor: ${brief.venueFloor ?? "ground"}, Cargo lift: ${brief.hasCargoLift ? "yes" : "no"})
- Outdoor: ${brief.isOutdoor ? "yes" : "no"}
- Setup needed: ${brief.setupRequired ? "yes" : "no"}

Equipment requested:
${brief.equipment.map((e) => `- ${e.name}: ${e.quantity} pcs${e.notes ? ` (${e.notes})` : ""}`).join("\n")}

${brief.specialRequirements ? `Special requirements: ${brief.specialRequirements}` : ""}
${brief.budget ? `Budget indication: ${brief.budget}` : ""}
    `.trim();

    logger.info("Calling AI for quote generation", { leadId, event: brief.eventName });

    const { text } = await generateText({
      model: getModel(),
      system: QUOTEFORGE_SYSTEM_PROMPT,
      prompt: briefSummary,
    });

    let tiers: QuoteTiers;
    try {
      tiers = JSON.parse(text);
    } catch {
      logger.error("AI returned non-JSON quote", { leadId, response: text.slice(0, 300) });
      return NextResponse.json(
        { error: "AI did not return valid JSON", raw: text.slice(0, 500) },
        { status: 500 }
      );
    }

    const validUntil = format(addDays(new Date(), 14), "yyyy-MM-dd");

    const { data: quote, error: insertError } = await supabase
      .from("quotes")
      .insert({
        lead_id: leadId,
        intake_session_id: lead.intake_session_id,
        status: "draft",
        tiers,
        valid_until: validUntil,
        brief,
      })
      .select()
      .single();

    if (insertError) {
      logger.error("Quote insert failed", { error: insertError.message });
      return NextResponse.json(
        { error: insertError.message },
        { status: 500 }
      );
    }

    await supabase
      .from("leads")
      .update({ status: "quoted", last_contact_at: new Date().toISOString() })
      .eq("id", leadId);

    logger.info("Quote generated successfully", {
      quoteId: quote.id,
      leadId,
      basicTotal: tiers.basic?.total,
      premiumTotal: tiers.premium?.total,
    });

    return NextResponse.json(quote, { status: 201 });
  } catch (e: any) {
    logger.error("Unhandled error", { message: e.message, stack: e.stack });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
