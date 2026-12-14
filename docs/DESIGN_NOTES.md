# Design Notes (Pause / Direction)

## Venue identity (must preserve)
- **Farewell** and **Howdy** are related but distinct.
- Keep distinct mascot/logo and typography cues per venue.

### Known assets/cues (from existing site/archive)
- Farewell mascot: `img/fwm.png` (used on old splash)
- Howdy mascot: `img/hym.png` (used on old splash)
- Farewell wordmark/logo asset exists in archive/site assets (`fm.png`/related)
- Howdy wordmark/logo asset exists (`hm.png`/related)
- Typeface feel seen in existing materials:
  - Farewell: `ds` / `db` / `hnb2` appear in older styling
  - Howdy: `mrt` is prominent
- Keep both venue color/character cues, but make layout readable/dark-mode.

## Voice / copy
- Avoid robotic/AI-sounding copy.
- No robotic filler copy. Write plain, direct, local.

## Vibe direction (for later passes)
- Keep the calm readable base, but add **controlled chaos** back in as optional layers:
  - easter egg interactions
  - tiny hidden animation/game
  - secret collaborative real-time "playpen" (staff/moderated or ephemeral)
- Chaos should never block core tasks (find show, see calendar/menu, leave note).

## Public UX guardrails (even with chaos)
- Core info visible immediately: calendar, upcoming shows, menu, venue info.
- Reduced-motion users get static/calm behavior.
- No autoplay sound; no flashing/strobe effects.
- Easter eggs must be discoverable but ignorable.

## Admin UX guardrails
- Admin stays plain/fast/safe. No chaos in admin workflows.
- Clear labels, confirm destructive actions, logs, mobile-friendly quick edits.
