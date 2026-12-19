// Settings ▸ Plugins: a download that fails says so and leaves the plugin
// to install again. (Unpacking, updating and removing are nex-native's
// tests: an archive's bytes don't fit a stubbed response.)
//
//   XDG_CONFIG_HOME=<temp dir> NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/plugins-install.test.tsx

import { expect, open, test } from "nsh/test";

test("a failed install is reported and can be tried again", async () => {
  const app = await open("../App.tsx", {
    platform: "macos",
    width: 1200,
    height: 720,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, revision: 7 }) },
    network: { "GET https://codeload.github.com/*": { status: 404 } },
  });
  await app.waitFor("id:toolbar-palette", { timeout: 20000 });
  await app.keyboard.press("cmd+,");
  await app.waitFor("id:settings-nav-plugins");
  await app.press("id:settings-nav-plugins");
  await app.press("id:plugin-install-diffdeck");
  await app.waitFor("text:Could not install DiffDeck", { timeout: 10000 });
  await app.waitFor("text:GitHub answered 404 for sab1tm/rex-diffdeck");
  // The page also reads the plugin registry, which isn't stubbed here.
  expect(app.requests().map((r) => r.url).filter((u) => !u.includes("rex-plugin-registry"))).toEqual(["https://codeload.github.com/sab1tm/rex-diffdeck/tar.gz/HEAD"]);
  await app.press("id:plugin-install-diffdeck");
});
