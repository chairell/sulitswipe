// HSBC: offers.hsbc.com.ph is a SvelteKit site backed by a JSON API, one feed per category tag:
//   /sp/api/v1/offers/<Tag>/tags?page=N  ->  { data: [...], next_page, total_page, total_result }
// Each offer has an exact end_date, a brand (merchant), tags and, for many, branch locations with coordinates.
// The home page embeds page 1 of every tag feed, so it's the fallback if the API refuses us.
import { clean, categorize } from "../lib.mjs";
export const bank = "HSBC";
const BASE = "https://offers.hsbc.com.ph";
// Offers tagged Premier are for HSBC Premier customers only, so they're skipped even when also tagged Dining etc.
const TAGS = ["Dining", "Travel", "Shopping", "Electronics and Appliances"];
export const listUrls = [BASE + "/"];

const slug = s => String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/['’‘`]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
// Same slugs as the site's own links (made from the brand, apostrophes dropped).
// "2026-12-31T15:59:59.999Z" is end of day in Manila -> "2026-12-31"
const phDate = iso => { const t = Date.parse(iso); return isNaN(t) ? null : new Date(t + 8 * 3600e3).toISOString().slice(0, 10); };

function title(o) {
  const name = clean(o.name || ""), brand = clean(o.brand || "");
  // Brand is usually the merchant ("Old Navy"); sometimes it's a full headline, which reads better on its own.
  if (!brand) return name;
  if (brand.length > 45 || /%|off\b|free|get |enjoy/i.test(brand)) return brand;
  return norm(name).includes(norm(brand)) ? name : `${brand}: ${name}`;
}
const norm = s => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

export function categoryFor(o, t) {
  const tags = o.tags || [];
  if (tags.includes("Dining")) return "Dining";
  if (tags.includes("Travel")) return "Travel";
  return categorize(t) == "Online" ? "Online" : "Shopping";   // Shopping / Electronics feeds; Lazada etc. -> Online
}

export function fromOffers(list) {
  const out = [];
  for (const o of list || []) {
    if (!o || o.hidden || !o.id) continue;
    const tags = o.tags || [];
    if (!tags.some(t => TAGS.includes(t)) || tags.includes("Premier")) continue;   // Premier-tagged offers need HSBC Premier
    if (/\bHSBC Premier\b/i.test(`${o.name} ${o.brand} ${o.body || ""}`) && !/\bHSBC Credit Card/i.test(`${o.name} ${o.body || ""}`)) continue;
    const t = title(o);
    const p = { id: "hsbc-" + o.id, bank, title: t, url: `${BASE}/offers/${o.id}/${slug(o.brand || o.name || t)}`,
      validUntil: phDate(o.end_date), cards: "credit", category: categoryFor(o, t) };
    const locs = (o.locations || []).filter(l => isFinite(l.latitude) && isFinite(l.longitude))
      .map(l => [+(+l.latitude).toFixed(5), +(+l.longitude).toFixed(5)]);
    if (locs.length) p.locs = locs.slice(0, 60);
    out.push(p);
  }
  return out;
}

// Parses either an API response ({data:[...]}) or the home page HTML with its embedded feeds.
export function parse(text) {
  if (/^\s*\{/.test(text)) return fromOffers(JSON.parse(text).data);
  const out = [];
  for (const m of text.matchAll(/<script type="application\/json" data-sveltekit-fetched data-url="([^"]+)"[^>]*>([\s\S]*?)<\/script>/g)) {
    if (!/\/offers\//.test(m[1])) continue;
    try { const outer = JSON.parse(m[2]); out.push(...fromOffers(JSON.parse(outer.body).data)); } catch {}
  }
  return out;
}

// Walks every page of every tag feed. Falls back to the home page if the API gives nothing.
export async function fetchAll(get) {
  const found = new Map(), errors = [];
  for (const tag of TAGS) for (let page = 1; page <= 10; page++) {
    try {
      const d = JSON.parse(await get(`${BASE}/sp/api/v1/offers/${encodeURIComponent(tag)}/tags?page=${page}`));
      for (const p of fromOffers(d.data)) if (!found.has(p.id)) found.set(p.id, p);
      await new Promise(r => setTimeout(r, 700));
      if (!d.next_page || page >= (d.total_page || 1)) break;
    } catch (e) { errors.push(String(e.message || e)); break; }
  }
  if (!found.size) for (const p of parse(await get(listUrls[0]))) if (!found.has(p.id)) found.set(p.id, p);
  return { promos: [...found.values()], errors };
}
