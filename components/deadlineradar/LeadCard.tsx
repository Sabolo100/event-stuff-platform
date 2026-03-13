"use client";

import { Calendar, MapPin, Phone, Mail, Building2, Inbox, Clock } from "lucide-react";
import { format, parseISO } from "date-fns";
import { hu } from "date-fns/locale";
import { UrgencyBadge } from "./UrgencyBadge";
import type { Lead } from "@/types/lead";

interface Props {
  lead: Lead;
  onClick?: () => void;
}

export function LeadCard({ lead, onClick }: Props) {
  return (
    <div
      onClick={onClick}
      className="bg-white border rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow cursor-pointer space-y-3"
    >
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-1.5">
            <h3 className="font-semibold text-gray-900">{lead.client_name}</h3>
            {lead.source === "email" && (
              <span title="Email-ből érkezett" className="text-blue-500">
                <Inbox className="w-3.5 h-3.5" />
              </span>
            )}
          </div>
          {lead.client_company && (
            <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5">
              <Building2 className="w-3 h-3" />
              {lead.client_company}
            </p>
          )}
        </div>
        <UrgencyBadge score={lead.priority_score} />
      </div>

      {/* Event info */}
      {lead.event_name && (
        <p className="text-sm text-gray-700 font-medium">{lead.event_name}</p>
      )}

      <div className="flex flex-wrap gap-3 text-xs text-gray-500">
        {lead.event_date && (
          <span className="flex items-center gap-1">
            <Calendar className="w-3.5 h-3.5" />
            {format(parseISO(lead.event_date), "yyyy. MMMM d.", { locale: hu })}
          </span>
        )}
        {lead.venue && (
          <span className="flex items-center gap-1">
            <MapPin className="w-3.5 h-3.5" />
            {lead.venue}
          </span>
        )}
      </div>

      {/* Contact */}
      <div className="flex flex-col gap-1 text-xs text-gray-400">
        {lead.client_email && (
          <span className="flex items-center gap-1 min-w-0">
            <Mail className="w-3 h-3 shrink-0" />
            <span className="truncate">{lead.client_email}</span>
          </span>
        )}
        {lead.client_phone && (
          <span className="flex items-center gap-1 min-w-0">
            <Phone className="w-3 h-3 shrink-0" />
            <span className="truncate">{lead.client_phone}</span>
          </span>
        )}
      </div>

      {/* Beérkezés */}
      <div className="flex items-center gap-1 text-xs text-gray-300">
        <Clock className="w-3 h-3 shrink-0" />
        <span>Beérkezett: {format(parseISO(lead.created_at), "yyyy. MM. dd.", { locale: hu })}</span>
      </div>
    </div>
  );
}
