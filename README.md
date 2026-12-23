# Sulit Swipe

**Which card should you swipe?** A mobile web app that tells you which of *your* credit cards earns the most rewards on the purchase you're about to make.

Live: https://chairell.github.io/sulitswipe/
BPI edition: https://chairell.github.io/sulitswipe/bpi/ (BPI cards and promos only, plus which BPI card would earn more on each purchase)

*Formerly Kaskas!*

## What it does
- **Four tabs**: Compare, Promos, My cards and Settings, with a bottom tab bar, dark mode and native-style touch behaviour.
- **My cards**: a searchable list with a switch for each card. Your cards are saved on your phone and stay on next time.
- **Checkout check**: type where you're paying ("Where are you paying?" suggests known shops and sets the category and any shop bonus, e.g. Landers, Shopee, Cebu Pacific) or pick a category, enter the amount, and your cards are ranked by value. Promos at that shop come first.
- **Earn → Conversion → Redemption**: each card shows how many points, miles or pesos you earn, how they convert, and what they're worth, with the % back.
- **Merchant bonuses**: Landers, Robinsons, Puregold, Cebu Pacific, PAL, Singapore Airlines, Petron, Shell, Meralco and Shopee are recognised. At Cebu Pacific, the UnionBank Cebu Pacific card also counts Cebu Pacific's own 1 point per ₱20 on top of the card's 1 per ₱100.
- **Spend conditions**: cards like Metrobank Cashback and UnionBank Cash Back only pay their top rate after a minimum spend. Tick the condition in My cards if you usually meet it.
- **Mile value**: set what one airline mile is worth to you (default ₱0.50) to compare miles with cashback fairly.
- **Promos**: active promos from your banks for the category you picked, with an "ends in N days" flag. Refreshed daily (see below).
- **Promos tab**: every live promo, for your banks or all banks. **Near you** uses your location once, only when you tap it, to look up named shops and restaurants within 1 km on OpenStreetMap (Overpass API) and match them to promo titles, closest first. Below that, browse by category (with counts and an "Ending soon" chip) or search a shop. Metrobank promos show a tick when one of your cards qualifies.
- **Cheat sheet** (shown with 2+ cards; in the BPI edition it covers every BPI card and ticks the ones you have), recent amounts, sharing, an Add to Home Screen guide, and offline support.
- **Honest results**: the top card gets "USE THIS ONE 🔥" only at 1% back or more; below that it's "Best of your cards", with a pointer to a better card (BPI edition) or the promos. Promos show their stated discount or cashback as a pill. The amount slider is hidden by default (button next to the recent amounts).
- **Opening splash**: the first time the app is opened, a ~1.3-second animated splash (later opens play it at about 0.7 s) picks up from the launch screen: the card swipes across with streaking speed lines, lands with a spark burst and ring, the name pops, and the splash closes in a circle into the app. Tap to skip; reloads in the same session skip it; it respects Reduce Motion.
- **Launch screens**: opening from the home screen shows a branded splash (red, or dark in dark mode) instead of a blank screen, on 13 iPhone and 6 iPad sizes; Android uses the red background and a maskable icon from `manifest.json`. To change the design, edit and run `node scripts/make-splash.mjs` (needs Playwright); it rewrites `splash/` and `icon-maskable-512.png` and writes the `<link>` tags to `splash/links.html` for `index.html`.

## Card data
`cards.js` holds 53 cards from BPI, BDO, UnionBank, Metrobank, Maya, MariBank, PNB, EastWest, RCBC and HSBC, compiled from each bank's website and published terms on Nov 25, 2026 and rechecked on Dec 14, 2026 (HSBC checked Dec 11, 2026; BPI Omni and Free+ added Dec 23, 2026). Metrobank cards use the rates that take effect on Dec 29, 2026. HSBC Premier Mastercard and Premier Travel Card are left out: they need HSBC Premier, and HSBC doesn't publish their current redemption rates. Every card links to its source.

Not modelled in the rankings: limited-time promos (they're listed separately), annual caps beyond a simple per-cycle limit, and cards with no published earn rate (for example PNB Ze-Lo). Rates change often, so verify before relying on a ranking.

## Promos
`promos.json` (and its per-bank split in `promos/`, which is what the app loads: only your banks' files, after the first result shows) is updated every day at 5:17 AM Manila time by the **Update promos** GitHub Action (`.github/workflows/promos.yml`). It runs `scripts/fetch-promos.mjs`, which reads each bank's promo pages, drops expired promos and commits the file if anything changed. You can also run it any time from the Actions tab with **Run workflow**.

- **Covered:** BPI (its "Load more" JSON feed), Metrobank (from the structured data embedded in its page, including which cards qualify), RCBC, EastWest (all pages), Maya (featured credit card deals) and HSBC (offers.hsbc.com.ph's JSON feeds, with exact end dates and branch locations; Premier-only offers skipped). HSBC branch locations let "Near you" match by real distance.
- **Not covered:** BDO (its deals app loads promos through a login-gated API), PNB and UnionBank (their sites refuse automated requests), and MariBank (no promo page).
- If a bank returns no promos (usually because its page changed), its previous promos are kept and the job is marked failed, so GitHub emails you.
- RCBC's listing has no end dates, so its promos stay until they disappear from RCBC's page. Categories come from the bank's own tags where it has them (Metrobank, EastWest), otherwise they're guessed from the title, so some land in Shopping.

**Fixing a parser:** run the **Snapshot promo pages** workflow from the Actions tab. It saves each bank's raw page to the `snapshots` branch. Compare it with the parser in `scripts/sources/`, update the trimmed sample in `scripts/fixtures/`, and run `node scripts/test-parsers.mjs`.

## Usage stats
`analytics.js` adds Google Analytics 4, so you can see unique users, daily, weekly and monthly active users, sessions and retention (GA4 counts these itself). It also sends a few events: `compare` (with the category), `view_promos`, `find_nearby` and `share` (app or result), plus `edition` and `display_mode` (home screen or browser) on every hit. It never sends the amount, shop, cards or location. Google signals and ad personalisation are off.

`GA_ID` at the top of `analytics.js` holds the measurement ID (GA → Admin → Data streams → Sulit Swipe); set it to `""` to switch analytics off. While it's set, Settings shows "Share anonymous usage stats", which turns it off on that phone.

## Run it
Plain HTML/JS, no build step. Served with GitHub Pages from `main` / root.

## Editions
`bpi/` is the **BPI edition**: the same app showing only BPI cards and promos, with an extra "Other BPI cards for this purchase" section that ranks the BPI cards you don't have. It's labelled "BPI EDITION" (text only) in the logo, the opening splash and its own launch screens (`splash/bpi/`, made by `scripts/make-splash.mjs`). It keeps its own saved wallet (its first run copies the BPI cards from the full app) and installs as its own home-screen app, "Sulit BPI", with its own manifest id and scope.

Don't edit `bpi/index.html` by hand: it's generated from `index.html` by `scripts/make-editions.mjs`, which the **Build editions** workflow runs on every push to main. The filtering lives in `app.js` (search for `EDITION`). To add another bank's edition, add it to `EDITIONS` in the script and to `ED` in `app.js`.
