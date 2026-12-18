# Farewell/Howdy: The Reassessment
### A DIY Survival Sim inspired by real Kansas City reassessment reporting

> **Fiction notice:** The 2023 Jackson County reassessment/tax figures referenced here are drawn from KC Star/KCUR reporting. The game’s story, week-to-week events, characters, errands, dialogue, notices-as-game-mechanics, and map/geography are fictional.

You have six weeks. A $400 weekly property-tax bite is due every Friday. Jackson County’s 2023 reassessment valued Farewell (6515 Stadium Dr) from $56,000 to nearly $700,000 and Howdy (6523 Stadium Dr) from $106,000 to over $450,000 (combined $1.1M), pushing projected taxes from under $5,000 to $30,000/year. Owner Max Popoff appealed; the combined value was cut to $301,460, but taxes still roughly doubled. A Nov. 2026 county/state settlement provided tax credits for 2023 overpayments on 2026–2028 bills and set the assessor to become an elected office in 2028.

A complete, self-contained browser game: no build step, no server, no network calls, no installs.

---

## Run it

**Option A — just open the file.** Double-click `index.html` (or drag it into a browser). Everything is bundled as classic `<script>` tags and local files, so `file://` works.

**Option B — local server** (optional, identical behavior):

```bash
cd farewell-howdy
python3 -m http.server 8765
# then open http://127.0.0.1:8765/index.html
```

Tested in Chromium; works on desktop and mobile-width screens (390×844 verified).

---

## Controls

- **Mouse / touch** for everything: cards, hotspots, minigames, map, overlays.
- **Find the flashing problem** on the venue floor → click/tap it → play the minigame → back to the show floor.
- **Toilet:** click/tap **PLUNGE** or press **Space / Enter** five times before the bowl overflows.
- **Roof leak:** move the mouse, drag with a finger, or use **← →** / **A D** to slide the bucket under falling drips.
- **Breaker:** click/tap, or press **Space / Enter**, when the needle is in the green band. Don't get zapped.
- **Door argument:** choose **Coffee** (−3 cups) or **Ignore** (−2★).
- **Leeds map:** click pins or Tab to them and press **Enter**; greet with **H** (Howdy), **F** (Farewell) or **X** (silent bow), or press the H/F/X keys. Keypad accepts **Enter** to submit and **Escape** to back out.
- **Escape** closes dismissible overlays.
- **Sound toggle** on the title screen (top-right); preference persists in `localStorage` (`fh-sound`).
- **Autosave** after every action; the title screen shows **CONTINUE** when a run is in progress (save key `farewell-howdy-save-v2`). Finished runs clear the save.

---

## The weekly loop

Each week has four phases shown in the HUD:

1. **Book** — pick 1–2 shows from the week's offers. The map/errand, upkeep shop and help are available here. Every offer shows projected crowd, door split, coffee estimate and any active order penalties.
2. **Show night** — work each booked show: 2–3 problem hotspots per show. Each manual task costs 1 ⚡ volunteer stamina. Out of energy? A helper is hired automatically for $15/point.
3. **Settle** — count the door, coffee, donations and fees; pay the $400 tax bite and the $50 repair reserve, choose a tip for the band (buy reputation), and sign the ledger. Short on the tax bill = locked out.
4. **Notice** — the county issues the next assessment notice, then you roll into the next week.

### Resources

| Resource | Start | Notes |
|---|---|---|
| Cash | $200 | Start of week 1. Tax bite ($400) + repair reserve ($50) due every settlement. |
| Coffee | 50 cups | $3/cup; restock 50 cups for $50 in Upkeep. Brewed cups depend on show and crowd. |
| Stamina | 3 ⚡ / week | 1 per task. Helpers cost $15/point when you run dry. |
| Reputation | 10★ | Earned from tips, benefits, some greetings and minigames. Spend 5★ to lobby an order away. Gates cemetery (15★) and ruins (30★). |
| County Heat | 0 / 10 | Rises with shows, cemetery/ruins nights and flattering the wrong person. At 10 the county shuts you down. |
| Howdy joy | 0 | Hidden score raised by kind errands; shown on the ending card. |

### Shows

