// Floating panes (Rex's floating layers): a pane lifted out of the split
// floats above the tab, focused; it docks back, and closes like any pane.
// Its own file: a server of its own.
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/float.test.tsx

import { expect, open, test } from "nsh/test";

async function command(app: any, id: string, query: string) {
  await app.press("id:toolbar-palette");
  await app.type("id:palette-input", query);
  await app.press(`id:palette-row-${id}`);
}

test("a pane floats above the tab, docks back, and closes", async () => {
  const app = await open("../App.tsx", {
    platform: "windows",
    width: 1302,
    height: 760,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, keymap: "default", sidebarVisible: false, revision: 4 }) },
  });
  await app.waitFor("id:tab-0", { timeout: 20000 });
  await app.press("label:Split Right (Ctrl+Shift+D)");
  await app.waitUntil(() => app.count("id:pane-header") === 2, { timeout: 10000 });
  const area = app.layout("id:pane-area")!;

  // Float the focused (right) pane: it lifts out over the middle of the
  // tab, and the left pane fills the split.
  await command(app, "pane.float", "float pane");
  await app.waitUntil(() => app.count("id:pane-float") === 1, { timeout: 10000 });
  const float = app.layout("id:pane-float")!;
  expect(float.width > area.width * 0.7).toBe(true);
  expect(float.x > area.x + 10).toBe(true);
  expect(float.y > area.y + 10).toBe(true);

  // It has the keyboard: Dock Pane is offered (only for a focused float).
  await command(app, "pane.dock", "dock pane");
  await app.waitUntil(() => app.count("id:pane-float") === 0 && app.count("id:pane-header") === 2, { timeout: 10000 });

  // Float it again and close it: one tiled pane remains.
  await command(app, "pane.float", "float pane");
  await app.waitUntil(() => app.count("id:pane-float") === 1, { timeout: 10000 });
  await command(app, "pane.close", "close pane");
  // A shell still starting asks first; one at its prompt closes at once.
  await app.waitUntil(() => app.count("id:confirm-close-action") === 1 || app.count("id:pane-float") === 0, { timeout: 10000 });
  if (app.count("id:confirm-close-action") === 1) await app.press("id:confirm-close-action");
  await app.waitUntil(() => app.count("id:pane-float") === 0 && app.count("id:pane-header") === 1, { timeout: 10000 });
});
