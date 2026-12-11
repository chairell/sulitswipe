let S;
// Storage key kept from the app's first name (Kaskas!) so existing wallets carry over.
try { S = JSON.parse(localStorage.kaskas || "null"); } catch (e) { S = null; }
S = Object.assign({ owned: [], cat: "Dining", merch: "", amts: [], guide: 0, mileVal: 0.5, prog: "", conds: {}, picks: {} }, S || {});
S.picks = S.picks || {};
S.owned = S.owned.filter(id => CARDS.some(c => c.id == id));   // drop cards from older versions
if (!CATS.includes(S.cat)) S.cat = "Dining";
S.merch = "";   // shop input removed for now; merchant bonuses stay in the data for later

const $ = id => document.getElementById(id);
const save = () => { try { localStorage.kaskas = JSON.stringify(S); } catch (e) {} };
const peso0 = n => "₱" + Math.round(n).toLocaleString("en-PH");
const peso = n => "₱" + n.toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const pct = (v, a) => (v / a * 100).toFixed(2) + "%";
const num = n => (+n.toFixed(2)).toLocaleString("en-PH");
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));

const MAXAMT = 100000;
const toAmt = v => { const a = (v / 1000) ** 2 * MAXAMT; return a < 1000 ? Math.round(a / 10) * 10 : a < 10000 ? Math.round(a / 50) * 50 : Math.round(a / 500) * 500; };
const toSlider = a => Math.min(1000, Math.round(Math.sqrt(a / MAXAMT) * 1000));
// The amount box shows thousands separators (12,500), so read and write it through these helpers.
const getAmt = () => +$("amt").value.replace(/[^\d.]/g, "") || 0;
const fmtAmt = a => a ? a.toLocaleString("en-PH", { maximumFractionDigits: 2 }) : "";
function setAmtBox(a) { $("amt").value = fmtAmt(a); }
function slid() { setAmtBox(toAmt(+$("slider").value)); compare(false); }
function amtTyped() {
  // Reformat while typing and keep the cursor after the same digit.
  const el = $("amt"), pos = el.selectionStart ?? el.value.length;
  const digitsBefore = el.value.slice(0, pos).replace(/[^\d.]/g, "").length;
  let raw = el.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");   // one decimal point only
  const [whole, dec] = raw.split(".");
  el.value = (whole ? (+whole).toLocaleString("en-PH") : (dec != null ? "0" : "")) + (dec != null ? "." + dec.slice(0, 2) : "");
  let i = 0, seen = 0;
  while (i < el.value.length && seen < digitsBefore) { if (/[\d.]/.test(el.value[i])) seen++; i++; }
  try { el.setSelectionRange(i, i); } catch (e) {}
  $("slider").value = toSlider(getAmt()); compare(false);
}
function setAmt(a) { setAmtBox(a); $("slider").value = toSlider(a); compare(true); }


// ── Navigation ──
const TITLES = { compare: ["Sulit Swipe", "Which card should you swipe?"], promos: ["Promos", ""], cards: ["My cards", "Add the cards in your wallet"], settings: ["Settings", ""] };
let tab = "compare";
function go(t) {
  if (t == tab) { window.scrollTo({ top: 0, behavior: "smooth" }); return; }
  tab = t;
  for (const v of ["compare", "promos", "cards", "settings"]) { $("v-" + v).classList.toggle("active", v == t); $("t-" + v).classList.toggle("on", v == t); }
  document.body.classList.toggle("c", t == "compare");
  $("title").textContent = TITLES[t][0]; $("title").classList.toggle("brand", t == "compare");
  $("subtitle").textContent = t == "cards" ? `${S.owned.length} card${S.owned.length == 1 ? "" : "s"} in your wallet` : TITLES[t][1];
  if (t == "compare") { compare(false); }
  if (t == "cards") renderCards();
  if (t == "promos") { PLIM = 20; renderPromoPage(); }
  if (t == "settings") { $("mileVal").value = S.mileVal; $("prog").value = S.prog; }
  window.scrollTo(0, 0);
  sizeDock();
}
function sizeDock() { document.documentElement.style.setProperty("--dock-h", $("dock").offsetHeight + "px"); }
let toastT;
// Optional action button, e.g. toast("Removed", "Undo", () => ...).
function toast(t, label, fn) {
  const el = $("toast");
  el.textContent = t;
  if (label) { const b = document.createElement("button"); b.textContent = label; b.onclick = () => { el.classList.remove("show"); fn(); }; el.append(b); }
  el.classList.toggle("act", !!label); el.classList.add("show");
  clearTimeout(toastT); toastT = setTimeout(() => el.classList.remove("show"), label ? 5000 : 2600);
}

