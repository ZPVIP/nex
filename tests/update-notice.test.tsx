// The update notice: what it says from the check to the relaunch, with the
// updater stood in for.
//
//   NEX_HOME=<a temp dir> NEX_NO_DAEMON=1 nsh test tests/update-notice.test.tsx

import { expect, open, test } from "nsh/test";

const UPDATE = { version: "9.9.10", build: 2, notes: "", canInstall: true };

async function start(settings: object = {}, update: object = UPDATE) {
  const calls: string[] = [];
  const app = await open("../App.tsx", {
    width: 1100,
    height: 700,
    platform: "macos",
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, shareUsage: false, askFullDiskAccess: false, revision: 7, ...settings }) },
    modules: {
      "nsh/updater": {
        shellInfo: { version: "9.9.9", build: 1 },
        checkForUpdate: () => update,
        downloadUpdate: () => void calls.push("download"),
        installOnQuit: () => void calls.push("onQuit"),
        installAndRestart: () => void calls.push("restart"),
      },
    },
  });
  await app.waitFor("id:pane-terminal", { timeout: 20000 });
  await app.keyboard.press("cmd+shift+p");
  await app.type("id:palette-input", "check for updates");
  await app.keyboard.press("enter");
  await app.waitFor("id:update-notice");
  return { app, calls };
}

test("a downloaded update stays offered until it is relaunched", async () => {
  const { app, calls } = await start({ autoDownloadUpdates: true, autoInstallUpdates: false });
  await app.waitFor("text:Relaunch Now");
  await app.wait(9000);
  expect(app.shows("id:update-notice")).toBe(true);
  await app.press("id:update-notice-action");
  expect(calls).toEqual(["download", "restart"]);
}, 60000);

test("with downloads off it offers the update, and closes", async () => {
  const { app, calls } = await start({ autoDownloadUpdates: false });
  await app.waitFor("text:Update Now");
  await app.press("id:update-notice-close");
  expect(app.shows("id:update-notice")).toBe(false);
  expect(calls).toEqual([]);
}, 60000);

test("an update this run cannot install offers its download", async () => {
  const { app, calls } = await start({ autoDownloadUpdates: true }, { ...UPDATE, canInstall: false, url: "https://example.com/nex.tar.gz" });
  await app.waitFor("text:Download");
  await app.press("id:update-notice-action");
  expect(calls).toEqual([]);
}, 60000);
