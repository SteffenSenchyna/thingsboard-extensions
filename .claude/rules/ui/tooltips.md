---
paths:
  - "src/app/components/shared/tip/**"
  - "src/app/components/shared/info-icon/**"
  - "src/app/components/shared/tooltip-defaults.ts"
  - "src/app/components/shared/mobile-hint-tooltip.directive.ts"
  - "src/app/components/shared/chart-tooltip.ts"
  - "src/app/components/shared/styles/_tooltip.scss"
---

# Tooltips

Tooltip timing, the plain bubble vs the rich card, and the `tbTip` directive every new tooltip uses.

## Tooltips show after a short delay with a tiny pop-in animation

(300 ms, `TB_TOOLTIP_SHOW_DELAY_MS` / `$tooltip-show-delay` — the user's
pick, 7 December 2026; a pointer passing over shows nothing) — then
**warm**: while one is up, and for 700 ms after it goes, the next shows at
once (the pointer along the severity boxes, the rail, a button group) —
`tip/tip-warm.ts`: `tbTip` tells it, a CSS tooltip is seen by its opacity
transition ending (the shown mixin marks it `--tb-tip-shown: 1`), and while
warm the root's `--tb-tip-delay: 0s` zeroes the mixin's delay; `matTooltip`
always waits. A tap and a chart's tooltip, which follows the pointer, show
at once — and so does **an info icon's** (the "i" in a circle: `tb-info-icon`,
a label's, any `tbTip` on an `info` / `help` icon alone, `isInfoIcon`), with no
wait ever: the note is all the icon is for — the user's pick, 7 December 2026) (and hide with a
quick fade), in all dashboards. Timing is central — no per-dashboard setting:
- `matTooltip`: `provideTbTooltipDefaults()` (`components/shared/tooltip-defaults.ts`)
  is registered once on `ThingsboardExtensionWidgetsModule`, so every widget
  gets it (Material animates its own pop-in). Don't set `matTooltipShowDelay`
  per usage.
- Custom CSS tooltips (hover-revealed `*-tooltip` / `*-tip` elements) use the
  shared mixins. Tooltips have two looks. A plain one — a one-line label
  (`tbTip`, a marker's name, an icon button's) — is the bubble: navy with
  white text in light mode, slate in dark (`--c-tooltip-bg` / `-text`,
  `styles/_theme.scss`). A rich one — a title, rows, a total: every chart's
  (`chartTooltipStyle`, the calendar's `chartTooltipCss` — the Fuel Reports
  page's look: a hairline round it, a bar in a row's colour down its left),
  the Time Machine's marks and runs (`tbTip` given a `TipRich`) and
  ThingsBoard's notification popover, in the white-labeling — is a card:
  a surface a step above the card it pops out of, the modal shadow
  (`--c-tooltip-rich-bg` / `-text` / `-border`). The plain bubble:
  `tooltip.tb-tooltip-bubble(<placement>)` on the hidden rule and
  `tooltip.tb-tooltip-bubble-shown` on the hover rule give the whole thing
  (look, caret, pop); a bubble of its own takes `tooltip.tb-tooltip-surface`
  (the fill, the text, the lift) and a caret in `var(--c-tooltip-bg)` — never
  a colour pair of its own. **A tooltip must never be cut off:** every
  new tooltip on a button, a toggle, a mark or a box is the `tbTip`
  directive (`components/shared/tip/`: `<button tbTip="Export CSV">`) —
  the same bubble, drawn at the top of the page (in the document's body,
  fixed, themed from where its element sits), centred above the element,
  under it when there's no room (or preferring under it,
  `tbTipPlacement="below"` — a control at a widget's top; the tab group's
  options' tooltips are `tbTip`, its `tooltipPosition` the side they
  prefer) — or beside it, centred on it, to its right
  (`tbTipPlacement="right"`: a narrow column's — the Time Machine's — and
  the figures strip's info icons, `tb-info-icon placement="right"`, the
  value under the label left in view; its caret on its left edge; its left
  when there's no room; every other `tb-info-icon` opens above — its note
  is always `tbTip`'s bubble), kept inside the window
  — always on the part of the element in view (a tall one scrolled half out
  of its column: the middle of what shows), following what shows as its
  column scrolls under the resting pointer (the Time Machine scrubbed with
  the wheel; any other scroll closes it); a label on one
  line, a longer note wrapping at 320px, its lines balanced and the bubble
  as wide as its widest line (`fitToLines` — no blank strip on its right;
  `tip-bubble.component.scss`); a list an item a line ("\n" in its text, kept —
  never commas); given a `TipRich` (`{ title, rows }` — `ChartTooltipRow`s,
  a swatch's `var(--c-…)` resolved where the element sits) instead of text,
  the charts' rich tooltip (`chartTooltipHtml` in the rich surface, no
  caret), placed and kept up the same — a list of things that happened (the
  Time Machine's marks and runs), never a "\n" list of its own; a finger
  has no hover: a tap on something that only says what it is (an info icon,
  a mark, a cut value) shows its bubble until a touch elsewhere or a few
  seconds — a tap on a control (a button, a link, a field, a table's
  clickable row) never does; pressed
  (clicked), it goes down and stays down until the pointer leaves —
  the focus the press gives the element never brings it back, and one up
  already never pops again (no flicker on a button group's click). Never a CSS
  bubble of the component's own inside something that may clip (a card, a
  table, a panel's body — a card's first row, a panel's top), and never a
  Material tooltip in its place; an existing CSS bubble found cut moves to
  `tbTip`. The rail is the exception: its tooltips and its
  page menus are the button group's look (`tb-segmented-control`'s track and buttons). Otherwise, the pop on the hidden
  rule (origin = the edge facing the button) and the shown mixin on the hover rule:
  ```scss
  @use "…/components/shared/styles/tooltip";
  .my-tooltip { opacity: 0; visibility: hidden; @include tooltip.tb-tooltip-pop(top center); }
  .host:hover .my-tooltip { opacity: 1; visibility: visible; @include tooltip.tb-tooltip-shown; }
  ```
- To change the show delay, set both `TB_TOOLTIP_SHOW_DELAY_MS` and
  `$tooltip-show-delay` (`styles/_tooltip.scss`) together.
