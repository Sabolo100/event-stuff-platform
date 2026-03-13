import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";
import { computeUrgencyScore } from "@/lib/utils";
import { createLogger } from "@/lib/logger";

const logger = createLogger("api/leads");

/** GET /api/leads — list all leads */
export async function GET(req: NextRequest) {
  try {
    const supabase = createServerClient();
    const status = req.nextUrl.searchParams.get("status");

    let query = supabase
      .from("leads")
      .select("*")
      .order("priority_score", { ascending: false })
      .order("created_at", { ascending: false });

    if (status) {
      query = query.eq("status", status);
    }

    const { data, error } = await query;

    if (error) {
      logger.error("Leads fetch failed", { error: error.message });
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    logger.info("Leads fetched", { count: data?.length ?? 0, filter: status ?? "all" });
    return NextResponse.json(data);
  } catch (e: any) {
    logger.error("Unhandled error", { message: e.message });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/** POST /api/leads — create a lead manually */
export async function POST(req: NextRequest) {
  try {
    const supabase = createServerClient();
    const body = await req.json();

    logger.info("Creating lead manually", { client: body.client_name });

    const priorityScore = computeUrgencyScore(body.event_date ?? null);

    const { data, error } = await supabase
      .from("leads")
      .insert({
        client_name: body.client_name,
        client_email: body.client_email ?? null,
        client_phone: body.client_phone ?? null,
        client_company: body.client_company ?? null,
        event_name: body.event_name ?? null,
        event_date: body.event_date ?? null,
        venue: body.venue ?? null,
        status: "inquiry",
        priority_score: priorityScore,
        notes: body.notes ?? null,
      })
      .select()
      .single();

    if (error) {
      logger.error("Lead insert failed", { error: error.message });
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    logger.info("Lead created", { id: data.id });
    return NextResponse.json(data, { status: 201 });
  } catch (e: any) {
    logger.error("Unhandled error", { message: e.message });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
