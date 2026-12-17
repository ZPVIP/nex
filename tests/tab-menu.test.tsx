// A tab's ••• opens the same menu as a right click and never turns into
// Close; a muted tab shows it before its name.
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/tab-menu.test.tsx

import { expect, open, test } from "nsh/test";

async function start() {
  const app = await open("../App.tsx", {
    platform: "windows",
    width: 1302,
    height: 760,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, keymap: "default", sidebarVisible: false, revision: 4 }) },
  });
  await app.waitFor("id:tab-0", { timeout: 20000 });
  return app;
}

const labels = (app: Awaited<ReturnType<typeof start>>) => (app.menu() ?? []).map((e) => e.label).filter(Boolean);

test("the ••• under the pointer opens the tab's menu, the same as a right click", async () => {
  const app = await start();
  await app.hover("id:tab-0");
  expect(app.shows("id:tab-close-0")).toBe(false);
  await app.press("id:tab-more-0");
  const fromDots = labels(app);
  await app.closeMenu();
  await app.rightClick("id:tab-0");
  expect(labels(app)).toEqual(fromDots);
  expect(fromDots).toContain("Close Tab");
  await app.closeMenu();
});

test("a muted tab shows the muted mark before its name", async () => {
  const app = await start();
  // Other files' tabs may be there already (one server a run): a tab of its own.
  let i = 0;
  while (app.shows(`id:tab-${i}`)) i++;
  await app.press("id:toolbar-new-tab");
  await app.waitFor(`id:tab-${i}`, { timeout: 10000 });
  expect(app.shows("label:Muted")).toBe(false);
  await app.hover(`id:tab-${i}`);
  await app.press(`id:tab-more-${i}`);
  await app.chooseMenuItem("Mute Tab");
  await app.waitFor("label:Muted", { timeout: 5000 });
  expect(app.layout("label:Muted")!.x).toBeLessThan(app.layout(`id:tab-${i}`)!.x + 20);
  await app.hover(`id:tab-${i}`);
  await app.press(`id:tab-more-${i}`);
  await app.chooseMenuItem("Close Tab");
  await app.waitUntil(() => !app.shows("label:Muted"), { timeout: 10000 });
});
