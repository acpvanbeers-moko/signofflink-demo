import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import multer from "multer";
import {
  DATA_DIR,
  UPLOAD_DIR,
  addEvent,
  createCampaign,
  getCampaignById,
  getCampaignByToken,
  hasEvent,
  hoursFromNow,
  listCampaigns,
  listEvents,
  reconcileCampaign,
  updateCampaign,
} from "./lib/db.js";
import {
  addWaitlistSignup,
  initWaitlistStore,
  waitlistCount,
  waitlistStorage,
} from "./lib/waitlist.js";
import {
  campaignPage,
  homePage,
  magicPage,
  previewDocument,
  printPage,
  waitlistThanksPage,
} from "./lib/pages.js";
import { SAMPLE_TEMPLATES } from "./lib/templates.js";

const PORT = Number(process.env.PORT || 3000);
const HOST = "0.0.0.0";
const ROOT = path.dirname(fileURLToPath(import.meta.url));

const app = express();
app.disable("x-powered-by");
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(ROOT, "public")));
app.use("/uploads", express.static(UPLOAD_DIR));

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname || "").toLowerCase().slice(0, 8);
      cb(null, `${Date.now()}-${Math.random().toString(16).slice(2)}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
});

function originOf(req) {
  const proto = req.headers["x-forwarded-proto"] || req.protocol || "http";
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  return `${proto}://${host}`;
}

function wantsJson(req) {
  return (
    req.headers.accept?.includes("application/json") ||
    req.headers["content-type"]?.includes("application/json") ||
    req.path.startsWith("/api/")
  );
}

function publicCampaign(campaign) {
  return {
    id: campaign.id,
    token: campaign.token,
    title: campaign.title,
    clientName: campaign.client_name,
    clientEmail: campaign.client_email,
    channel: campaign.channel,
    previewType: campaign.preview_type,
    deadlineAt: campaign.deadline_at,
    autoProceed: Boolean(campaign.auto_proceed),
    status: campaign.status,
    changeNote: campaign.change_note,
    createdAt: campaign.created_at,
    locked: Boolean(campaign.locked),
    magicPath: `/r/${campaign.token}`,
  };
}

function loadCampaignById(id) {
  const campaign = getCampaignById(id);
  return campaign ? reconcileCampaign(campaign) : null;
}

function loadCampaignByToken(token) {
  const campaign = getCampaignByToken(token);
  return campaign ? reconcileCampaign(campaign) : null;
}

