# Style Guide / Formatting Prefs

## Formatting (user prefs)
- Colors: use 8-digit hex `#rrggbbaa` (include alpha).
- Comments: put a comment block at the top of code files, or document behavior in a shared doc. Keep comments practical.
- Keep code simple, portable, and readable. Prefer plain HTML/CSS/JS over frameworks unless needed.
- Prefer semantic HTML, accessible controls, and mobile-first CSS.

## Visual direction (public)
- Dark, calm, readable. Not comical/cluttered.
- Background: layered radial gradients — lilac haze top-left, pink top-right, faint cyan glow low,
  over a soft center spotlight that falls to near-black at the edges. Avoid flat fills and visible
  linear bands behind content.
- Keep brand identity/fonts: `db`, `ds`, `hnb2`, `kb`, `mrt`.
- Community notes may pick extra open-licensed faces from Bunny Fonts (Bebas Neue, Caveat, Permanent Marker, Special Elite); show their real names, never made-up style labels.
- Accent palette (use sparingly):
  - Farewell lilac: `#cda8ffff`
  - Howdy pink:    `#fc86cfff`
  - Howdy cyan:    `#00e2ffff`
  - Red:           `#ff2b13ff` (urgent)
  - Ink:           `#0b0b0eff` (background)
  - Paper:         `#f5f1e8ff` (text)
- Venue theme: `body[data-venue]` sets `--accent-a`, `--accent-b`, `--glow`, `--glow-2`, `--tint`.
  Headings, kicker labels, the quote panel, hover rings, focus rings and footer links read those
  variables, so the page tints toward whichever venue filter is active. New color touches should use
  the variables instead of hard-coded venue hex.
- Type color stays cream; color arrives as light (soft text-shadow), thin gradient rules, tinted panels,
  and hover borders. No gradient fills on body text.

## Buttons
- One pill system for `.button`, `.filter-button`, `.tab`, `.small-button`: soft top light over a dark
  gradient, thin border, lift + accent glow on hover, press-in shadow on `:active`.
- Selected state is a solid fill with ink text: cream for neutral controls, lilac for Farewell,
  pink for Howdy. Toggle-on controls (Auto rotate) use an accent outline instead of a fill.
- Minimum 44px height for filter/tab controls, 40px for icon-ish small buttons; focus ring uses
  `--accent-a`. Don't hard-code button colors outside these rules.

## UI/UX rules
- Public: upcoming shows findable in <10s on mobile; calendar image is fallback, not only path.
- Guestbook: default slow, user can slow/pause immediately, respects `prefers-reduced-motion`.
- Admin: evidence beside drafts, no silent destructive actions, confirm+log, mobile-usable.
- All interactive controls need visible focus and 44px+ tap targets.

## Data rules
- Static JSON is public source of truth.
- Dates/times interpreted as America/Chicago.
- JSON fields use stable names; add fields without breaking old readers when possible.
