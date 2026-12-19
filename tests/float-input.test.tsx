// A floating pane takes the keyboard as it opens (its terminal is made after
// the focus moved to it), and presses move the keyboard between it and the
// tiled pane under it; its close button closes it. Keys go to the terminal
// that has the keyboard; which one did shows in its pane's title (the
// program running).
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/float-input.test.tsx --target macos

import { expect, open, test } from "nsh/test";

async function command(app: any, id: string, query: string) {
  await app.press("id:toolbar-palette");
  await app.type("id:palette-input", query);
  await app.press(`id:palette-row-${id}`);
}

async function run(app: any, program: string) {
  for (const c of program) await app.keyboard.press(c);
  await app.keyboard.press("enter");
}

test("a floating pane takes the keyboard, presses move it, and its close button closes it", async () => {
  const app = await open("../App.tsx", {
    platform: "macos",
    width: 1200,
    height: 760,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, keymap: "default", sidebarVisible: false, revision: 5 }) },
  });
  await app.waitFor("id:pane-terminal", { timeout: 20000 });
  await app.wait(1500);
  await app.keyboard.press("cmd+d");
  await app.waitUntil(() => app.count("id:pane-header") === 2, { timeout: 10000 });
  await app.wait(1500);
  await command(app, "pane.float", "float pane");
  await app.waitUntil(() => app.count("id:pane-float") === 1, { timeout: 10000 });
  await app.wait(800);
  const floatTitle = () => app.accessibility("id:pane-float")?.name ?? "";
  const tiledTitle = () => app.accessibility("id:pane-title >> nth=0")?.name ?? "";

  // Right after it floats, keys go to it.
  await run(app, "top");
  await app.waitUntil(() => floatTitle().startsWith("top"), { timeout: 8000 });
  expect(tiledTitle().startsWith("top")).toBe(false);
  await app.keyboard.press("q");
  await app.waitUntil(() => !floatTitle().startsWith("top"), { timeout: 8000 });

  // A press on the tiled pane takes the keyboard there...
  await app.press("id:pane-title >> nth=0");
  await app.wait(500);
  await run(app, "top");
  await app.waitUntil(() => tiledTitle().startsWith("top"), { timeout: 8000 });
  expect(floatTitle().startsWith("top")).toBe(false);
  await app.keyboard.press("q");
  await app.waitUntil(() => !tiledTitle().startsWith("top"), { timeout: 8000 });

  // ...and a press on the float's terminal brings it back.
  await app.drag("id:pane-terminal >> nth=1", { x: 0, y: 0 });
  await app.wait(500);
  await run(app, "top");
  await app.waitUntil(() => floatTitle().startsWith("top"), { timeout: 8000 });
  expect(tiledTitle().startsWith("top")).toBe(false);
  await app.keyboard.press("q");
  await app.waitUntil(() => !floatTitle().startsWith("top"), { timeout: 8000 });

  // Its close button closes it (a shell still starting asks first).
  await app.press("id:pane-float >> id:pane-close");
  await app.waitUntil(() => app.count("id:confirm-close-action") === 1 || app.count("id:pane-float") === 0, { timeout: 10000 });
  if (app.count("id:confirm-close-action") === 1) await app.press("id:confirm-close-action");
  await app.waitUntil(() => app.count("id:pane-float") === 0, { timeout: 10000 });
  expect(app.count("id:pane-header")).toBe(1);
}, 120000);
