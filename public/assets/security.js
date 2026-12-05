// Heurísticas locais, não uma prova de humanidade. Nenhum fingerprint é enviado.
export function isHumanActivation(event, environment, interacted) {
  return (
    event?.isTrusted === true &&
    environment.webdriver !== true &&
    interacted === true &&
    Number.isFinite(environment.outerWidth) &&
    environment.outerWidth > 0 &&
    Number.isFinite(environment.innerWidth) &&
    environment.innerWidth >= 200
  );
}

// Executada somente depois da segunda confirmação validada, nunca no carregamento.
export function decodeDestination(encoded) {
  if (
    typeof encoded !== "string" ||
    !encoded ||
    encoded.length > 4096 ||
    !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)
  )
    throw new Error("Invalid destination");
  const bytes = Uint8Array.from(atob(encoded), (character) =>
    character.charCodeAt(0),
  );
  const decoded = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  const url = new URL(decoded);
  if (url.protocol !== "https:" || url.username || url.password)
    throw new Error("HTTPS required");
  return url.href;
}

export function localFallback(value) {
  // Não aceite redirects de query strings nem fallbacks externos/protocol-relative.
  return typeof value === "string" &&
    /^\/[a-zA-Z0-9/_-]*$/.test(value) &&
    !value.startsWith("//")
    ? value
    : "/rotina/";
}