function csvEscape(value) {
  const text = String(value ?? "");
  if (/[",\n]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

function parseDeadline(value) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
}

function readCreatePayload(req) {
  const body = req.body || {};
  const template = SAMPLE_TEMPLATES[body.templateId] || null;
  const title = String(body.title || template?.title || "").trim();
  const clientName = String(body.clientName || template?.clientName || "").trim();
  const clientEmail = String(body.clientEmail || template?.clientEmail || "").trim();
  const channel = String(body.channel || template?.channel || "email").trim();
  const deadlineAt = parseDeadline(body.deadline) || hoursFromNow(48);
  const autoProceed = body.autoProceed === true || body.autoProceed === "1" || body.autoProceed === "on";
  const previewText = String(body.previewText || "").trim();

  let previewType = "text";
  let previewHtml = null;
  let previewImage = null;
  let storedText = previewText || null;

  if (req.file) {
    const mime = req.file.mimetype || "";
    const ext = path.extname(req.file.originalname || "").toLowerCase();
    if (mime.startsWith("image/")) {
      previewType = "image";
      previewImage = `/uploads/${req.file.filename}`;
    } else if (mime.includes("html") || ext === ".html" || ext === ".htm") {
      previewType = "html";
      previewHtml = fs.readFileSync(req.file.path, "utf8");
    } else {
      previewType = "text";
      storedText = fs.readFileSync(req.file.path, "utf8");
    }
  } else if (previewText.startsWith("<")) {
    previewType = "html";
    previewHtml = previewText;
  } else if (previewText) {
    previewType = "text";
  } else if (template) {
    previewType = "html";
    previewHtml = template.html;
  }

  return {
    title,
    clientName,
    clientEmail,
    channel,
    deadlineAt,
    autoProceed,
    previewType,
    previewHtml,
    previewText: storedText,
    previewImage,
  };
}

function validateCreate(payload) {
  if (!payload.title) return "Campaign title is required.";
  if (!payload.clientName) return "Client name is required.";
  if (!isEmail(payload.clientEmail)) return "A valid client email is required.";
  if (!["email", "paid_ad", "sms"].includes(payload.channel)) return "Choose Email, Paid Ad, or SMS.";
  if (!payload.previewHtml && !payload.previewText && !payload.previewImage) {
    return "Add a preview: pick a sample template, upload a file, or paste HTML/text.";
  }
  return null;
}

function mintCampaign(payload) {
  const campaign = createCampaign({
    title: payload.title,
    clientName: payload.clientName,
    clientEmail: payload.clientEmail,
    channel: payload.channel,
    previewType: payload.previewType,
    previewHtml: payload.previewHtml,
    previewText: payload.previewText,
    previewImage: payload.previewImage,
    deadlineAt: payload.deadlineAt,
    autoProceed: payload.autoProceed,
  });
  addEvent(campaign.id, "created", "Approval request created");
  addEvent(campaign.id, "link_sent", `Magic link sent to ${campaign.client_email}`);
  return campaign;
}

function recordOpen(campaign) {
  if (campaign.locked) return;
  if (hasEvent(campaign.id, "opened")) return;
  addEvent(campaign.id, "opened", "Opened by client");
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "signofflink", waitlistStorage: waitlistStorage() });
});

app.get("/health", (_req, res) => {
  res.status(200).send("ok");
});

app.get("/api/waitlist/count", async (_req, res, next) => {
  try {
    res.json({ count: await waitlistCount() });
  } catch (err) {
    next(err);
  }
});

app.get("/api/templates", (_req, res) => {
  res.json({
    templates: Object.values(SAMPLE_TEMPLATES).map((t) => ({
      id: t.id,
      label: t.label,
      channel: t.channel,
      title: t.title,
      clientName: t.clientName,
      clientEmail: t.clientEmail,
    })),
  });
});

app.get("/api/campaigns", (_req, res) => {
  const campaigns = listCampaigns().map((c) => publicCampaign(reconcileCampaign(c)));
  res.json({ campaigns });
});

app.get("/api/campaigns/:id", (req, res) => {
  const campaign = loadCampaignById(req.params.id);
  if (!campaign) return res.status(404).json({ error: "Campaign not found" });
  res.json({ campaign: publicCampaign(campaign), events: listEvents(campaign.id) });
});

app.get("/api/campaigns/:id/export.csv", (req, res) => {
  const campaign = loadCampaignById(req.params.id);
  if (!campaign) return res.status(404).send("Campaign not found");
  const events = listEvents(campaign.id);
  const lines = [
    ["timestamp_utc", "event", "detail", "campaign", "client", "status"].join(","),
    ...events.map((e) =>
      [
        csvEscape(e.created_at),
        csvEscape(e.type),
        csvEscape(e.detail || ""),
        csvEscape(campaign.title),
        csvEscape(campaign.client_name),
        csvEscape(campaign.status),
      ].join(",")
    ),
  ];
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="signofflink-${campaign.id}-proof.csv"`
  );
  res.send(lines.join("\n"));
});

app.get("/api/r/:token", (req, res) => {
  const campaign = loadCampaignByToken(req.params.token);
  if (!campaign) return res.status(404).json({ error: "Link not found" });
  res.json({ campaign: publicCampaign(campaign), events: listEvents(campaign.id) });
});

function handleCreate(req, res) {
  const payload = readCreatePayload(req);
  const error = validateCreate(payload);
  if (error) {
    if (wantsJson(req)) return res.status(400).json({ error });
    return res.redirect(`/?error=${encodeURIComponent(error)}#demo`);
  }
  const campaign = mintCampaign(payload);
  if (wantsJson(req)) {
    return res.status(201).json({
      campaign: publicCampaign(campaign),
      magicUrl: `${originOf(req)}/r/${campaign.token}`,
    });
  }
  return res.redirect(`/campaigns/${campaign.id}?created=1`);
}