// ── Compare dock ──
const ICON = { Dining: "🍽️", Groceries: "🛒", Drugstore: "💊", Fuel: "⛽", Shopping: "🛍️", Online: "📦", Transport: "🚕", Travel: "✈️", Overseas: "🌏", Bills: "🧾", Other: "💳" };
function setCat(c) { S.cat = c; save(); renderCats(); compare(false); }
function renderCats() {
  $("cats").innerHTML = CATS.map(c => `<button class="chip ${c == S.cat ? "on" : ""}" onclick="setCat('${c}')">${ICON[c] || ""} ${c}</button>`).join("");
  const on = $("cats").querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest", inline: "nearest" });
}
function renderQuick() {
  $("quick").innerHTML = S.amts.map(a => `<button class="chip" onclick="setAmt(${a})">${peso0(a)}</button>`).join("");
}

// ── My cards ──
const BANK_COLOR = { BPI: "#b11116", BDO: "#0033a0", UnionBank: "#f37021", Metrobank: "#1f4eae", Maya: "#00a76f", MariBank: "#ff7a1a", PNB: "#00296b", EastWest: "#6c2d82", RCBC: "#0072bc", HSBC: "#db0011" };
const sw = (on, fn, sm) => `<label class="switch ${sm ? "sm" : ""}" onclick="event.stopPropagation()"><input type="checkbox" ${on ? "checked" : ""} onchange="${fn}"><i></i></label>`;
function cardOptions(c) {
  let h = "";
  if (c.choose) h += `<div class="ol">Your ${c.choose.n} bonus categories (${c.choose.mult}x points)</div><div class="chips">${Object.keys(c.choose.options).map(o =>
    `<button class="chip ${picks(c).includes(o) ? "on" : ""}" onclick="togglePick('${c.id}','${o}')">${esc(o)}</button>`).join("")}</div>`;
  if (c.cond) h += `<div class="orow"><span>${esc(c.cond.label)}</span>${sw(S.conds[c.id], `toggleCond('${c.id}')`, 1)}</div>`;
  return h ? `<div class="opts">${h}</div>` : "";
}
function cardRow(c, withOpts) {
  const on = S.owned.includes(c.id);
  return `<div class="item"><div class="row"><span class="dot" style="background:${BANK_COLOR[c.bank] || "#999"}"></span>
    <div class="lbl">${esc(c.name)}<small>${esc(c.bank)} · ${c.type == "cash" ? "Cashback" : c.type == "miles" ? "Airline miles" : "Points"}</small></div>
    ${on ? `<button class="wbtn rm" onclick="removeCard('${c.id}')" aria-label="Remove ${esc(c.name)} from your wallet">Remove</button>`
         : `<button class="wbtn add" onclick="addCard('${c.id}')" aria-label="Add ${esc(c.name)} to your wallet">＋ Add</button>`}</div>${withOpts && on ? cardOptions(c) : ""}</div>`;
}
function renderCards() {
  const q = $("q").value.trim().toLowerCase();
  const match = c => !q || (c.name + " " + c.bank).toLowerCase().includes(q);
  const mine = CARDS.filter(c => S.owned.includes(c.id) && match(c));
  let h = "";
  if (mine.length) h += `<div class="sect">In your wallet</div><div class="group">${mine.map(c => cardRow(c, true)).join("")}</div>`;
  for (const b of BANKS) {
    const list = CARDS.filter(c => c.bank == b && !S.owned.includes(c.id) && match(c));
    if (list.length) h += `<div class="sect">${b}</div><div class="group">${list.map(c => cardRow(c, false)).join("")}</div>`;
  }
  if (!h) h = `<div class="empty"><div class="big">🔍</div><h2>No cards found</h2><p class="small">Try a bank name like "BPI" or a card like "Platinum".</p></div>`;
  $("cardsList").innerHTML = h;
  $("ownedCount").textContent = S.owned.length || "";
  if (tab == "cards") $("subtitle").textContent = `${S.owned.length} card${S.owned.length == 1 ? "" : "s"} in your wallet`;
}
function addCard(id) {
  if (!S.owned.includes(id)) S.owned = [...S.owned, id];
  save(); renderCards();
  toast(`${CARDS.find(c => c.id == id).name} added to your wallet`);
}
function removeCard(id) {
  const i = S.owned.indexOf(id); if (i < 0) return;
  S.owned = S.owned.filter(x => x != id); save(); renderCards();
  toast(`${CARDS.find(c => c.id == id).name} removed`, "Undo", () => {
    if (!S.owned.includes(id)) { S.owned.splice(Math.min(i, S.owned.length), 0, id); save(); renderCards(); }
  });
}
function picks(c) { return S.picks[c.id] || c.choose.def; }
function togglePick(id, opt) {
  const c = CARDS.find(x => x.id == id), cur = picks(c);
  if (cur.includes(opt)) S.picks[id] = cur.filter(x => x != opt);
  else if (cur.length >= c.choose.n) return toast(`You can pick ${c.choose.n}. Tap one to remove it first.`);
  else S.picks[id] = [...cur, opt];
  save(); renderCards();
}
function toggleCond(id) { S.conds[id] = !S.conds[id]; save(); }
// Miles programmes, matched against each redemption option's programme name in cards.js.
const PROGS = [
  { k: "mabuhay", label: "PAL Mabuhay Miles", re: /mabuhay/i },
  { k: "asia", label: "Asia Miles", re: /asia miles/i },
  { k: "krisflyer", label: "KrisFlyer", re: /krisflyer/i },
  { k: "airasia", label: "airasia rewards", re: /airasia/i },
  { k: "maya", label: "Maya Miles", re: /maya miles/i }
];
const progOk = name => { const p = PROGS.find(x => x.k == S.prog); return !p || p.re.test(name || ""); };
const progLabel = () => (PROGS.find(x => x.k == S.prog) || {}).label || "";
function setProg() { S.prog = $("prog").value; save(); compare(false); toast(S.prog ? `Comparing with ${progLabel()} only` : "Comparing all miles programmes"); }
function setMileVal() { const v = +$("mileVal").value; if (v >= 0) { S.mileVal = v; save(); toast("Saved"); } }
function resetCards() {
  if (!confirm("Remove all cards from your wallet?")) return;
  S.owned = []; S.conds = {}; S.picks = {}; save(); renderCards(); toast("Cleared");
}

