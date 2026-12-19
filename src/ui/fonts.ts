// The terminal's font when none is chosen. Meslo LG S ships with the app
// (André Berg's open take on Apple's Menlo; Apache License 2.0,
// assets/fonts/MesloLG-LICENSE.txt); importing a font file registers it
// before the first frame.
//
// It leads where the terminal's canvas draws app-registered fonts: macOS,
// which registers them for the whole process. On Windows NSH's canvas takes
// them only from #5661 on (after 0.9.0), and Linux is not checked yet, so
// there the installed families lead until then: a family the canvas cannot
// find would measure as monospace and draw as a proportional fallback.

import { platform } from "nsh";
import meslo from "../../assets/fonts/MesloLGS-Regular.ttf";
import "../../assets/fonts/MesloLGS-Bold.ttf";
import "../../assets/fonts/MesloLGS-Italic.ttf";
import "../../assets/fonts/MesloLGS-BoldItalic.ttf";
// Nerd Font icons and Powerline separators (Starship, oh-my-posh, eza):
// they live in the Private Use Area, which no system font covers and
// which macOS does not look for in the installed fonts, so without it a
// prompt full of them draws as boxes. Symbols only (Nerd Fonts, MIT;
// assets/fonts/SymbolsNerdFont-LICENSE.txt), last in every family list.
import symbols from "../../assets/fonts/SymbolsNerdFontMono-Regular.ttf";

/** The bundled family ("Meslo LG S"). */
export const BUNDLED_FONT: string = meslo || "Meslo LG S";

/** The bundled Nerd Font symbols ("Symbols Nerd Font Mono"). */
export const SYMBOLS_FONT: string = symbols || "Symbols Nerd Font Mono";

/** Whether the canvas draws registered fonts, so the bundled one can lead. */
// TODO: add Windows with the NSH release that has #5661.
const CANVAS_DRAWS_BUNDLED_FONTS = platform.os === "macos";

const installed: string[] =
  platform.os === "windows" ? ["Cascadia Mono", "Consolas"] : platform.os === "macos" ? ["SF Mono", "Menlo"] : ["DejaVu Sans Mono", "Liberation Mono"];

/** The default family list, best first. */
export const TERMINAL_FONTS: string[] = CANVAS_DRAWS_BUNDLED_FONTS ? [BUNDLED_FONT, ...installed] : [...installed, BUNDLED_FONT];

/** The name Settings shows for the default family. */
export const TERMINAL_FONT: string = TERMINAL_FONTS[0];

/** The terminal's family list: the person's font, the fallback fonts, then
 * the defaults. The terminal measures its cells in the first installed
 * monospaced family of the list, so a font that is not installed gives way
 * to a default, and draws what that family lacks (CJK, symbols, emoji) from
 * the other families, in this order: the fallbacks, usually proportional
 * (PingFang SC, Microsoft YaHei), come before the defaults, and the Nerd
 * Font symbols come last, for the icons no other family has. */
export function terminalFamilies(family: string, fallbacks: string[]): string {
  return [family, ...fallbacks, ...TERMINAL_FONTS, SYMBOLS_FONT].filter(Boolean).join(", ");
}
