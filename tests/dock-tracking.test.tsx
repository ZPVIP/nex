// A pane whose program has the mouse (Claude Code's full-screen view turns
// on mouse tracking and the alternate screen) still drags when Cmd-pressed
// on its terminal: the pane-drag modifier comes before the program's mouse.
// (Headless, the drag's moves don't reach the terminal: this looks at the
// drag starting, which the press alone does; docking is tried in dock.test.)
//
//   NEX_HOME=<temp dir> NEX_NO_DAEMON=1 nsh test tests/dock-tracking.test.tsx

import { open, test } from "nsh/test";

test("Cmd-dragging the terminal of a program that tracks the mouse drags the pane", async () => {
  const app = await open("../App.tsx", {
    platform: "macos",
    width: 1302,
    height: 760,
    storage: { "nex.settings.v1": JSON.stringify({ onboarded: true, sidebarVisible: false, revision: 7 }) },
  });
  await app.waitFor("id:pane-terminal", { timeout: 20000 });
  await app.keyboard.press("cmd+d");
  await app.waitUntil(() => app.count("id:pane-header") === 2, { timeout: 10000 });
  // The new (right) pane has the keyboard: its program takes the mouse.
  await app.type("id:pane-terminal >> nth=1", "printf '\\e[?1049h\\e[?1000h\\e[?1002h\\e[?1003h\\e[?1006h\\e]2;tracker\\a'; sleep 60");
  await app.keyboard.press("enter");
  await app.waitFor("text:tracker", { timeout: 8000 });
  await app.keyboard.down("mod");
  await app.dragAndHold("id:pane-terminal >> nth=1", { x: -200, y: 0 }, { hold: 150 });
  await app.wait(300);
  const lit = app.layout("id:pane-dock-highlight");
  await app.drop();
  await app.keyboard.up("mod");
  if (!lit) throw new Error("the pane did not start dragging: the press went to the program");
}, 90000);