// ── The engine: earn → conversion → redemption value ──
// Returns the value plus the three layers, notes for the breakdown, and short badges for caps and conditions.
function calc(c, cat, a, m) {
  const cond = c.cond && S.conds[c.id] ? c.cond : null;
  const notes = [], badges = [];
  if (c.note) notes.push(c.note);
  if (c.cap) badges.push({ t: `Cap ${peso0(c.cap)}/cycle`, d: `Rewards are capped at ${c.capNote || peso0(c.cap) + " per cycle"}.` });
  else if (c.capNote) badges.push({ t: /year/.test(c.capNote) ? "Annual cap" : /month/.test(c.capNote) ? "Monthly cap" : "Cap", d: `Capped at ${c.capNote}.` });
  if (c.minTxn) badges.push({ t: `${peso0(c.minTxn)} min receipt`, warn: a < c.minTxn, d: `Earns only on single receipts of ${peso0(c.minTxn)} or more.` });
  if (c.cond) badges.push(cond ? { t: "✓ Spend condition on", d: `Using the higher rate because you ticked: "${c.cond.label}". Change it in My cards.` }
                              : { t: "Needs min. spend", warn: true, d: `Top rate needs: "${c.cond.label}". If you usually do, tick it in My cards.` });
  if (c.minTxn && a < c.minTxn) {
    return { earned: `Nothing below ${peso0(c.minTxn)} per receipt`, conv: "—", redeem: "—", value: 0, notes, badges };
  }
  if (c.type == "cash") {
    const rates = Object.assign({}, c.rates, cond && cond.rates);
    const merch = Object.assign({}, c.merch, cond && cond.merch);
    let r = rates[cat] ?? rates.Other ?? 0;
    if (m && merch[m] != null) r = merch[m];
    if (m && c.merchTiers && c.merchTiers[m]) { const t = c.merchTiers[m].find(([min]) => a >= min); if (t) r = t[1]; }
    let v = a * r;
    if (c.cap && v > c.cap) { v = c.cap; badges.unshift({ t: "Capped", warn: true, d: `This purchase would earn more, but the cap limits it to ${peso0(c.cap)}.` }); }
    return { earned: `${peso(v)} cashback (${(r * 100).toFixed(1)}%)`, conv: "None — goes straight to your bill",
      redeem: "Credited to your statement", value: v, notes, badges };
  }
  // points / miles
  const per = (m && c.perMerch && c.perMerch[m]) || (c.perCat && c.perCat[cat]) || c.per;
  let mult = (c.mult && c.mult[cat]) || 1;
  if (c.choose && picks(c).some(o => c.choose.options[o].includes(cat))) mult = c.choose.mult;
  const units = Math.floor(a / per) * mult;
  const unit = c.type == "miles" ? "mile" : "point";
  const opts = c.redeem.map(o => o.kind == "cash"
    ? { o, v: units * o.val, conv: `1 ${unit} = ₱${num(o.val)}`, how: o.label }
    : { o, v: units / o.ppm * S.mileVal, conv: o.ppm == 1 ? (unit == "mile" ? "None — earned as miles directly" : `1 ${unit} = 1 mile`) : `${num(o.ppm)} ${unit}s = 1 ${o.prog.split(" (")[0]} mile`,
        how: `${num(units / o.ppm)} ${o.prog} at ₱${num(S.mileVal)}/mile` });
  // If the user collects one miles programme, other programmes only count when the card has nothing else.
  const mine = opts.filter(x => x.o.kind == "cash" || progOk(x.o.prog));
  const pool = mine.length ? mine : opts;
  const best = pool.reduce((x, y) => (y.v > x.v ? y : x));
  if (best.o.kind == "miles" && !progOk(best.o.prog)) badges.push({ t: `Earns ${best.o.prog.split(" (")[0]}`, warn: true,
    d: `This card only earns ${best.o.prog.split(" (")[0]}, not the ${progLabel()} you collect. Its value assumes you'd still use those miles.` });
  let v = best.v;
  if (c.cap && v > c.cap) { v = c.cap; badges.unshift({ t: "Capped", warn: true, d: `This purchase would earn more, but the cap limits it to ${peso0(c.cap)}.` }); }
  if (best.o.kind == "miles") badges.push({ t: `Miles at ${peso(S.mileVal)}`, d: `Value assumes 1 airline mile = ${peso(S.mileVal)}. Change it in Settings.` });
  if (mult > 1) badges.push({ t: `${mult}x ${cat}`, good: true, d: `This card earns ${mult}x points on ${cat}.` });
  const other = opts.filter(x => x !== best).map(x => `${x.how}: ${peso(x.v)}${pool.includes(x) ? "" : " (not your programme)"}`);
  if (other.length) notes.push("Other option — " + other.join("; ") + ".");
  return { earned: `${num(units)} ${unit}s (₱${per} per ${unit}${mult > 1 ? `, ${mult}x on ${cat}` : ""})`,
    conv: best.conv, redeem: best.how, value: v, notes, badges };
}

