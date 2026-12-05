import test from "node:test";
import assert from "node:assert/strict";
import {
  browserHandoffPlan,
  createBrowserHandoff,
} from "../public/assets/external-browser.js";
const destination =
  "https://example.com/melissa?utm_source=instagram&campaign=bio";
const human = { isTrusted: true };
class Element {
  constructor() {
    this.listeners = new Map();
    this.textContent = "";
    this.value = "";
    this.hidden = true;
  }
  addEventListener(name, fn) {
    this.listeners.set(name, fn);
  }
  async emit(name, event) {
    return this.listeners.get(name)?.(event);
  }
  focus() {
    this.focused = true;
  }
  select() {
    this.selected = true;
  }
  setSelectionRange() {
    this.selected = true;
  }
}
function fixture(ua, { clipboardFail = false, schemeFail = false } = {}) {
  const banner = new Element(),
    button = new Element(),
    close = new Element(),
    status = new Element(),
    manual = new Element();
  const elements = {
    "#ios-browser-help": banner,
    "#browser-copy": button,
    "#browser-help-close": close,
    "#browser-copy-status": status,
    "#browser-link-manual": manual,
  };
  const doc = {
    visibilityState: "visible",
    querySelector: (key) => elements[key],
    listeners: {},
    addEventListener(k, v) {
      this.listeners[k] = v;
    },
  };
  const calls = [],
    copied = [],
    timers = new Map();
  let next = 0;
  const win = {
    location: {
      assign: (value) => calls.push(["assign", value]),
      set href(value) {
        calls.push(["href", value]);
        if (schemeFail) throw Error("blocked");
      },
    },
    listeners: {},
    addEventListener(k, v) {
      this.listeners[k] = v;
    },
    setTimeout(fn, ms) {
      assert.ok([250, 500].includes(ms));
      timers.set(++next, { fn, ms });
      return next;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
  };
  const nav = {
    userAgent: ua,
    maxTouchPoints: 0,
    webdriver: false,
    clipboard: {
      async writeText(value) {
        if (clipboardFail) throw Error("denied");
        copied.push(value);
      },
    },
  };
  const controller = createBrowserHandoff({
    win,
    doc,
    nav,
    fallbackPath: "/rotina/",
  });
  return {
    controller,
    doc,
    win,
    nav,
    calls,
    copied,
    timers,
    banner,
    button,
    status,
    manual,
    close,
    tick(ms) {
      for (const [id, timer] of [...timers])
        if (timer.ms <= ms) {
          timers.delete(id);
          timer.fn();
        }
    },
  };
}
test("Android WebViews use a Chrome Intent with encoded HTTPS fallback", () => {
  for (const token of [
    "Instagram",
    "FBAN",
    "FBAV",
    "BytedanceWebview",
    "Musical_ly",
    "TikTok",
  ]) {
    const result = browserHandoffPlan(
      destination,
      "Mozilla/5.0 Android " + token,
    );
    assert.equal(result.kind, "android");
    assert.equal(
      result.url,
      `intent://example.com/melissa?utm_source=instagram&campaign=bio#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(destination)};end`,
    );
  }
});
test("regular browsers navigate directly; iOS WebViews have both Safari schemes", () => {
  for (const ua of [
    "Mozilla Android Chrome/132",
    "Mozilla iPhone Version/18 Safari",
    "Mozilla Macintosh Safari",
  ])
    assert.deepEqual(browserHandoffPlan(destination, ua), {
      kind: "browser",
      url: destination,
    });
  const ios = browserHandoffPlan(destination, "Mozilla iPhone Instagram");
  assert.ok(ios.url.startsWith("x-safari-https://"));
  assert.ok(ios.fallbackUrl.startsWith("com-apple-mobilesafari-tab://"));
  assert.equal(
    browserHandoffPlan(destination, "Mozilla Macintosh Instagram", 5).kind,
    "ios",
  );
  assert.throws(() =>
    browserHandoffPlan("javascript:alert(1)", "Android Instagram"),
  );
});
test("direct gesture navigation, invalid click rejection and Android fallback", () => {
  let f = fixture("Android Instagram");
  f.controller.open(destination, human);
  assert.equal(f.calls[0][0], "href");
  assert.ok(f.calls[0][1].startsWith("intent://"));
  f = fixture("Chrome");
  f.controller.open(destination, human);
  assert.deepEqual(f.calls, [["assign", destination]]);
  f = fixture("iPhone Instagram");
  f.controller.open(destination, { isTrusted: false });
  assert.deepEqual(f.calls, [["assign", "/rotina/"]]);
  assert.equal(f.timers.size, 0);
  f = fixture("Android Instagram");
  f.nav.webdriver = true;
  f.controller.open(destination, human);
  assert.deepEqual(f.calls, [["assign", "/rotina/"]]);
  f = fixture("Android Instagram", { schemeFail: true });
  f.controller.open(destination, human);
  assert.deepEqual(f.calls[1], ["assign", destination]);
});
test("iOS tries Safari immediately, alternate scheme at 250 ms, small banner at 500 ms", async () => {
  const f = fixture("iPhone Instagram");
  f.controller.open(destination, human);
  assert.equal(f.banner.hidden, true);
  assert.equal(f.timers.size, 2);
  assert.ok(f.calls[0][1].startsWith("x-safari-https://"));
  f.tick(250);
  assert.ok(f.calls[1][1].startsWith("com-apple-mobilesafari-tab://"));
  assert.equal(f.banner.hidden, true);
  f.tick(500);
  assert.equal(f.banner.hidden, false);
  await f.button.emit("click", human);
  assert.deepEqual(f.copied, [destination]);
  assert.equal(f.button.textContent, "Link copiado!");
  await f.close.emit("click");
  assert.equal(f.banner.hidden, true);
  assert.equal(f.manual.value, "");
});
test("leaving cancels timers; scheme errors and denied clipboard retain a manual fallback", async () => {
  let f = fixture("iPhone Instagram");
  f.controller.open(destination, human);
  f.doc.visibilityState = "hidden";
  f.doc.listeners.visibilitychange();
  f.tick(500);
  assert.equal(f.banner.hidden, true);
  assert.equal(f.timers.size, 0);
  assert.equal(f.calls.length, 1);
  f = fixture("iPhone Instagram");
  f.controller.open(destination, human);
  f.win.listeners.pagehide();
  f.tick(500);
  assert.equal(f.banner.hidden, true);
  f = fixture("iPhone Instagram", { clipboardFail: true, schemeFail: true });
  f.controller.open(destination, human);
  assert.equal(f.calls.length, 2);
  f.tick(500);
  assert.equal(f.banner.hidden, false);
  await f.button.emit("click", human);
  assert.equal(f.manual.value, destination);
  assert.equal(f.manual.selected, true);
  assert.notEqual(f.button.textContent, "Link copiado!");
});
