"use client";

import { useState } from "react";
import useSWR from "swr";
import { Users, FileText, AlertTriangle, CheckCircle2, TrendingUp } from "lucide-react";
import Link from "next/link";
import type { Lead } from "@/types/lead";
import { UrgencyBadge } from "@/components/deadlineradar/UrgencyBadge";
import { format, parseISO } from "date-fns";
import { hu } from "date-fns/locale";

const fetcher = (url: string) => fetch(url).then((r) => r.json());

export default function DashboardPage() {
  const { data: leads = [] } = useSWR<Lead[]>("/api/leads", fetcher, {
    revalidateOnFocus: false,
  });

  const stats = {
    total: leads.length,
    inquiry: leads.filter((l) => l.status === "inquiry").length,
    quoted: leads.filter((l) => l.status === "quoted").length,
    followup: leads.filter((l) => l.status === "followup_needed").length,
    confirmed: leads.filter((l) => l.status === "confirmed").length,
    lost: leads.filter((l) => l.status === "lost").length,
  };

  const urgentLeads = leads
    .filter((l) => l.status !== "confirmed" && l.status !== "lost")
    .sort((a, b) => b.priority_score - a.priority_score)
    .slice(0, 5);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-1">
          Event Stuff Platform — Áttekintés
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-5 gap-4">
        <StatCard label="Összes lead" value={stats.total} icon={Users} color="text-gray-600" bg="bg-gray-100" />
        <StatCard label="Érdeklődés" value={stats.inquiry} icon={TrendingUp} color="text-blue-600" bg="bg-blue-50" />
        <StatCard label="Ajánlat küldve" value={stats.quoted} icon={FileText} color="text-purple-600" bg="bg-purple-50" />
        <StatCard label="Follow-up kell" value={stats.followup} icon={AlertTriangle} color="text-orange-600" bg="bg-orange-50" />
        <StatCard label="Visszaigazolt" value={stats.confirmed} icon={CheckCircle2} color="text-green-600" bg="bg-green-50" />
      </div>

      {/* Urgent leads */}
      <div className="bg-white border rounded-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b">
          <h2 className="font-semibold text-gray-900">Figyelmet igénylő leadek</h2>
          <Link href="/leads" className="text-sm text-brand-600 hover:underline">
            Összes lead &rarr;
          </Link>
        </div>
        <div className="divide-y">
          {urgentLeads.length === 0 && (
            <p className="px-6 py-8 text-sm text-gray-400 text-center">
              Nincsenek sürgős leadek
            </p>
          )}
          {urgentLeads.map((lead) => (
            <Link
              key={lead.id}
              href="/leads"
              className="flex items-center justify-between px-6 py-3 hover:bg-gray-50"
            >
              <div className="flex items-center gap-4">
                <UrgencyBadge score={lead.priority_score} />
                <div>
                  <p className="text-sm font-medium text-gray-900">{lead.client_name}</p>
                  <p className="text-xs text-gray-500">
                    {lead.event_name ?? "—"}{" "}
                    {lead.event_date
                      ? `· ${format(parseISO(lead.event_date), "yyyy. MMM d.", { locale: hu })}`
                      : ""}
                  </p>
                </div>
              </div>
              <span className="text-xs text-gray-400 capitalize">
                {lead.status.replace("_", " ")}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  icon: Icon,
  color,
  bg,
}: {
  label: string;
  value: number;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  bg: string;
}) {
  return (
    <div className="bg-white border rounded-xl p-5">
      <div className="flex items-center gap-3">
        <div className={`w-10 h-10 ${bg} rounded-lg flex items-center justify-center`}>
          <Icon className={`w-5 h-5 ${color}`} />
        </div>
        <div>
          <p className="text-2xl font-bold text-gray-900">{value}</p>
          <p className="text-xs text-gray-500">{label}</p>
        </div>
      </div>
    </div>
  );
}
