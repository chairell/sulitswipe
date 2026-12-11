// BPI: the promos page only server-renders the first 12 promos per tab; its "Load more" button pages
// through a JSON feed (AEM model.json), 12 promos per page. We read the "Credit cards" tab of that feed,
// page by page, until a page adds nothing new. Each item carries BPI's own merchant category ("chips"),
// which we use to pick the app category (so "Bistro 10 by Acacia Hotel" lands in Dining, not Travel).
// The old HTML listing parser is kept as a fallback in case the feed URL changes.
import { cards, link, pick, lastDate, parseDate, clean, categorize } from "../lib.mjs";
export const bank = "BPI";
const FEED = "https://www.bpi.com.ph/content/bpi/ph/en/personal/rewards-and-promotions/promos/jcr:content/root/container/tabshorizontal.model.json";
export const listUrls = Array.from({ length: 40 }, (_, i) => `${FEED}?sort=newest&page=${i + 1}`);
export const stopWhenNoNew = true;   // stop paging once a page adds nothing new
const BASE = "https://www.bpi.com.ph";

// BPI merchant category chip -> app category. Generic chips (Shopping, Installments) map to null
// so the promo title decides (e.g. a grocery store promo tagged "Shopping and essentials").
const CHIP = {
  "restaurants": "Dining", "online": "Online", "travel and leisure": "Travel",
  "health and wellness": "Drugstore", "shopping": null, "shopping and essentials": null, "installments": null
};

export function categoryFrom(title, chips = []) {
  const fromTitle = categorize(title);
  const fromChips = chips.map(c => CHIP[String(c).trim().toLowerCase()]).filter(Boolean);
  if (!fromChips.length || fromChips.includes(fromTitle)) return fromTitle;
  return fromChips[0];
}

export function parse(text, pageUrl = listUrls[0]) {
  return /^\s*\{/.test(text) ? parseFeed(text) : parseHtml(text, pageUrl);
}

function parseFeed(text) {
  const d = JSON.parse(text), out = [];
  const tab = (d.mapArticle || {})["Credit cards"];
  const list = (Array.isArray(tab) ? tab[0] : tab)?.listPage || [];
  for (const it of list) {
    if (!it || it.expiredPage === true || !it.viewArticleLink) continue;
    const path = String(it.viewArticleLink).replace(/\.html$/, "").replace(/\/$/, "");
    const slug = path.split("/").pop();
    if (!slug) continue;
    const title = clean(it.heading || it.viewArticlOgTitle || slug);
    const tags = (it.primaryTags || []).join(" ");
    const end = parseDate(it.promotionEndDate || "") || parseDate(it.promoExpiryDate || "");
    out.push({ id: "bpi-" + slug, bank, title, url: /^https?:/.test(path) ? path : BASE + path,
      validUntil: end, cards: /debit/i.test(tags) ? "credit+debit" : "credit",
      category: categoryFrom(title, it.chips || []) });
  }
  return out;
}

// Fallback: server-rendered list (class "article-page-cont"), tag line + "Valid until <date>" + title.
function parseHtml(html, pageUrl) {
  const out = [];
  for (const c of cards(html, /<div class="article-page-cont/)) {
    const l = link(c, /\/rewards-and-promotions\/promos\/([a-z0-9-]+)$/i, pageUrl);
    const tags = pick(c, /<p class="tab-name-cont">([\s\S]*?)<\/p>/);
    if (!l || (tags && !/credit cards?/i.test(tags))) continue;   // credit card promos (or untagged) only
    const title = pick(c, /<p class="tab-head-cont">([\s\S]*?)<\/p>/) || (c.match(/data-og-title="([^"]+)"/) || [])[1] || l.slug;
    out.push({ id: "bpi-" + l.slug, bank, title: clean(title), url: l.url,
      validUntil: lastDate(pick(c, /<p class="tab-date-cont">([\s\S]*?)<\/p>/)),
      cards: /debit/i.test(tags) ? "credit+debit" : "credit" });
  }
  return out;
}
