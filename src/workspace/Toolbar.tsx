// The toolbar, unified with the title bar (46 pt): the session pill (the
// session's name; opens the Session Switcher), the session's tabs as
// pills, then Show Activity (eye), the Command Palette (⌘) and New Tab
// (+). The window's own controls stay where the platform puts them
// (traffic lights before, Windows' caption buttons after), and the bar
// moves the window.

import { cleanup, computed, platform, signal, Text, View } from "nsh";
import { registerTabTarget, tabDropKey } from "../state/paneDrag";
import { TitleBar } from "nsh/base";
import { Menu } from "nsh/desktop";
import * as A from "../nex/actions";
import { currentSession, currentTab, paneInfo } from "../nex/client";
import type { TabInfo } from "../nex/types";
import { layoutPanes } from "../nex/types";
import { bindingsOf, commandsById } from "../state/commands";
import { requestCloseTab } from "../state/closing";
import { setSetting, settings } from "../state/settings";
import { newTabWithShell, shellChoices } from "../state/shell";
import { openPalette, overlay, ownWindowControls, windowMaximized } from "../state/ui";
import { color, colorTransition, glassOn, selectedGlass, translucent, Icon, IconButton, ProgressBar, shortcutLabel, TabIconStack, WindowControls } from "../ui";
import { tabPathName, tabProgress, tabTitle } from "./titles";
import { setSidebarVisible, sidebarOpen } from "./Sidebar";

function hint(commandId: string): string {
  const c = commandsById.get(commandId);
  const k = c ? bindingsOf(c)[0] : undefined;
  const s = shortcutLabel(k);
  return c ? (s ? `${c.title.replace("...", "")} (${s})` : c.title) : "";
}

/** The sessions' button: it shows and hides the session sidebar (the
 * Session Switcher stays on its key and in the palette). */
function SessionPill() {
  const open = sidebarOpen;
  return (
    <View
      testID="session-pill"
      role="button"
      accessibilityLabel={`Sessions: ${currentSession()?.name ?? ""}`}
      accessibilityState={{ selected: open() }}
      tooltip={hint("view.toggleSidebar")}
      class={`h-[30px] w-[30px] items-center justify-center rounded-full ${
        open() ? "bg-session-pill" : "hover:bg-session-pill"
      }`}
      style={colorTransition()}
      onPress={() => setSidebarVisible(!open())}
    >
      {/* Rex shows the session as a bare stack glyph; its name lives in the tooltip and the switcher. */}
      <Icon name="stack" size={16} tone={open() ? "foreground" : "toolbar-icon"} />
    </View>
  );
}

/** Lit as a drop target for a dragged pane: the accent's ring and wash. */
function dropLitStyle() {
  return { borderColor: color("ring"), backgroundColor: translucent(color("ring"), 0.18) };
}

