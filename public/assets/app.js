import {insight} from "./insights.js?v=bio-two-links-1";
import {destinationWithSource} from "./traffic-source.js?v=origins-1";
import { CONFIG } from "./config.js?v=telegram-destination-4";
import { createBrowserHandoff } from "./external-browser.js?v=direct-browser-2";

import {
  decodeDestination,
  isHumanActivation,
  localFallback,
} from "./security.js?v=direct-browser-2";

// Base64 only; the destination is decoded inside the validated click below.
const DESTINATIONS_B64 = CONFIG.destinations;

const privacy = document.querySelector("#privacy-dialog");
const handoff = createBrowserHandoff({
  win: window,
  doc: document,
  nav: navigator,
  fallbackPath: CONFIG.fallbackPath,
});
const fallback = () =>
  window.location.assign(localFallback(CONFIG.fallbackPath));
const valid = (event) =>
  isHumanActivation(event, { webdriver: navigator.webdriver });

// O HTML já funciona sem fontes/serviços externos; a configuração altera só texto.
for (const [key, value] of Object.entries(CONFIG)) {
  if (typeof value !== "string") continue;
  for (const element of document.querySelectorAll(`[data-text="${key}"]`))
    element.textContent = value;
}
for (const image of document.querySelectorAll("[data-profile-photo]"))
  image.src = CONFIG.photo;

for (const button of document.querySelectorAll("[data-destination]")) {
  const key = button.dataset.destination;
  if (!CONFIG.destinations[key]) {
    button.disabled = true;
    button.setAttribute(
      "aria-label",
      `${button.textContent.trim()} — em breve`,
    );
    button.querySelector(".button-note")?.removeAttribute("hidden");
    continue;
  }
  button.disabled = false;
  button.addEventListener("click", (event) => {
    if (!valid(event)) return fallback();
    try {
      // Decode only inside the genuine CTA click; do not await before handoff.
      const decoded = decodeDestination(DESTINATIONS_B64[key]);
      if (key === "telegram") {
        insight("telegram_click");
        handoff.cancel();
        window.location.assign(decoded);
        return;
      }
      const destination = destinationWithSource(decoded, {search:location.search, referrer:document.referrer, origin:location.origin, userAgent:navigator.userAgent});
      insight("cta_click");
      insight("handoff_attempt");
      handoff.open(destination, event);
    } catch {
      fallback();
    }
  });
}

for (const button of document.querySelectorAll("[data-close-dialog]")) {
  button.addEventListener("click", () => button.closest("dialog").close());
}
document
  .querySelector("#privacy-button")
  .addEventListener("click", () => privacy.showModal());
// Do not show a stale iOS instruction after returning with the Back button.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    handoff.cancel();
  }
});

new MutationObserver(()=>{if(!document.querySelector("#ios-browser-help").hidden)insight("ios_help")}).observe(document.querySelector("#ios-browser-help"),{attributes:true,attributeFilter:["hidden"]});
document.querySelector("#browser-copy").addEventListener("click",event=>{if(event.isTrusted)insight("copy_link")});
