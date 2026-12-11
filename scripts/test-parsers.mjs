// Parser tests against trimmed copies of each bank's real promo page. Run: node scripts/test-parsers.mjs
// If a bank redesigns its page and the daily job starts failing, refresh its fixture with the
// "Snapshot promo pages" workflow (it pushes raw pages to the `snapshots` branch) and update the parser.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import * as bpi from "./sources/bpi.mjs";
import * as metrobank from "./sources/metrobank.mjs";
import * as rcbc from "./sources/rcbc.mjs";
import * as eastwest from "./sources/eastwest.mjs";
import * as maya from "./sources/maya.mjs";
import * as hsbc from "./sources/hsbc.mjs";
import { categorize, parseDate, lastDate } from "./lib.mjs";

const load = f => readFile(new URL(`./fixtures/${f}-promos.html`, import.meta.url), "utf8");
const row = p => [p.id, p.title, p.validUntil, p.cards, p.category ?? null];

assert.equal(parseDate("Nov 30, 2026"), "2026-11-30");
assert.equal(parseDate("Sept. 5, 2027"), "2027-09-05");
assert.equal(lastDate("June 1 to November 30, 2026"), "2026-11-30");
assert.equal(lastDate("no date here"), null);

// BPI: title from the card heading (link text is "View details"), date from "Valid until", credit+debit tags
const b = await load("bpi");
assert.deepEqual(bpi.parse(b).map(row), [
  ["bpi-leblanc-hotel-and-resort-promo", "LeBlanc Hotel and Resort Promo", "2027-01-14", "credit+debit", null],
  ["bpi-jewelmer-promo", "Jewelmer Promo", "2027-02-28", "credit+debit", null],
  ["bpi-linden-teak-promo", "Linden Teak Promo", "2026-12-31", "credit+debit", null]
]);
assert.equal(bpi.parse(b)[0].url, "https://www.bpi.com.ph/personal/rewards-and-promotions/promos/leblanc-hotel-and-resort-promo");
assert.equal(bpi.parse(b.replace(/Credit cards/, "Loans")).length, 2, "BPI: non-credit-card promos dropped");

// BPI "Load more" JSON feed (trimmed; same shape as tabshorizontal.model.json): credit card tab only,
// expired dropped, BPI's merchant chips decide the category when the title alone would get it wrong
const bf = bpi.parse(await readFile(new URL("./fixtures/bpi-feed.json", import.meta.url), "utf8"));
assert.deepEqual(bf.map(row), [
  ["bpi-bistro-10-by-acacia-hotel-bacolod-promo", "Bistro 10 by Acacia Hotel Bacolod Promo", "2027-10-14", "credit+debit", "Dining"],
  ["bpi-leblanc-hotel-and-resort-promo", "LeBlanc Hotel and Resort Promo", "2027-01-14", "credit+debit", "Travel"],
  ["bpi-lazada-sale", "Lazada: 12.12 Sale Promo", "2026-12-13", "credit", "Online"],
  ["bpi-flexipayzero-online", "FlexipayZero is now available online", null, "credit", "Online"]
]);
assert.equal(bf[0].url, "https://www.bpi.com.ph/personal/rewards-and-promotions/promos/bistro-10-by-acacia-hotel-bacolod-promo");
assert.ok(bpi.listUrls[0].endsWith("tabshorizontal.model.json?sort=newest&page=1"));

// Metrobank: embedded JSON; promos without credit cards dropped; category from Metrobank's own tags
const m = metrobank.parse(await load("metrobank"));
assert.deepEqual(m.map(row), [
  ["mb-discounts-at-club-haven-boracay-inc", "Up to 45% OFF at Club Haven Boracay Inc.", "2027-04-30", "credit", "Travel"],
  ["mb-discounts-cashback-at-samsung-q4-2026", "7% OFF + 7% CASHBACK at Samsung", "2026-11-29", "credit", "Shopping"]
]);
assert.equal(m[1].url, "https://www.metrobank.com.ph/promos/discounts-cashback-at-samsung-q4-2026");
assert.ok(m[1].cardNames.includes("Titanium Mastercard"));

// RCBC: no dates on the listing
const r = rcbc.parse(await load("rcbc"));
assert.deepEqual(r.map(row)[2], ["rcbc-300mcmsmstore-1126", "Mastercard Mondays at SM Store", null, "credit", null]);
assert.equal(r[0].url, "https://rcbccredit.com/promos/THPPMCTheLoop-1126");

// EastWest: end date (not start date), category from pills
assert.deepEqual(eastwest.parse(await load("eastwest")).map(row)[0],
  ["ew-save-php-200-waltermartcom", "Save Php 200 at WalterMart.com", "2027-06-01", "credit", "Shopping"]);

// Maya: only credit card deals out of the 9 featured ones
const y = maya.parse(await load("maya"));
assert.equal(y.length, 5);
assert.ok(y.every(p => !/crypto|personal loan|smart or tnt/i.test(p.title)));
assert.equal(y[1].validUntil, "2026-12-20");

// HSBC: feeds embedded in the home page (same shape as /sp/api/v1/offers/<Tag>/tags); Premier-only offers
// dropped; exact end dates; links use the site's own slugs; branch coordinates kept for "Near you"
const h = hsbc.parse(await load("hsbc"));
assert.deepEqual(h.map(row), [
  ["hsbc-199", "Supersam: 30% OFF at participating branches", "2026-12-31", "credit", "Dining"],
  ["hsbc-343", "Make your holiday shopping merrier with 12% OFF at the Lazada 12.12 Mega Sale", "2026-12-14", "credit", "Online"],
  ["hsbc-292", "Up to 40% OFF on Samsung products plus PHP1,000 OFF on your first purchase at the Samsung website", "2026-12-26", "credit", "Shopping"]
]);
assert.equal(h[0].url, "https://offers.hsbc.com.ph/offers/199/supersam");
assert.deepEqual(h[0].locs[0], [14.63497, 121.03096]);
assert.equal(hsbc.parse(JSON.stringify({ data: [{ id: 1, name: "X", brand: "Rustan's", end_date: "2026-12-31T15:59:59.999Z", tags: ["Shopping"] }] }))[0].url,
  "https://offers.hsbc.com.ph/offers/1/rustans", "HSBC: API response parsed, apostrophes dropped from slug");

assert.equal(categorize("Lazada: Payday Sale Promo"), "Online");
assert.equal(categorize("LeBlanc Hotel and Resort Promo"), "Travel");
assert.equal(categorize("GAP Promo"), "Shopping");
assert.equal(categorize("Luk Foo Palace by Acacia Hotel Bacolod Promo"), "Dining");
assert.equal(categorize("Rhapsody Asian Fusion by Aria Hotel & Residences Promo"), "Dining");
assert.equal(categorize("Bar Cielo by Alta D' Tagaytay Hotel Promo"), "Dining");
assert.equal(categorize("Aria Hotel & Residences Promo"), "Travel");
console.log("All parser tests passed.");
