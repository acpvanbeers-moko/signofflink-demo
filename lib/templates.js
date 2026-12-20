export const SAMPLE_TEMPLATES = {
  harbor_bf_email: {
    id: "harbor_bf_email",
    label: "Harbor & Pine — Black Friday email",
    channel: "email",
    title: "Black Friday Q4 Retention Email",
    clientName: "Harbor & Pine",
    clientEmail: "maya@harborandpine.com",
    previewType: "html",
    html: harborPineEmail(),
  },
  vela_paid_ad: {
    id: "vela_paid_ad",
    label: "Vela Athletics — paid social ad",
    channel: "paid_ad",
    title: "Holiday Gift Guide — Paid Social",
    clientName: "Vela Athletics",
    clientEmail: "jordan@velaathletics.com",
    previewType: "html",
    html: velaAd(),
  },
  mira_sms: {
    id: "mira_sms",
    label: "Mira Skincare — win-back SMS",
    channel: "sms",
    title: "December Win-back SMS",
    clientName: "Mira Skincare",
    clientEmail: "lena@miraskincare.com",
    previewType: "html",
    html: miraSms(),
  },
  fieldnote_email: {
    id: "fieldnote_email",
    label: "Fieldnote Coffee — last-call email",
    channel: "email",
    title: "Cyber Week Last Call Email",
    clientName: "Fieldnote Coffee",
    clientEmail: "sam@fieldnotecoffee.com",
    previewType: "html",
    html: fieldnoteEmail(),
  },
};

export function templateList() {
  return Object.values(SAMPLE_TEMPLATES).map((t) => ({
    id: t.id,
    label: t.label,
    channel: t.channel,
    title: t.title,
    clientName: t.clientName,
    clientEmail: t.clientEmail,
    previewType: t.previewType,
  }));
}

