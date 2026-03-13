"use client";

import { useState, useEffect } from "react";
import useSWR from "swr";
import { LeadCard } from "./LeadCard";
import { FollowUpModal } from "./FollowUpModal";
import type { Lead, LeadStatus, EmailMessage } from "@/types/lead";
import type { Quote } from "@/types/quote";
import { cn } from "@/lib/utils";
import { RefreshCw, Inbox, FileText, Download, Sparkles } from "lucide-react";
import { format, parseISO } from "date-fns";
import { hu } from "date-fns/locale";
import toast from "react-hot-toast";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

const COLUMNS: { status: LeadStatus; label: string; color: string }[] = [
  { status: "inquiry", label: "Érdeklődés", color: "border-t-blue-400" },
  { status: "quoted", label: "Ajánlat elküldve", color: "border-t-purple-400" },
  {
    status: "followup_needed",
    label: "Follow-up szükséges",
    color: "border-t-orange-400",
  },
  { status: "confirmed", label: "Visszaigazolt", color: "border-t-green-400" },
  { status: "lost", label: "Elvesztett", color: "border-t-gray-400" },
];

export function PipelineBoard() {
  const { data: leads = [], isValidating, mutate } = useSWR<Lead[]>(
    "/api/leads",
    fetcher,
    { revalidateOnFocus: false }
  );
  const loading = isValidating && leads.length === 0;
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [followUpLead, setFollowUpLead] = useState<Lead | null>(null);

  async function fetchLeads() {
    mutate();
  }

  async function moveLeadToStatus(leadId: string, newStatus: LeadStatus) {
    try {
      await fetch(`/api/leads/${leadId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      mutate(
        leads.map((l) => (l.id === leadId ? { ...l, status: newStatus } : l)),
        { revalidate: false }
      );
      toast.success("Lead updated");
    } catch {
      toast.error("Failed to update lead");
    }
  }

  function leadsForStatus(status: LeadStatus) {
    return leads.filter((l: Lead) => l.status === status);
  }

  return (
    <div>
      {/* Toolbar */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">DeadlineRadar</h1>
          <p className="text-sm text-gray-500 mt-1">
            {leads.length} lead{leads.length !== 1 ? "s" : ""} in pipeline
          </p>
        </div>
        <button
          onClick={fetchLeads}
          className="flex items-center gap-2 px-3 py-2 border rounded-lg text-sm text-gray-600 hover:bg-gray-50"
        >
          <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
          Refresh
        </button>
      </div>

      {/* Kanban board */}
      <div className="grid grid-cols-5 gap-4 min-h-[600px]">
        {COLUMNS.map((col) => (
          <div
            key={col.status}
            className={cn(
              "bg-gray-100 rounded-xl border-t-4 p-3",
              col.color
            )}
          >
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-gray-700">
                {col.label}
              </h2>
              <span className="text-xs bg-white px-2 py-0.5 rounded-full text-gray-500 font-medium">
                {leadsForStatus(col.status).length}
              </span>
            </div>

            <div className="space-y-3">
              {leadsForStatus(col.status).map((lead) => (
                <div key={lead.id} className="group relative">
                  <LeadCard
                    lead={lead}
                    onClick={() => setSelectedLead(lead)}
                  />

                  {/* Quick-action buttons (shown on hover) */}
                  <div className="hidden group-hover:flex absolute top-2 right-2 gap-1">
                    {col.status === "inquiry" && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          moveLeadToStatus(lead.id, "quoted");
                        }}
                        className="px-2 py-1 bg-purple-500 text-white text-xs rounded-md"
                        title="Mark as quoted"
                      >
                        Quoted
                      </button>
                    )}
                    {(col.status === "quoted" ||
                      col.status === "followup_needed") && (
                      <>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setFollowUpLead(lead);
                          }}
                          className="px-2 py-1 bg-orange-500 text-white text-xs rounded-md"
                          title="Draft follow-up"
                        >
                          Follow-up
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            moveLeadToStatus(lead.id, "confirmed");
                          }}
                          className="px-2 py-1 bg-green-500 text-white text-xs rounded-md"
                          title="Confirm booking"
                        >
                          Confirm
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}

              {leadsForStatus(col.status).length === 0 && (
                <p className="text-xs text-gray-400 text-center py-8">
                  Nincs lead ebben az oszlopban
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Lead detail side panel */}
      {selectedLead && (
        <LeadDetailPanel
          lead={selectedLead}
          onClose={() => setSelectedLead(null)}
          onStatusChange={(newStatus) => {
            moveLeadToStatus(selectedLead.id, newStatus);
            setSelectedLead(null);
          }}
          onFollowUp={() => {
            setFollowUpLead(selectedLead);
            setSelectedLead(null);
          }}
        />
      )}

      {/* Follow-up modal */}
      {followUpLead && (
        <FollowUpModal
          lead={followUpLead}
          onClose={() => setFollowUpLead(null)}
          onSent={() => {
            fetchLeads();
            setFollowUpLead(null);
          }}
        />
      )}
    </div>
  );
}

// ── Inline lead detail panel ────────────────────────────────────────────────

function LeadDetailPanel({
  lead,
  onClose,
  onStatusChange,
  onFollowUp,
}: {
  lead: Lead;
  onClose: () => void;
  onStatusChange: (status: LeadStatus) => void;
  onFollowUp: () => void;
}) {
  const statusOptions: LeadStatus[] = [
    "inquiry",
    "quoted",
    "followup_needed",
    "confirmed",
    "lost",
  ];

  const [emailMessages, setEmailMessages] = useState<EmailMessage[]>([]);
  const [loadingEmails, setLoadingEmails] = useState(false);
  const [openEmail, setOpenEmail] = useState<EmailMessage | null>(null);
  const [quotes, setQuotes] = useState<Quote[]>([]);

  useEffect(() => {
    if (lead.source !== "email") return;
    setLoadingEmails(true);
    fetch(`/api/email/messages?lead_id=${lead.id}`)
      .then((r) => r.json())
      .then((data) => setEmailMessages(Array.isArray(data) ? data : []))
      .catch(() => setEmailMessages([]))
      .finally(() => setLoadingEmails(false));
  }, [lead.id, lead.source]);

  useEffect(() => {
    fetch(`/api/quotes?leadId=${lead.id}`)
      .then((r) => r.json())
      .then((data) => setQuotes(Array.isArray(data) ? data : []))
      .catch(() => setQuotes([]));
  }, [lead.id]);

  return (
    <div className="fixed inset-0 bg-black/30 flex justify-end z-50">
      <div className="w-[480px] bg-white h-full overflow-y-auto shadow-2xl">
        <div className="p-6 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold">{lead.client_name}</h2>
            {lead.source === "email" && (
              <span
                title="Email-ből érkezett"
                className="flex items-center gap-1 text-xs bg-blue-50 text-blue-600 border border-blue-200 rounded-full px-2 py-0.5"
              >
                <Inbox className="w-3 h-3" />
                Email
              </span>
            )}
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-2xl">
            &times;
          </button>
        </div>

        <div className="p-6 space-y-4">
          {lead.client_company && (
            <Detail label="Cég" value={lead.client_company} />
          )}
          {lead.client_email && (
            <Detail label="Email" value={lead.client_email} />
          )}
          {lead.client_phone && (
            <Detail label="Telefon" value={lead.client_phone} />
          )}
          {lead.event_name && (
            <Detail label="Rendezvény" value={lead.event_name} />
          )}
          {lead.event_date && (
            <Detail label="Dátum" value={lead.event_date} />
          )}
          {lead.venue && <Detail label="Helyszín" value={lead.venue} />}
          {lead.notes && <Detail label="Megjegyzés" value={lead.notes} />}

          <div>
            <label className="block text-xs text-gray-500 mb-1">Státusz</label>
            <select
              value={lead.status}
              onChange={(e) => onStatusChange(e.target.value as LeadStatus)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
            >
              {statusOptions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-2 pt-4">
            <button
              onClick={onFollowUp}
              className="flex-1 px-4 py-2 bg-orange-500 text-white rounded-lg text-sm hover:bg-orange-600"
            >
              AI Follow-up
            </button>
            <a
              href={`/quotes?leadId=${lead.id}`}
              className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2 bg-brand-600 text-white rounded-lg text-sm text-center hover:bg-brand-700"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Ajánlat készítés
            </a>
          </div>

          {/* Quotes */}
          {quotes.length > 0 && (
            <div className="pt-4 border-t">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
                <FileText className="w-4 h-4" />
                Ajánlatok
                <span className="text-xs font-normal text-gray-400">({quotes.length} db)</span>
              </h3>
              <div className="space-y-2">
                {quotes.map((q, i) => (
                  <div key={q.id} className="border rounded-lg p-3 bg-gray-50 text-xs">
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-medium text-gray-700">
                        {format(parseISO(q.created_at), "yyyy. MMM d. HH:mm", { locale: hu })}
                      </span>
                      {i === 0 && (
                        <span className="bg-green-100 text-green-700 rounded-full px-2 py-0.5">legújabb</span>
                      )}
                    </div>
                    {q.tiers && (
                      <div className="text-gray-500 mb-2 space-y-0.5">
                        <div>Alap: <strong className="text-gray-700">{q.tiers.basic.total.toLocaleString("hu-HU")} Ft</strong></div>
                        <div>Komfort: <strong className="text-gray-700">{q.tiers.middle.total.toLocaleString("hu-HU")} Ft</strong></div>
                        <div>Prémium: <strong className="text-gray-700">{q.tiers.premium.total.toLocaleString("hu-HU")} Ft</strong></div>
                      </div>
                    )}
                    <div className="flex gap-1.5 flex-wrap">
                      {(["basic", "middle", "premium"] as const).map((tier) => (
                        <a
                          key={tier}
                          href={`/api/quotes/${q.id}/pdf?tier=${tier}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-1 px-2 py-1 border rounded text-gray-500 hover:bg-white"
                        >
                          <Download className="w-3 h-3" />
                          {tier === "basic" ? "Alap" : tier === "middle" ? "Komfort" : "Prémium"} PDF
                        </a>
                      ))}
                      <a
                        href={`/quotes?leadId=${lead.id}`}
                        className="flex items-center gap-1 px-2 py-1 border rounded text-blue-500 hover:bg-white ml-auto"
                      >
                        Megnyit →
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Email thread history */}
          {lead.source === "email" && (
            <div className="pt-4 border-t">
              <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
                <Inbox className="w-4 h-4" />
                Email szál
              </h3>
              {loadingEmails && (
                <p className="text-xs text-gray-400">Betöltés...</p>
              )}
              {!loadingEmails && emailMessages.length === 0 && (
                <p className="text-xs text-gray-400">Nincs rögzített email üzenet.</p>
              )}
              <div className="space-y-3">
                {emailMessages.map((msg) => (
                  <button
                    key={msg.id}
                    onClick={() => setOpenEmail(msg)}
                    className={cn(
                      "w-full text-left rounded-lg p-3 text-xs border transition-shadow hover:shadow-md cursor-pointer",
                      msg.direction === "inbound"
                        ? "bg-gray-50 border-gray-200"
                        : "bg-blue-50 border-blue-200"
                    )}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-medium text-gray-700">
                        {msg.direction === "inbound"
                          ? `${msg.from_name || msg.from_email}`
                          : "Event Stuff (kimenő)"}
                      </span>
                      <span className="text-gray-400">
                        {new Date(msg.created_at).toLocaleString("hu-HU", {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    {msg.subject && (
                      <p className="text-gray-500 mb-1 italic">{msg.subject}</p>
                    )}
                    <p className="text-gray-700 whitespace-pre-line line-clamp-4">
                      {msg.body_text}
                    </p>
                    <p className="text-gray-400 mt-1 text-[10px]">Kattints a teljes email megtekintéséhez →</p>
                  </button>
                ))}
              </div>

              {openEmail && (
                <EmailModal msg={openEmail} onClose={() => setOpenEmail(null)} />
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function EmailModal({ msg, onClose }: { msg: EmailMessage; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[80vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between p-5 border-b gap-4">
          <div className="min-w-0">
            <p className="text-xs text-gray-400 mb-0.5">
              {msg.direction === "inbound"
                ? `${msg.from_name || msg.from_email}`
                : "Event Stuff (kimenő)"}
              {" · "}
              {new Date(msg.created_at).toLocaleString("hu-HU", {
                year: "numeric",
                month: "long",
                day: "numeric",
                hour: "2-digit",
                minute: "2-digit",
              })}
            </p>
            {msg.subject && (
              <p className="font-semibold text-gray-900 text-sm truncate">{msg.subject}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl leading-none flex-shrink-0"
          >
            &times;
          </button>
        </div>

        {/* Body */}
        <div className="overflow-y-auto p-5">
          <p className="text-sm text-gray-800 whitespace-pre-line leading-relaxed">
            {msg.body_text}
          </p>
        </div>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-gray-500">{label}</p>
      <p className="text-sm text-gray-900">{value}</p>
    </div>
  );
}
