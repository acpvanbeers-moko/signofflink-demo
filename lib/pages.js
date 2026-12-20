import { escapeHtml, escapeAttr } from "./escape.js";
import { templateList } from "./templates.js";

const CHANNEL_LABEL = {
  email: "Email",
  paid_ad: "Paid Ad",
  sms: "SMS",
};

const STATUS_LABEL = {
  pending: "Pending",
  approved: "Approved",
  changes_requested: "Changes requested",
  auto_proceeded: "Auto-proceeded",
  expired: "Deadline passed",
};

const EVENT_LABEL = {
  created: "Created",
  link_sent: "Link sent",
  opened: "Opened by client",
  reminder_24h: "24h reminder sent",
  reminder_2h: "2h reminder sent",
  approved: "Approved",
  changes_requested: "Changes requested",
  auto_proceeded: "Deadline passed — auto-proceeded",
  deadline_passed: "Deadline passed",
};

export function channelLabel(channel) {
  return CHANNEL_LABEL[channel] || channel;
}

export function statusLabel(status) {
  return STATUS_LABEL[status] || status;
}

export function eventLabel(type) {
  return EVENT_LABEL[type] || type;
}

function statusClass(status) {
  switch (status) {
    case "pending":
      return "pill-pending";
    case "approved":
      return "pill-approved";
    case "changes_requested":
      return "pill-changes";
    case "auto_proceeded":
      return "pill-auto";
    case "expired":
      return "pill-expired";
    default:
      return "pill-expired";
  }
}

