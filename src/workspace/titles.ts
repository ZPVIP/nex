// What tabs and panes are called: a name a person gave, else the title the
// program set, else its directory, as Rex generates titles.

import { homedir } from "os";
import { Nex } from "nex-native";
import { paneInfo, status } from "../nex/client";
import { settings } from "../state/settings";
import type { Activity, PaneInfo, TabInfo } from "../nex/types";
import { layoutPanes } from "../nex/types";

let home: string | null = null;
function homeDir(): string {
  if (home == null) {
    try {
      home = homedir().replace(/\\/g, "/").replace(/\/+$/, "");
    } catch {
      home = "";
    }
  }
  return home;
}

export function shortPath(path: string): string {
  if (!path) return "";
  const norm = path.replace(/\\/g, "/").replace(/\/+$/, "");
  const home = homeDir();
  if (home && (norm === home || norm.startsWith(home + "/"))) return "~" + norm.slice(home.length);
  return norm;
}

export function baseName(path: string): string {
  const s = shortPath(path);
  if (s === "~" || s === "/") return s;
  const parts = s.split("/").filter(Boolean);
  return parts[parts.length - 1] ?? s;
}

const SHELLS = /^-?(zsh|bash|fish|nu|sh|dash|ksh|tcsh|csh|pwsh|powershell|cmd)$/i;

/** Whether `program` (a pane's foreground process) is a shell. */
export function isShell(program: string): boolean {
  return SHELLS.test(program);
}

/** A program title that is only the shell's own executable path is not informative. */
function meaningful(p: PaneInfo): boolean {
  const t = p.title.trim();
  if (!t) return false;
  if (t === p.program) return false;
  if (/\\(pwsh|powershell|cmd)\.exe$/i.test(t) || /^(Windows PowerShell|Administrator: )/i.test(t)) return false;
  return true;
}

export function paneTitle(p: PaneInfo | undefined): string {
  if (!p) return "";
  if (p.name) return p.name;
  if (meaningful(p)) return p.title;
  const dir = baseName(p.cwd);
  return dir ? `${p.program} — ${dir}` : p.program;
}

/** A title in two parts, as Rex shows it: the name (a given one, the
 * program's own title, else the program) and, after it in a muted tone,
 * where it is ("zsh" "~/work/nex"). */
export interface TitleParts {
  main: string;
  detail: string;
}

export function paneTitleParts(p: PaneInfo | undefined): TitleParts {
  if (!p) return { main: "", detail: "" };
  if (p.name) return { main: p.name, detail: "" };
  if (meaningful(p)) {
    const t = p.title.trim();
    const hasPath = /[\\/~]/.test(t);
    return { main: t, detail: !hasPath && p.cwd ? shortPath(p.cwd) : "" };
  }
  return { main: p.program, detail: p.cwd ? shortPath(p.cwd) : "" };
}

/** The parts a tab's name is made of (Settings ▸ Tabs ▸ Tab name). */
export interface TabNameParts {
  folderFirst: boolean;
  userHost: boolean;
  parentPath: boolean;
}

/** A folder as a tab names it: "nex: peng@mac:~/work/" with every part,
 * "peng@mac:~/work/nex" without the folder first, "~/work/nex" with only
 * the parent path. `who` is "user@host", or "" when it is not known. */
export function formatTabName(cwd: string, parts: TabNameParts, who: string): string {
  const path = shortPath(cwd) || cwd;
  const name = baseName(cwd) || path;
  const parent = path.endsWith(name) ? path.slice(0, path.length - name.length) : "";
  const where = parts.parentPath ? (parts.folderFirst ? parent : path) : parts.folderFirst ? "" : name;
  const host = parts.userHost ? who : "";
  const at = host && where ? `${host}${parts.parentPath ? ":" : ": "}${where}` : host || where;
  if (!parts.folderFirst) return at;
  return at ? `${name}: ${at}` : name;
}

let user: string | null = null;
function userName(): string {
  if (user == null) {
    try {
      user = Nex.userName();
    } catch {
      user = "";
    }
  }
  return user;
}

/** "user@host" of the server the panes run on. */
export function userAtHost(): string {
  const host = status().server?.host_name ?? "";
  if (!host) return "";
  return userName() ? `${userName()}@${host}` : host;
}

/** Where a tab's pane is, named as Settings ▸ Tabs ▸ Tab name sets it;
 * "" when the pane has no folder. */
export function tabPathName(tab: TabInfo): string {
  const cwd = paneInfo(tab.focused)?.cwd;
  if (!cwd) return "";
  const s = settings();
  return formatTabName(cwd, { folderFirst: s.tabNameFolderFirst, userHost: s.tabNameUserHost, parentPath: s.tabNameParentPath }, userAtHost());
}

/** A tab's name: the one a person gave it or its pane; while a program
 * runs in front of the shell (vim, htop), the title it set; else where it
 * is. A shell's own title ("user@host:~/dir") gives way to the folder. */
export function tabTitle(tab: TabInfo): string {
  if (tab.name) return tab.name;
  const pane = paneInfo(tab.focused);
  if (pane?.name) return pane.name;
  if (pane && !isShell(pane.program)) return paneTitle(pane);
  return tabPathName(tab) || paneTitle(pane);
}

/** The most urgent activity among a tab's panes. */
export function tabActivity(tab: TabInfo): Activity {
  const order: Activity[] = ["Blocked", "Error", "Working", "Done", "Idle"];
  const acts = layoutPanes(tab.layout).map((id) => paneInfo(id)?.activity ?? "Idle");
  for (const a of order) if (acts.includes(a)) return a;
  return "Idle";
}

export function tabProgress(tab: TabInfo): number | null {
  for (const id of layoutPanes(tab.layout)) {
    const p = paneInfo(id)?.progress;
    if (p != null) return p;
  }
  return null;
}

export const activityTone = {
  Working: "status-working",
  Blocked: "status-blocked",
  Error: "status-error",
  Done: "status-done",
  Idle: "fg-muted",
} as const;

export function age(ms: number): string {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}