- **Hardcore Punk Tour** — 90% of door to the band, +2★. Loud, low-margin, good for reputation.
- **Local Metal Platter** — friendly door split and the best coffee rate; the bread-and-butter show.
- **Hip-Hop Special** — needs the $70 wine license at Upkeep.
- **All-Age Punk Matinee** — Howdy-side show; needs the $100 fire inspection.
- **Community Benefit & Potluck** — low money, but it *lowers* Order Attention by 1.
- **Assessment Protest Show** — all door goes to the ACLU, +1 attention now, +2★; while on the bill (or for the following week via lingering protest energy) it **halves every active notice's effect**.
- **Nocturnal Tomb Punk** *(Leeds Cemetery)* — unlocked by the groundskeeper errand (15★+); +3★, +2 attention; includes the "Echo of 1838" event.
- **Ruins Benefit** *(Old TB Hospital Ruins)* — unlocked at 30★+; +3★, +2 attention; includes an ancient toilet that can earn the **Cross-Century Plumber** badge.

### Assessment notices (each lasts 2 weeks)

| Order | Effect | Counterplay |
|---|---|---|
| **No. 44** — 1,100% reassessment ($56k → ~$700k) | Door take −20% | Protest show halves it to −10%. Appeal for 5★. |
| **44-A** — Howdy's building quadruples ($106k → $450k) | All-ages shows require $150 for door staffing/compliance | Buy the fire license and skip all-ages, protest halves to $75, or appeal. |
| **44-B** — the 626% coffee-shop precedent (Blip) | No catering license → coffee earns $0 | Buy the $50 catering license at Upkeep (protests keep $1.50/cup). |
| **44-C** | Shows projecting over 50 people are cancelled | Protest bill (uncapped) or appeal; protest halves the cap rule. |
| **44-D** — the appeal questionnaire | A volunteer disappears next week: max stamina drops to 2 for that week | Protest that week skips it; appeal. |

Notices are drawn at settlement and applied from the next week. Keep county heat under 10, keep the tax bite paid, and survive to Week 6.

### Leeds map — one errand per week

Free, once per week; a wrong greeting still uses up the trip.

- **Renick's Flower Room** — greet **Howdy (H)** → Howdy's rose + drummer's earplugs, +2 joy, +1★.
- **37th St. Telegraph Pole** — **H** or a silent bow **X** works; **Farewell (F)** flatters the wrong person and costs +1 attention.
- **Leeds Cemetery** (needs 15★) — groundskeeper **H** → fake immunity badge, unlocks the cemetery show, +1★, −1 attention. The gate keypad also takes **1838** (a Leeds-history easter egg) to open the History Flashback (+1★) — the keypad does not use the errand.
- **Rollerdog Old Site** (week 2+) — **H** → +15% door on all shows that week and +1 joy.
- **Old TB Hospital Ruins** (needs 30★) — **H** or **X** → unlocks the Ruins Benefit show, +1★, +1 joy.

### Minigames & events

- **Toilet** — five plunges before the bowl tops out (plumber timing minigame).
- **Roof leak** — 12 seconds of drips slide the bucket under the glowing landing marks; each missed drop stains the mixer and costs $8.
- **Breaker** — hit the green window on the needle; a miss is a zap (−1⚡ or helper fee).
- **Door argument** — spend 3 coffee cups or take −2★.
- **Echo of Leeds** *(cemetery show)* — listen to the graveyard for +2★ and the *Echo of Leeds* achievement.
- **Ancient toilet** *(ruins show)* — clear the cross-century blockage for *Cross-Century Plumber* and +1 joy.

### Endings

- **Taxed Out of Leeds** — County Heat hits 10 at any settlement.
- **The Door Stayed Shut** — tax bill short in weeks 1–5 (or week 6 with zero shows).
- **Ending C · The Wall Is Also an Audience** — survive six weeks with 0–2 shows.
- **Ending A · Ejected from Leeds. But He Left the Rose.** — survive six weeks with 3–6 shows.
- **Ending B · The Last DIY Show on Stadium Drive** — survive six weeks with 7+ shows.
- Endings show a full stat sheet, unlocked achievements (Cross-Century Plumber, History Is Hasty, Howdy's Rose + Earplugs, Telegraph Pole Confidant, Rollerdog's Blessing, Echo of Leeds) and buttons to **Try Again** or return to the **Title**.

