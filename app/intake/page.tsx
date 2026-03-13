"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  MessageSquare,
  ArrowRight,
  FileText,
  Sparkles,
  Loader2,
} from "lucide-react";
import { SmartBriefForm } from "@/components/eventbrief/SmartBriefForm";
import type { EventBrief } from "@/types/intake";

type Step = "choose" | "paste" | "form" | "done";

export default function IntakeLanding() {
  const router = useRouter();
  const [step, setStep] = useState<Step>("choose");
  const [pastedText, setPastedText] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [prefilled, setPrefilled] = useState<Partial<EventBrief>>({});
  const [missingFields, setMissingFields] = useState<string[]>([]);
  const [chatLoading, setChatLoading] = useState(false);

  async function analyzeBrief() {
    if (!pastedText.trim()) return;
    setAnalyzing(true);
    try {
      const res = await fetch("/api/intake/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: pastedText }),
      });
      const data = await res.json();
      setPrefilled(data.extracted ?? {});
      setMissingFields(data.missing ?? []);
      setStep("form");
    } catch {
      alert("Hiba történt az elemzés során. Kérjük, próbálja újra.");
    } finally {
      setAnalyzing(false);
    }
  }

  async function startChatSession() {
    setChatLoading(true);
    try {
      const res = await fetch("/api/intake/session", { method: "POST" });
      const data = await res.json();
      router.push(`/intake/${data.sessionId}`);
    } catch {
      setChatLoading(false);
      alert("Hiba történt. Kérjük, próbálja újra.");
    }
  }

  // ── Step: done ──
  if (step === "done") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-brand-50 to-white flex items-center justify-center p-6">
        <div className="max-w-md text-center">
          <div className="w-16 h-16 bg-green-100 rounded-full mx-auto flex items-center justify-center mb-6">
            <svg className="w-8 h-8 text-green-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3">Köszönjük!</h2>
          <p className="text-gray-600 mb-2">
            Az igényfelmérő sikeresen beküldve.
          </p>
          <p className="text-gray-500 text-sm">
            Az Event Stuff csapata hamarosan felveszi Önnel a kapcsolatot a
            személyre szabott ajánlattal.
          </p>
        </div>
      </div>
    );
  }

  // ── Step: smart form ──
  if (step === "form") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-brand-50 to-white">
        <SmartBriefForm
          prefilled={prefilled}
          missingFields={missingFields}
          onSubmit={() => setStep("done")}
          onBack={() => setStep("choose")}
        />
      </div>
    );
  }

  // ── Step: paste ──
  if (step === "paste") {
    return (
      <div className="min-h-screen bg-gradient-to-br from-brand-50 to-white flex items-center justify-center p-6">
        <div className="max-w-2xl w-full">
          <button
            onClick={() => setStep("choose")}
            className="text-sm text-gray-500 hover:text-gray-700 mb-6 flex items-center gap-1"
          >
            &larr; Vissza
          </button>

          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            Meglévő brief beillesztése
          </h1>
          <p className="text-gray-500 text-sm mb-6">
            Másolja be az eddigi levelezés szövegét, a meglévő briefet, vagy
            bármilyen leírást a rendezvényről. Az AI kielemzi, és csak a hiányzó
            adatokat kérdezi meg.
          </p>

          <textarea
            value={pastedText}
            onChange={(e) => setPastedText(e.target.value)}
            rows={12}
            autoFocus
            placeholder="Illessze be ide a brief szövegét, emailt, vagy a rendezvény leírását..."
            className="w-full border-2 border-gray-200 rounded-xl px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500 focus:border-transparent resize-none"
          />

          <div className="flex justify-end mt-4">
            <button
              onClick={analyzeBrief}
              disabled={analyzing || !pastedText.trim()}
              className="inline-flex items-center gap-2 bg-brand-600 text-white px-6 py-3 rounded-xl font-medium hover:bg-brand-700 transition-colors disabled:opacity-50"
            >
              {analyzing ? (
                <>
                  <Loader2 className="w-5 h-5 animate-spin" />
                  Elemzés folyamatban...
                </>
              ) : (
                <>
                  <Sparkles className="w-5 h-5" />
                  Elemzés és tovább
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Step: choose (landing) ──
  return (
    <div className="min-h-screen bg-gradient-to-br from-brand-50 to-white flex items-center justify-center p-6">
      <div className="max-w-xl w-full text-center">
        <div className="w-20 h-20 bg-brand-600 rounded-2xl mx-auto flex items-center justify-center mb-8 shadow-lg">
          <MessageSquare className="w-10 h-10 text-white" />
        </div>

        <h1 className="text-3xl font-bold text-gray-900 mb-4">
          Rendezvényi Igényfelmérő
        </h1>
        <p className="text-gray-600 mb-8">
          Üdvözöljük az Event Stuff digitális asszisztensénél! Válassza ki,
          hogyan szeretné megadni a rendezvény adatait.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-md mx-auto">
          {/* Option 1: Paste existing brief */}
          <button
            onClick={() => setStep("paste")}
            className="group flex flex-col items-center gap-3 p-6 bg-white border-2 border-gray-200 rounded-2xl hover:border-brand-500 hover:shadow-md transition-all text-left"
          >
            <div className="w-12 h-12 bg-brand-50 rounded-xl flex items-center justify-center group-hover:bg-brand-100 transition-colors">
              <FileText className="w-6 h-6 text-brand-600" />
            </div>
            <div className="text-center">
              <p className="font-semibold text-gray-900">Van már briefem</p>
              <p className="text-xs text-gray-500 mt-1">
                Beillesztem a meglévő szöveget, és csak a hiányzó adatokat kérdezi meg
              </p>
            </div>
          </button>

          {/* Option 2: Start from scratch (form) */}
          <button
            onClick={() => {
              setPrefilled({});
              setMissingFields([
                "clientName", "clientEmail", "clientPhone",
                "eventName", "eventType", "eventDate", "guestCount",
                "venueName", "venueAddress", "equipment",
              ]);
              setStep("form");
            }}
            className="group flex flex-col items-center gap-3 p-6 bg-white border-2 border-gray-200 rounded-2xl hover:border-brand-500 hover:shadow-md transition-all text-left"
          >
            <div className="w-12 h-12 bg-gray-100 rounded-xl flex items-center justify-center group-hover:bg-brand-50 transition-colors">
              <ArrowRight className="w-6 h-6 text-gray-600 group-hover:text-brand-600" />
            </div>
            <div className="text-center">
              <p className="font-semibold text-gray-900">Üres igényfelmérő</p>
              <p className="text-xs text-gray-500 mt-1">
                Kitöltöm az adatokat a gyors űrlapon
              </p>
            </div>
          </button>
        </div>

        {/* Chat option (secondary) */}
        <div className="mt-6">
          <button
            onClick={startChatSession}
            disabled={chatLoading}
            className="text-sm text-gray-400 hover:text-brand-600 transition-colors"
          >
            {chatLoading ? "Pillanat..." : "Inkább csevegéssel töltöm ki →"}
          </button>
        </div>
      </div>
    </div>
  );
}
