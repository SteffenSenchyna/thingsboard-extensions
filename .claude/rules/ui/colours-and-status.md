---
paths:
  - "src/app/components/shared/styles/_theme.scss"
  - "src/app/components/shared/styles/_status.scss"
  - "src/app/components/shared/status-pill/**"
  - "src/app/components/shared/callout/**"
  - "src/app/components/shared/count-mark/**"
  - "src/app/components/shared/battery-mark/**"
  - "src/app/components/shared/severity-boxes/**"
  - "white-labeling/**"
---

# Colours, status scale, pills and callouts

The colour tokens, the one status scale, status pills and the callout note.

## Colours

The tokens come with that frame (`styles/_theme.scss`). Never
redeclare `--c-*` tokens locally or hard-code a hex where a token exists.
The neutral surfaces and lines are Supabase's dashboard's, light and dark:
the page's canvas (`--c-bg-neutral-min`), a card a step off it
(`--c-bg-neutral-extralight`), the control fills (`--c-bg-neutral-light`,
`-extralight-hover`) and the borders (`--c-border-neutral-light` a card's
edge, `-normal` a field's) — its translucent fills and borders laid over the
card as solid colours, the cards and what sits on them given the brand
blue's hue (on light the cards white, their fills and lines faintly
tinted; a darker, muted navy on dark — the card `#11161f`); the light canvas
stays Supabase's, the dark one a blue-black (`#0a0c10`); the brand blue and
the status scale are ours. The
canvas is also ThingsBoard's own loading pages' (`theme.$canvas-light` /
`$canvas-dark` in `white-labeling/custom-css.scss`); its side nav and top
bar are a card's surface (the card's edge between them and the page). A
button group's track (`tb-segmented-control`, and the rail's tooltips and
page menus, its look) is `--c-bg-track` / `--c-border-track`, a hovered
button `--c-bg-track-hover` / `--c-border-track-hover`: the grey control
fill on light (white buttons); on dark a deeper navy than the card
(`#141b2c`), its picked button the canvas, a hovered one a darker navy
with a lighter outline; the picked button flat (no shadow), in both
themes. A brand-tinted fill — an icon badge's tile, an active icon button,
the section menu's active item, a selected row, the ground of a ranked
line's day bars (`SummaryRow.trend`) — is the brand tint in both
themes (`light-dark(--c-bg-brand-semilight | -light, --c-bg-brand-extralight)`),
never the grey control fill on dark.
A brand accent on a surface — a focus border, a checked control, an active
icon or link, a spinner — is `var(--c-brand-accent)` (the full brand blue in
light mode, the lighter tint in dark), never `--c-icon-brand-light` alone
or a `light-dark()` pair of its own.

## Status colours

One scale for every status mark — alarm severity bars,
status pills, event pills: `status.$success` (green), `status.$warning`
(orange), `status.$caution` (yellow — the Warning alarm severity alone),
`status.$minor` (amber), `status.$major` (orange), `status.$error` (red)
from `styles/_status.scss`, i.e. the `--c-bg-<status>-normal` tokens.
Never another token family (`text-*`, `icon-*`) for these colours. **No
status mark is yellow but the Warning alarm severity's**, in either theme
(too faint on light for a state): the warning tone — a state that needs a
look, "Updating", "Not synced" — is the orange, its status tokens
(`--c-bg-warning-normal`, `-extralight`, `--c-border-warning-light`) the
major's own (`_theme.scss`), so every pill, mark, toast, tile and insight
card of the tone follows; never a yellow of a piece's own. Alarm
severities are the ramp after green, yellow to red — warning → caution
(its own yellow, `#f6d32b` light / `#fedd4d` dark — so it never reads as a
minor one), minor → minor, major → major, critical → error
(`alarmSeverityTone`, `tb-severity-bar`; Home's Active alarms marks) —
light to heavy; a scale mirroring them (a fuel limit's "Near limit") the
same; green is OK alone.
On dark a pill's fill and edge are its colour over the card (14% / 40%),
never a near-black tint.
Setting a CSS custom property from one needs interpolation —
`--x: #{status.$error};` — a bare `status.$error` is emitted as literal text.

## Pills (`tb-status-pill`)

The status tones (`success`, `warning`,
`caution`, `minor`, `major`, `error`) take their text colour from that scale — a
warning pill the orange, as a major one, on its tint
(`--c-bg-warning-extralight`, its edge `--c-border-warning-light`: the
major's — the Fuel Reports page's insight cards, the map's pill and the
Time Machine's tiles the same), but on light an amber pill's text a deep
ochre of it (`--c-text-minor-pill`), a caution pill's too
(`--c-text-caution-pill`); neutral uses
`--c-text-pill-neutral` (#7887a1 light / #94a3bd dark), brand `--c-text-brand-normal` (light mode). Set it
once per tone in `status-pill.component.scss`, never per usage.

## A note set apart

(a warning above a list, a caveat in a panel) is
`tb-callout [type] title="…"` — the look of the Obsidian notes' callouts:
a bar in the callout's colour down its left edge, that colour at 10% as
its background, a bold coloured title after its icon, the text under it in
the normal colour; its colour the dashboards' own for the kind (note / info:
the brand accent; success: the status scale's green, question and
warning its orange, error its red — no yellow; quote: grey). Never a
hand-made tinted box.