app.post("/campaigns", upload.single("previewFile"), handleCreate);
app.post("/api/campaigns", upload.single("previewFile"), handleCreate);

app.post("/api/waitlist", async (req, res, next) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    const agencyType = String(req.body.agencyType || "").trim();
    const wouldPay = req.body.wouldPay === true || req.body.wouldPay === "1" || req.body.wouldPay === "on";
    if (!isEmail(email)) return res.status(400).json({ error: "A valid work email is required." });
    await addWaitlistSignup({ email, agencyType, wouldPay });
    res.status(201).json({ ok: true, count: await waitlistCount() });
  } catch (err) {
    next(err);
  }
});

app.post("/waitlist", async (req, res, next) => {
  try {
    const email = String(req.body.email || "")
      .trim()
      .toLowerCase();
    const agencyType = String(req.body.agencyType || "").trim();
    const wouldPay = req.body.wouldPay === "1" || req.body.wouldPay === "on";
    if (!isEmail(email)) {
      return res.redirect(`/?error=${encodeURIComponent("A valid work email is required.")}#waitlist`);
    }
    await addWaitlistSignup({ email, agencyType, wouldPay });
    res.redirect("/waitlist/thanks");
  } catch (err) {
    next(err);
  }
});

function decide(campaign, status, note) {
  if (campaign.locked) return { error: "This sample campaign is locked.", status: 409 };
  const current = reconcileCampaign(campaign);
  if (current.status !== "pending") {
    return { error: "This campaign already has a decision.", status: 409 };
  }
  if (status === "changes_requested" && !String(note || "").trim()) {
    return { error: "A comment is required to request changes.", status: 400 };
  }
  updateCampaign(current.id, {
    status,
    change_note: status === "changes_requested" ? String(note).trim() : null,
  });
  if (status === "approved") addEvent(current.id, "approved", "Approved by client");
  if (status === "changes_requested") {
    addEvent(current.id, "changes_requested", `Changes requested: ${String(note).trim()}`);
  }
  return { campaign: loadCampaignById(current.id) };
}

app.post("/r/:token/approve", (req, res) => {
  const campaign = loadCampaignByToken(req.params.token);
  if (!campaign) return res.status(404).send("Link not found");
  const result = decide(campaign, "approved");
  if (result.error && wantsJson(req)) return res.status(result.status).json({ error: result.error });
  res.redirect(`/r/${campaign.token}`);
});

app.post("/api/r/:token/approve", (req, res) => {
  const campaign = loadCampaignByToken(req.params.token);
  if (!campaign) return res.status(404).json({ error: "Link not found" });
  const result = decide(campaign, "approved");
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json({ campaign: publicCampaign(result.campaign), events: listEvents(result.campaign.id) });
});

app.post("/r/:token/changes", (req, res) => {
  const campaign = loadCampaignByToken(req.params.token);
  if (!campaign) return res.status(404).send("Link not found");
  const result = decide(campaign, "changes_requested", req.body.note);
  if (result.error) {
    return res.redirect(`/r/${campaign.token}?error=${encodeURIComponent(result.error)}`);
  }
  res.redirect(`/r/${campaign.token}`);
});

app.post("/api/r/:token/changes", (req, res) => {
  const campaign = loadCampaignByToken(req.params.token);
  if (!campaign) return res.status(404).json({ error: "Link not found" });
  const result = decide(campaign, "changes_requested", req.body.note);
  if (result.error) return res.status(result.status).json({ error: result.error });
  res.json({ campaign: publicCampaign(result.campaign), events: listEvents(result.campaign.id) });
});

