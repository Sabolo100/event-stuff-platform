import type { EventBrief } from "./intake";

export type QuoteStatus = "draft" | "sent" | "accepted" | "rejected";
export type QuoteTier = "basic" | "middle" | "premium";

export interface QuoteLineItem {
  name: string;
  description: string;
  quantity: number;
  unitPrice: number; // HUF
  total: number;
}

export interface QuoteTierData {
  name: string; // e.g. "Alap csomag", "Középső csomag", "Prémium csomag"
  tagline: string; // short marketing line
  narrative: string; // paragraph describing what makes this tier
  items: QuoteLineItem[];
  deliveryFee: number;
  setupFee: number;
  subtotal: number;
  vat: number; // 27% in Hungary
  total: number;
  currency: "HUF";
}

export interface QuoteTiers {
  basic: QuoteTierData;
  middle: QuoteTierData;
  premium: QuoteTierData;
}

export interface Quote {
  id: string;
  lead_id: string | null;
  intake_session_id: string | null;
  status: QuoteStatus;
  tiers: QuoteTiers | null;
  selected_tier: QuoteTier | null;
  pdf_url: string | null;
  valid_until: string | null; // ISO date
  brief: EventBrief | null;
  created_at: string;
  updated_at: string;
}
