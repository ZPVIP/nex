// Settings ▸ Plugins lists the Rex plugin registry (src/state/plugin-catalog.ts):
// read from the network (here tests/fixtures/rex-registry.json), the ones Nex
// runs with Install, the others greyed with what Nex lacks; offline, the
// built-in list.
//
//   XDG_CONFIG_HOME=<temp dir> NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/plugins-registry.test.tsx

import { expect, open, test } from "nsh/test";
import registry from "./fixtures/rex-registry.json";

const REGISTRY = "GET https://bedirhangull.github.io/rex-plugin-registry/registry.json";

async function openPlugins(network: Record<string, { status?: number; body?: unknown; error?: string }>) {
  const app = await open("../App.tsx", {
    platform: "macos",
    width: 1200,
    height: 720,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, revision: 7 }) },
    network,
  });
  await app.waitFor("id:toolbar-palette", { timeout: 20000 });
  await app.keyboard.press("cmd+,");
  await app.waitFor("id:settings-nav-plugins");
  await app.press("id:settings-nav-plugins");
  return app;
}

test("the list comes from the registry", async () => {
  const app = await openPlugins({ [REGISTRY]: { body: registry } });
  // Not in the built-in list: only the registry has it.
  await app.waitFor("id:plugin-unsupported-fixture-newcomer", { timeout: 10000 });
  await app.waitFor("text:Fixture Newcomer");
  await app.waitFor("text:Not checked on Nex yet.");
  // Supported: installs.
  await app.waitFor("id:plugin-available-rex-claude-history");
  await app.waitFor("id:plugin-install-rex-claude-history");
  expect(app.enabled("id:plugin-install-rex-claude-history")).toBe(true);
  // Unsupported: greyed, with what Nex lacks.
  await app.waitFor("id:plugin-unsupported-rexstage");
  await app.waitFor("text:Draws over Rex's own window, so it can't find a Nex pane.");
  expect(app.enabled("id:plugin-install-rexstage")).toBe(false);
  // Not for this system.
  expect(app.count("text:Fixture Windows Only")).toBe(0);
  // The registry is cached for when Nex is offline.
  await app.waitUntil(() => (app.storage()["nex.plugin-registry.v1"] ?? "").includes("fixture-newcomer"));
});

test("offline, the built-in list", async () => {
  const app = await openPlugins({ [REGISTRY]: { error: "offline" } });
  await app.waitFor("id:plugin-install-linear", { timeout: 10000 });
  await app.waitFor("id:plugin-install-download");
  expect(app.count("text:Fixture Newcomer")).toBe(0);
});
