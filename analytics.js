// ── Usage stats (Google Analytics 4) ── How many people use Sulit Swipe and how often.
// GA4 counts unique users, sessions, daily/weekly/monthly active users and retention by itself; we add a few events:
//   compare (category), view_promos, find_nearby, share (app or result). Never the amount, shop, cards or location.
// Google signals and ad personalisation are off. Nothing loads until GA_ID is set, and anyone can turn it off
// in Settings ("Share anonymous usage stats").
const GA_ID = "G-2PG70S7GR9";   // GA4 measurement ID (Admin → Data streams → Sulit Swipe); set to "" to switch analytics off

const Stats = (() => {
  const ls = (k, v) => { try { if (v === undefined) return localStorage[k]; if (v === null) localStorage.removeItem(k); else localStorage[k] = v; } catch (e) {} };
  const enabled = () => ls("ssNoStats") != "1";
  const on = () => !!GA_ID && enabled();
  let started = false, lastKey = "", lastAt = 0;
  window.dataLayer = window.dataLayer || [];
  window.gtag = window.gtag || function () { dataLayer.push(arguments); };

  function start() {
    if (started || !on()) return;
    started = true;
    window["ga-disable-" + GA_ID] = false;
    const s = document.createElement("script");
    s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + GA_ID;
    document.head.append(s);
    gtag("js", new Date());
    gtag("config", GA_ID, {
      allow_google_signals: false, allow_ad_personalization_signals: false,
      edition: window.EDITION || "full",   // full app or BPI edition
      display_mode: matchMedia("(display-mode: standalone)").matches || navigator.standalone ? "home_screen" : "browser",
    });
  }
  // track("compare", "Dining"). The same event and detail within 10 seconds counts once (typing an amount re-ranks on every key).
  function track(e, d) {
    if (!on()) return;
    start();
    const key = e + "|" + (d || "");
    if (key == lastKey && Date.now() - lastAt < 10e3) return;
    lastKey = key; lastAt = Date.now();
    const p = { compare: { category: d }, share: { content_type: d } }[e] || {};
    gtag("event", { promos: "view_promos", near: "find_nearby" }[e] || e, p);
  }
  function setEnabled(yes) {
    ls("ssNoStats", yes ? null : "1");
    if (GA_ID) window["ga-disable-" + GA_ID] = !yes;   // GA's own switch: stops anything more being sent
    if (yes) start();
  }
  start();
  return { track, setEnabled, enabled, configured: () => !!GA_ID };
})();
function track(e, d) { try { Stats.track(e, d); } catch (err) {} }
