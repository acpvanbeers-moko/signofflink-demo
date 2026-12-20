const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

async function json(path, options) {
  const res = await fetch(`${BASE}${path}`, options);
  const text = await res.text();
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {
    body = text;
  }
  return { res, body, text };
}

async function main() {
  const health = await json("/api/health");
  assert(health.res.ok && health.body.ok, "health check failed");
  assert(
    health.body.waitlistStorage === "sqlite" || health.body.waitlistStorage === "postgres",
    "waitlistStorage missing from health"
  );
  assert(!JSON.stringify(health.body).includes("postgres://"), "health leaked a database URL");
  const plainHealth = await fetch(`${BASE}/health`);
  assert(plainHealth.ok && (await plainHealth.text()) === "ok", "/health should return ok");

  const home = await fetch(`${BASE}/`);
  const homeHtml = await home.text();
  assert(home.ok, "homepage failed");
  assert(homeHtml.includes("Stop chasing client campaign sign-offs in Slack."), "hero copy missing");
  assert(homeHtml.includes("Try Live Demo (5 sec)"), "live demo CTA missing");
  assert(homeHtml.includes("Join Early Access ($29/mo flat)"), "waitlist CTA missing");
  assert(homeHtml.includes("Create approval request"), "create form missing");

  const countBefore = await json("/api/waitlist/count");
  assert(typeof countBefore.body.count === "number", "waitlist count missing");
  assert(!JSON.stringify(countBefore.body).includes("@"), "waitlist count leaked an email");

  const email = `founder+${Date.now()}@example.com`;
  const signup = await json("/api/waitlist", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      email,
      agencyType: "email_retention",
      wouldPay: true,
    }),
  });
  assert(signup.res.status === 201, "waitlist signup failed");
  const countAfter = await json("/api/waitlist/count");
  assert(countAfter.body.count === countBefore.body.count + 1, "waitlist count did not increment");

  const created = await json("/api/campaigns", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      title: "E2E Retention Email",
      clientName: "Northbound Supply",
      clientEmail: "client@northbound.example",
      channel: "email",
      deadline: new Date(Date.now() + 36 * 3600000).toISOString(),
      autoProceed: true,
      templateId: "harbor_bf_email",
    }),
  });
  assert(created.res.status === 201, `create campaign failed: ${created.text}`);
  const token = created.body.campaign.token;
  const id = created.body.campaign.id;
  assert(token && id, "campaign ids missing");

  const magic = await fetch(`${BASE}/r/${token}`);
  const magicHtml = await magic.text();
  assert(magic.ok, "magic link failed");
  assert(magicHtml.includes("Approve Campaign"), "approve button missing");
  assert(magicHtml.includes("Request Changes"), "changes button missing");
  assert(
    magicHtml.includes("Per your agency agreement, no response by the deadline authorizes scheduled send."),
    "policy banner missing"
  );

  const afterOpen = await json(`/api/campaigns/${id}`);
  assert(
    afterOpen.body.events.some((e) => e.type === "opened"),
    "open event was not recorded"
  );

  const approve = await json(`/api/r/${token}/approve`, {
    method: "POST",
    headers: { Accept: "application/json" },
  });
  assert(approve.res.ok, `approve failed: ${approve.text}`);
  assert(approve.body.campaign.status === "approved", "status not approved");
  assert(
    approve.body.events.some((e) => e.type === "approved"),
    "approved event missing"
  );

  const csv = await fetch(`${BASE}/api/campaigns/${id}/export.csv`);
  const csvText = await csv.text();
  assert(csv.ok, "csv export failed");
  assert(csvText.includes("opened") && csvText.includes("approved"), "csv missing events");

  const created2 = await json("/api/campaigns", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      title: "E2E Changes Campaign",
      clientName: "Northbound Supply",
      clientEmail: "client@northbound.example",
      channel: "sms",
      deadline: new Date(Date.now() + 12 * 3600000).toISOString(),
      autoProceed: false,
      previewText: "Plain text SMS preview for e2e.",
    }),
  });
  const token2 = created2.body.campaign.token;
  const id2 = created2.body.campaign.id;
  const missingNote = await json(`/api/r/${token2}/changes`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ note: "" }),
  });
  assert(missingNote.res.status === 400, "empty change note should fail");
  const changes = await json(`/api/r/${token2}/changes`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ note: "Shorten the offer line." }),
  });
  assert(changes.body.campaign.status === "changes_requested", "changes status missing");

  const remind = await json(`/api/campaigns/${id2}/simulate/reminder-24h`, {
    method: "POST",
    headers: { Accept: "application/json" },
  });
  assert(remind.res.status === 409 || remind.body.events, "simulate after decision should be handled");

  const live = await fetch(`${BASE}/demo/live`, { redirect: "manual" });
  assert(live.status === 302, "live demo should redirect");
  const location = live.headers.get("location");
  assert(location?.startsWith("/r/"), "live demo did not mint a magic link");
  const liveToken = location.slice(3);
  const livePage = await fetch(`${BASE}/r/${liveToken}`);
  assert((await livePage.text()).includes("Black Friday Q4 Retention Email"), "live demo campaign missing");

  const expireCreate = await json("/api/campaigns", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      title: "E2E Auto Proceed",
      clientName: "Northbound Supply",
      clientEmail: "client@northbound.example",
      channel: "paid_ad",
      deadline: new Date(Date.now() + 6 * 3600000).toISOString(),
      autoProceed: true,
      templateId: "vela_paid_ad",
    }),
  });
  const expireId = expireCreate.body.campaign.id;
  await json(`/api/campaigns/${expireId}/simulate/reminder-24h`, { method: "POST" });
  await json(`/api/campaigns/${expireId}/simulate/reminder-2h`, { method: "POST" });
  const expired = await json(`/api/campaigns/${expireId}/simulate/expire`, { method: "POST" });
  assert(expired.body.campaign.status === "auto_proceeded", "auto-proceed did not fire");

  const samples = await json("/api/campaigns");
  const statuses = samples.body.campaigns.filter((c) => c.locked).map((c) => c.status);
  assert(statuses.includes("approved"), "approved sample missing");
  assert(statuses.includes("pending"), "pending sample missing");
  assert(statuses.includes("auto_proceeded"), "auto-proceeded sample missing");

  const printView = await fetch(`${BASE}/campaigns/${id}/print`);
  const printHtml = await printView.text();
  assert(printHtml.toLowerCase().includes("proof log"), "print view missing");

  console.log("e2e ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
