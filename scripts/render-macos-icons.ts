// Renders the app's icons from assets/icons/*.svg: assets/icon/icon-macos.png
// and assets/icon/icon.png (the default, Green Graphite, 1024 px, bundled by
// `nsh package` for macOS and for Windows and Linux) and
// assets/icon/variants/<id>-macos.png (512 px, the Dock's icon while Nex runs).
//
// Apple's macOS template puts the tile at 824 of 1024 pixels, centered, with
// the rest for the shadow. The SVGs already draw the tile with a margin (28…484
// of 512), so the viewBox is cropped to put that tile at 824/1024. Scaling the
// whole SVG canvas to 824 instead applies the margin twice, and the icon shows
// smaller than the others in the Dock.
//
//   bun add --no-save @resvg/resvg-js && bun scripts/render-macos-icons.ts

import { Resvg } from "@resvg/resvg-js";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const TILE = { from: 28, to: 484 }; // the tile in the SVGs' 512 viewBox
const SHARE = 824 / 1024;

function render(svgPath: string, out: string, size: number) {
  const tile = TILE.to - TILE.from;
  const width = tile / SHARE;
  const x = (TILE.from + TILE.to) / 2 - width / 2;
  const svg = readFileSync(svgPath, "utf8").replace(/viewBox="[^"]+"/, `viewBox="${x} ${x} ${width} ${width}"`);
  writeFileSync(out, new Resvg(svg, { fitTo: { mode: "width", value: size } }).render().asPng());
}

const icons = join(root, "assets/icons");
for (const file of readdirSync(icons).filter((f) => f.endsWith(".svg"))) {
  const id = file.replace(/^nex-icon-/, "").replace(/\.svg$/, "");
  render(join(icons, file), join(root, "assets/icon/variants", `${id}-macos.png`), 512);
}
const byDefault = join(icons, "nex-icon-green-graphite.svg");
render(byDefault, join(root, "assets/icon/icon-macos.png"), 1024);
writeFileSync(join(root, "assets/icon/icon.png"), new Resvg(readFileSync(byDefault, "utf8"), { fitTo: { mode: "width", value: 1024 } }).render().asPng());