function TabPill(props: { tab: TabInfo; index: number }) {
  const hovered = signal(false);
  // A pane dragged here moves into this tab.
  let el: any;
  const dropKey = `tab-${props.tab.id}`;
  cleanup(registerTabTarget(dropKey, props.tab.id, () => el));
  const dropLit = () => tabDropKey() === dropKey;
  const active = () => currentTab()?.id === props.tab.id;
  const fill = () => settings().tabsFill;
  const progress = () => tabProgress(props.tab);
  const title = () => tabTitle(props.tab);

  const menu = () =>
    Menu.popup([
      { label: "Rename Tab…", onSelect: () => openPalette({ kind: "renameTab", tab: props.tab.id }) },
      { label: props.tab.muted ? "Unmute Tab" : "Mute Tab", onSelect: () => A.muteTab(props.tab.id, !props.tab.muted) },
      { type: "separator" },
      { label: "Move Tab Left", shortcut: bindingsOf(commandsById.get("tab.moveBackward")!)[0], disabled: props.index === 0, onSelect: () => A.moveTab(props.tab.id, props.index - 1) },
      {
        label: "Move Tab Right",
        shortcut: bindingsOf(commandsById.get("tab.moveForward")!)[0],
        disabled: props.index >= (currentSession()?.tabs.length ?? 1) - 1,
        onSelect: () => A.moveTab(props.tab.id, props.index + 1),
      },
      { type: "separator" },
      { label: "Close Other Tabs", disabled: (currentSession()?.tabs.length ?? 1) < 2, onSelect: () => closeOthers(props.tab.id) },
      { label: "Close Tab", shortcut: bindingsOf(commandsById.get("tab.close")!)[0], onSelect: () => requestCloseTab(props.tab.id) },
    ]);

  return (
    <View
      testID={`tab-${props.index}`}
      ref={(r: any) => (el = r)}
      role="tab"
      accessibilityLabel={title()}
      accessibilityState={{ selected: active() }}
      class={`h-[30px] flex-row items-center overflow-hidden rounded-full pl-[6px] pr-[4px] gap-2.5 border ${
        active()
          ? glassOn()
            ? ""
            : "bg-tab border-tab-border"
          : `border-transparent ${glassOn() ? "hover:bg-glass-hover" : "hover:bg-tab-hover"}`
      } ${fill() ? "flex-1 min-w-[120px] max-w-[320px]" : "w-[240px]"}`}
      style={{
        flexShrink: 1,
        minWidth: 44,
        ...colorTransition(),
        // The glass draws its own edge: the border's point goes to the padding.
        ...(dropLit() ? dropLitStyle() : active() && glassOn() ? { ...selectedGlass(), borderWidth: 0, paddingLeft: 7, paddingRight: 5 } : {}),
      }}
      tooltip={tabPathName(props.tab) || title()}
      onMouseEnter={() => hovered.set(true)}
      onMouseLeave={() => hovered.set(false)}
      onPress={(e: any) => {
        if (e?.clicks === 2) openPalette({ kind: "renameTab", tab: props.tab.id });
        else A.selectTab(props.tab.id);
      }}
      onContextMenu={() => menu()}
    >
      <TabIconStack tab={props.tab} active={active()} size={22} />
      {settings().showTabNumbers ? <Text class="text-[11px] text-fg-muted">{props.index + 1}</Text> : null}
      {/* The whole name, cut off where the pill ends; the tooltip has all of it. */}
      <Text
        class={`flex-1 line-clamp-1 text-[13px] ${active() ? "text-tab-foreground" : "text-tab-foreground-inactive"}`}
        style={{ textOverflow: "clip", flexShrink: 1, minWidth: 0 }}
      >
        {title()}
      </Text>
      {props.tab.muted ? <Icon name="bellOff" size={12} tone="fg-muted" /> : null}
      {/* Rex: the selected tab ends in its menu (•••); a hovered tab offers Close. */}
      {hovered() ? (
        <IconButton testID={`tab-close-${props.index}`} icon="close" label="Close Tab" onPress={() => requestCloseTab(props.tab.id)} />
      ) : active() ? (
        <IconButton testID={`tab-more-${props.index}`} icon="dots" label="Tab Menu" onPress={() => menu()} />
      ) : (
        <View class="w-6" />
      )}
      {progress() != null ? <ProgressBar value={progress()!} class="absolute left-4 right-4 bottom-[3px]" /> : null}
    </View>
  );
}

async function closeOthers(keep: number) {
  const s = currentSession();
  if (!s) return;
  for (const t of s.tabs) if (t.id !== keep) await A.closeTab(t.id);
}

/** The tab bar: above the panes, or below them (Toolbar layout ▸ Below),
 * where the window's buttons and macOS's traffic lights are not its own. */
