// Anonymous usage (src/state/analytics.ts): what an installed Nex sends,
// and that turned off, or run from the source, it sends nothing. The
// requests are answered here; none leaves the computer.
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/analytics.test.tsx

import { expect, open, test } from "nsh/test";

type Batch = { site: string; events: { name: string; url: string; user_id?: string; props?: Record<string, unknown> }[] };

async function run(opts: { installed: boolean; share?: boolean }) {
  const sent: Batch[] = [];
  const app = await open("../App.tsx", {
    platform: "macos",
    width: 1200,
    height: 720,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, revision: 7, askFullDiskAccess: false, shareUsage: opts.share ?? true }) },
    network: {
      "POST https://nsmetry.huacnlee-account.workers.dev/api/events/batch": (request) => {
        sent.push(JSON.parse(request.body ?? "{}"));
        return { status: 204 };
      },
    },
    modules: opts.installed ? { "nsh/updater": { shellInfo: { version: "9.9.9", build: 1 }, checkForUpdate: () => null } } : undefined,
  });
  await app.waitFor("id:toolbar-palette", { timeout: 20000 });
  await app.press("id:toolbar-palette");
  await app.type("id:palette-input", "settings");
  await app.press("id:palette-row-app.settings");
  await app.waitFor("id:settings-nav-general", { timeout: 10000 });
  await app.press("id:settings-nav-terminal");
  return { app, sent };
}

test("an installed Nex sends its screens and actions, and no names", async () => {
  const { app, sent } = await run({ installed: true });
  await app.setLifecycle("background");
  await app.waitUntil(() => sent.length > 0, { timeout: 5000 });
  expect(sent[0]!.site).toBe("nex");
  expect(sent[0]!.events.map((e) => `${e.name} ${e.url}`)).toEqual([
    "screen_view /workspace",
    "palette_open /workspace",
    "screen_view /settings/general",
    "screen_view /settings/terminal",
  ]);
  expect(sent[0]!.events.every((e) => typeof e.user_id === "string" && e.props === undefined)).toBe(true);
  app.dispose();
});

test("turned off, it sends nothing", async () => {
  const { app, sent } = await run({ installed: true, share: false });
  await app.setLifecycle("background");
  await app.wait(500);
  expect(sent).toHaveLength(0);
  app.dispose();
});

test("run from the source, it sends nothing and keeps no id", async () => {
  const { app, sent } = await run({ installed: false });
  await app.setLifecycle("background");
  await app.wait(500);
  expect(sent).toHaveLength(0);
  expect(app.storage()["nsmetry.uid"]).toBe(undefined);
  app.dispose();
});
