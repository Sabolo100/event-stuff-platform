"use client";

import { useState } from "react";
import { Save, RotateCcw, ChevronDown, ChevronUp } from "lucide-react";
import toast from "react-hot-toast";
import type { EmailIntakeConfig, FieldConfig, EventTypeConfig } from "@/lib/email-intake-config";
import { DEFAULT_BLACK_BELT_PROMPT, EMAIL_REPLY_PROMPT } from "@/lib/prompts";

type Tab = "types" | "blackbelt" | "reply";

export function SettingsEditor({ initialConfig }: { initialConfig: EmailIntakeConfig }) {
  const [config, setConfig] = useState<EmailIntakeConfig>(initialConfig);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<Tab>("types");

  async function save() {
    setSaving(true);
    try {
      const res = await fetch("/api/settings/email-intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });
      if (!res.ok) throw new Error("Mentés sikertelen");
      toast.success("Beállítások elmentve");
    } catch {
      toast.error("Hiba a mentés során");
    } finally {
      setSaving(false);
    }
  }

  async function resetToDefaults() {
    if (!confirm("Visszaállítod az összes beállítást az alapértelmezettre?")) return;
    setSaving(true);
    try {
      await fetch("/api/settings/email-intake", { method: "DELETE" });
      const res = await fetch("/api/settings/email-intake");
      setConfig(await res.json());
      toast.success("Alapértelmezett beállítások visszaállítva");
    } catch {
      toast.error("Hiba a visszaállítás során");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Beállítások</h1>
          <p className="text-sm text-gray-500 mt-1">Email intake — rendezvénytípusok, feketeöves AI, válasz prompt</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={resetToDefaults}
            disabled={saving}
            className="flex items-center gap-2 px-3 py-2 border rounded-lg text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50"
          >
            <RotateCcw className="w-4 h-4" />
            Visszaállítás
          </button>
          <button
            onClick={save}
            disabled={saving}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm hover:bg-blue-700 disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {saving ? "Mentés..." : "Mentés"}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 mb-6 bg-gray-100 p-1 rounded-lg w-fit">
        {(
          [
            { id: "types",     label: "Rendezvénytípusok" },
            { id: "blackbelt", label: "Feketeöves AI" },
            { id: "reply",     label: "Válasz prompt" },
          ] as { id: Tab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors ${
              activeTab === tab.id
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "types" && (
        <EventTypesTab config={config} onChange={setConfig} />
      )}
      {activeTab === "blackbelt" && (
        <BlackBeltTab
          prompt={config.blackBeltPrompt}
          onChange={(p) => setConfig({ ...config, blackBeltPrompt: p })}
          onReset={() => setConfig({ ...config, blackBeltPrompt: DEFAULT_BLACK_BELT_PROMPT })}
        />
      )}
      {activeTab === "reply" && (
        <ReplyPromptTab
          prompt={config.replyPromptOverride}
          onChange={(p) => setConfig({ ...config, replyPromptOverride: p })}
          onReset={() => setConfig({ ...config, replyPromptOverride: null })}
        />
      )}
    </div>
  );
}

// ── Rendezvénytípusok tab ──────────────────────────────────────────────────

function EventTypesTab({ config, onChange }: { config: EmailIntakeConfig; onChange: (c: EmailIntakeConfig) => void }) {
  const [openTypeId, setOpenTypeId] = useState<string | null>(null);

  function toggleField(typeId: string, fieldKey: string) {
    const type = config.eventTypes.find((t) => t.id === typeId)!;
    onChange({
      ...config,
      eventTypes: config.eventTypes.map((t) =>
        t.id === typeId
          ? { ...t, fields: t.fields.map((f) => f.key === fieldKey ? { ...f, required: !f.required } : f) }
          : t
      ),
    });
  }

  const universalCount = config.universalFields.filter((f) => f.required).length;

  return (
    <div className="space-y-4">
      <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-semibold text-blue-900 text-sm">Általános mezők (minden típusnál)</h2>
            <p className="text-xs text-blue-700 mt-0.5">
              Ezek az adatok minden rendezvénytípusnál kötelezők: név, email, telefon, rendezvény neve, típusa, dátuma, vendégszám, helyszín, eszközök.
            </p>
          </div>
          <span className="text-xs bg-blue-100 text-blue-800 border border-blue-300 rounded-full px-2 py-0.5 font-medium">
            {universalCount} kötelező
          </span>
        </div>
      </div>

      {config.eventTypes.map((type) => {
        const isOpen = openTypeId === type.id;
        const requiredCount = type.fields.filter((f) => f.required).length;
        return (
          <div key={type.id} className="bg-white border rounded-xl overflow-hidden">
            <button
              onClick={() => setOpenTypeId(isOpen ? null : type.id)}
              className="w-full flex items-center justify-between px-5 py-4 hover:bg-gray-50 text-left"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-gray-900">{type.label}</span>
                  <span className="text-xs bg-gray-100 text-gray-500 rounded-full px-2 py-0.5">
                    {requiredCount} extra kötelező mező
                  </span>
                </div>
                <p className="text-xs text-gray-400 mt-0.5">{type.description}</p>
              </div>
              {isOpen ? <ChevronUp className="w-4 h-4 text-gray-400 flex-shrink-0" /> : <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />}
            </button>
            {isOpen && (
              <div className="border-t px-5 py-4">
                <p className="text-xs text-gray-500 mb-3">
                  Ezek a mezők az általános mezőkön <strong>felül</strong> kerülnek bekérésre. A pipával jelöltek kötelezők.
                </p>
                <div className="space-y-1">
                  {type.fields.map((field) => (
                    <FieldRow key={field.key} field={field} onToggle={() => toggleField(type.id, field.key)} />
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ── Feketeöves AI tab ──────────────────────────────────────────────────────

function BlackBeltTab({ prompt, onChange, onReset }: { prompt: string; onChange: (p: string) => void; onReset: () => void }) {
  const isDefault = prompt === DEFAULT_BLACK_BELT_PROMPT;
  return (
    <div className="bg-white border rounded-xl p-6 space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="font-semibold text-gray-900">Feketeöves AI prompt</h2>
          <p className="text-sm text-gray-500 mt-1 max-w-xl">
            Ez az AI elolvassa a beérkező brief-et, és olyan egyedi kérdéseket tesz fel, amelyek az adott rendezvényből következnek, de nem szerepelnek a standard adatsorban.
          </p>
        </div>
        {!isDefault && (
          <button onClick={onReset} className="flex items-center gap-1.5 text-xs text-orange-600 hover:text-orange-800 border border-orange-200 rounded-lg px-3 py-1.5 whitespace-nowrap">
            <RotateCcw className="w-3 h-3" />Visszaállítás
          </button>
        )}
      </div>
      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800">
        <strong>Mit kap:</strong> brief JSON + eredeti email. <strong>Mit ad vissza:</strong>{" "}
        <code className="font-mono bg-amber-100 px-1 rounded">{`{"questions": [...], "reasoning": "..."}`}</code>
      </div>
      <textarea value={prompt} onChange={(e) => onChange(e.target.value)} rows={22}
        className="w-full border rounded-lg px-3 py-2 text-xs font-mono text-gray-700 resize-y focus:outline-none focus:ring-2 focus:ring-blue-500" />
      {isDefault && <p className="text-xs text-gray-400">Alapértelmezett prompt — szerkesztheted, mentés gombbal érvénybe lép.</p>}
    </div>
  );
}

// ── Válasz prompt tab ──────────────────────────────────────────────────────

function ReplyPromptTab({ prompt, onChange, onReset }: { prompt: string | null; onChange: (p: string | null) => void; onReset: () => void }) {
  const isUsingDefault = prompt === null;
  const displayValue = prompt ?? EMAIL_REPLY_PROMPT;
  return (
    <div className="bg-white border rounded-xl p-6 space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="font-semibold text-gray-900">Válasz email prompt</h2>
          <p className="text-sm text-gray-500 mt-1 max-w-xl">
            Ezzel a prompttal generálja az AI az automatikus visszakérdező emaileket.
            {isUsingDefault ? " Alapértelmezett prompt aktív." : " Egyéni prompt aktív."}
          </p>
        </div>
        {!isUsingDefault && (
          <button onClick={onReset} className="flex items-center gap-1.5 text-xs text-orange-600 hover:text-orange-800 border border-orange-200 rounded-lg px-3 py-1.5 whitespace-nowrap">
            <RotateCcw className="w-3 h-3" />Visszaállítás alapra
          </button>
        )}
      </div>
      <div className="bg-gray-50 border rounded-lg p-3 text-xs text-gray-600">
        <strong>Mit kap:</strong> clientName, missingFields, contextualQuestions, context, originalSubject.{" "}
        <strong>Mit ad vissza:</strong>{" "}
        <code className="font-mono bg-gray-100 px-1 rounded">{`{"subject": "...", "body": "..."}`}</code>
      </div>
      <textarea value={displayValue} onChange={(e) => { const v = e.target.value; onChange(v === EMAIL_REPLY_PROMPT ? null : v); }} rows={22}
        className="w-full border rounded-lg px-3 py-2 text-xs font-mono text-gray-700 resize-y focus:outline-none focus:ring-2 focus:ring-blue-500" />
      {isUsingDefault && <p className="text-xs text-gray-400">Alapértelmezett prompt — szerkesztheted, mentés gombbal egyéni promptként tárolódik.</p>}
    </div>
  );
}

// ── Shared ─────────────────────────────────────────────────────────────────

function FieldRow({ field, onToggle }: { field: FieldConfig; onToggle: () => void }) {
  return (
    <div className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-colors ${field.required ? "bg-blue-50" : "bg-gray-50"}`}>
      <input type="checkbox" checked={field.required} onChange={onToggle} className="w-4 h-4 accent-blue-600 cursor-pointer flex-shrink-0" />
      <div className="flex-1 min-w-0">
        <span className={`text-sm ${field.required ? "font-medium text-gray-800" : "text-gray-500"}`}>{field.label}</span>
        <p className="text-xs text-gray-400 mt-0.5">{field.description}</p>
      </div>
      <code className="text-xs text-gray-300 font-mono flex-shrink-0">{field.key}</code>
    </div>
  );
}
