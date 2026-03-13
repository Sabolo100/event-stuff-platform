/**
 * Email intake configuration — universal fields, per-type field sets,
 * black belt AI prompt, and reply prompt override.
 * Stored in Supabase app_config table (key: "email_intake_v2").
 */

import { createServerClient } from "@/lib/supabase";
import type { EventBrief } from "@/types/intake";
import { DEFAULT_BLACK_BELT_PROMPT } from "@/lib/prompts";

export { DEFAULT_BLACK_BELT_PROMPT };

// ── Types ──────────────────────────────────────────────────────────────────

export interface FieldConfig {
  key: string;
  label: string;        // Hungarian label used in reply emails
  description: string;  // Admin UI description
  required: boolean;
}

export interface EventTypeConfig {
  id: string;           // slug: "protokoll", "csaladi_nap", "koncert", etc.
  label: string;        // Hungarian display name
  description: string;  // Admin UI description
  fields: FieldConfig[]; // Additional fields specific to this event type
}

export interface EmailIntakeConfig {
  universalFields: FieldConfig[];    // Always required, regardless of event type
  eventTypes: EventTypeConfig[];     // Per-type additional required fields
  blackBeltPrompt: string;           // The "black belt" contextual AI prompt
  replyPromptOverride: string | null;
}

// ── Defaults ───────────────────────────────────────────────────────────────

export const DEFAULT_UNIVERSAL_FIELDS: FieldConfig[] = [
  { key: "clientName",    label: "Az Ön neve",                    description: "Az ügyfél teljes neve",                         required: true  },
  { key: "clientEmail",   label: "Email-cím",                     description: "Kapcsolattartási email-cím",                    required: true  },
  { key: "clientPhone",   label: "Telefonszám",                   description: "Kapcsolattartási telefonszám",                  required: true  },
  { key: "eventName",     label: "A rendezvény neve / jellege",   description: "Pl. Budaházy-esküvő, Tavasz Céges Gála",       required: true  },
  { key: "eventType",     label: "Rendezvény típusa",             description: "Pl. esküvő, konferencia, céges rendezvény",    required: true  },
  { key: "eventDate",     label: "A rendezvény dátuma",           description: "Mikor lesz a rendezvény?",                     required: true  },
  { key: "guestCount",    label: "Várható vendégszám",            description: "Hány főre tervezik a rendezvényt?",            required: true  },
  { key: "venueName",     label: "Helyszín neve",                 description: "A rendezvény helyszínének neve",               required: true  },
  { key: "venueAddress",  label: "Helyszín pontos cím",           description: "Utca, házszám, város, irányítószám",           required: true  },
  { key: "equipment",     label: "Igényelt eszközök",             description: "Milyen bútor/eszköz kell, mennyi darab?",      required: true  },
  { key: "deliveryDate",  label: "Szállítás dátuma",              description: "Mikor kell leszállítani az eszközöket?",       required: false },
  { key: "setupRequired", label: "Felállítás / bontás szükséges?",description: "Kell-e helyszíni felállítás/bontás?",          required: false },
  { key: "budget",        label: "Tervezett keret",               description: "Hozzávetőleges büdzsé (opcionális)",           required: false },
];

