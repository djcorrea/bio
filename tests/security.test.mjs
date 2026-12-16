import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import {
  isHumanActivation,
  decodeDestination,
  localFallback,
} from "../public/assets/security.js";
import { CONFIG } from "../public/assets/config.js";
import { makeServer } from "../server.mjs";
const regular = { webdriver: false, outerWidth: 390, innerWidth: 390 };
test("activation requires a trusted click and rejects webdriver", () => {
  assert.equal(isHumanActivation({ isTrusted: true }, regular), true);
  assert.equal(isHumanActivation({ isTrusted: false }, regular), false);
  assert.equal(
    isHumanActivation({ isTrusted: true }, { webdriver: true }),
    false,
  );
});
test("only valid credential-free HTTPS destinations are decoded", () => {
  const encode = (value) => Buffer.from(value).toString("base64");
  assert.equal(
    decodeDestination(encode("https://example.com/café?q=1")),
    "https://example.com/caf%C3%A9?q=1",
  );
  for (const input of [
    "",
    "!",
    encode("javascript:alert(1)"),
    encode("http://example.com"),
    encode("https://name:password@example.com"),
  ])
    assert.throws(() => decodeDestination(input));
  assert.equal(localFallback("//other.example"), "/rotina/");
  assert.equal(localFallback("https://other.example"), "/rotina/");
  assert.equal(localFallback("/rotina/"), "/rotina/");
  assert.ok(CONFIG.destinations.main);
  assert.ok(CONFIG.destinations.telegram);
  assert.equal(new URL(decodeDestination(CONFIG.destinations.telegram)).hostname, "t.me");
  assert.deepEqual(Object.keys(CONFIG.destinations).sort(), ["main", "telegram"]);
});
test("HTML has neutral metadata, no external destination links or automatic redirect", async () => {
  const html = await readFile(
    new URL("../public/index.html", import.meta.url),
    "utf8",
  );
  assert.ok(html.includes("noindex, nofollow, noarchive"));
  assert.ok(html.includes('name="referrer" content="no-referrer"'));
  assert.equal(/<a\b[^>]*href=/i.test(html), false);
  assert.equal(/http-equiv=["']refresh/i.test(html), false);
  assert.equal(html.includes("hotfans.me"), false);
  assert.equal(html.includes("age-gate"), false);
  assert.equal(html.includes("confirm-age"), false);
  assert.ok(html.includes('<aside id="ios-browser-help"') || /<aside\s+id="ios-browser-help"/.test(html));
  assert.equal((html.match(/data-destination=/g) || []).length, 2);
});
test("server sets privacy headers, filters known crawlers and serves only public routes", async () => {
  const server = makeServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + server.address().port;
  try {
    let r = await fetch(origin + "/", {
      headers: { "User-Agent": "Mozilla/5.0 iPhone Safari/605" },
    });
    assert.equal(r.status, 200);
    assert.equal(r.headers.get("referrer-policy"), "no-referrer");
    assert.ok(
      r.headers.get("content-security-policy").includes("script-src 'self'"),
    );
    for (const agent of [
      "facebookexternalhit",
      "Facebot",
      "Bytespider",
      "Twitterbot",
      "TelegramBot",
      "HeadlessChrome",
      "Puppeteer",
      "Playwright",
    ]) {
      r = await fetch(origin + "/", {
        headers: { "User-Agent": agent },
        redirect: "manual",
      });
      assert.equal(r.status, 302);
      assert.equal(r.headers.get("location"), "/rotina/");
    }
    r = await fetch(origin + "/rotina/", {
      headers: { "User-Agent": "Twitterbot" },
    });
    assert.equal(r.status, 200);
    assert.equal((await r.text()).includes("data-destination"), false);
    r = await fetch(origin + "/robots.txt");
    assert.ok((await r.text()).includes("Disallow: /"));
    r = await fetch(origin + "/server.mjs");
    assert.equal(r.status, 404);
    r = await fetch(origin + "/.env");
    assert.equal(r.status, 404);
    r = await fetch(origin + "/", { method: "POST" });
    assert.equal(r.status, 405);
    r = await fetch(origin + "/assets/config.js");
    assert.equal(r.headers.get("cache-control"), "no-store");
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
