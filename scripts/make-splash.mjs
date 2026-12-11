// Makes the launch screens iPhone and iPad show while Sulit Swipe opens from the home screen,
// plus the maskable Android icon. Run once after a design change:
//   npm i -g playwright   (or use any machine with Playwright)   then   node scripts/make-splash.mjs
// Writes splash/*.png and prints the <link> tags that go in index.html.
import { createRequire } from "node:module";
import { readFile, mkdir, writeFile } from "node:fs/promises";
const { chromium } = createRequire(process.cwd() + "/")("playwright");

// [CSS width, CSS height, pixel ratio, devices]. Portrait only; Safari picks the one matching the screen.
export const DEVICES = [
  [320, 568, 2, "iPhone SE (1st gen)"], [375, 667, 2, "iPhone SE 2/3, 6–8"], [414, 736, 3, "iPhone 6–8 Plus"],
  [375, 812, 3, "iPhone X, XS, 11 Pro, 12/13 mini"], [414, 896, 2, "iPhone XR, 11"], [414, 896, 3, "iPhone XS Max, 11 Pro Max"],
  [390, 844, 3, "iPhone 12–14, 16e"], [428, 926, 3, "iPhone 12/13 Pro Max, 14 Plus"], [393, 852, 3, "iPhone 14 Pro, 15, 15 Pro, 16"],
  [430, 932, 3, "iPhone 14 Pro Max, 15 Plus/Pro Max, 16 Plus"], [402, 874, 3, "iPhone 16 Pro, 17, 17 Pro"],
  [440, 956, 3, "iPhone 16/17 Pro Max"], [420, 912, 3, "iPhone Air"],
  [768, 1024, 2, "iPad 9.7\", mini 4/5"], [744, 1133, 2, "iPad mini 6/7"], [810, 1080, 2, "iPad 10.2\""], [820, 1180, 2, "iPad 10th gen, Air 4/5"],
  [834, 1194, 2, "iPad Pro 11\""], [1024, 1366, 2, "iPad Pro 12.9\""]
];

const root = new URL("..", import.meta.url);
const icon = await readFile(new URL("icon.svg", root), "utf8");
// The card mark without its rounded tile, for drawing straight onto the red background.
const mark = icon.replace(/<rect width="512" height="512"[^>]*\/>/, "");

// ed = null for the main app, or { tag, tagline } for a bank edition (adds a text label under the name).
const page = (dark, w, ed) => `<!doctype html><html><head><style>
  html,body{margin:0;height:100%}
  body{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:${w * 0.02}px;
    background:${dark ? "#16111f" : "#ff4d2e"};font-family:"Inter Display","Inter",-apple-system,system-ui,sans-serif;text-align:center}
  .art{width:${Math.min(w * (dark ? 0.42 : 0.52), dark ? 260 : 320)}px;height:${Math.min(w * (dark ? 0.42 : 0.52), dark ? 260 : 320)}px}
  .art svg{width:100%;height:100%;display:block}
  h1{margin:${w * 0.03}px 0 0;font-size:${Math.min(w * 0.115, 62)}px;font-weight:900;letter-spacing:-.03em;color:${dark ? "#ff4d2e" : "#fff"}}
  p{margin:0;font-size:${Math.min(w * 0.045, 24)}px;font-weight:600;color:${dark ? "#a59cb6" : "rgba(255,255,255,.85)"}}
  .ed{margin:-${w * 0.01}px 0 ${w * 0.015}px;font-size:${Math.min(w * 0.04, 21)}px;font-weight:800;letter-spacing:.22em;color:${dark ? "#fff" : "#ffd23f"}}
  </style></head><body><div class="art">${dark ? icon : mark}</div><h1>Sulit Swipe</h1>${ed ? `<div class="ed">${ed.tag}</div>` : ""}<p>${ed ? ed.tagline : "Which card should you swipe?"}</p></body></html>`;

// Bank editions get their own launch screens in splash/<id>/ (see scripts/make-editions.mjs).
export const EDITIONS = [{ id: "bpi", tag: "BPI EDITION", tagline: "Which BPI card should you swipe?" }];

await mkdir(new URL("splash/", root), { recursive: true });
const b = await chromium.launch();
const links = [];
for (const ed of [null, ...EDITIONS]) {
  if (ed) await mkdir(new URL(`splash/${ed.id}/`, root), { recursive: true });
  for (const [w, h, r, name] of DEVICES) for (const dark of [false, true]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: r });
  const p = await ctx.newPage(); await p.setContent(page(dark, w, ed)); await p.waitForTimeout(50);
  const file = `splash/${ed ? ed.id + "/" : ""}${dark ? "dark" : "light"}-${w * r}x${h * r}.png`;
  await p.screenshot({ path: new URL(file, root).pathname }); await ctx.close();
  if (!ed) links.push(`<link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: portrait) and (prefers-color-scheme: ${dark ? "dark" : "light"})" href="${file}"><!-- ${name}${dark ? ", dark" : ""} -->`);
  }
}
// Android maskable icon: the mark inside the central safe-zone circle (80%) on a full-bleed red square.
{ const ctx = await b.newContext({ viewport: { width: 512, height: 512 } }); const p = await ctx.newPage();
  await p.setContent(`<body style="margin:0;background:#ff4d2e;display:grid;place-items:center;height:512px"><div style="width:310px;height:310px">${mark.replace("<svg ", '<svg width="310" height="310" ')}</div></body>`);
  await p.screenshot({ path: new URL("icon-maskable-512.png", root).pathname }); await ctx.close(); }
await b.close();
await writeFile(new URL("splash/links.html", root), links.join("\n") + "\n");
console.log(`Made ${links.length} launch screens. Tags written to splash/links.html.`);
