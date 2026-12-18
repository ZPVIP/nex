// The selected segment sits vertically centred in its track, in both the
// Glass and Classic interface styles (Glass adds a border to the track).
//
//   NEX_HOME=<a temp dir> NEX_NO_DAEMON=1 nsh test tests/segmented.test.tsx

import { expect, open, test } from "nsh/test";

for (const style of ["glass", "classic"]) {
  test(`segmented control centres its selected segment (${style})`, async () => {
    const app = await open("../App.tsx", {
      width: 1100,
      height: 700,
      platform: "macos",
      storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, revision: 7, interfaceStyle: style }) },
    });
    await app.waitFor("id:pane-terminal", { timeout: 20000 });
    await app.keyboard.press("cmd+,");
    await app.waitFor("id:settings-nav-interface", { timeout: 10000 });
    await app.press("id:settings-nav-interface");
    await app.waitFor("id:toolbar-layout");
    const track = app.layout("id:toolbar-layout")!;
    const seg = app.layout("label:Above")!;
    const top = seg.y - track.y;
    const bottom = track.y + track.height - (seg.y + seg.height);
    expect(Math.abs(top - bottom) <= 0.5).toBe(true);
  });
}
