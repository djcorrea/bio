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
    this.open = false;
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
  showModal() {
    this.open = true;
  }
  close() {
    this.open = false;
    this.emit("close");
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
  const modal = new Element(),
    button = new Element(),
    status = new Element(),
    manual = new Element();
  const elements = {
    "#ios-browser-help": modal,
    "#browser-copy": button,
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
      assert.equal(ms, 400);
      timers.set(++next, fn);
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
    modal,
    button,
    status,
    manual,
    tick() {
      for (const [id, fn] of timers) {
        timers.delete(id);
        fn();
      }
    },
  };
}
test("all configured WebViews receive an Android Chrome Intent and encoded HTTPS fallback", () => {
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
test("regular browsers stay on normal navigation, including Android Chrome and iOS Safari", () => {
  for (const ua of [
    "Mozilla Android Chrome/132",
    "Mozilla iPhone Version/18 Safari",
    "Mozilla Macintosh Safari",
  ])
    assert.deepEqual(browserHandoffPlan(destination, ua), {
      kind: "browser",
      url: destination,
    });
  assert.equal(
    browserHandoffPlan(destination, "Mozilla iPhone Instagram").url,
    "x-safari-https://example.com/melissa?utm_source=instagram&campaign=bio",
  );
  assert.equal(
    browserHandoffPlan(destination, "Mozilla Macintosh Instagram", 5).kind,
    "ios",
  );
  assert.throws(() =>
    browserHandoffPlan("javascript:alert(1)", "Android Instagram"),
  );
});
test("controller preserves synchronous gesture navigation and rejects untrusted/automated clicks", () => {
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
test("iOS instructions appear at 400 ms and copy reports real success", async () => {
  const f = fixture("iPhone Instagram");
  f.controller.open(destination, human);
  assert.equal(f.modal.open, false);
  assert.equal(f.timers.size, 1);
  assert.ok(f.calls[0][1].startsWith("x-safari-https://"));
  f.tick();
  assert.equal(f.modal.open, true);
  await f.button.emit("click", human);
  assert.deepEqual(f.copied, [destination]);
  assert.equal(f.button.textContent, "Link copiado!");
  f.modal.close();
  assert.equal(f.manual.value, "");
  assert.equal(f.timers.size, 0);
});
test("leaving the page cancels the late iOS popup; blocked clipboard offers manual selection", async () => {
  let f = fixture("iPhone Instagram");
  f.controller.open(destination, human);
  f.doc.visibilityState = "hidden";
  f.doc.listeners.visibilitychange();
  f.tick();
  assert.equal(f.modal.open, false);
  assert.equal(f.timers.size, 0);
  f = fixture("iPhone Instagram");
  f.controller.open(destination, human);
  f.win.listeners.pagehide();
  f.tick();
  assert.equal(f.modal.open, false);
  f = fixture("iPhone Instagram", { clipboardFail: true, schemeFail: true });
  f.controller.open(destination, human);
  f.tick();
  assert.equal(f.modal.open, true);
  await f.button.emit("click", human);
  assert.equal(f.manual.value, destination);
  assert.equal(f.manual.selected, true);
  assert.notEqual(f.button.textContent, "Link copiado!");
});
