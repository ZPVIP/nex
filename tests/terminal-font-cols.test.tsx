// ⌘= / ⌘- / ⌘0 change only the terminal's font size, and the terminal
// reflows to it: a bigger font fits fewer columns in the same pane, and the
// shell is told so (the pane's bounds don't change, so nothing else asks).
//
//   NEX_HOME=<a temp dir> NEX_NO_DAEMON=1 nsh test tests/terminal-font-cols.test.tsx

import { expect, open, test } from "nsh/test";

const TERMINAL = "id:pane-terminal";
const KEY = "nex.settings.v1";
const fontSize = (app: any) => JSON.parse(app.storage()[KEY] ?? "{}").fontSize;

/** The columns the shell sees, through the tab's title. */
async function cols(app: any, tag: string): Promise<number> {
  await app.type(TERMINAL, `clear; printf '\\e]2;${tag}:%s\\a' $(tput cols); sleep 5`);
  await app.keyboard.press("enter");
  const find = () => app.texts().find((s: string) => /^\w:\d+$/.test(s) && s.startsWith(`${tag}:`));
  await app.waitUntil(() => find() != null, { timeout: 8000 });
  const n = Number(find().split(":")[1]);
  await app.keyboard.press("ctrl+c");
  return n;
}

test("⌘= / ⌘- / ⌘0 resize the terminal's font, and the shell sees its new width", async () => {
  const app = await open("../App.tsx", { width: 1100, height: 700, platform: "macos", storage: { [KEY]: JSON.stringify({ onboarded: true, revision: 8 }) } });
  await app.waitFor(TERMINAL, { timeout: 20000 });
  await app.wait(1500);
  const base = await cols(app, "a");
  for (let i = 0; i < 6; i++) await app.keyboard.press("cmd+=");
  await app.waitUntil(() => fontSize(app) === 19, { timeout: 5000 });
  await app.wait(500);
  const bigger = await cols(app, "b");
  expect(bigger < base).toBe(true);
  await app.keyboard.press("cmd+-");
  await app.keyboard.press("cmd+-");
  await app.wait(500);
  const smaller = await cols(app, "c");
  expect(smaller > bigger).toBe(true);
  await app.keyboard.press("cmd+0");
  await app.wait(500);
  expect(await cols(app, "d")).toBe(base);
  app.dispose();
}, 60000);
