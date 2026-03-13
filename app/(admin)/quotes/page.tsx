"use client";

import { Suspense, useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Sparkles, FileText, Loader2, Download, Clock } from "lucide-react";
import { QuoteTierCard } from "@/components/quoteforge/QuoteTierCard";
import type { Quote } from "@/types/quote";
import type { Lead } from "@/types/lead";
import { format, parseISO } from "date-fns";
import { hu } from "date-fns/locale";
import toast from "react-hot-toast";

export default function QuotesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-gray-400">Loading...</div>}>
      <QuotesContent />
    </Suspense>
  );
}

function QuotesContent() {
  const searchParams = useSearchParams();
  const leadIdParam = searchParams.get("leadId");

  const [leads, setLeads] = useState<Lead[]>([]);
  const [selectedLeadId, setSelectedLeadId] = useState(leadIdParam ?? "");
  const [newQuote, setNewQuote] = useState<Quote | null>(null);
  const [pastQuotes, setPastQuotes] = useState<Quote[]>([]);
  const [generating, setGenerating] = useState(false);
  const [loadingPast, setLoadingPast] = useState(false);

  useEffect(() => {
    fetch("/api/leads").then((r) => r.json()).then(setLeads);
  }, []);

  useEffect(() => {
    if (leadIdParam) setSelectedLeadId(leadIdParam);
  }, [leadIdParam]);

  // Load past quotes whenever lead changes
  useEffect(() => {
    if (!selectedLeadId) { setPastQuotes([]); return; }
    setLoadingPast(true);
    setNewQuote(null);
    fetch(`/api/quotes?leadId=${selectedLeadId}`)
      .then((r) => r.json())
      .then((data) => setPastQuotes(Array.isArray(data) ? data : []))
      .finally(() => setLoadingPast(false));
  }, [selectedLeadId]);

  async function generateQuote() {
    if (!selectedLeadId) { toast.error("Válassz egy leadet!"); return; }
    setGenerating(true);
    setNewQuote(null);
    try {
      const res = await fetch("/api/quotes/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: selectedLeadId }),
      });
      if (!res.ok) { const err = await res.json(); toast.error(err.error || "Hiba"); return; }
      const data: Quote = await res.json();
      setNewQuote(data);
      setPastQuotes((prev) => [data, ...prev]);
      toast.success("Ajánlat elkészült!");
    } catch {
      toast.error("Hiba történt");
    } finally {
      setGenerating(false);
    }
  }

  const selectedLead = leads.find((l) => l.id === selectedLeadId);
  const displayQuote = newQuote ?? (pastQuotes.length > 0 ? pastQuotes[0] : null);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">QuoteForge</h1>
        <p className="text-sm text-gray-500 mt-1">Háromszintű árajánlatok generálása</p>
      </div>

      {/* Lead selector + generate */}
      <div className="bg-white border rounded-xl p-6">
        <div className="flex items-end gap-4">
          <div className="flex-1">
            <label className="block text-sm font-medium text-gray-700 mb-1">Lead kiválasztása</label>
            <select
              value={selectedLeadId}
              onChange={(e) => setSelectedLeadId(e.target.value)}
              className="w-full border rounded-lg px-3 py-2.5 text-sm"
            >
              <option value="">— Válassz leadet —</option>
              {leads.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.client_name} — {l.event_name ?? "névtelen"}{l.event_date ? ` (${l.event_date})` : ""}
                </option>
              ))}
            </select>
          </div>
          <button
            onClick={generateQuote}
            disabled={generating || !selectedLeadId}
            className="flex items-center gap-2 px-6 py-2.5 bg-brand-600 text-white rounded-lg text-sm font-medium hover:bg-brand-700 disabled:opacity-50"
          >
            {generating ? <><Loader2 className="w-4 h-4 animate-spin" />Generálás...</> : <><Sparkles className="w-4 h-4" />Új ajánlat</>}
          </button>
        </div>

        {selectedLead?.brief && (
          <div className="mt-4 p-4 bg-gray-50 rounded-lg text-sm text-gray-600">
            <p><strong>Rendezvény:</strong> {selectedLead.brief.eventName} ({selectedLead.brief.eventType})</p>
            <p>
              <strong>Dátum:</strong> {selectedLead.brief.eventDate} |{" "}
              <strong>Vendégszám:</strong> {selectedLead.brief.guestCount} |{" "}
              <strong>Helyszín:</strong> {selectedLead.brief.venueName}
            </p>
          </div>
        )}

        {selectedLeadId && selectedLead && !selectedLead.brief && (
          <div className="mt-4 bg-yellow-50 border border-yellow-200 rounded-lg p-4 text-sm text-yellow-800 flex items-center gap-2">
            <FileText className="w-4 h-4 flex-shrink-0" />
            Ehhez a leadhez még nincs kitöltött brief. Az ügyfélnek először be kell töltenie az EventBrief űrlapot.
          </div>
        )}
      </div>

      {/* Past quotes list */}
      {selectedLeadId && (loadingPast || pastQuotes.length > 0) && (
        <div>
          <h2 className="text-base font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <Clock className="w-4 h-4 text-gray-400" />
            Korábbi ajánlatok
            <span className="text-xs font-normal text-gray-400">({pastQuotes.length} db)</span>
          </h2>

          {loadingPast ? (
            <div className="text-sm text-gray-400 flex items-center gap-2"><Loader2 className="w-4 h-4 animate-spin" />Betöltés...</div>
          ) : (
            <div className="space-y-2">
              {pastQuotes.map((q, i) => (
                <QuoteHistoryRow
                  key={q.id}
                  quote={q}
                  isLatest={i === 0}
                  isActive={displayQuote?.id === q.id}
                  onSelect={() => setNewQuote(q)}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Quote tiers display */}
      {displayQuote?.tiers && (
        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-4">
            {newQuote?.id === displayQuote.id ? "Új ajánlat" : "Kiválasztott ajánlat"}
            <span className="text-sm font-normal text-gray-400 ml-2">
              {format(parseISO(displayQuote.created_at), "yyyy. MMM d. HH:mm", { locale: hu })}
            </span>
          </h2>
          <div className="grid grid-cols-3 gap-6">
            <QuoteTierCard tier={displayQuote.tiers.basic}   tierKey="basic"   quoteId={displayQuote.id} />
            <QuoteTierCard tier={displayQuote.tiers.middle}  tierKey="middle"  quoteId={displayQuote.id} highlighted />
            <QuoteTierCard tier={displayQuote.tiers.premium} tierKey="premium" quoteId={displayQuote.id} />
          </div>
        </div>
      )}
    </div>
  );
}

function QuoteHistoryRow({
  quote,
  isLatest,
  isActive,
  onSelect,
}: {
  quote: Quote;
  isLatest: boolean;
  isActive: boolean;
  onSelect: () => void;
}) {
  const fmt = (n: number) => n.toLocaleString("hu-HU") + " Ft";

  return (
    <div
      className={`flex items-center justify-between px-4 py-3 rounded-lg border cursor-pointer transition-colors ${
        isActive ? "bg-blue-50 border-blue-300" : "bg-white border-gray-200 hover:bg-gray-50"
      }`}
      onClick={onSelect}
    >
      <div className="flex items-center gap-3">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-sm font-medium text-gray-800">
              {format(parseISO(quote.created_at), "yyyy. MMM d. HH:mm", { locale: hu })}
            </span>
            {isLatest && (
              <span className="text-xs bg-green-100 text-green-700 rounded-full px-2 py-0.5">legújabb</span>
            )}
          </div>
          {quote.tiers && (
            <div className="text-xs text-gray-400 mt-0.5">
              Alap: {fmt(quote.tiers.basic.total)} · Komfort: {fmt(quote.tiers.middle.total)} · Prémium: {fmt(quote.tiers.premium.total)}
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2">
        {(["basic", "middle", "premium"] as const).map((tier) => (
          <a
            key={tier}
            href={`/api/quotes/${quote.id}/pdf?tier=${tier}`}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="flex items-center gap-1 text-xs px-2 py-1 border rounded-md text-gray-500 hover:bg-gray-100"
            title={`PDF letöltés — ${tier}`}
          >
            <Download className="w-3 h-3" />
            {tier === "basic" ? "Alap" : tier === "middle" ? "Komfort" : "Prémium"}
          </a>
        ))}
      </div>
    </div>
  );
}
