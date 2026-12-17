// What a tab is called from its folder, as Settings ▸ Tabs ▸ Tab name sets it.

import { expect, test } from "nsh/test";
import { formatTabName } from "../src/workspace/titles";

const cwd = "~/projects/ruby/ioaire-gateway-agent";
const who = "peng@mac";
const name = (folderFirst: boolean, userHost: boolean, parentPath: boolean) => formatTabName(cwd, { folderFirst, userHost, parentPath }, who);

test("each combination of the folder first, user@host and the parent path", () => {
  expect(name(true, true, true)).toBe("ioaire-gateway-agent: peng@mac:~/projects/ruby/");
  expect(name(false, true, true)).toBe("peng@mac:~/projects/ruby/ioaire-gateway-agent");
  expect(name(false, true, false)).toBe("peng@mac: ioaire-gateway-agent");
  expect(name(false, false, true)).toBe("~/projects/ruby/ioaire-gateway-agent");
  expect(name(true, false, true)).toBe("ioaire-gateway-agent: ~/projects/ruby/");
  expect(name(true, true, false)).toBe("ioaire-gateway-agent: peng@mac");
  expect(name(true, false, false)).toBe("ioaire-gateway-agent");
  expect(name(false, false, false)).toBe("ioaire-gateway-agent");
});

test("the home folder and the root have no parent to show", () => {
  expect(formatTabName("~", { folderFirst: true, userHost: false, parentPath: true }, who)).toBe("~");
  expect(formatTabName("/", { folderFirst: false, userHost: true, parentPath: true }, who)).toBe("peng@mac:/");
  expect(formatTabName("/Users", { folderFirst: true, userHost: false, parentPath: true }, who)).toBe("Users: /");
});

test("user@host is left out while it is not known", () => {
  expect(formatTabName(cwd, { folderFirst: false, userHost: true, parentPath: true }, "")).toBe(cwd);
});