function layout({ title, body, extraHead = "", scripts = true }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="Stop chasing client campaign sign-offs in Slack. Send one login-free link with a hard deadline, auto-reminders, and an immutable proof log." />
  <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Figtree:wght@450;550;650;750&family=Fraunces:opsz,wght@9..144,500;9..144,650&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="/css/app.css" />
  ${extraHead}
</head>
<body>
  ${body}
  ${scripts ? `<script src="/js/app.js"></script>` : ""}
</body>
</html>`;
}

function header() {
  return `<a class="skip" href="#main">Skip to content</a>
  <header class="site-header">
    <div class="wrap nav">
      <a class="brand" href="/"><span class="mark">S</span> SignOffLink</a>
      <nav class="nav-links">
        <a href="/#demo">Demo</a>
        <a href="/#waitlist">Waitlist</a>
      </nav>
    </div>
  </header>`;
}

function footer() {
  return `<footer class="site-footer">
    <div class="wrap">SignOffLink · $29/mo flat per agency · unlimited clients · demo data stays on this server</div>
  </footer>`;
}

function campaignCard(c) {
  return `<article class="card campaign-card">
    <div class="meta-row">
      <span class="pill ${statusClass(c.status)}">${escapeHtml(statusLabel(c.status))}</span>
      <span class="pill pill-channel">${escapeHtml(channelLabel(c.channel))}</span>
      ${c.locked ? `<span class="pill pill-channel">Sample</span>` : ""}
    </div>
    <h3>${escapeHtml(c.title)}</h3>
    <p class="muted">${escapeHtml(c.client_name)} · ${escapeHtml(c.client_email)}</p>
    <p class="muted">Deadline: <time data-iso="${escapeAttr(c.deadline_at)}">${escapeHtml(c.deadline_at)}</time></p>
    <div class="toolbar">
      <a class="btn btn-ghost" href="/campaigns/${escapeAttr(c.id)}">Proof log</a>
      <a class="btn btn-primary" href="/r/${escapeAttr(c.token)}">Open magic link</a>
    </div>
  </article>`;
}

function createForm() {
  const chips = templateList()
    .map(
      (t) =>
        `<button class="chip" type="button" data-template="${escapeAttr(t.id)}">${escapeHtml(t.label)}</button>`
    )
    .join("");
  return `<form class="card" id="create-form" method="post" action="/campaigns" enctype="multipart/form-data">
    <h3>Create approval request</h3>
    <p class="muted">Load a sample in one click, or upload your own preview. Submitting mints a live client magic link.</p>
    <input type="hidden" name="templateId" value="" />
    <div class="templates" style="margin:12px 0 16px">${chips}</div>
    <div class="form-grid two">
      <label>Campaign title
        <input type="text" name="title" required maxlength="140" placeholder="Black Friday Q4 Retention Email" />
      </label>
      <label>Channel
        <select name="channel" required>
          <option value="email">Email</option>
          <option value="paid_ad">Paid Ad</option>
          <option value="sms">SMS</option>
        </select>
      </label>
      <label>Client name
        <input type="text" name="clientName" required maxlength="120" placeholder="Harbor & Pine" />
      </label>
      <label>Client email
        <input type="email" name="clientEmail" required maxlength="180" placeholder="maya@harborandpine.com" />
      </label>
      <label>Deadline
        <input id="deadline" type="datetime-local" name="deadline" required />
      </label>
      <label>Preview upload
        <input type="file" name="previewFile" accept="image/*,.html,text/html,text/plain" />
        <span class="hint">Image, HTML, or text. Optional if you picked a sample template.</span>
      </label>
    </div>
    <label style="margin-top:12px">HTML or text preview
      <textarea name="previewText" maxlength="20000" placeholder="Paste email HTML or plain-text copy if you are not uploading a file."></textarea>
    </label>
    <label class="toggle" style="margin-top:12px">
      <input type="checkbox" name="autoProceed" value="1" checked />
      <span><strong>Auto-proceed policy:</strong> if no response by deadline, campaign proceeds as scheduled.</span>
    </label>
    <div class="cta-row">
      <button class="btn btn-seal" type="submit">Create magic link</button>
    </div>
  </form>`;
}

export function homePage({ campaigns, origin, waitlistCount, flash }) {
  const cards = campaigns.map((c) => campaignCard(c)).join("");
  return layout({
    title: "SignOffLink — Stop chasing campaign sign-offs",
    extraHead: `<script>window.SIGNOFF_TEMPLATES = ${JSON.stringify(templateList())};</script>`,
    body: `${header()}
    <main id="main">
      <section class="wrap hero">
        <div>
          <div class="eyebrow">Campaign approval for agencies</div>
          <h1>Stop chasing client campaign sign-offs in Slack.</h1>
          <p class="lede">Send one login-free link with a hard deadline, auto-reminders, and an immutable proof log. $29/mo flat per agency — unlimited clients.</p>
          <p class="price-line">Built for email/retention and paid-ad shops that ship work every week.</p>
          <div class="cta-row">
            <a class="btn btn-seal" href="/demo/live">Try Live Demo (5 sec)</a>
            <a class="btn btn-ghost" href="#waitlist">Join Early Access ($29/mo flat)</a>
          </div>
        </div>
        <aside class="phone-card" aria-hidden="true">
          <div class="phone-screen">
            <div class="phone-bar"><span>Client link</span><span>No login</span></div>
            <div class="phone-body">
              <div class="mini-preview"></div>
              <div class="stamp">Proof logged</div>
              <h3 style="margin:10px 0 6px">Black Friday Q4 Retention Email</h3>
              <p class="muted">Harbor &amp; Pine · deadline in 36h</p>
              <div class="cta-row">
                <span class="btn btn-approve">Approve Campaign</span>
              </div>
            </div>
          </div>
        </aside>
      </section>

      <section class="wrap section">
        <div class="grid-3 steps">
          <article class="card"><div class="step-num">1</div><h3>Send one link</h3><p class="muted">Upload the preview, set a hard deadline, and share a magic link. The client never creates an account.</p></article>
          <article class="card"><div class="step-num">2</div><h3>Remind, then decide</h3><p class="muted">Auto-reminders at 24h and 2h. Optional auto-proceed if the client stays silent past the deadline.</p></article>
          <article class="card"><div class="step-num">3</div><h3>Keep the receipt</h3><p class="muted">Every open, reminder, and decision is timestamped. Export CSV or print the proof log when someone says they never saw it.</p></article>
        </div>
      </section>

      <section class="wrap section" id="demo">
        <div class="dash-head">
          <div>
            <h2>Agency demo dashboard</h2>
            <p class="muted">Sample campaigns are pre-loaded. Create a new request to mint a real shareable link.</p>
          </div>
          <a class="btn btn-primary" href="/demo/live">Try Live Demo (5 sec)</a>
        </div>
        ${flash ? `<div class="flash ${flash.type === "error" ? "error" : ""}">${escapeHtml(flash.message)}</div>` : ""}
        <div class="grid-2">
          ${createForm()}
          <div>
            <h3 style="margin-top:0">Campaigns</h3>
            <div class="campaign-grid" style="grid-template-columns:1fr">${cards}</div>
          </div>
        </div>
      </section>

      <section class="wrap section" id="waitlist">
        <div class="grid-2">
          <div>
            <h2>Join early access</h2>
            <p class="lede">$29/mo flat per agency. Unlimited clients. No per-seat tax.</p>
            <p class="muted">${waitlistCount} ${waitlistCount === 1 ? "agency is" : "agencies are"} already on the list.</p>
          </div>
          <form class="card" method="post" action="/waitlist">
            <label>Work email
              <input type="email" name="email" required maxlength="180" placeholder="you@agency.com" />
            </label>
            <label style="margin-top:12px">Agency type <span class="hint">optional</span>
              <select name="agencyType">
                <option value="">Select if you want</option>
                <option value="email_retention">Email / Retention</option>
                <option value="paid_ads">Paid Ads</option>
                <option value="creative_other">Creative / Other</option>
              </select>
            </label>
            <label class="toggle" style="margin-top:12px">
              <input type="checkbox" name="wouldPay" value="1" />
              <span>I'd pay $29/mo flat to replace Slack/email sign-offs</span>
            </label>
            <div class="cta-row">
              <button class="btn btn-seal" type="submit">Join Early Access ($29/mo flat)</button>
            </div>
          </form>
        </div>
      </section>
    </main>
    ${footer()}`,
  });
}

function previewBlock(campaign) {
  if (campaign.preview_type === "image" && campaign.preview_image) {
    return `<img src="${escapeAttr(campaign.preview_image)}" alt="Campaign preview" />`;
  }
  if (campaign.preview_html) {
    return `<iframe sandbox="allow-same-origin" title="Campaign preview" src="/preview/${escapeAttr(campaign.id)}"></iframe>`;
  }
  return `<div class="text-preview">${escapeHtml(campaign.preview_text || "No preview attached.")}</div>`;
}

export function magicPage({ campaign }) {
  const deadlineLabel = campaign.deadline_at;
  const pending = campaign.status === "pending";
  const policy = campaign.auto_proceed
    ? `<div class="banner">Approval deadline: <time data-iso="${escapeAttr(deadlineLabel)}">${escapeHtml(deadlineLabel)}</time>. Per your agency agreement, no response by the deadline authorizes scheduled send.</div>`
    : `<div class="banner">Approval deadline: <time data-iso="${escapeAttr(deadlineLabel)}">${escapeHtml(deadlineLabel)}</time>.</div>`;

  let statusBlock = "";
  if (campaign.status === "approved") {
    statusBlock = `<div class="confirm">Campaign approved. Your agency has the timestamped receipt.</div>`;
  } else if (campaign.status === "changes_requested") {
    statusBlock = `<div class="confirm changes">Changes requested. Note sent: ${escapeHtml(campaign.change_note || "")}</div>`;
  } else if (campaign.status === "auto_proceeded") {
    statusBlock = `<div class="confirm auto">Deadline passed — auto-proceeded. The campaign proceeds as scheduled.</div>`;
  } else if (campaign.status === "expired") {
    statusBlock = `<div class="confirm changes">Deadline passed with no decision. Auto-proceed was off, so the send stays blocked.</div>`;
  }

  const actions = pending
    ? `<div class="decision">
        <form method="post" action="/r/${escapeAttr(campaign.token)}/approve">
          <button class="btn btn-approve" type="submit" style="width:100%">Approve Campaign</button>
        </form>
        <button class="btn btn-ghost" type="button" data-open-changes style="width:100%">Request Changes</button>
        <form method="post" action="/r/${escapeAttr(campaign.token)}/changes" data-changes-box hidden>
          <label>What should change?
            <textarea name="note" required maxlength="2000" placeholder="Be specific so the agency can turn this around quickly."></textarea>
          </label>
          <button class="btn btn-danger" type="submit" style="width:100%;margin-top:10px">Submit change request</button>
        </form>
      </div>`
    : "";

  return layout({
    title: `${campaign.title} · Sign-off`,
    body: `<div class="magic">
      <div class="magic-shell">
        <div class="magic-top">
          <a class="brand" href="/"><span class="mark">S</span> SignOffLink</a>
          <div class="preview-toggle" role="group" aria-label="Preview size">
            <button type="button" class="active" data-preview="mobile">Mobile</button>
            <button type="button" data-preview="desktop">Desktop</button>
          </div>
        </div>
        <p class="muted" style="margin:0 0 8px">${escapeHtml(channelLabel(campaign.channel))} · ${escapeHtml(campaign.client_name)}</p>
        <h1 style="font-size:clamp(1.7rem,6vw,2.4rem);margin:0 0 10px">${escapeHtml(campaign.title)}</h1>
        <p>Time left: <span class="countdown" data-countdown="${escapeAttr(campaign.deadline_at)}">…</span></p>
        ${policy}
        <div class="device mobile" data-device>
          ${previewBlock(campaign)}
        </div>
        ${statusBlock}
        ${actions}
        <p class="hint" style="margin-top:18px">Demo: <a href="/campaigns/${escapeAttr(campaign.id)}">open the agency proof log</a> · <a href="/">back to dashboard</a></p>
      </div>
    </div>`,
  });
}

export function campaignPage({ campaign, events, origin, flash }) {
  const magic = `${origin}/r/${campaign.token}`;
  const items = events
    .map(
      (e) => `<li>
        <span class="dot"></span>
        <div>
          <strong>${escapeHtml(eventLabel(e.type))}</strong>
          <time data-iso="${escapeAttr(e.created_at)}">${escapeHtml(e.created_at)}</time>
          ${e.detail ? `<div class="muted">${escapeHtml(e.detail)}</div>` : ""}
        </div>
      </li>`
    )
    .join("");

  const simulate = campaign.locked
    ? `<p class="muted">This sample is locked so the showcase stays intact. Create a request or use Try Live Demo to run the full lifecycle.</p>`
    : `<div class="toolbar no-print">
        <form method="post" action="/campaigns/${escapeAttr(campaign.id)}/simulate/reminder-24h"><button class="btn btn-ghost" type="submit">Simulate 24h reminder</button></form>
        <form method="post" action="/campaigns/${escapeAttr(campaign.id)}/simulate/reminder-2h"><button class="btn btn-ghost" type="submit">Simulate 2h reminder</button></form>
        <form method="post" action="/campaigns/${escapeAttr(campaign.id)}/simulate/expire"><button class="btn btn-ghost" type="submit">Simulate deadline expiry</button></form>
      </div>`;

  return layout({
    title: `${campaign.title} · Proof log`,
    body: `${header()}
    <main id="main" class="wrap section">
      ${flash ? `<div class="flash ${flash.type === "error" ? "error" : ""}">${escapeHtml(flash.message)}</div>` : ""}
      <div class="meta-row">
        <span class="pill ${statusClass(campaign.status)}">${escapeHtml(statusLabel(campaign.status))}</span>
        <span class="pill pill-channel">${escapeHtml(channelLabel(campaign.channel))}</span>
      </div>
      <h1 style="font-size:clamp(1.8rem,5vw,2.8rem)">${escapeHtml(campaign.title)}</h1>
      <p class="muted">${escapeHtml(campaign.client_name)} · ${escapeHtml(campaign.client_email)}</p>
      <p>Deadline: <time data-iso="${escapeAttr(campaign.deadline_at)}">${escapeHtml(campaign.deadline_at)}</time>
        · Auto-proceed: ${campaign.auto_proceed ? "on" : "off"}</p>
      <div class="card" style="margin:16px 0">
        <strong>Client magic link</strong>
        <p class="hint" style="word-break:break-all">${escapeHtml(magic)}</p>
        <div class="toolbar">
          <button class="btn btn-primary" type="button" data-copy="${escapeAttr(magic)}">Copy magic link</button>
          <a class="btn btn-ghost" href="/r/${escapeAttr(campaign.token)}">Open as client</a>
        </div>
      </div>
      <div class="toolbar no-print">
        <a class="btn btn-seal" href="/api/campaigns/${escapeAttr(campaign.id)}/export.csv">Export Proof Log (CSV)</a>
        <a class="btn btn-ghost" href="/campaigns/${escapeAttr(campaign.id)}/print">Print / Save PDF</a>
      </div>
      ${simulate}
      <section class="card">
        <h2 style="margin-top:0">Immutable proof log</h2>
        <p class="muted">Append-only timestamps. Events are never edited or deleted.</p>
        <ol class="proof">${items}</ol>
      </section>
    </main>
    ${footer()}`,
  });
}

export function printPage({ campaign, events, origin }) {
  const rows = events
    .map(
      (e) => `<tr>
        <td>${escapeHtml(e.created_at)}</td>
        <td>${escapeHtml(eventLabel(e.type))}</td>
        <td>${escapeHtml(e.detail || "")}</td>
      </tr>`
    )
    .join("");
  return layout({
    title: `Proof log · ${campaign.title}`,
    scripts: false,
    extraHead: `<style>
      table { width:100%; border-collapse:collapse; margin-top:18px; }
      th, td { border-bottom:1px solid #ddd; text-align:left; padding:8px; font-size:13px; vertical-align:top; }
    </style>`,
    body: `<main class="print-page">
      <p class="no-print"><button class="btn btn-primary" onclick="window.print()">Print / Save PDF</button> · <a href="/campaigns/${escapeAttr(campaign.id)}">Back to log</a></p>
      <p>SignOffLink proof log</p>
      <h1>${escapeHtml(campaign.title)}</h1>
      <p>${escapeHtml(campaign.client_name)} · ${escapeHtml(campaign.client_email)} · ${escapeHtml(channelLabel(campaign.channel))}</p>
      <p>Status: ${escapeHtml(statusLabel(campaign.status))}<br/>
         Deadline: ${escapeHtml(campaign.deadline_at)}<br/>
         Auto-proceed: ${campaign.auto_proceed ? "on" : "off"}<br/>
         Magic link: ${escapeHtml(`${origin}/r/${campaign.token}`)}</p>
      <table>
        <thead><tr><th>Timestamp (UTC)</th><th>Event</th><th>Detail</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
      <p>This log is append-only. Printed ${escapeHtml(new Date().toISOString())}.</p>
    </main>`,
  });
}

export function previewDocument(campaign) {
  if (campaign.preview_html) return campaign.preview_html;
  return `<!DOCTYPE html><html><body style="font-family:sans-serif;padding:24px;white-space:pre-wrap">${escapeHtml(campaign.preview_text || "")}</body></html>`;
}

export function waitlistThanksPage() {
  return layout({
    title: "You're on the list · SignOffLink",
    body: `${header()}
    <main id="main" class="wrap section">
      <div class="card">
        <h1>You're on the early-access list.</h1>
        <p class="lede">We'll write when SignOffLink opens. Meanwhile, poke holes in the live demo.</p>
        <div class="cta-row">
          <a class="btn btn-seal" href="/demo/live">Try Live Demo (5 sec)</a>
          <a class="btn btn-ghost" href="/">Back home</a>
        </div>
      </div>
    </main>
    ${footer()}`,
  });
}