function harborPineEmail() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Harbor & Pine — Early access</title>
  <style>
    body { margin:0; background:#efe8dc; font-family: Georgia, 'Times New Roman', serif; color:#1d1914; }
    .wrap { max-width:600px; margin:0 auto; background:#f7f1e6; }
    .top { background:#1f3a2e; color:#f4efe4; padding:18px 28px; letter-spacing:.18em; font-size:12px; text-align:center; font-family: Arial, sans-serif; }
    .hero { padding:36px 28px 20px; text-align:center; }
    .kicker { font-family: Arial, sans-serif; letter-spacing:.16em; font-size:11px; color:#8a4b2f; text-transform:uppercase; }
    h1 { font-size:34px; line-height:1.15; margin:12px 0 10px; font-weight:500; }
    p { font-size:16px; line-height:1.55; color:#3d372f; }
    .cta { display:inline-block; background:#1f3a2e; color:#f4efe4; text-decoration:none; padding:14px 22px; font-family: Arial, sans-serif; font-size:13px; letter-spacing:.08em; text-transform:uppercase; }
    .grid { display:flex; gap:12px; padding:8px 20px 28px; }
    .card { flex:1; background:#fff; border:1px solid #e4d9c8; padding:12px; text-align:center; }
    .swatch { height:92px; margin-bottom:10px; }
    .s1 { background: linear-gradient(160deg,#c4a574,#8c6239); }
    .s2 { background: linear-gradient(160deg,#2f4f40,#1f3a2e); }
    .s3 { background: linear-gradient(160deg,#d9c3a3,#b08968); }
    .name { font-family: Arial, sans-serif; font-size:12px; }
    .price { font-family: Arial, sans-serif; font-size:12px; color:#8a4b2f; margin-top:4px; }
    .foot { padding:18px 28px 28px; font-family: Arial, sans-serif; font-size:11px; color:#7a7268; text-align:center; }
    @media (max-width: 520px) {
      h1 { font-size:28px; }
      .grid { flex-direction:column; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="top">HARBOR &amp; PINE</div>
    <div class="hero">
      <div class="kicker">Early access · 48 hours only</div>
      <h1>Black Friday starts with the people who stayed.</h1>
      <p>Your winter collection preview is open. Take 30% off oak, wool, and stone — before the public sale on Friday.</p>
      <p><a class="cta" href="#">Shop early access</a></p>
    </div>
    <div class="grid">
      <div class="card"><div class="swatch s1"></div><div class="name">Ridge wool throw</div><div class="price">$89 · was $128</div></div>
      <div class="card"><div class="swatch s2"></div><div class="name">Harbor stoneware</div><div class="price">$42 · was $60</div></div>
      <div class="card"><div class="swatch s3"></div><div class="name">Oak serving board</div><div class="price">$54 · was $78</div></div>
    </div>
    <div class="foot">You are receiving this because you asked Harbor &amp; Pine to keep you close to new work.<br/>Unsubscribe · 18 Mill Street</div>
  </div>
</body>
</html>`;
}

function velaAd() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Vela Athletics — Paid social</title>
  <style>
    body { margin:0; background:#111; font-family: Arial, Helvetica, sans-serif; }
    .ad { max-width:540px; margin:0 auto; background:#0d0d0d; color:#f5f5f0; min-height:540px; position:relative; overflow:hidden; }
    .photo { height:320px; background:
      radial-gradient(circle at 70% 20%, rgba(255,90,40,.45), transparent 40%),
      linear-gradient(180deg,#2a2a2a,#111); position:relative; }
    .figure { position:absolute; right:36px; bottom:0; width:150px; height:240px; background:linear-gradient(#f2c7a4,#c9845a); clip-path: polygon(30% 0, 70% 0, 82% 18%, 70% 22%, 78% 100%, 22% 100%, 30% 22%, 18% 18%); }
    .badge { position:absolute; left:20px; top:20px; background:#ff5a28; color:#111; font-weight:700; font-size:12px; padding:6px 10px; letter-spacing:.08em; }
    .copy { padding:22px 22px 28px; }
    h1 { margin:0 0 8px; font-size:32px; line-height:1.05; letter-spacing:-.03em; }
    p { margin:0 0 16px; color:#cfcfc8; font-size:15px; }
    .cta { display:inline-block; background:#f5f5f0; color:#111; text-decoration:none; padding:12px 16px; font-weight:700; font-size:13px; }
    .meta { margin-top:14px; font-size:12px; color:#8d8d86; }
  </style>
</head>
<body>
  <div class="ad">
    <div class="photo">
      <div class="badge">PAID SOCIAL · 4:5</div>
      <div class="figure"></div>
    </div>
    <div class="copy">
      <h1>Gift the miles.<br/>20% off kits.</h1>
      <p>Holiday gift guide for runners who already have another water bottle. Free shipping through Sunday.</p>
      <a class="cta" href="#">Shop the gift guide</a>
      <div class="meta">Vela Athletics · Instagram / Meta feed</div>
    </div>
  </div>
</body>
</html>`;
}

function miraSms() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Mira Skincare — SMS</title>
  <style>
    body { margin:0; background:#e8eef2; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; }
    .phone { max-width:360px; margin:0 auto; min-height:520px; background:#f7f7f8; padding:18px 14px 28px; }
    .brand { text-align:center; font-size:12px; color:#6b7280; margin-bottom:18px; }
    .bubble { background:#0b84ff; color:white; padding:12px 14px; border-radius:18px 18px 4px 18px; font-size:15px; line-height:1.4; margin-left:48px; }
    .time { text-align:right; font-size:11px; color:#9ca3af; margin:6px 4px 0; }
    .note { margin-top:22px; background:white; border-radius:12px; padding:12px; font-size:13px; color:#374151; }
  </style>
</head>
<body>
  <div class="phone">
    <div class="brand">MIRA · SMS campaign</div>
    <div class="bubble">Lena, your winter barrier cream is back in the ritual edit. Reorder by Sunday and we’ll add the travel tin — no code needed. Reply STOP to opt out.</div>
    <div class="time">Scheduled · Thu 9:10 AM</div>
    <div class="note">Audience: customers with 90+ days since last order. Offer expires Sunday 11:59 PM local.</div>
  </div>
</body>
</html>`;
}

function fieldnoteEmail() {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Fieldnote Coffee — Last call</title>
  <style>
    body { margin:0; background:#1b1410; font-family: Georgia, serif; color:#f3eadf; }
    .wrap { max-width:600px; margin:0 auto; background:#241910; }
    .top { padding:22px 28px; font-family: Arial, sans-serif; letter-spacing:.2em; font-size:12px; }
    .hero { padding:10px 28px 32px; }
    h1 { font-size:36px; line-height:1.1; font-weight:500; margin:0 0 12px; }
    p { font-size:16px; line-height:1.55; color:#d9cbbd; }
    .cta { display:inline-block; background:#e8b86d; color:#241910; text-decoration:none; padding:13px 18px; font-family: Arial, sans-serif; font-weight:700; font-size:13px; }
    .foot { padding:0 28px 28px; font-family: Arial, sans-serif; font-size:11px; color:#9c8b7a; }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="top">FIELDNOTE COFFEE</div>
    <div class="hero">
      <h1>Last call on the Cyber Week roast.</h1>
      <p>The holiday blend ships tonight. If this note is sitting in your inbox, the 2-bag bundle is still held for you.</p>
      <p><a class="cta" href="#">Claim the bundle</a></p>
    </div>
    <div class="foot">Fieldnote Coffee · Roasted in small batches · Unsubscribe</div>
  </div>
</body>
</html>`;
}
