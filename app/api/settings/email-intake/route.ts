import { NextRequest, NextResponse } from "next/server";
import {
  loadEmailIntakeConfig,
  saveEmailIntakeConfig,
  DEFAULT_CONFIG,
} from "@/lib/email-intake-config";

export const runtime = "nodejs";

export async function GET() {
  const config = await loadEmailIntakeConfig();
  return NextResponse.json(config);
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (!Array.isArray(body.universalFields)) {
      return NextResponse.json({ error: "universalFields must be an array" }, { status: 400 });
    }
    if (!Array.isArray(body.eventTypes)) {
      return NextResponse.json({ error: "eventTypes must be an array" }, { status: 400 });
    }

    await saveEmailIntakeConfig({
      universalFields: body.universalFields,
      eventTypes: body.eventTypes,
      blackBeltPrompt: body.blackBeltPrompt ?? DEFAULT_CONFIG.blackBeltPrompt,
      replyPromptOverride: body.replyPromptOverride ?? null,
    });

    return NextResponse.json({ ok: true });
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE() {
  await saveEmailIntakeConfig(DEFAULT_CONFIG);
  return NextResponse.json({ ok: true });
}
