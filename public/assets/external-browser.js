import { localFallback } from "./security.js";

const WEBVIEW = /Instagram|FBAN|FBAV|BytedanceWebview|Musical_ly|TikTok/i;

// Pure routing decision: no redirects, timers or URL decoding on page load.
export function browserHandoffPlan(urlCompleta, userAgent, maxTouchPoints = 0) {
  const url = new URL(urlCompleta);
  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error("HTTPS destination required");
  }
  const full = url.href;
  const urlSemProtocolo = full.replace(/^https:\/\//i, "");
  if (!WEBVIEW.test(userAgent)) return { kind: "browser", url: full };
  if (/Android/i.test(userAgent)) {
    return {
      kind: "android",
      url: `intent://${urlSemProtocolo}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(full)};end`,
    };
  }
  const ios =
    /iPhone|iPad|iPod/i.test(userAgent) ||
    (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);
  if (ios) return { kind: "ios", url: `x-safari-https://${urlSemProtocolo}` };
  return { kind: "browser", url: full };
}

// Dependencies are explicit so navigation/lifecycle can be tested without
// actually launching another application. Production passes the real browser.
export function createBrowserHandoff({ win, doc, nav, fallbackPath }) {
  const dialog = doc.querySelector("#ios-browser-help");
  const copyButton = doc.querySelector("#browser-copy");
  const status = doc.querySelector("#browser-copy-status");
  const manual = doc.querySelector("#browser-link-manual");
  let timer = null;
  let copyTarget = null;

  function clearTimer() {
    if (timer !== null) win.clearTimeout(timer);
    timer = null;
  }
  function cancel() {
    clearTimer();
    copyTarget = null;
    if (dialog.open) dialog.close();
    manual.value = "";
    manual.hidden = true;
  }
  function reject() {
    cancel();
    win.location.assign(localFallback(fallbackPath));
  }
  const trusted = (event) =>
    event?.isTrusted === true && nav.webdriver !== true;

  dialog.addEventListener("close", () => {
    clearTimer();
    copyTarget = null;
    manual.value = "";
    manual.hidden = true;
  });
  // If the visitor leaves, never display a late instruction over the return.
  win.addEventListener("pagehide", cancel);
  doc.addEventListener("visibilitychange", () => {
    if (doc.visibilityState === "hidden") cancel();
  });

  copyButton.addEventListener("click", async (event) => {
    if (!trusted(event) || !copyTarget) return reject();
    const target = copyTarget;
    try {
      if (typeof nav.clipboard?.writeText !== "function")
        throw new Error("Clipboard unavailable");
      await nav.clipboard.writeText(target);
      if (!dialog.open || copyTarget !== target) return;
      copyButton.textContent = "Link copiado!";
      status.textContent =
        "Agora cole o link no Safari ou no navegador de sua preferência.";
    } catch {
      if (!dialog.open || copyTarget !== target) return;
      // iOS WebViews may also deny Clipboard. Select only after a genuine click;
      // the URL is never included in the initial HTML or assembled at load time.
      manual.value = target;
      manual.hidden = false;
      manual.focus();
      manual.select();
      manual.setSelectionRange(0, target.length);
      status.textContent =
        "A cópia automática foi bloqueada. Toque e segure o campo para copiar o link.";
    }
  });

  function open(urlCompleta, event) {
    if (!trusted(event)) return reject();
    cancel();
    const plan = browserHandoffPlan(
      urlCompleta,
      nav.userAgent || "",
      nav.maxTouchPoints || 0,
    );
    if (plan.kind === "browser") {
      win.location.assign(urlCompleta);
      return;
    }
    if (plan.kind === "android") {
      try {
        win.location.href = plan.url;
      } catch {
        win.location.assign(urlCompleta);
      }
      return;
    }
    copyTarget = urlCompleta;
    copyButton.textContent = "Copiar link";
    status.textContent = "";
    manual.hidden = true;
    timer = win.setTimeout(() => {
      timer = null;
      if (doc.visibilityState === "visible" && copyTarget && !dialog.open)
        dialog.showModal();
    }, 400);
    try {
      win.location.href = plan.url;
    } catch {
      /* A blocked/unsupported scheme keeps the 400 ms instruction. */
    }
  }
  return { open, cancel };
}
