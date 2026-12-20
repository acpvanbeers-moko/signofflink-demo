const templates = window.SIGNOFF_TEMPLATES || [];

function $(sel, root = document) {
  return root.querySelector(sel);
}
function $all(sel, root = document) {
  return [...root.querySelectorAll(sel)];
}

function formatLocal(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(d);
}

function fillLocalTimes() {
  $all("[data-iso]").forEach((el) => {
    el.textContent = formatLocal(el.getAttribute("data-iso"));
  });
}

function startCountdown() {
  const el = $("[data-countdown]");
  if (!el) return;
  const deadline = new Date(el.getAttribute("data-countdown")).getTime();
  const tick = () => {
    const diff = deadline - Date.now();
    if (diff <= 0) {
      el.textContent = "Deadline passed";
      return;
    }
    const h = Math.floor(diff / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    el.textContent = `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
  };
  tick();
  setInterval(tick, 1000);
}

function resizePreviewFrame() {
  const iframe = $(".device iframe");
  if (!iframe) return;
  const fit = () => {
    try {
      const doc = iframe.contentDocument;
      if (!doc) return;
      const height = Math.max(
        doc.documentElement?.scrollHeight || 0,
        doc.body?.scrollHeight || 0,
        520
      );
      iframe.style.height = `${height}px`;
    } catch {
      iframe.style.height = "720px";
    }
  };
  iframe.addEventListener("load", fit);
  $all("[data-preview]").forEach((btn) => btn.addEventListener("click", () => setTimeout(fit, 50)));
  fit();
}

function setupPreviewToggle() {
  const device = $("[data-device]");
  if (!device) return;
  $all("[data-preview]").forEach((btn) => {
    btn.addEventListener("click", () => {
      $all("[data-preview]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      device.classList.toggle("mobile", btn.dataset.preview === "mobile");
      device.classList.toggle("desktop", btn.dataset.preview === "desktop");
    });
  });
}

function setupTemplates() {
  const form = $("#create-form");
  if (!form) return;
  $all("[data-template]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const tpl = templates.find((t) => t.id === btn.dataset.template);
      if (!tpl) return;
      $all("[data-template]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      form.title.value = tpl.title;
      form.clientName.value = tpl.clientName;
      form.clientEmail.value = tpl.clientEmail;
      form.channel.value = tpl.channel;
      form.templateId.value = tpl.id;
      const file = form.querySelector('input[name="previewFile"]');
      if (file) file.value = "";
    });
  });
}

function setupCopy() {
  $all("[data-copy]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const value = btn.getAttribute("data-copy");
      try {
        await navigator.clipboard.writeText(value);
        btn.textContent = "Copied";
        setTimeout(() => {
          btn.textContent = "Copy magic link";
        }, 1400);
      } catch {
        window.prompt("Copy this magic link", value);
      }
    });
  });
}

function setupChangesToggle() {
  const openBtn = $("[data-open-changes]");
  const box = $("[data-changes-box]");
  if (!openBtn || !box) return;
  openBtn.addEventListener("click", () => {
    box.hidden = false;
    openBtn.hidden = true;
    const area = box.querySelector("textarea");
    if (area) area.focus();
  });
}

function defaultDeadline() {
  const input = $("#deadline");
  if (!input || input.value) return;
  const d = new Date(Date.now() + 48 * 3600000);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  input.value = d.toISOString().slice(0, 16);
}

fillLocalTimes();
startCountdown();
setupPreviewToggle();
resizePreviewFrame();
setupTemplates();
setupCopy();
setupChangesToggle();
defaultDeadline();
