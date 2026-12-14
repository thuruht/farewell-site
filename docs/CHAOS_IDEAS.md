# Chaos / Easter Egg Ideas (Later)

## Good candidates (low risk to core UX)
- Hidden mascot interaction (click/tap Farewell+Howdy mascots for a small animation).
- "Poster peel" corner on calendar/flyer that reveals a behind-the-scenes note.
- Tiny Konami-code style unlock for alternate color accent or sticker mode.
- Secret collaborative real-time playpen page (separate route) for doodles/notes/stickers:
  - ephemeral or moderated
  - no personal data required
  - rate-limited
  - can be turned off without affecting main site

## Rules
- Never hide critical info behind an easter egg.
- Must respect `prefers-reduced-motion` and have a mute/disable toggle if animated.
- Keep it lightweight (no heavy frameworks/assets on initial load).
- Isolate experimental features so they can fail without breaking main site.
