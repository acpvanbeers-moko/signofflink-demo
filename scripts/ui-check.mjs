import { chromium } from "playwright";
import fs from "node:fs";

const BASE = process.env.BASE_URL || "http://127.0.0.1:3000";
const OUT = process.env.SHOT_DIR || "/tmp/signoff-shots";
fs.mkdirSync(OUT, { recursive: true });

function assert(cond, message) {
  if (!cond) throw new Error(message);
}

async function noHorizontalOverflow(page, label) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return {
      scrollWidth: doc.scrollWidth,
      clientWidth: doc.clientWidth,
    };
  });
  assert(
    overflow.scrollWidth <= overflow.clientWidth + 1,
    `${label} overflows horizontally: ${overflow.scrollWidth} > ${overflow.clientWidth}`
  );
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME_PATH || undefined,
  });

  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mobile.goto(BASE, { waitUntil: "networkidle" });
  await mobile.screenshot({ path: `${OUT}/ui-home-mobile.png`, fullPage: false });
  await noHorizontalOverflow(mobile, "mobile home");
  await mobile.locator("#demo").scrollIntoViewIfNeeded();
  await mobile.screenshot({ path: `${OUT}/ui-dashboard-mobile.png` });
  await mobile.locator("#waitlist").scrollIntoViewIfNeeded();
  await mobile.screenshot({ path: `${OUT}/ui-waitlist-mobile.png` });
  await mobile.evaluate(() => window.scrollTo(0, 0));
  assert(await mobile.getByRole("link", { name: "Try Live Demo (5 sec)" }).first().isVisible(), "demo CTA missing");
  assert(await mobile.getByRole("link", { name: "Join Early Access ($29/mo flat)" }).first().isVisible(), "waitlist CTA missing");

  await mobile.getByRole("link", { name: "Try Live Demo (5 sec)" }).first().click();
  await mobile.waitForURL(/\/r\//);
  await mobile.screenshot({ path: `${OUT}/ui-magic-mobile.png`, fullPage: true });
  await noHorizontalOverflow(mobile, "mobile magic");
  assert(await mobile.getByText("Black Friday Q4 Retention Email").isVisible(), "live demo title missing");
  assert(await mobile.getByText("Per your agency agreement, no response by the deadline authorizes scheduled send.").isVisible(), "policy missing");
  await mobile.getByRole("button", { name: "Desktop" }).click();
  await mobile.getByRole("button", { name: "Approve Campaign" }).click();
  await mobile.waitForSelector(".confirm");
  assert(await mobile.getByText("Campaign approved.").isVisible(), "approve confirmation missing");
  await mobile.screenshot({ path: `${OUT}/ui-approved-mobile.png`, fullPage: true });

  await mobile.getByRole("link", { name: "open the agency proof log" }).click();
  await mobile.waitForURL(/\/campaigns\//);
  await mobile.screenshot({ path: `${OUT}/ui-proof-mobile.png`, fullPage: true });
  await noHorizontalOverflow(mobile, "mobile proof");
  assert(await mobile.getByText("Opened by client").first().isVisible(), "open event missing from log");
  assert(await mobile.getByText("Approved").first().isVisible(), "approved event missing from log");

  const csvHref = await mobile.getByRole("link", { name: "Export Proof Log (CSV)" }).getAttribute("href");
  const csv = await mobile.request.get(`${BASE}${csvHref}`);
  assert(csv.ok(), "csv download failed");
  const csvText = await csv.text();
  assert(csvText.includes("opened") && csvText.includes("approved"), "csv missing lifecycle events");

  await mobile.goto(`${BASE}/#demo`, { waitUntil: "networkidle" });
  await mobile.getByRole("button", { name: "Mira Skincare — win-back SMS" }).click();
  await mobile.locator("#create-form button[type=submit]").click();
  await mobile.waitForURL(/\/campaigns\//);
  assert(await mobile.getByText("Magic link is live.").isVisible(), "create confirmation missing");
  await mobile.getByRole("link", { name: "Open as client" }).click();
  await mobile.waitForURL(/\/r\//);
  await mobile.getByRole("button", { name: "Request Changes" }).click();
  await mobile.locator("textarea[name=note]").fill("Please shorten the SMS and drop the travel tin.");
  await mobile.getByRole("button", { name: "Submit change request" }).click();
  await mobile.waitForSelector(".confirm.changes");
  await mobile.getByRole("link", { name: "open the agency proof log" }).click();
  await mobile.getByRole("button", { name: "Simulate 24h reminder" }).click();
  await mobile.waitForLoadState("networkidle");
  assert(await mobile.getByText("24h reminder sent").first().isVisible(), "simulated reminder missing");
  await mobile.screenshot({ path: `${OUT}/ui-changes-proof-mobile.png`, fullPage: true });

  await mobile.goto(`${BASE}/#waitlist`, { waitUntil: "networkidle" });
  const email = `mobile.founder.${Date.now()}@example.com`;
  await mobile.locator('#waitlist input[name="email"]').fill(email);
  await mobile.locator('#waitlist select[name="agencyType"]').selectOption("email_retention");
  await mobile.locator('#waitlist input[name="wouldPay"]').check();
  await mobile.locator('#waitlist button[type="submit"]').click();
  await mobile.waitForURL(/\/waitlist\/thanks/);
  assert(await mobile.getByText("You're on the early-access list.").isVisible(), "waitlist thanks missing");
  await mobile.screenshot({ path: `${OUT}/ui-waitlist-thanks-mobile.png` });

  const desktop = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await desktop.goto(BASE, { waitUntil: "networkidle" });
  await desktop.screenshot({ path: `${OUT}/ui-home-desktop.png` });
  await noHorizontalOverflow(desktop, "desktop home");
  await desktop.goto(`${BASE}/r/sample-vela-approved`, { waitUntil: "networkidle" });
  await desktop.screenshot({ path: `${OUT}/ui-sample-approved-desktop.png`, fullPage: true });
  await noHorizontalOverflow(desktop, "desktop magic");

  await browser.close();
  console.log("ui-check ok");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
