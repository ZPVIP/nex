// Settings' sidebar tiles drawn whole, as SVG art: the categories whose
// tile is more than a gradient and a white glyph. Each follows the tile
// anatomy in docs/DESIGN.md ("Icons ▸ Settings tiles"): a 20 pt rounded square in a hue
// no other tile uses, a soft top sheen, a hairline rim, and one signature
// effect. The canvas is 40 × 40 (2 units a point); glyphs are Lucide's
// 24-unit paths, centred at 12 pt, stroked at 2.25 as `Icon` draws them.

function svg(body: string): string {
  return `data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 40 40'>${body}</svg>`,
  )}`;
}

/** The tile: a top-to-bottom gradient, a sheen over its upper half and a
 * light hairline rim, as the other tiles' Liquid Glass. */
function tile(id: string, hi: string, lo: string): string {
  return (
    `<defs>` +
    `<linearGradient id='${id}' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='${hi}'/><stop offset='1' stop-color='${lo}'/></linearGradient>` +
    `<linearGradient id='${id}-sheen' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#fff' stop-opacity='0.22'/><stop offset='0.55' stop-color='#fff' stop-opacity='0'/></linearGradient>` +
    `</defs>` +
    `<rect width='40' height='40' rx='10' fill='url(#${id})'/>` +
    `<rect width='40' height='40' rx='10' fill='url(#${id}-sheen)'/>` +
    `<rect x='0.5' y='0.5' width='39' height='39' rx='9.5' fill='none' stroke='#fff' stroke-opacity='0.14'/>`
  );
}

/** A 24-unit Lucide glyph centred on the tile; `under` draws it as a
 * shadow or halo: moved down by `dy`, at `opacity`, `width` thick. */
function glyph(paths: string, stroke: string, under?: { dy?: number; opacity: number; width?: number }): string {
  const dy = 8 + (under?.dy ?? 0);
  const fade = under ? ` stroke-opacity='${under.opacity}'` : "";
  return `<g transform='translate(8 ${dy})' fill='none' stroke='${stroke}' stroke-width='${under?.width ?? 2.25}'${fade} stroke-linecap='round' stroke-linejoin='round'>${paths}</g>`;
}

const PUZZLE =
  "<path d='M15.39 4.39a1 1 0 0 0 1.68-.474 2.5 2.5 0 1 1 3.014 3.015 1 1 0 0 0-.474 1.68l1.683 1.682a2.414 2.414 0 0 1 0 3.414L19.61 15.39a1 1 0 0 1-1.68-.474 2.5 2.5 0 1 0-3.014 3.015 1 1 0 0 1 .474 1.68l-1.683 1.682a2.414 2.414 0 0 1-3.414 0L8.61 19.61a1 1 0 0 0-1.68.474 2.5 2.5 0 1 1-3.014-3.015 1 1 0 0 0 .474-1.68l-1.683-1.682a2.414 2.414 0 0 1 0-3.414L4.39 8.61a1 1 0 0 1 1.68.474 2.5 2.5 0 1 0 3.014-3.015 1 1 0 0 1-.474-1.68l1.683-1.682a2.414 2.414 0 0 1 3.414 0z'/>";

const GLOBE =
  "<circle cx='12' cy='12' r='10'/><path d='M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20'/><path d='M2 12h20'/>";

const HAMMER =
  "<path d='m15 12-9.373 9.373a1 1 0 0 1-3.001-3L12 9'/><path d='m18 15 4-4'/><path d='m21.5 11.5-1.914-1.914A2 2 0 0 1 19 8.172v-.344a2 2 0 0 0-.586-1.414l-1.657-1.657A6 6 0 0 0 12.516 3H9l1.243 1.243A6 6 0 0 1 12 8.485V10l2 2h1.172a2 2 0 0 1 1.414.586L18.5 14.5'/>";

/** Plugins (Rex's Integrations): a graphite tile whose puzzle piece is lit
 * pink → violet → blue, over a faint halo of the same light. */
const PLUGINS = svg(
  tile("p", "#3b3c40", "#1b1c1f") +
    `<defs><linearGradient id='pg' gradientUnits='userSpaceOnUse' x1='2' y1='2' x2='22' y2='22'>` +
    `<stop offset='0' stop-color='#ff5cb0'/><stop offset='0.5' stop-color='#a95cff'/><stop offset='1' stop-color='#3d8bff'/>` +
    `</linearGradient></defs>` +
    glyph(PUZZLE, "url(#pg)", { opacity: 0.28, width: 5 }) +
    glyph(PUZZLE, "url(#pg)"),
);

/** Remote Hosts: Rex's magenta tile with a white globe, carrying a mint
 * "connected" light at its shoulder. */
const REMOTE = svg(
  tile("r", "#d64dfe", "#ab00ff") +
    glyph(GLOBE, "#5a0087", { dy: 1, opacity: 0.35 }) +
    glyph(GLOBE, "#fff") +
    `<circle cx='30.5' cy='9.5' r='5' fill='#bb22ff'/>` +
    `<circle cx='30.5' cy='9.5' r='3.4' fill='#4cf2b8'/>` +
    `<circle cx='29.6' cy='8.6' r='1.1' fill='#fff' fill-opacity='0.7'/>`,
);

/** Developer: a warm amber workshop tile with a dark hammer, the one light
 * tile with a dark glyph besides General's silver. */
const DEVELOPER = svg(
  tile("d", "#ffd866", "#f59c12") +
    glyph(HAMMER, "#fff", { dy: 1, opacity: 0.45 }) +
    glyph(HAMMER, "#4a2a00"),
);

export const SETTINGS_ART = {
  plugins: PLUGINS,
  remote: REMOTE,
  developer: DEVELOPER,
} as const;
