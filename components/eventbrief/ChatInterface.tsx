"use client";

import { useState, useRef, useEffect } from "react";
import { useChat } from "ai/react";
import { Send, MessageSquare, CheckCircle2 } from "lucide-react";
import { ChatMessage } from "./ChatMessage";

interface Props {
  sessionId: string;
}

export function ChatInterface({ sessionId }: Props) {
  const [completed, setCompleted] = useState(false);

  const { messages, input, handleInputChange, handleSubmit, isLoading } =
    useChat({
      api: "/api/intake/chat",
      body: { sessionId },
      initialMessages: [
        {
          id: "welcome",
          role: "assistant",
          content:
            "Üdvözlöm! Az Event Stuff digitális asszisztense vagyok. Segítek összegyűjteni a rendezvényéhez szükséges információkat, hogy csapatunk mielőbb személyre szabott ajánlatot tudjon küldeni.\n\nKezdjük az alapokkal — mi az Ön neve, és milyen rendezvényt tervez?",
        },
      ],
      onFinish(message) {
        if (message.content.includes("<BRIEF_COMPLETE>")) {
          setCompleted(true);
        }
      },
    });

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [messages]);

  // Strip the <BRIEF_COMPLETE> block from display
  function cleanContent(content: string) {
    return content.replace(/<BRIEF_COMPLETE>[\s\S]*?<\/BRIEF_COMPLETE>/, "").trim();
  }

  if (completed) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="max-w-md text-center">
          <CheckCircle2 className="w-16 h-16 text-green-500 mx-auto mb-6" />
          <h2 className="text-2xl font-bold text-gray-900 mb-3">
            Köszönjük!
          </h2>
          <p className="text-gray-600 mb-2">
            Az igényfelmérő sikeresen kitöltve. Az összefoglalót hamarosan
            elküldjük emailben.
          </p>
          <p className="text-gray-500 text-sm">
            Az Event Stuff csapata mielőbb felveszi Önnel a kapcsolatot a
            személyre szabott ajánlattal.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen max-w-2xl mx-auto">
      {/* Header */}
      <header className="flex items-center gap-3 p-4 border-b bg-white/80 backdrop-blur-sm">
        <div className="w-10 h-10 bg-brand-600 rounded-xl flex items-center justify-center">
          <MessageSquare className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="font-semibold text-gray-900">Event Stuff</h1>
          <p className="text-xs text-gray-500">Rendezvényi igényfelmérő</p>
        </div>
      </header>

      {/* Messages */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-4">
        {messages.map((msg) => (
          <ChatMessage
            key={msg.id}
            role={msg.role as "user" | "assistant"}
            content={cleanContent(msg.content)}
          />
        ))}

        {isLoading && (
          <div className="flex gap-2 px-4 py-3">
            <div className="flex gap-1">
              <span className="w-2 h-2 bg-brand-400 rounded-full animate-bounce [animation-delay:0ms]" />
              <span className="w-2 h-2 bg-brand-400 rounded-full animate-bounce [animation-delay:150ms]" />
              <span className="w-2 h-2 bg-brand-400 rounded-full animate-bounce [animation-delay:300ms]" />
            </div>
          </div>
        )}
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="p-4 border-t bg-white/80 backdrop-blur-sm"
      >
        <div className="flex gap-2">
          <input
            value={input}
            onChange={handleInputChange}
            placeholder="Írja ide válaszát..."
            disabled={isLoading}
            className="flex-1 px-4 py-3 border rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="px-4 py-3 bg-brand-600 text-white rounded-xl hover:bg-brand-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="w-5 h-5" />
          </button>
        </div>
      </form>
    </div>
  );
}
