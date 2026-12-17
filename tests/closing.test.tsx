// Closing asks only when a program would end. Its own file: a server of its
// own. (Whether one runs is `children.rs`'s to tell, tested there.)
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/closing.test.tsx

import { expect, open, test } from "nsh/test";

async function start(running: boolean) {
  const app = await open("../App.tsx", {
    platform: "windows",
    width: 1302,
    height: 760,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, keymap: "default", sidebarVisible: false, closeConfirm: "always", revision: 4 }) },
    modules: { "nex-native": { "Nex.hasChildren": running } },
  });
  await app.waitFor("id:tab-0", { timeout: 20000 });
  // Other files' tabs may be there already (one server a run): count from them.
  let before = 0;
  while (app.shows(`id:tab-${before}`)) before++;
  await app.press("id:toolbar-new-tab");
  await app.waitFor(`id:tab-${before}`, { timeout: 10000 });
  await app.press(`id:tab-more-${before}`);
  await app.chooseMenuItem("Close Tab");
  return { app, tab: `id:tab-${before}` };
}

test("an idle shell closes at once, the old default of always asking given up", async () => {
  const { app, tab } = await start(false);
  await app.waitUntil(() => !app.shows(tab), { timeout: 10000 });
  expect(app.shows("id:confirm-close")).toBe(false);
});

test("a shell with a program running asks first", async () => {
  const { app, tab } = await start(true);
  await app.waitFor("id:confirm-close");
  expect(app.shows(tab)).toBe(true);
  await app.press("id:confirm-close-action");
  await app.waitUntil(() => !app.shows(tab), { timeout: 10000 });
});
