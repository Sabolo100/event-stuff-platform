"use client";

import { useParams } from "next/navigation";
import { ChatInterface } from "@/components/eventbrief/ChatInterface";

export default function IntakeSessionPage() {
  const params = useParams<{ sessionId: string }>();

  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 to-white">
      <ChatInterface sessionId={params.sessionId} />
    </div>
  );
}
