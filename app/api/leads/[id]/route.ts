import { NextRequest, NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";
import { computeUrgencyScore } from "@/lib/utils";
import { createLogger } from "@/lib/logger";

const logger = createLogger("api/leads/[id]");

/** GET /api/leads/:id */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = createServerClient();

    const { data, error } = await supabase
      .from("leads")
      .select("*")
      .eq("id", id)
      .single();

    if (error) {
      logger.warn("Lead not found", { id });
      return NextResponse.json({ error: error.message }, { status: 404 });
    }

    return NextResponse.json(data);
  } catch (e: any) {
    logger.error("Unhandled error", { message: e.message });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/** PATCH /api/leads/:id */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = createServerClient();
    const body = await req.json();

    logger.info("Updating lead", { id, fields: Object.keys(body) });

    const updates: Record<string, unknown> = { ...body };
    if (body.event_date) {
      updates.priority_score = computeUrgencyScore(body.event_date);
    }
    updates.last_contact_at = new Date().toISOString();

    const { data, error } = await supabase
      .from("leads")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) {
      logger.error("Lead update failed", { id, error: error.message });
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    logger.info("Lead updated", { id });
    return NextResponse.json(data);
  } catch (e: any) {
    logger.error("Unhandled error", { message: e.message });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

/** DELETE /api/leads/:id */
export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = createServerClient();

    logger.info("Deleting lead", { id });

    const { error } = await supabase.from("leads").delete().eq("id", id);

    if (error) {
      logger.error("Lead delete failed", { id, error: error.message });
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    logger.info("Lead deleted", { id });
    return new Response(null, { status: 204 });
  } catch (e: any) {
    logger.error("Unhandled error", { message: e.message });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
