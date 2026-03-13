import type { EventBrief } from "./intake";

export type LeadStatus =
  | "inquiry"
  | "quoted"
  | "followup_needed"
  | "confirmed"
  | "lost";

export interface Lead {
  id: string;
  client_name: string;
  client_email: string | null;
  client_phone: string | null;
  client_company: string | null;
  event_name: string | null;
  event_date: string | null; // ISO date
  venue: string | null;
  status: LeadStatus;
  priority_score: number; // 0–100
  intake_session_id: string | null;
  brief: EventBrief | null;
  notes: string | null;
  last_contact_at: string;
  created_at: string;
  updated_at: string;
  // Email intake fields
  gmail_thread_id: string | null;
  source: "web" | "email";
}

export interface EmailMessage {
  id: string;
  gmail_message_id: string;
  gmail_thread_id: string;
  lead_id: string | null;
  direction: "inbound" | "outbound";
  from_email: string | null;
  from_name: string | null;
  subject: string | null;
  body_text: string | null;
  created_at: string;
}

export interface FollowUpLog {
  id: string;
  lead_id: string;
  subject: string;
  body: string;
  sent_at: string | null;
  scheduled_at: string | null;
  status: "pending" | "sent" | "failed";
}

export interface FollowUpSuggestion {
  subject: string;
  body: string;
  reason: string; // why this follow-up is suggested
}
