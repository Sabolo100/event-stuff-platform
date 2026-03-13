import { NextRequest, NextResponse } from "next/server";
import { generateText } from "ai";
import { getModel } from "@/lib/ai";
import { BRIEF_ANALYZE_PROMPT } from "@/lib/prompts";
import { createLogger } from "@/lib/logger";

const logger = createLogger("api/intake/analyze");

const FALLBACK_MISSING = [
  "clientName", "clientEmail", "clientPhone", "eventName",
  "eventType", "eventDate", "guestCount", "venueName",
  "venueAddress", "equipment",
];

/** POST /api/intake/analyze — parse pasted brief text into structured data */
export async function POST(req: NextRequest) {
  try {
    const { text } = (await req.json()) as { text: string };

    if (!text?.trim()) {
      logger.warn("Empty text submitted");
      return NextResponse.json({ error: "No text provided" }, { status: 400 });
    }

    logger.info("Analyzing pasted brief", { length: text.length });

    const { text: result } = await generateText({
      model: getModel(),
      system: BRIEF_ANALYZE_PROMPT,
      prompt: text,
    });

    try {
      const parsed = JSON.parse(result);
      const extractedCount = Object.keys(parsed.extracted ?? {}).length;
      const missingCount = (parsed.missing ?? []).length;
      logger.info("Analysis complete", { extractedCount, missingCount });
      return NextResponse.json(parsed);
    } catch {
      logger.warn("AI returned non-JSON, using fallback", { response: result.slice(0, 200) });
      return NextResponse.json({ extracted: {}, missing: FALLBACK_MISSING });
    }
  } catch (e: any) {
    logger.error("Unhandled error", { message: e.message, stack: e.stack });
    return NextResponse.json(
      { extracted: {}, missing: FALLBACK_MISSING },
      { status: 200 } // still return usable data so the form works
    );
  }
}
