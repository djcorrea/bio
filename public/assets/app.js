import { CONFIG } from "./config.js";
import { createBrowserHandoff } from "./external-browser.js";

import {
  decodeDestination,
  isHumanActivation,
  localFallback,
} from "./security.js";

// Base64 only; the destination is decoded inside the validated click below.
const DEST_B64 = CONFIG.destinations.main;

const gate = document.querySelector("#age-gate");
const privacy = document.querySelector("#privacy-dialog");
const confirm = document.querySelector("#confirm-age");
const handoff = createBrowserHandoff({
  win: window,
  doc: document,
  nav: navigator,
  fallbackPath: CONFIG.fallbackPath,
});
let interacted = false;
let pendingKey = null; // Guarda só a chave do botão, nunca a URL decodificada.
let opener = null;
const fallback = () =>
  window.location.assign(localFallback(CONFIG.fallbackPath));
const environment = () => ({
  webdriver: navigator.webdriver,
  outerWidth: window.outerWidth,
  innerWidth: window.innerWidth,
});
const valid = (event) => isHumanActivation(event, environment(), interacted);

function recordInteraction(event) {
  if (event.isTrusted) interacted = true;
}
// keydown e pointermove incluem teclado, caneta e recursos de acessibilidade.
for (const type of [
  "mousemove",
  "pointermove",
  "touchstart",
  "scroll",
  "keydown",
]) {
  window.addEventListener(type, recordInteraction, {
    passive: true,
    capture: true,
  });
}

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
  button.addEventListener("click", (event) => {
    if (!valid(event)) return fallback();
    handoff.cancel();
    pendingKey = key;
    opener = button;
    confirm.disabled = false;
    // Todos os destinos configurados recebem a mesma confirmação explícita.
    gate.showModal();
  });
}

confirm.addEventListener("click", (event) => {
  if (!pendingKey || !valid(event)) return fallback();
  try {
    const destination = decodeDestination(DEST_B64);
    confirm.disabled = true;
    pendingKey = null;
    gate.close();
    handoff.open(destination, event);
  } catch {
    fallback();
  }
});

function resetGate() {
  pendingKey = null;
  confirm.disabled = false;
  opener?.focus();
}
gate.addEventListener("close", resetGate);
for (const button of document.querySelectorAll("[data-close-dialog]")) {
  button.addEventListener("click", () => button.closest("dialog").close());
}
document
  .querySelector("#privacy-button")
  .addEventListener("click", () => privacy.showModal());
// Retorno pelo botão Voltar não reaproveita uma confirmação anterior.
window.addEventListener("pageshow", (event) => {
  if (event.persisted) {
    handoff.cancel();
    gate.close();
    resetGate();
  }
});