const badgeHtml = x => x.badges.length ? `<div class="badges">${x.badges.map(b =>
  `<button class="tag ${b.warn ? "warn" : b.good ? "good" : ""}" data-d="${esc(b.d)}" onclick="tagTap(event,this)">${b.warn ? "⚠ " : ""}${esc(b.t)}</button>`).join("")}</div><div class="tagnote" hidden></div>` : "";
function tagTap(e, el) {
  e.preventDefault(); e.stopPropagation();
  const n = el.parentElement.nextElementSibling, same = !n.hidden && n.dataset.src == el.dataset.d;
  n.textContent = el.dataset.d; n.dataset.src = el.dataset.d; n.hidden = same;
}
const breakdown = (x, a) => `<table><tr><td>Earn</td><td>${esc(x.earned)}</td></tr><tr><td>Conversion</td><td>${esc(x.conv)}</td></tr>
  <tr><td>Redemption</td><td>${esc(x.redeem)}</td></tr><tr><td>Value</td><td>${peso(x.value)} (${pct(x.value, a)} back)</td></tr></table>
  ${x.notes.length ? `<p class="small">${x.notes.map(esc).join("<br>")}</p>` : ""}
  <p class="small"><a href="${x.c.src}" target="_blank" rel="noopener">Source: ${esc(x.c.bank)} terms</a></p>`;


