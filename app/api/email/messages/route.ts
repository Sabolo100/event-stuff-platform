/**
 * GET /api/email/messages?lead_id=<uuid>
 *
 * Returns the email thread history for a given lead.
 * Used by the lead detail panel in the admin UI.
 */

import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";
import { createLogger } from "@/lib/logger";

export const runtime = "nodejs";

const logger = createLogger("api/email/messages");

export async function GET(req: NextRequest) {
  const leadId = req.nextUrl.searchParams.get("lead_id");
  if (!leadId) {
    return NextResponse.json({ error: "lead_id is required" }, { status: 400 });
  }

  try {
    const supabase = createServerClient();
    const { data, error } = await supabase
      .from("email_messages")
      .select("*")
      .eq("lead_id", leadId)
      .order("created_at", { ascending: true });

    if (error) {
      logger.error("Email messages fetch failed", { error: error.message });
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data ?? []);
  } catch (e: any) {
    logger.error("Unhandled error", { message: e.message });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
