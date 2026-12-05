import { localFallback } from "./security.js?v=direct-browser-2";
const WEBVIEW = /Instagram|FBAN|FBAV|BytedanceWebview|Musical_ly|TikTok/i;

export function browserHandoffPlan(urlCompleta, userAgent, maxTouchPoints = 0) {
  const url = new URL(urlCompleta);
  if (url.protocol !== "https:" || url.username || url.password)
    throw new Error("HTTPS destination required");
  const full = url.href;
  const urlSemProtocolo = full.replace(/^https:\/\//i, "");
  if (!WEBVIEW.test(userAgent)) return { kind: "browser", url: full };
  if (/Android/i.test(userAgent))
    return {
      kind: "android",
      url: `intent://${urlSemProtocolo}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(full)};end`,
    };
  const ios =
    /iPhone|iPad|iPod/i.test(userAgent) ||
    (/Macintosh/i.test(userAgent) && maxTouchPoints > 1);
  if (ios)
    return {
      kind: "ios",
      url: `x-safari-https://${urlSemProtocolo}`,
      fallbackUrl: `com-apple-mobilesafari-tab://${urlSemProtocolo}`,
    };
  return { kind: "browser", url: full };
}

// Explicit browser dependencies make OS handoff testable without launching apps.
export function createBrowserHandoff({ win, doc, nav, fallbackPath }) {
  const banner = doc.querySelector("#ios-browser-help");
  const copyButton = doc.querySelector("#browser-copy");
  const closeButton = doc.querySelector("#browser-help-close");
  const status = doc.querySelector("#browser-copy-status");
  const manual = doc.querySelector("#browser-link-manual");
  let bannerTimer = null,
    safariTimer = null,
    copyTarget = null;
  function clearTimers() {
    if (bannerTimer !== null) win.clearTimeout(bannerTimer);
    if (safariTimer !== null) win.clearTimeout(safariTimer);
    bannerTimer = safariTimer = null;
  }
  function cancel() {
    clearTimers();
    copyTarget = null;
    banner.hidden = true;
    manual.value = "";
    manual.hidden = true;
    status.textContent = "";
  }
  function reject() {
    cancel();
    win.location.assign(localFallback(fallbackPath));
  }
  const trusted = (event) =>
    event?.isTrusted === true && nav.webdriver !== true;
  closeButton.addEventListener("click", cancel);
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
      if (banner.hidden || copyTarget !== target) return;
      copyButton.textContent = "Link copiado!";
      status.textContent = "Cole o link no navegador de sua preferência.";
    } catch {
      if (banner.hidden || copyTarget !== target) return;
      manual.value = target;
      manual.hidden = false;
      manual.focus();
      manual.select();
      manual.setSelectionRange(0, target.length);
      status.textContent = "Toque e segure o campo para copiar o link.";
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
    let triedAlternative = false;
    const tryAlternative = () => {
      safariTimer = null;
      if (triedAlternative || doc.visibilityState !== "visible" || !copyTarget)
        return;
      triedAlternative = true;
      try {
        win.location.href = plan.fallbackUrl;
      } catch {
        /* Keep the manual banner. */
      }
    };
    // Both schemes are best-effort: the host app may reject non-HTTPS navigation.
    safariTimer = win.setTimeout(tryAlternative, 250);
    bannerTimer = win.setTimeout(() => {
      bannerTimer = null;
      if (doc.visibilityState === "visible" && copyTarget)
        banner.hidden = false;
    }, 500);
    try {
      win.location.href = plan.url;
    } catch {
      if (safariTimer !== null) win.clearTimeout(safariTimer);
      tryAlternative();
    }
  }
  return { open, cancel };
}
