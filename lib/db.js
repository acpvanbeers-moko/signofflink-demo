import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Database from "better-sqlite3";
import { SAMPLE_TEMPLATES } from "./templates.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.join(__dirname, "..");
export const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, "data");
export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
export const DB_PATH = path.join(DATA_DIR, "signofflink.db");

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

export const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
  CREATE TABLE IF NOT EXISTS campaigns (
    id TEXT PRIMARY KEY,
    token TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    client_name TEXT NOT NULL,
    client_email TEXT NOT NULL,
    channel TEXT NOT NULL,
    preview_type TEXT NOT NULL,
    preview_html TEXT,
    preview_text TEXT,
    preview_image TEXT,
    deadline_at TEXT NOT NULL,
    auto_proceed INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    change_note TEXT,
    created_at TEXT NOT NULL,
    locked INTEGER NOT NULL DEFAULT 0,
    sample_key TEXT
  );

  CREATE TABLE IF NOT EXISTS events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    campaign_id TEXT NOT NULL,
    type TEXT NOT NULL,
    detail TEXT,
    created_at TEXT NOT NULL,
    FOREIGN KEY (campaign_id) REFERENCES campaigns(id)
  );

  CREATE TABLE IF NOT EXISTS waitlist (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    agency_type TEXT,
    would_pay INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_events_campaign ON events(campaign_id, id);
`);

const insertCampaign = db.prepare(`
  INSERT INTO campaigns (
    id, token, title, client_name, client_email, channel, preview_type,
    preview_html, preview_text, preview_image, deadline_at, auto_proceed,
    status, change_note, created_at, locked, sample_key
  ) VALUES (
    @id, @token, @title, @client_name, @client_email, @channel, @preview_type,
    @preview_html, @preview_text, @preview_image, @deadline_at, @auto_proceed,
    @status, @change_note, @created_at, @locked, @sample_key
  )
`);

const insertEvent = db.prepare(`
  INSERT INTO events (campaign_id, type, detail, created_at)
  VALUES (@campaign_id, @type, @detail, @created_at)
`);

export function nowIso() {
  return new Date().toISOString();
}

export function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
}

export function hoursAgo(hours) {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

export function makeId(prefix = "cmp") {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
}

export function makeToken() {
  return crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "").slice(0, 8);
}

export function getCampaignById(id) {
  return db.prepare("SELECT * FROM campaigns WHERE id = ?").get(id);
}

export function getCampaignByToken(token) {
  return db.prepare("SELECT * FROM campaigns WHERE token = ?").get(token);
}

export function listCampaigns() {
  return db
    .prepare(
      `SELECT * FROM campaigns
       ORDER BY locked DESC, created_at DESC`
    )
    .all();
}

export function listEvents(campaignId) {
  return db
    .prepare("SELECT * FROM events WHERE campaign_id = ? ORDER BY id ASC")
    .all(campaignId);
}

export function addEvent(campaignId, type, detail = null, createdAt = nowIso()) {
  insertEvent.run({
    campaign_id: campaignId,
    type,
    detail,
    created_at: createdAt,
  });
}

export function hasEvent(campaignId, type) {
  const row = db
    .prepare("SELECT id FROM events WHERE campaign_id = ? AND type = ? LIMIT 1")
    .get(campaignId, type);
  return Boolean(row);
}

export function createCampaign(input) {
  const campaign = {
    id: input.id || makeId(),
    token: input.token || makeToken(),
    title: input.title,
    client_name: input.clientName,
    client_email: input.clientEmail,
    channel: input.channel,
    preview_type: input.previewType,
    preview_html: input.previewHtml || null,
    preview_text: input.previewText || null,
    preview_image: input.previewImage || null,
    deadline_at: input.deadlineAt,
    auto_proceed: input.autoProceed ? 1 : 0,
    status: input.status || "pending",
    change_note: input.changeNote || null,
    created_at: input.createdAt || nowIso(),
    locked: input.locked ? 1 : 0,
    sample_key: input.sampleKey || null,
  };
  insertCampaign.run(campaign);
  return campaign;
}

export function updateCampaign(id, fields) {
  const allowed = ["status", "change_note", "deadline_at"];
  const sets = [];
  const values = [];
  for (const key of allowed) {
    if (Object.prototype.hasOwnProperty.call(fields, key)) {
      sets.push(`${key} = ?`);
      values.push(fields[key]);
    }
  }
  if (!sets.length) return getCampaignById(id);
  values.push(id);
  db.prepare(`UPDATE campaigns SET ${sets.join(", ")} WHERE id = ?`).run(...values);
  return getCampaignById(id);
}

export function reconcileCampaign(campaign) {
  if (!campaign || campaign.locked) return campaign;
  if (campaign.status !== "pending") return campaign;
  if (new Date(campaign.deadline_at).getTime() > Date.now()) return campaign;

  if (campaign.auto_proceed) {
    updateCampaign(campaign.id, { status: "auto_proceeded" });
    if (!hasEvent(campaign.id, "auto_proceeded")) {
      addEvent(
        campaign.id,
        "auto_proceeded",
        "Deadline passed — auto-proceeded. No client response; campaign proceeds as scheduled."
      );
    }
  } else {
    updateCampaign(campaign.id, { status: "expired" });
    if (!hasEvent(campaign.id, "deadline_passed")) {
      addEvent(
        campaign.id,
        "deadline_passed",
        "Deadline passed with no client response. Auto-proceed was off, so the send stays blocked."
      );
    }
  }
  return getCampaignById(campaign.id);
}

export function waitlistCount() {
  return db.prepare("SELECT COUNT(*) AS count FROM waitlist").get().count;
}

export function addWaitlistSignup({ email, agencyType, wouldPay }) {
  const existing = db.prepare("SELECT id FROM waitlist WHERE email = ?").get(email);
  if (existing) return { created: false };
  db.prepare(
    `INSERT INTO waitlist (email, agency_type, would_pay, created_at)
     VALUES (?, ?, ?, ?)`
  ).run(email, agencyType || null, wouldPay ? 1 : 0, nowIso());
  return { created: true };
}

function seedSample({
  sampleKey,
  token,
  template,
  status,
  autoProceed,
  deadlineAt,
  createdAt,
  events,
  changeNote = null,
}) {
  const existing = db.prepare("SELECT id FROM campaigns WHERE sample_key = ?").get(sampleKey);
  if (existing) return;
  const campaign = createCampaign({
    token,
    title: template.title,
    clientName: template.clientName,
    clientEmail: template.clientEmail,
    channel: template.channel,
    previewType: "html",
    previewHtml: template.html,
    deadlineAt,
    autoProceed,
    status,
    changeNote,
    createdAt,
    locked: true,
    sampleKey,
  });
  for (const event of events) {
    addEvent(campaign.id, event.type, event.detail, event.at);
  }
}

export function seedIfNeeded() {
  const harbor = SAMPLE_TEMPLATES.harbor_bf_email;
  const vela = SAMPLE_TEMPLATES.vela_paid_ad;
  const mira = SAMPLE_TEMPLATES.mira_sms;
  const fieldnote = SAMPLE_TEMPLATES.fieldnote_email;

  seedSample({
    sampleKey: "showcase_approved",
    token: "sample-vela-approved",
    template: vela,
    status: "approved",
    autoProceed: true,
    deadlineAt: hoursFromNow(30),
    createdAt: hoursAgo(26),
    events: [
      { type: "created", detail: "Approval request created", at: hoursAgo(26) },
      { type: "link_sent", detail: "Magic link sent to jordan@velaathletics.com", at: hoursAgo(26) },
      { type: "opened", detail: "Opened by client", at: hoursAgo(25.2) },
      { type: "approved", detail: "Approved by client", at: hoursAgo(24.8) },
    ],
  });

  seedSample({
    sampleKey: "showcase_pending",
    token: "sample-mira-pending",
    template: mira,
    status: "pending",
    autoProceed: true,
    deadlineAt: hoursFromNow(22),
    createdAt: hoursAgo(20),
    events: [
      { type: "created", detail: "Approval request created", at: hoursAgo(20) },
      { type: "link_sent", detail: "Magic link sent to lena@miraskincare.com", at: hoursAgo(20) },
      { type: "opened", detail: "Opened by client", at: hoursAgo(18.5) },
      { type: "reminder_24h", detail: "24h reminder sent", at: hoursAgo(2) },
    ],
  });

  seedSample({
    sampleKey: "showcase_auto",
    token: "sample-fieldnote-auto",
    template: fieldnote,
    status: "auto_proceeded",
    autoProceed: true,
    deadlineAt: hoursAgo(3),
    createdAt: hoursAgo(50),
    events: [
      { type: "created", detail: "Approval request created", at: hoursAgo(50) },
      { type: "link_sent", detail: "Magic link sent to sam@fieldnotecoffee.com", at: hoursAgo(50) },
      { type: "opened", detail: "Opened by client", at: hoursAgo(47) },
      { type: "reminder_24h", detail: "24h reminder sent", at: hoursAgo(27) },
      { type: "reminder_2h", detail: "2h reminder sent", at: hoursAgo(5) },
      {
        type: "auto_proceeded",
        detail: "Deadline passed — auto-proceeded. No client response; campaign proceeds as scheduled.",
        at: hoursAgo(3),
      },
    ],
  });

  seedSample({
    sampleKey: "showcase_harbor",
    token: "sample-harbor-preview",
    template: harbor,
    status: "pending",
    autoProceed: true,
    deadlineAt: hoursFromNow(36),
    createdAt: hoursAgo(1),
    events: [
      { type: "created", detail: "Approval request created", at: hoursAgo(1) },
      { type: "link_sent", detail: "Magic link sent to maya@harborandpine.com", at: hoursAgo(1) },
    ],
  });
}

seedIfNeeded();