// final = true when the user lets go of the slider, finishes typing or picks a recent amount (saves it to recents).
function compare(final) {
  const a = getAmt();
  const mine = CARDS.filter(c => S.owned.includes(c.id));
  cheatSheet(mine, !a); renderPromos();
  if (!mine.length) {
    $("results").innerHTML = `<div class="card empty"><div class="big">💳</div><h2>Add your cards first</h2>
      <p class="small">Turn on the cards in your wallet. They stay saved on this phone.</p><button class="btn primary" onclick="go('cards')">Choose my cards</button></div>`;
    return;
  }
  if (!a) {
    $("results").innerHTML = `<div class="card empty"><div class="big">👇</div><h2>How much are you paying?</h2>
      <p class="small">Pick a category, then slide or type the amount. Your best card shows up here.</p></div>`;
    return;
  }
  if (final) { S.amts = [a, ...S.amts.filter(x => x != a)].slice(0, 5); save(); renderQuick(); }
  const r = mine.map(c => ({ c, ...calc(c, S.cat, a, S.merch) })).sort((x, y) => y.value - x.value);
  const w = r[0], open = $("results").querySelector("details.how[open]") && window._last && window._last.r[0].c.id == w.c.id;
  let h = `<div class="card win hero">
    <span class="badge">USE THIS ONE 🔥</span>
    <div class="bank">${esc(w.c.bank)}</div><div class="hname">${esc(w.c.name)}</div>
    <div class="hval">${peso(w.value)} <span>back</span></div><div class="hpct">${pct(w.value, a)} on ${peso0(a)} · ${ICON[S.cat] || ""} ${esc(S.cat)}</div>
    ${badgeHtml(w)}
    <details class="how" ${open ? "open" : ""}><summary>How is this calculated?</summary>${breakdown(w, a)}</details>
    <button class="btn plain" onclick="shareResult()">Share this result</button></div>`;
  if (r.length > 1) h += `<div class="sect">Your other cards</div><div class="card">${r.slice(1).map(x => {
    const diff = w.value - x.value;
    return `<details class="rowd"><summary><div class="rtop"><span class="rname">${esc(x.c.name)}</span><span class="rpct">${x.value ? pct(x.value, a) : "0%"}</span></div>
      <div class="rsub">${x.value ? peso(x.value) + " back" : "Earns nothing here"}${diff > 0.005 ? ` · <b>${peso(diff)} less</b>` : " · same as top"}</div>${badgeHtml(x)}</summary>${breakdown(x, a)}</details>`;
  }).join("")}</div>`;
  $("results").innerHTML = h;
  window._last = { r, a };
}
function cheatSheet(mine, openIt) {
  if (!mine.length) { $("cheatWrap").innerHTML = ""; return; }
  const wasOpen = $("cheatWrap").querySelector("details[open]");
  $("cheatWrap").innerHTML = `<details class="card cheat" ${openIt || wasOpen ? "open" : ""}><summary>🧾 Cheat sheet</summary>
    <p class="small" style="margin:6px 0 0">Your best card per category, for a ₱5,000 purchase.</p><table>${CATS.map(cat => {
    const b = mine.map(c => ({ c, v: calc(c, cat, 5000, "").value })).sort((x, y) => y.v - x.v)[0];
    return `<tr><td>${ICON[cat] || ""} ${cat}</td><td><b>${esc(b.c.name)}</b> · ${pct(b.v, 5000)}</td></tr>`;
  }).join("")}</table></details>`;
}
function baseUrl() { return location.href.split(/[?#]/)[0]; }
function doShare(d) {
  if (navigator.share) navigator.share(d).catch(() => {});
  else navigator.clipboard.writeText(`${d.text} ${d.url}`).then(() => toast("Link copied"));
}
function shareApp() { doShare({ title: "Sulit Swipe", text: "Find out which of your cards earns the most on every purchase:", url: baseUrl() }); }
function shareResult() {
  const { r, a } = window._last, w = r[0];
  doShare({ title: "Sulit Swipe", text: `${w.c.name} got me ${pct(w.value, a)} back on ${S.cat.toLowerCase()}. Which of your cards wins?`,
    url: `${baseUrl()}?cat=${encodeURIComponent(S.cat)}&amt=${a}` });
}
function showGuide(force) {
  const installed = matchMedia("(display-mode: standalone)").matches || navigator.standalone;
  if (!force && (S.guide || installed)) { $("guide").innerHTML = ""; return; }
  if (force && installed) return toast("Sulit Swipe is already on your home screen 🎉");
  const ua = navigator.userAgent, ios = /iphone|ipad|ipod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 0);
  // Newer Safari (iOS 26 and later, and the larger iPhones) tucks Share inside a menu instead of the toolbar,
  // and its spot moves between layouts, so the steps cover both places.
  const iosV = +((ua.match(/Version\/(\d+)/) || [])[1] || 0), newSafari = iosV >= 26 || iosV == 0;
  const inApp = ios && !/Safari\//.test(ua);   // in-app browsers (Messenger, Instagram…) can't add to home screen
  const steps = !ios ? ["Tap the ⋮ menu in Chrome.", "Choose “Add to Home screen” or “Install app”."]
    : /CriOS|FxiOS|EdgiOS/.test(ua) ? ["Tap the Share button (a square with an arrow) in the address bar or the ⋯ menu.", "Tap <b>Add to Home Screen</b>, then <b>Add</b>."]
    : inApp ? ["Open this page in Safari first: tap the ⋯ or compass button, then “Open in Safari”.", "Then follow the steps here again."]
    : newSafari ? ["Tap the <b>⋯</b> button in Safari's address bar (or press and hold the address bar). Share is in that menu. If you see the Share button (a square with an arrow) on screen, tap that instead.",
        "Tap <b>Share</b>, then scroll down and tap <b>Add to Home Screen</b>. If it's not in the list, tap <b>View More</b>.",
        "Keep <b>Open as Web App</b> on, then tap <b>Add</b>."]
    : ["Tap the Share button (a square with an arrow) in Safari's toolbar.", "Scroll down and tap <b>Add to Home Screen</b>, then <b>Add</b>."];
  $("guide").innerHTML = `<div class="card"><b>📲 Add Sulit Swipe to your home screen</b>
    <ol class="small" style="padding-left:20px;margin:8px 0 0">${steps.map(s => `<li style="margin-bottom:6px">${s}</li>`).join("")}</ol>
    <button class="btn plain" onclick="dismissGuide()">Got it</button></div>`;
  if (force) go("compare");
}
function dismissGuide() { S.guide = 1; save(); $("guide").innerHTML = ""; }


// ── Promos ── promos.json is refreshed daily by a scheduled job (scripts/fetch-promos.mjs).
let PROMOS = [];
const todayPH = () => new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
const GENERIC = /^(view details|learn more|read more|details|see more)$/i;
// Some scrapers save the link text ("View details") as the title; fall back to the page's address.
const promoTitle = p => !p.title || GENERIC.test(p.title.trim())
  ? decodeURIComponent(p.url.split(/[?#]/)[0].replace(/\/+$/, "").split("/").pop()).replace(/[-_]+/g, " ").replace(/\b\w/g, ch => ch.toUpperCase())
  : p.title;
function renderPromos() {
  const el = $("promos"), banks = new Set(CARDS.filter(c => S.owned.includes(c.id)).map(c => c.bank)), t = todayPH();
  const live = PROMOS.filter(p => banks.has(p.bank) && (!p.validUntil || p.validUntil >= t));
  const here = live.filter(p => p.category == S.cat);
  if (!live.length) { el.innerHTML = ""; return; }
  const row = p => {
    const days = p.validUntil ? Math.round((new Date(p.validUntil) - new Date(t)) / 864e5) : null;
    const when = days == null ? "" : days <= 7 ? ` · <b>${days ? `ends in ${days} day${days > 1 ? "s" : ""}` : "ends today"}</b>`
      : ` · until ${new Date(p.validUntil).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}`;
    return `<a class="promo" href="${esc(p.url)}" target="_blank" rel="noopener"><b>${esc(promoTitle(p))}</b><span class="small">${esc(p.bank)}${p.cards == "credit+debit" ? " credit &amp; debit" : " credit cards"}${when}</span></a>`;
  };
  // Ending soonest first (undated last); show 5, the rest behind a tap.
  el.innerHTML = `<div class="sect">🎁 Promos for your cards</div><div class="card">
    ${here.length ? `<p class="small" style="margin-top:0">${here.length} ${esc(S.cat.toLowerCase())} promo${here.length > 1 ? "s" : ""} from your banks. These can beat the points above, so check the terms.</p>${here.slice(0, 5).map(row).join("")}
      ${here.length > 5 ? `<details class="allp"><summary>Show ${here.length - 5} more ›</summary>${here.slice(5).map(row).join("")}</details>` : ""}`
      : `<p class="small" style="margin:0">No ${esc(S.cat.toLowerCase())} promos from your banks right now. Try another category.</p>`}
    <button class="morebtn" style="text-align:left;padding:0" onclick="openPromos('${S.cat}')">See all promos and what's near you ›</button></div>`;
}
let PROMOS_UPDATED = "";
fetch("promos.json").then(r => r.json()).then(d => {
  PROMOS = d.promos || [];
  PROMOS_UPDATED = d.updated ? new Date(d.updated).toLocaleDateString("en-PH", { month: "short", day: "numeric" }) : "";
  renderPromos(); renderPromoPage();
}).catch(() => {});

// ── Promos tab: what's near you, plus browse by category ──
// "Near you" asks for location only when tapped, looks up named shops and restaurants around you on
// OpenStreetMap (Overpass API), and matches their names against promo titles. Nothing is stored.
let PLIM = 20, NEAR = { status: "idle" };
const NEAR_M = 1000;
const ENDING = "Ending soon";
const ownedBanks = () => new Set(CARDS.filter(c => S.owned.includes(c.id)).map(c => c.bank));
const norm = s => " " + String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’'`]/g, "")
  .replace(/&/g, " and ").replace(/[^a-z0-9]+/g, " ").trim() + " ";
const daysLeft = p => p.validUntil ? Math.round((new Date(p.validUntil) - new Date(todayPH())) / 864e5) : null;
function livePromos() {
  const t = todayPH(), banks = ownedBanks(), all = S.pscope == "all" || !banks.size;
  return PROMOS.filter(p => (!p.validUntil || p.validUntil >= t) && (all || banks.has(p.bank)));
}
// Metrobank lists which cards qualify; show it when one of them is in the wallet.
function yourCard(p) {
  if (!p.cardNames) return null;
  const mine = CARDS.filter(c => S.owned.includes(c.id) && c.bank == p.bank);
  const c = mine.find(c => p.cardNames.some(n => { const a = norm(n), b = norm(c.name.replace(/^metrobank\s+/i, "")); return a.includes(b) || b.includes(a); }));
  return c ? c.name : null;
}
function promoRow(p, extra = "") {
  const d = daysLeft(p), mine = yourCard(p);
  const when = d == null ? "" : d <= 7 ? `<span class="pill">${d ? `Ends in ${d} day${d > 1 ? "s" : ""}` : "Ends today"}</span>`
    : `<span>Until ${new Date(p.validUntil).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}</span>`;
  return `<a class="promo" href="${esc(p.url)}" target="_blank" rel="noopener"><b>${esc(promoTitle(p))}</b>
    <span class="meta">${extra}<span class="dot" style="background:${BANK_COLOR[p.bank] || "#999"}"></span><span>${esc(p.bank)}${p.cards == "credit+debit" ? " credit &amp; debit" : ""}</span>
    ${ICON[p.category] ? `<span>${ICON[p.category]} ${esc(p.category)}</span>` : ""}${when}${mine ? `<span class="pill good">✓ ${esc(mine)}</span>` : ""}</span></a>`;
}
function openPromos(cat) { S.pcat = cat || "All"; save(); go("promos"); }
function setScope(s) { S.pscope = s; save(); PLIM = 20; renderPromoPage(); }
function setPCat(c) { S.pcat = c; save(); PLIM = 20; renderPromoPage(); }
function morePromos() { PLIM += 20; renderPromoList(); }

function renderPromoPage() {
  if (!$("v-promos")) return;
  const banks = ownedBanks(), scope = banks.size ? S.pscope || "mine" : "all";
  $("ps-mine").classList.toggle("on", scope == "mine"); $("ps-all").classList.toggle("on", scope == "all");
  const live = livePromos(), soon = live.filter(p => { const d = daysLeft(p); return d != null && d <= 7; }).length;
  $("promoCount").textContent = "";
  if (tab == "promos") $("subtitle").textContent = PROMOS.length ? `${live.length} live promos ${scope == "mine" ? "for your banks" : "across all banks"}` : "Loading promos…";
  const counts = {}; for (const p of live) counts[p.category] = (counts[p.category] || 0) + 1;
  const cats = ["All", ...(soon ? [ENDING] : []), ...CATS.filter(c => counts[c])];
  if (!cats.includes(S.pcat)) S.pcat = "All";
  $("pcats").innerHTML = cats.map(c => `<button class="chip ${c == S.pcat ? "on" : ""}" onclick="setPCat('${c}')">${c == "All" ? "All" : c == ENDING ? "⏰ " + c : (ICON[c] || "") + " " + c}<small>${c == "All" ? live.length : c == ENDING ? soon : counts[c]}</small></button>`).join("");
  const on = $("pcats").querySelector(".on"); if (on) on.scrollIntoView({ block: "nearest", inline: "nearest" });
  renderNear(); renderPromoList();
}

function renderPromoList() {
  const q = norm($("pq").value).trim(), live = livePromos();
  // A search looks across every category, so a shop isn't hidden by the chip that's on.
  let list = live.filter(p => q || S.pcat == "All" || (S.pcat == ENDING ? (daysLeft(p) ?? 99) <= 7 : p.category == S.pcat));
  if (q) list = list.filter(p => norm(promoTitle(p) + " " + p.bank).includes(q));
  list.sort((a, b) => (a.validUntil || "9999").localeCompare(b.validUntil || "9999"));
  let h;
  if (!PROMOS.length) h = `<div class="card empty"><div class="spin"></div><p class="small">Loading promos…</p></div>`;
  else if (!list.length) h = `<div class="card empty"><div class="big">🔍</div><h2>No promos found</h2><p class="small">${q ? "Try a shorter name, like “Shopee” or “Starbucks”" : "Try another category"}${S.pscope != "all" && ownedBanks().size ? ", or switch to All banks." : "."}</p></div>`;
  else h = `<div class="card">${list.slice(0, PLIM).map(p => promoRow(p)).join("")}
    ${list.length > PLIM ? `<button class="morebtn" onclick="morePromos()">Show ${Math.min(20, list.length - PLIM)} more of ${list.length - PLIM} ›</button>` : ""}</div>`;
  if (!ownedBanks().size) h = `<div class="card"><p class="small" style="margin:0">Showing promos from every bank. <a href="#" onclick="go('cards');return false">Add your cards</a> to see only the ones you can use.</p></div>` + h;
  h += `<p class="small" style="margin:12px 4px">Ending soonest first. Always check the bank's terms: some promos need a minimum spend or a specific card.
    ${PROMOS_UPDATED ? `Checked ${esc(PROMOS_UPDATED)} from bank websites. ` : ""}Not covered yet: BDO, UnionBank, PNB and MariBank.</p>`;
  $("plist").innerHTML = h;
}

// Distance in metres between two points.
function metres(a, b, c, d) {
  const R = 6371e3, r = x => x * Math.PI / 180, x = Math.sin(r(c - a) / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(r(d - b) / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
// Generic place names that would match too many promo titles.
const GENERIC_PLACE = new Set(["cafe", "coffee", "restaurant", "bakery", "pharmacy", "drugstore", "hotel", "resort", "spa", "salon", "bank", "atm",
  "parking", "school", "church", "chapel", "store", "shop", "mall", "market", "grocery", "supermarket", "bar", "grill", "kitchen", "food", "bistro",
  "gas station", "clinic", "hospital", "office", "home", "the", "sari sari store", "laundry", "barbershop", "tea", "milk tea", "online"]);
function placeKeys(names) {
  const keys = new Set();
  for (const n of names) for (const part of [n, n.split(/\s[-–|(@]\s?|,/)[0]]) {
    const k = norm(part).trim();
    if (k.length >= 3 && !GENERIC_PLACE.has(k)) keys.add(" " + k + " ");
  }
  return [...keys];
}
async function findNearby() {
  if (!navigator.geolocation) { NEAR = { status: "error", msg: "This browser can't share your location." }; return renderNear(); }
  NEAR = { status: "locating" }; renderNear();
  try {
    const pos = await new Promise((ok, no) => navigator.geolocation.getCurrentPosition(ok, no, { timeout: 15000, maximumAge: 300000 }));
    const { latitude: la, longitude: lo } = pos.coords;
    NEAR = { status: "searching" }; renderNear();
    // Banks that publish branch locations (HSBC) are matched by distance; the rest by shop name on OpenStreetMap.
    let places = [], count = 0, mapFail = false;
    try {
      const query = `[out:json][timeout:25];nwr(around:${NEAR_M},${la},${lo})[name][~"^(shop|amenity|tourism|leisure)$"~"."];out tags center 600;`;
      const r = await fetch("https://overpass-api.de/api/interpreter", { method: "POST", body: "data=" + encodeURIComponent(query),
        headers: { "Content-Type": "application/x-www-form-urlencoded" } });
      if (!r.ok) throw new Error("map " + r.status);
      const d = await r.json(); count = d.elements.length;
      places = d.elements.map(e => {
        const lat = e.lat ?? e.center?.lat, lon = e.lon ?? e.center?.lon, t = e.tags || {};
        return { name: t.name, keys: placeKeys([t.name, t.brand, t["name:en"]].filter(Boolean)), dist: lat == null ? NEAR_M : metres(la, lo, lat, lon) };
      }).filter(p => p.keys.length);
    } catch (e) { mapFail = true; }
    NEAR = { status: "done", places, count, la, lo, mapFail };
    if (mapFail && !nearMatches().length) NEAR = { status: "error", msg: "Couldn't reach the map service. Check your connection and try again." };
  } catch (e) {
    NEAR = { status: "error", msg: e && e.code == 1 ? "Location is off for this site. Turn it on in your browser settings, then try again."
      : e && e.code ? "Couldn't get your location. Try again outdoors or with Wi-Fi on." : "Couldn't reach the map service. Check your connection and try again." };
  }
  renderNear();
}
function nearMatches() {
  const out = [];
  for (const p of livePromos()) {
    const t = norm(promoTitle(p));
    let best = null;
    // A branch location published by the bank beats a name match.
    if (p.locs && NEAR.la != null) for (const [a, b] of p.locs) { const d = metres(NEAR.la, NEAR.lo, a, b); if (d <= NEAR_M && (!best || d < best.dist)) best = { dist: d, branch: true }; }
    if (!best) for (const pl of NEAR.places) if (pl.keys.some(k => t.includes(k)) && (!best || pl.dist < best.dist)) best = pl;
    if (best) out.push({ p, pl: best });
  }
  return out.sort((a, b) => a.pl.dist - b.pl.dist);
}
const fmtDist = m => m < 1000 ? `${Math.max(10, Math.round(m / 10) * 10)} m` : `${(m / 1000).toFixed(1)} km`;
function renderNear() {
  const el = $("nearWrap"); if (!el) return;
  const s = NEAR.status;
  if (s == "idle") return el.innerHTML = `<div class="card near"><h3>📍 Promos near you</h3>
    <p class="small" style="margin:4px 0 0">See which shops and restaurants within ${NEAR_M / 1000} km have a promo for your cards. Your location is used once to search the map and isn't saved.</p>
    <button class="btn primary" onclick="findNearby()">Find promos near me</button></div>`;
  if (s == "locating" || s == "searching") return el.innerHTML = `<div class="card near"><h3>📍 Promos near you</h3>
    <p class="small" style="margin:8px 0 0"><span class="spin"></span>${s == "locating" ? "Finding your location…" : "Looking up shops around you…"}</p></div>`;
  if (s == "error") return el.innerHTML = `<div class="card near"><h3>📍 Promos near you</h3><p class="small" style="margin:4px 0 0">${esc(NEAR.msg)}</p>
    <button class="btn plain" onclick="findNearby()">Try again</button></div>`;
  const m = nearMatches();
  el.innerHTML = `<div class="card near"><div class="row2"><h3>📍 Near you</h3><button class="link" onclick="findNearby()">Refresh</button></div>
    ${m.length ? `<p class="small" style="margin:4px 0 0">${m.length} promo${m.length > 1 ? "s" : ""} at places within ${NEAR_M / 1000} km, closest first.</p>
      ${m.slice(0, 8).map(x => promoRow(x.p, `<span class="pill dist">${x.pl.branch ? "📍 " : ""}${fmtDist(x.pl.dist)}</span>`)).join("")}
      ${m.length > 8 ? `<details class="allp"><summary>Show ${m.length - 8} more ›</summary>${m.slice(8).map(x => promoRow(x.p, `<span class="pill dist">${x.pl.branch ? "📍 " : ""}${fmtDist(x.pl.dist)}</span>`)).join("")}</details>` : ""}`
    : `<p class="small" style="margin:4px 0 0">No promos ${S.pscope == "all" || !ownedBanks().size ? "" : "from your banks "}at the ${NEAR.count || ""} places mapped within ${NEAR_M / 1000} km. ${S.pscope == "all" || !ownedBanks().size ? "Browse" : "Try All banks, or browse"} by category below.</p>`}
    <p class="small" style="margin:8px 0 0">${NEAR.mapFail ? "The map service didn't answer, so only promos with branch locations from the bank are shown. " : ""}📍 marks a branch the bank lists for that promo. Others are matched by shop name from OpenStreetMap, so check the promo covers that branch.</p></div>`;
}

const q = new URLSearchParams(location.search);
if (q.get("cat") && CATS.includes(q.get("cat"))) S.cat = q.get("cat");
if (q.get("amt")) { setAmtBox(+q.get("amt")); $("slider").value = toSlider(+q.get("amt")); }
renderCats(); renderQuick(); renderCards(); showGuide(false); compare(false); sizeDock();
addEventListener("resize", sizeDock);
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});

// ── Opening splash ── shown once per launch (a reload in the same session skips it), ~1.3 s so the
// swipe and ka-ching finish, then it closes in a circle. CSS also hides it after 3 s in case this script never runs.
function hideSplash() { const el = $("splash"); if (!el || el.classList.contains("out")) return; el.classList.add("out"); setTimeout(() => el.remove(), 480); }
if (document.documentElement.classList.contains("nosplash")) $("splash")?.remove();
else setTimeout(hideSplash, Math.max(0, 1300 - performance.now()));
