"use client";

import { useState } from "react";
import { Sparkles, Send, X } from "lucide-react";
import type { Lead, FollowUpSuggestion } from "@/types/lead";
import toast from "react-hot-toast";

interface Props {
  lead: Lead;
  onClose: () => void;
  onSent: () => void;
}

export function FollowUpModal({ lead, onClose, onSent }: Props) {
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [reason, setReason] = useState("");
  const [generating, setGenerating] = useState(false);
  const [sending, setSending] = useState(false);

  async function generateDraft() {
    setGenerating(true);
    try {
      const res = await fetch("/api/leads/followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: lead.id, action: "draft" }),
      });
      const suggestion: FollowUpSuggestion = await res.json();
      setSubject(suggestion.subject);
      setBody(suggestion.body);
      setReason(suggestion.reason);
    } catch {
      toast.error("Failed to generate draft");
    } finally {
      setGenerating(false);
    }
  }

  async function sendEmail() {
    if (!subject.trim() || !body.trim()) {
      toast.error("Subject and body are required");
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/leads/followup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ leadId: lead.id, action: "send", subject, body }),
      });
      const result = await res.json();
      if (result.success) {
        toast.success("Email sent");
        onSent();
      } else {
        toast.error("Failed to send email");
      }
    } catch {
      toast.error("Failed to send email");
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-6">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xl">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b">
          <div>
            <h2 className="text-lg font-bold">Follow-up Email</h2>
            <p className="text-sm text-gray-500">
              {lead.client_name}
              {lead.client_email ? ` — ${lead.client_email}` : ""}
            </p>
          </div>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4">
          {/* Generate button */}
          <button
            onClick={generateDraft}
            disabled={generating}
            className="flex items-center gap-2 px-4 py-2 bg-brand-50 text-brand-700 rounded-lg text-sm font-medium hover:bg-brand-100 disabled:opacity-50 w-full justify-center"
          >
            <Sparkles className="w-4 h-4" />
            {generating ? "Generating..." : "AI Draft Generálás"}
          </button>

          {reason && (
            <p className="text-xs text-gray-400 italic bg-gray-50 p-2 rounded">
              {reason}
            </p>
          )}

          {/* Subject */}
          <div>
            <label className="block text-xs text-gray-500 mb-1">Tárgy</label>
            <input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full border rounded-lg px-3 py-2 text-sm"
              placeholder="Email tárgy..."
            />
          </div>

          {/* Body */}
          <div>
            <label className="block text-xs text-gray-500 mb-1">
              Szövegtörzs
            </label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={10}
              className="w-full border rounded-lg px-3 py-2 text-sm resize-none"
              placeholder="Email szövege..."
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 p-5 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 border rounded-lg text-sm text-gray-600 hover:bg-gray-50"
          >
            Mégse
          </button>
          <button
            onClick={sendEmail}
            disabled={sending || !subject.trim() || !body.trim()}
            className="flex items-center gap-2 px-4 py-2 bg-brand-600 text-white rounded-lg text-sm hover:bg-brand-700 disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            {sending ? "Küldés..." : "Küldés"}
          </button>
        </div>
      </div>
    </div>
  );
}
