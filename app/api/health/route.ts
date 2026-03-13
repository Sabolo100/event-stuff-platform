import { NextResponse } from "next/server";
import { createServerClient } from "@/lib/supabase";

/** GET /api/health — quick check that the app + DB are alive */
export async function GET() {
  const checks: Record<string, string> = {
    app: "ok",
    supabase: "unknown",
    ai_provider: process.env.AI_PROVIDER ?? "anthropic",
    timestamp: new Date().toISOString(),
  };

  try {
    const sb = createServerClient();
    const { error } = await sb.from("leads").select("id").limit(1);
    checks.supabase = error ? `error: ${error.message}` : "ok";
  } catch (e: any) {
    checks.supabase = `error: ${e.message}`;
  }

  const allOk = checks.supabase === "ok";
  return NextResponse.json(checks, { status: allOk ? 200 : 503 });
}
