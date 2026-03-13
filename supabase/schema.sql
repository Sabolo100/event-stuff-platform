-- Event Stuff Platform — Supabase Schema
-- Run this in the Supabase SQL editor to set up all tables.

-- ─────────────────────────────────────────────────────────────────
-- 1. INTAKE SESSIONS  (EventBrief)
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS intake_sessions (
  id              UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  session_token   TEXT        UNIQUE NOT NULL,
  client_name     TEXT,
  client_email    TEXT,
  client_phone    TEXT,
  client_company  TEXT,
  status          TEXT        NOT NULL DEFAULT 'active'
                              CHECK (status IN ('active', 'completed', 'abandoned')),
  messages        JSONB       NOT NULL DEFAULT '[]',
  brief           JSONB,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at    TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_intake_sessions_token   ON intake_sessions (session_token);
CREATE INDEX IF NOT EXISTS idx_intake_sessions_status  ON intake_sessions (status);
CREATE INDEX IF NOT EXISTS idx_intake_sessions_email   ON intake_sessions (client_email);

-- ─────────────────────────────────────────────────────────────────
-- 2. LEADS  (DeadlineRadar)
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS leads (
  id                    UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  client_name           TEXT        NOT NULL,
  client_email          TEXT,
  client_phone          TEXT,
  client_company        TEXT,
  event_name            TEXT,
  event_date            DATE,
  venue                 TEXT,
  status                TEXT        NOT NULL DEFAULT 'inquiry'
                                    CHECK (status IN ('inquiry', 'quoted', 'followup_needed', 'confirmed', 'lost')),
  priority_score        INTEGER     NOT NULL DEFAULT 0 CHECK (priority_score BETWEEN 0 AND 100),
  intake_session_id     UUID        REFERENCES intake_sessions (id) ON DELETE SET NULL,
  brief                 JSONB,
  notes                 TEXT,
  last_contact_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_leads_status      ON leads (status);
CREATE INDEX IF NOT EXISTS idx_leads_event_date  ON leads (event_date);
CREATE INDEX IF NOT EXISTS idx_leads_priority    ON leads (priority_score DESC);
CREATE INDEX IF NOT EXISTS idx_leads_email       ON leads (client_email);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE TRIGGER leads_updated_at
  BEFORE UPDATE ON leads
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─────────────────────────────────────────────────────────────────
-- 3. QUOTES  (QuoteForge)
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS quotes (
  id                    UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  lead_id               UUID        REFERENCES leads (id) ON DELETE SET NULL,
  intake_session_id     UUID        REFERENCES intake_sessions (id) ON DELETE SET NULL,
  status                TEXT        NOT NULL DEFAULT 'draft'
                                    CHECK (status IN ('draft', 'sent', 'accepted', 'rejected')),
  tiers                 JSONB,
  selected_tier         TEXT        CHECK (selected_tier IN ('basic', 'middle', 'premium')),
  pdf_url               TEXT,
  valid_until           DATE,
  brief                 JSONB,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_quotes_lead_id   ON quotes (lead_id);
CREATE INDEX IF NOT EXISTS idx_quotes_status    ON quotes (status);

CREATE OR REPLACE TRIGGER quotes_updated_at
  BEFORE UPDATE ON quotes
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ─────────────────────────────────────────────────────────────────
-- 4. FOLLOW-UP LOGS  (DeadlineRadar)
-- ─────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS follow_up_logs (
  id              UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  lead_id         UUID        NOT NULL REFERENCES leads (id) ON DELETE CASCADE,
  subject         TEXT        NOT NULL,
  body            TEXT        NOT NULL,
  sent_at         TIMESTAMPTZ,
  scheduled_at    TIMESTAMPTZ,
  status          TEXT        NOT NULL DEFAULT 'pending'
                              CHECK (status IN ('pending', 'sent', 'failed'))
);

CREATE INDEX IF NOT EXISTS idx_followup_lead_id  ON follow_up_logs (lead_id);
CREATE INDEX IF NOT EXISTS idx_followup_status   ON follow_up_logs (status);

-- ─────────────────────────────────────────────────────────────────
-- 5. ROW LEVEL SECURITY
-- All admin operations happen via the service role key (bypasses RLS).
-- Public intake sessions are accessed via session_token only.
-- ─────────────────────────────────────────────────────────────────
ALTER TABLE intake_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads            ENABLE ROW LEVEL SECURITY;
ALTER TABLE quotes           ENABLE ROW LEVEL SECURITY;
ALTER TABLE follow_up_logs   ENABLE ROW LEVEL SECURITY;

-- Allow anon read on intake_sessions only via exact token match
CREATE POLICY "intake_sessions_token_access" ON intake_sessions
  FOR ALL TO anon
  USING (session_token = current_setting('request.jwt.claims', true)::jsonb->>'session_token');

-- All other tables: service role only (no public access)
-- (No policies needed — service role bypasses RLS by default)

-- ─────────────────────────────────────────────────────────────────
-- 6. EMAIL INTAKE CHANNEL
-- ─────────────────────────────────────────────────────────────────

-- Leads tábla bővítése email intake mezőkkel
ALTER TABLE leads ADD COLUMN IF NOT EXISTS gmail_thread_id TEXT;
ALTER TABLE leads ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'web';
CREATE INDEX IF NOT EXISTS idx_leads_gmail_thread ON leads(gmail_thread_id);

-- Feldolgozott emailek táblája
CREATE TABLE IF NOT EXISTS email_messages (
  id                UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  gmail_message_id  TEXT        UNIQUE NOT NULL,
  gmail_thread_id   TEXT        NOT NULL,
  lead_id           UUID        REFERENCES leads(id) ON DELETE SET NULL,
  direction         TEXT        NOT NULL CHECK (direction IN ('inbound', 'outbound')),
  from_email        TEXT,
  from_name         TEXT,
  subject           TEXT,
  body_text         TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_email_messages_thread ON email_messages(gmail_thread_id);
CREATE INDEX IF NOT EXISTS idx_email_messages_lead   ON email_messages(lead_id);

ALTER TABLE email_messages ENABLE ROW LEVEL SECURITY;
-- email_messages: service role only (no public access)

-- App config tábla (szerkeszthető admin beállítások)
CREATE TABLE IF NOT EXISTS app_config (
  key         TEXT        PRIMARY KEY,
  value       JSONB       NOT NULL,
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE app_config ENABLE ROW LEVEL SECURITY;
-- app_config: service role only