export function Toolbar(props: { position?: "above" | "below" }) {
  const below = () => props.position === "below";
  const tabs = computed(() => currentSession()?.tabs ?? []);
  let barEl: any;
  cleanup(registerTabTarget("toolbar-bar", null, () => barEl));
  const mac = platform.os === "macos";
  const hidden = () => settings().toolbarBehavior === "hidden";
  return (
    <TitleBar class={`h-[46px] ${hidden() ? "hidden" : ""}`}>
      <View class="flex-1 h-full flex-row items-center gap-2.5" style={{ paddingLeft: mac && !below() ? 6 : 10, paddingRight: ownWindowControls && !below() ? 0 : 8 }}>
        <SessionPill />
        {/* Under glass the selected tab is the one pill of glass, as in the
            sidebar; the strip has none of its own, or the two rims would nest. */}
        {/* The bar's free space: a pane dragged here becomes a tab. */}
        <View
          ref={(r: any) => (barEl = r)}
          class="flex-1 flex-row items-center overflow-hidden px-1 -mx-1 py-1 -my-1 rounded-full border border-transparent"
          style={tabDropKey() === "toolbar-bar" ? { ...colorTransition(), ...dropLitStyle() } : colorTransition()}
        >
          <View
            testID="tab-strip"
            class={`flex-row items-center gap-1.5 overflow-hidden ${glassOn() ? "p-[3px]" : ""}`}
            style={{ flexShrink: 1 }}
          >
            <Each of={tabs()} key={(t) => t.id}>
              {(tab, i) => <TabPill tab={tab()} index={i()} />}
            </Each>
          </View>
        </View>
        {/* Rex keeps these plain glyphs; only the pressed one gets its circle. */}
        <View class="flex-row items-center gap-0.5">
          <IconButton
            variant="toolbar"
            testID="toolbar-activity"
            icon="eye"
            label={hint("view.toggleActivity") || "Show Activity"}
            pressed={overlay()?.kind === "activity"}
            onPress={() => overlay.set(overlay()?.kind === "activity" ? null : { kind: "activity" })}
          />
          <IconButton variant="toolbar" testID="toolbar-palette" icon="command" label={hint("app.commandPalette")} pressed={overlay()?.kind === "palette"} onPress={() => openPalette()} />
          <View class="flex-row items-center" onContextMenu={shellChoices().length > 0 ? () => shellMenu() : undefined}>
            {/* Windows: the ⌄ beside + opens a tab with another shell, as
                Windows Terminal's. */}
            <IconButton
              variant="toolbar"
              testID="toolbar-new-tab"
              icon="plus"
              label={hint("tab.new")}
              onPress={() => A.newTab()}
            />
            {shellChoices().length > 1 ? (
              <IconButton variant="menu" testID="toolbar-new-tab-shell" icon="chevronDown" label="New Tab with Shell" onPress={() => shellMenu()} />
            ) : null}
          </View>
        </View>
        {/* Off macOS the window draws its own buttons, at the bar's end. */}
        {ownWindowControls && !below() ? <WindowControls class="self-start" maximized={windowMaximized()} height={40} /> : null}
      </View>
    </TitleBar>
  );
}

/** The shells a new tab can start, the default first-marked, then the
 * default shell's own choice. */
function shellMenu() {
  const current = settings().shell;
  const isDefault = (id: string) => current === id || (current === "auto" && shellChoices()[0]?.id === id);
  void Menu.popup([
    ...shellChoices().map((c) => ({
      label: isDefault(c.id) ? `${c.name} (Default)` : c.name,
      onSelect: () => newTabWithShell(c.id),
    })),
    { type: "separator" as const },
    {
      label: "Default Shell",
      submenu: [
        { label: `Automatic (${shellChoices()[0]?.name ?? "PowerShell"})`, checked: current === "auto", onSelect: () => setSetting("shell", "auto") },
        ...shellChoices().map((c) => ({ label: c.name, checked: current === c.id, onSelect: () => setSetting("shell", c.id) })),
      ],
    },
  ]);
}

export { paneInfo, layoutPanes };
