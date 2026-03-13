import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";
import { randomUUID } from "crypto";
import { createLogger } from "@/lib/logger";

const logger = createLogger("api/intake/session");

/** POST /api/intake/session — create a new intake session */
export async function POST() {
  try {
    const supabase = createServerClient();
    const sessionToken = randomUUID();

    logger.info("Creating new intake session");

    const { data, error } = await supabase
      .from("intake_sessions")
      .insert({
        session_token: sessionToken,
        status: "active",
        messages: [],
      })
      .select("id, session_token")
      .single();

    if (error) {
      logger.error("Supabase insert failed", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    logger.info("Session created", { sessionId: data.id });
    return NextResponse.json({
      sessionId: data.id,
      sessionToken: data.session_token,
    });
  } catch (e: any) {
    logger.error("Unhandled error", { message: e.message, stack: e.stack });
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
