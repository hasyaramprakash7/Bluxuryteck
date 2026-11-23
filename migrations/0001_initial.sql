-- Leads captured from the website consultation form
CREATE TABLE leads (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  ref         TEXT    NOT NULL UNIQUE,              -- public reference, e.g. BLT-7K2M9Q
  name        TEXT    NOT NULL,
  email       TEXT    NOT NULL,
  phone       TEXT,
  company     TEXT,
  focus       TEXT,
  timeline    TEXT,
  budget      TEXT,
  notes       TEXT,
  status      TEXT    NOT NULL DEFAULT 'new'
              CHECK (status IN ('new','contacted','qualified','proposal','won','lost')),
  priority    TEXT    NOT NULL DEFAULT 'normal'
              CHECK (priority IN ('low','normal','high')),
  source      TEXT    NOT NULL DEFAULT 'website',
  ip          TEXT,
  country     TEXT,
  user_agent  TEXT,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_leads_created ON leads(created_at DESC);
CREATE INDEX idx_leads_status  ON leads(status);
CREATE INDEX idx_leads_email   ON leads(email);

-- Files uploaded with a lead; bytes live in R2 under r2_key
CREATE TABLE lead_attachments (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id      INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  r2_key       TEXT    NOT NULL UNIQUE,
  filename     TEXT    NOT NULL,
  content_type TEXT,
  size         INTEGER NOT NULL,
  created_at   TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_attachments_lead ON lead_attachments(lead_id);

-- Internal notes and the activity timeline for each lead
CREATE TABLE lead_events (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  lead_id     INTEGER NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  type        TEXT    NOT NULL CHECK (type IN ('created','note','status','priority')),
  body        TEXT,
  created_at  TEXT    NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX idx_events_lead ON lead_events(lead_id, created_at);