export const DEFAULT_EVENT_TYPES: EventTypeConfig[] = [
  {
    id: "protokoll",
    label: "Protokoll / Céges gála",
    description: "Nagyvállalati rendezvények, díjátadók, fogadások",
    fields: [
      { key: "billingCompany",     label: "Számlázási cég neve",          description: "Kötelező, ha cégre számláznak",           required: true  },
      { key: "billingTaxNumber",   label: "Adószám",                      description: "Számlázáshoz szükséges",                  required: true  },
      { key: "venueFloor",         label: "Emelet (teherlift?)",           description: "Szállítási logisztikához kritikus",       required: true  },
      { key: "hasCargoLift",       label: "Van-e teherlift?",             description: "Szállítás szempontjából fontos",          required: true  },
      { key: "isOutdoor",          label: "Kültéri rendezvény?",          description: "Kültéri vagy beltéri?",                   required: false },
      { key: "specialRequirements",label: "VIP / protokoll igények",      description: "Ültetési rend, protokoll elvárások",      required: false },
    ],
  },
  {
    id: "csaladi_nap",
    label: "Családi nap",
    description: "Vállalati vagy nyilvános családi napok, piknikek",
    fields: [
      { key: "isOutdoor",          label: "Kültéri helyszín?",            description: "Általában kültéri, de fontos tisztázni",  required: true  },
      { key: "venueFloor",         label: "Emelet / megközelítés",        description: "Szállítási logisztikához",               required: false },
      { key: "hasCargoLift",       label: "Van-e teherlift?",             description: "Ha beltéri komponens is van",             required: false },
      { key: "specialRequirements",label: "Gyerekprogram / különleges igény", description: "Sátor, játékok, aktivitások leírása", required: false },
    ],
  },
  {
    id: "koncert",
    label: "Koncert / Fesztivál",
    description: "Zenei rendezvények, fesztiválok, szabadtéri events",
    fields: [
      { key: "isOutdoor",          label: "Kültéri helyszín?",            description: "Kritikus a sátor/időjárás tervezéshez",   required: true  },
      { key: "venueFloor",         label: "Emelet / megközelítés",        description: "Szállítási logisztikához",               required: true  },
      { key: "hasCargoLift",       label: "Van-e teherlift?",             description: "Nagy eszközök szállításához fontos",      required: true  },
      { key: "specialRequirements",label: "Backstage / VIP / bizt. kerítés", description: "Előadói területek, kerítési igények", required: false },
    ],
  },
  {
    id: "eskuvo",
    label: "Esküvő",
    description: "Polgári és egyházi esküvők, eljegyzések",
    fields: [
      { key: "isOutdoor",          label: "Szertartás kültéren?",         description: "Szertartás és/vagy fogadás helyszíne",    required: true  },
      { key: "venueFloor",         label: "Emelet / megközelítés",        description: "Szállítási logisztikához",               required: true  },
      { key: "hasCargoLift",       label: "Van-e teherlift?",             description: "Szállítás szempontjából fontos",          required: true  },
      { key: "specialRequirements",label: "Esküvői stílus / különleges igény", description: "Szín, stílus, egyedi kérések",     required: false },
    ],
  },
  {
    id: "konferencia",
    label: "Konferencia / Termékmutató",
    description: "Szakmai konferenciák, product launchok, workshopok",
    fields: [
      { key: "venueFloor",         label: "Emelet (teherlift?)",           description: "Szállítási logisztikához kritikus",      required: true  },
      { key: "hasCargoLift",       label: "Van-e teherlift?",             description: "Kiállítási eszközök szállításához",       required: true  },
      { key: "isOutdoor",          label: "Kültéri komponens?",           description: "Van-e kültéri rész is?",                 required: false },
      { key: "specialRequirements",label: "Előadói setup / szekciók",     description: "Párhuzamos szekciók, networking area",   required: false },
    ],
  },
  {
    id: "sport",
    label: "Sporteseemény",
    description: "Versenyrendezvények, sportnapok, csapatépítők",
    fields: [
      { key: "isOutdoor",          label: "Kültéri helyszín?",            description: "Kültéri vagy beltéri sportesemény",       required: true  },
      { key: "venueFloor",         label: "Megközelítés / szállítás",     description: "Logisztikai feltételek",                 required: false },
      { key: "hasCargoLift",       label: "Van-e teherlift?",             description: "Ha beltéri, fontos",                     required: false },
      { key: "specialRequirements",label: "VIP szekció / médiaállás",     description: "Nézőtér, VIP terület, média pozíciók",   required: false },
    ],
  },
  {
    id: "egyeb",
    label: "Egyéb rendezvény",
    description: "Nem kategorizálható rendezvények",
    fields: [
      { key: "venueFloor",         label: "Emelet (teherlift?)",           description: "Szállítási logisztikához",               required: false },
      { key: "hasCargoLift",       label: "Van-e teherlift?",             description: "Szállítás szempontjából fontos",          required: false },
      { key: "isOutdoor",          label: "Kültéri rendezvény?",          description: "Kültéri vagy beltéri?",                  required: false },
      { key: "specialRequirements",label: "Különleges igények",           description: "Bármilyen egyedi kérés",                 required: false },
    ],
  },
];

export const DEFAULT_CONFIG: EmailIntakeConfig = {
  universalFields: DEFAULT_UNIVERSAL_FIELDS,
  eventTypes: DEFAULT_EVENT_TYPES,
  blackBeltPrompt: DEFAULT_BLACK_BELT_PROMPT,
  replyPromptOverride: null,
};

const CONFIG_KEY = "email_intake_v2";

// ── Load from Supabase ─────────────────────────────────────────────────────

export async function loadEmailIntakeConfig(): Promise<EmailIntakeConfig> {
  try {
    const supabase = createServerClient();
    const { data } = await supabase
      .from("app_config")
      .select("value")
      .eq("key", CONFIG_KEY)
      .maybeSingle();

    if (data?.value) {
      const saved = data.value as Partial<EmailIntakeConfig>;
      // Merge with defaults so new fields added in code don't get lost
      return {
        universalFields: saved.universalFields ?? DEFAULT_UNIVERSAL_FIELDS,
        eventTypes: saved.eventTypes ?? DEFAULT_EVENT_TYPES,
        blackBeltPrompt: saved.blackBeltPrompt ?? DEFAULT_BLACK_BELT_PROMPT,
        replyPromptOverride: saved.replyPromptOverride ?? null,
      };
    }
  } catch {
    // DB not set up or error — fall back to defaults
  }
  return DEFAULT_CONFIG;
}

// ── Save to Supabase ───────────────────────────────────────────────────────

export async function saveEmailIntakeConfig(config: EmailIntakeConfig): Promise<void> {
  const supabase = createServerClient();
  await supabase.from("app_config").upsert(
    { key: CONFIG_KEY, value: config, updated_at: new Date().toISOString() },
    { onConflict: "key" }
  );
}

// ── Field resolution ───────────────────────────────────────────────────────

/**
 * Returns the combined field set for a given event type:
 * universal fields + event-type-specific fields.
 * If eventTypeId is unknown/null, returns only universal fields.
 */
export function getFieldsForEventType(
  config: EmailIntakeConfig,
  eventTypeId: string | null
): FieldConfig[] {
  const universal = config.universalFields;
  if (!eventTypeId) return universal;
  const typeConfig = config.eventTypes.find((t) => t.id === eventTypeId);
  if (!typeConfig) return universal;
  // Merge: universal first, then type-specific (skip duplicates by key)
  const keys = new Set(universal.map((f) => f.key));
  const extra = typeConfig.fields.filter((f) => !keys.has(f.key));
  return [...universal, ...extra];
}

// ── Missing field check ────────────────────────────────────────────────────

export function computeMissingFields(
  brief: Partial<EventBrief> | null,
  fields: FieldConfig[]
): FieldConfig[] {
  if (!brief) return fields.filter((f) => f.required);
  return fields.filter((f) => {
    if (!f.required) return false;
    const val = (brief as Record<string, unknown>)[f.key];
    if (val === null || val === undefined || val === "") return true;
    if (Array.isArray(val) && val.length === 0) return true;
    return false;
  });
}