function simulate(campaign, kind) {
  if (!campaign) return { error: "Campaign not found", status: 404 };
  if (campaign.locked) return { error: "This sample campaign is locked.", status: 409 };
  const current = reconcileCampaign(campaign);
  if (kind === "reminder-24h") {
    if (!hasEvent(current.id, "reminder_24h")) addEvent(current.id, "reminder_24h", "24h reminder sent");
    return { campaign: loadCampaignById(current.id) };
  }
  if (kind === "reminder-2h") {
    if (!hasEvent(current.id, "reminder_2h")) addEvent(current.id, "reminder_2h", "2h reminder sent");
    return { campaign: loadCampaignById(current.id) };
  }
  if (kind === "expire") {
    updateCampaign(current.id, { deadline_at: new Date(Date.now() - 60 * 1000).toISOString() });
    return { campaign: loadCampaignById(current.id) };
  }
  return { error: "Unknown simulation", status: 400 };
}

for (const kind of ["reminder-24h", "reminder-2h", "expire"]) {
  app.post(`/campaigns/:id/simulate/${kind}`, (req, res) => {
    const result = simulate(loadCampaignById(req.params.id), kind);
    if (result.error) return res.status(result.status).send(result.error);
    res.redirect(`/campaigns/${req.params.id}`);
  });
  app.post(`/api/campaigns/:id/simulate/${kind}`, (req, res) => {
    const result = simulate(loadCampaignById(req.params.id), kind);
    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json({
      campaign: publicCampaign(result.campaign),
      events: listEvents(result.campaign.id),
    });
  });
}

app.get("/preview/:id", (req, res) => {
  const campaign = loadCampaignById(req.params.id);
  if (!campaign) return res.status(404).send("Preview not found");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.send(previewDocument(campaign));
});

app.get("/demo/live", (req, res) => {
  const template = SAMPLE_TEMPLATES.harbor_bf_email;
  const campaign = mintCampaign({
    title: template.title,
    clientName: template.clientName,
    clientEmail: template.clientEmail,
    channel: template.channel,
    previewType: "html",
    previewHtml: template.html,
    previewText: null,
    previewImage: null,
    deadlineAt: hoursFromNow(36),
    autoProceed: true,
  });
  res.redirect(`/r/${campaign.token}`);
});

app.get("/r/:token", (req, res) => {
  const campaign = loadCampaignByToken(req.params.token);
  if (!campaign) return res.status(404).send("This magic link is invalid or expired.");
  recordOpen(campaign);
  res.send(magicPage({ campaign: loadCampaignByToken(req.params.token), origin: originOf(req) }));
});

app.get("/campaigns/:id/print", (req, res) => {
  const campaign = loadCampaignById(req.params.id);
  if (!campaign) return res.status(404).send("Campaign not found");
  res.send(printPage({ campaign, events: listEvents(campaign.id), origin: originOf(req) }));
});

app.get("/campaigns/:id", (req, res) => {
  const campaign = loadCampaignById(req.params.id);
  if (!campaign) return res.status(404).send("Campaign not found");
  const flash = req.query.created
    ? { message: "Magic link is live. Share it with the client — no login required." }
    : null;
  res.send(campaignPage({ campaign, events: listEvents(campaign.id), origin: originOf(req), flash }));
});

app.get("/waitlist/thanks", (_req, res) => {
  res.send(waitlistThanksPage());
});

app.get("/", async (req, res, next) => {
  try {
    const flash = req.query.error
      ? { type: "error", message: String(req.query.error) }
      : req.query.joined
        ? { message: "You're on the list." }
        : null;
    const campaigns = listCampaigns().map((c) => reconcileCampaign(c));
    res.send(
      homePage({
        campaigns,
        origin: originOf(req),
        waitlistCount: await waitlistCount(),
        flash,
      })
    );
  } catch (err) {
    next(err);
  }
});

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ error: "Something went wrong." });
});

fs.mkdirSync(DATA_DIR, { recursive: true });

async function start() {
  const storage = await initWaitlistStore();
  app.listen(PORT, HOST, () => {
    console.log(`SignOffLink running on http://${HOST}:${PORT} (waitlist: ${storage})`);
  });
}

start().catch((err) => {
  console.error("Failed to start SignOffLink", err);
  process.exit(1);
});
