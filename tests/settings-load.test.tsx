// Saved settings that are JSON but not of the shape Nex saves: the damaged
// parts keep their defaults and the rest is read.
//
//   NEX_HOME=<a temp dir> NEX_NO_DAEMON=1 nsh test tests/settings-load.test.tsx

import { expect, open, test } from "nsh/test";

const KEY = "nex.settings.v1";
const saved = { onboarded: true, keymap: "default", sidebarVisible: false, revision: 7 };

async function start(text: string) {
  return open("../App.tsx", { width: 1200, height: 720, platform: "macos", storage: { [KEY]: text } });
}

test("a list where the settings should be starts Nex with its defaults", async () => {
  const app = await start("[]");
  // Never onboarded, by default.
  await app.waitFor("id:onboarding", { timeout: 20000 });
  app.dispose();
});

test("a setting of the wrong type keeps its default; the others are read", async () => {
  const app = await start(JSON.stringify({ ...saved, fadeInactive: 3, fallbackFonts: null, customShells: {}, shortcuts: null, status: { done: "x" }, showFps: "yes", fontSize: 17 }));
  // Onboarded, with the sidebar hidden, as saved.
  await app.waitFor("id:tab-0", { timeout: 20000 });
  expect(app.shows("id:session-sidebar")).toBe(false);
  // Whether a pane fades is asked once there are two.
  await app.keyboard.press("cmd+d");
  await app.waitUntil(() => app.count("id:pane-close") === 1, { timeout: 10000 });
  // Any change saves all the settings.
  await app.keyboard.press("cmd+shift+p");
  await app.type("id:palette-input", "toggle fps");
  await app.submit("id:palette-input");
  await app.waitUntil(() => JSON.parse(app.storage()[KEY] ?? "{}").showFps === true, { timeout: 5000 });
  const now = JSON.parse(app.storage()[KEY]!);
  expect(now.fadeInactive).toBe("surfaceAndContent");
  expect(now.fallbackFonts).toEqual([]);
  expect(now.customShells).toEqual([]);
  expect(now.shortcuts).toEqual({});
  expect(now.status.done.sound).toBe("success");
  expect(now.fontSize).toBe(17);
  app.dispose();
});

test("settings without a default of their type are read: unbound keys, the last update check", async () => {
  const app = await start(JSON.stringify({ ...saved, shortcuts: { "tab.new": null, "pane.zoom": "cmd+9" }, lastUpdateCheck: 1234 }));
  await app.waitFor("id:tab-0", { timeout: 20000 });
  await app.keyboard.press("cmd+shift+p");
  await app.type("id:palette-input", "toggle fps");
  await app.submit("id:palette-input");
  await app.waitUntil(() => JSON.parse(app.storage()[KEY] ?? "{}").showFps === true, { timeout: 5000 });
  const now = JSON.parse(app.storage()[KEY]!);
  expect(now.shortcuts).toEqual({ "tab.new": null, "pane.zoom": "cmd+9" });
  expect(now.lastUpdateCheck).toBe(1234);
  app.dispose();
});