---

## Based on reported facts

- [KC Star, June 2025 — “KC music club gets hit with 1,100% property tax reassessment. ‘A death sentence’”](https://www.kansascity.com/news/local/article308832715.html) (Max Popoff / Farewell & Howdy, 6515 & 6523 Stadium Dr; $56k→~$700k and $106k→$450k; appeal to $301,460; also Blip Coffee 626%, Rieger firehouse 577%.)
- [KCUR, November 2026 — “Jackson County settles property tax assessment lawsuit”](https://www.kcur.org/politics-elections-and-government/2026-11-05/jackson-county-settle-property-tax-assessment-lawsuit-missouri) (county/state settlement; 15% cap; credits through 2028; elected assessor in 2028.)

Names, addresses, dates and dollar figures come from those reports; the story, events, characters, errands, map/geography and off-site shows are fictional satire.

## Project layout

```
farewell-howdy/
├── index.html              # page shell, SVG icon sprite, screens, script/CSS order
├── css/
│   ├── base.css            # tokens, fonts, reset, buttons, utilities
│   ├── title.css           # title screen: marquee, poster wall, Howdy
│   ├── game.css            # HUD, orders bar, booking, venue, settlement, order, ending
│   ├── overlays.css        # intro, help, upkeep, map, keypad, flashback, confirm, lobby
│   └── minigames.css       # toilet, roof, breaker, choice, echo, ancient toilet
├── js/
│   ├── data.js             # FH.CONFIG, shows, acts, orders, upkeep, map, greetings, endings, flashback
│   ├── audio.js            # WebAudio synth: auto-music + SFX, mute persists
│   ├── art.js              # art helpers: mascots, venue, ending illustrations
│   ├── minigames.js        # six minigames and their keyboard/touch handlers
│   ├── overlays.js         # overlay system + greetings/keypad/flashback/upkeep/lobby logic
│   └── game.js             # state, save/load, phases, ledger, orders, endings, events, init
└── assets/fonts/           # bundled League Gothic, Oswald, Lato, IBM Plex Mono
```

**Script order matters:** `data.js → audio.js → art.js → minigames.js → overlays.js → game.js`.

---

## Art & assets

- **No generated or downloaded image assets.** The mascots use the canonical Farewell/Howdy art (Howdy Hank and Mr. Sad Cookie); other visuals (venue cutaway, map, minigame props, ending illustrations, icons) are inline SVG/emoji/CSS.
- The only binary assets are the bundled local fonts in `assets/fonts/` so the game renders identically offline.
- Placeholder/low-fi art is intentional and easy to swap later: character and ending illustrations come from `js/art.js` (`FH.Art.howdy()`, `FH.Art.endingArt()`), icons from the SVG sprite at the top of `index.html`, and colors/spacing from CSS custom properties in `css/base.css`.
- **Audio** is synthesized live with the Web Audio API in `js/audio.js` — no audio files. Music starts only after you press **ENTER** and finish the intro; use the title-screen toggle to mute.

---

## Debugging / testing helpers

- Open the browser console and use `FH.Game.getState()` to inspect live state; `FH.Game._debug` exposes `{ newState, buildLedger, drawOrder, renderPhase }`; `FH.Game.updateHUD()`, `FH.Game.refreshPhase()`, `FH.Game.save()`, and `FH.Game.endGame(key)` are also available for poking at endings.
- All scripts pass `node --check`. Browser flows (full six-week playthrough, every minigame, map branches, order effects, endings, mobile layout at 390×844) were exercised headlessly with Playwright during development.

## Design notes

- **Vibe:** DIY punk zine + wheatpasted show flyers + official State of Missouri paperwork. Dark animated marquee title, warm newsprint game shell, heavy ink borders and hard drop shadows.
- **Balance target:** a sensible six-week run (book shows, sell coffee, buy licenses, use errands and protest shows when notices bite) reaches **Ending B** with 12 shows and cash to spare; cautious or unlucky runs land on A/C or a missed tax bite.
- **No build step, no dependencies, works offline from `file://`.**
