import { cn } from "@/lib/utils";
import { User, Bot } from "lucide-react";

interface Props {
  role: "user" | "assistant";
  content: string;
}

function stripBriefBlock(text: string): string {
  return text.replace(/<BRIEF_COMPLETE>[\s\S]*?<\/BRIEF_COMPLETE>/g, "").trim();
}

export function ChatMessage({ role, content }: Props) {
  const isUser = role === "user";
  const displayContent = isUser ? content : stripBriefBlock(content);

  return (
    <div className={cn("flex gap-3", isUser && "flex-row-reverse")}>
      {/* Avatar */}
      <div
        className={cn(
          "w-8 h-8 rounded-full flex items-center justify-center shrink-0",
          isUser ? "bg-gray-200" : "bg-brand-600"
        )}
      >
        {isUser ? (
          <User className="w-4 h-4 text-gray-600" />
        ) : (
          <Bot className="w-4 h-4 text-white" />
        )}
      </div>

      {/* Bubble */}
      <div
        className={cn(
          "max-w-[80%] px-4 py-3 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap",
          isUser
            ? "bg-brand-600 text-white rounded-tr-md"
            : "bg-white text-gray-800 border rounded-tl-md shadow-sm"
        )}
      >
        {displayContent}
      </div>
    </div>
  );
}
