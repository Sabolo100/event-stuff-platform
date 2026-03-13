import { NextRequest } from "next/server";
import { streamText } from "ai";
import { getModel } from "@/lib/ai";
import { EVENTBRIEF_SYSTEM_PROMPT } from "@/lib/prompts";
import { createServerClient } from "@/lib/supabase";
import type { ChatMessage, EventBrief } from "@/types/intake";
import { computeUrgencyScore } from "@/lib/utils";
import {
  sendBriefConfirmationToClient,
  sendBriefNotificationToStaff,
} from "@/lib/email";
import { createLogger } from "@/lib/logger";

const logger = createLogger("api/intake/chat");

/** POST /api/intake/chat — stream a chatbot response */
export async function POST(req: NextRequest) {
  try {
    const { sessionId, messages } = (await req.json()) as {
      sessionId: string;
      messages: ChatMessage[];
    };

    if (!sessionId || !messages?.length) {
      logger.warn("Bad request — missing sessionId or messages");
      return new Response("Missing sessionId or messages", { status: 400 });
    }

    logger.info("Chat request", { sessionId, messageCount: messages.length });

    const supabase = createServerClient();

    const aiMessages = messages.map((m) => ({
      role: m.role as "user" | "assistant",
      content: m.content,
    }));

    const result = streamText({
      model: getModel(),
      system: EVENTBRIEF_SYSTEM_PROMPT,
      messages: aiMessages,
      async onFinish({ text }) {
        try {
          const cleanText = text.replace(/<BRIEF_COMPLETE>[\s\S]*?<\/BRIEF_COMPLETE>/g, "").trim();
          const allMessages: ChatMessage[] = [
            ...messages,
            {
              role: "assistant",
              content: cleanText,
              timestamp: new Date().toISOString(),
            },
          ];

          const briefMatch = text.match(
            /<BRIEF_COMPLETE>\s*([\s\S]*?)\s*<\/BRIEF_COMPLETE>/
          );

          let brief: EventBrief | null = null;
          if (briefMatch) {
            try {
              brief = JSON.parse(briefMatch[1]);
              logger.info("Brief complete detected", { sessionId });
            } catch {
              logger.warn("Brief JSON parse failed", { sessionId });
            }
          }

          const updateData: Record<string, unknown> = { messages: allMessages };
          if (brief) {
            updateData.status = "completed";
            updateData.completed_at = new Date().toISOString();
            updateData.brief = brief;
            updateData.client_name = brief.clientName;
            updateData.client_email = brief.clientEmail;
            updateData.client_phone = brief.clientPhone;
            updateData.client_company = brief.clientCompany ?? null;
          }

          const { error: updateErr } = await supabase
            .from("intake_sessions")
            .update(updateData)
            .eq("id", sessionId);

          if (updateErr) {
            logger.error("Session update failed", { sessionId, error: updateErr.message });
          }

          if (brief) {
            const { error: leadErr } = await supabase.from("leads").insert({
              client_name: brief.clientName,
              client_email: brief.clientEmail,
              client_phone: brief.clientPhone,
              client_company: brief.clientCompany ?? null,
              event_name: brief.eventName,
              event_date: brief.eventDate,
              venue: brief.venueName,
              status: "inquiry",
              priority_score: computeUrgencyScore(brief.eventDate),
              intake_session_id: sessionId,
              brief,
            });
            if (leadErr) {
              logger.error("Lead creation failed", { sessionId, error: leadErr.message });
            } else {
              logger.info("Lead created from intake", { sessionId, client: brief.clientName });
            }

            sendBriefConfirmationToClient(brief, sessionId).catch((e) =>
              logger.error("Client email failed", { sessionId, error: e.message })
            );
            sendBriefNotificationToStaff(brief, sessionId).catch((e) =>
              logger.error("Staff email failed", { sessionId, error: e.message })
            );
          }
        } catch (e: any) {
          logger.error("onFinish error", { sessionId, error: e.message });
        }
      },
    });

    return result.toDataStreamResponse();
  } catch (e: any) {
    logger.error("Unhandled error", { message: e.message, stack: e.stack });
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
}
