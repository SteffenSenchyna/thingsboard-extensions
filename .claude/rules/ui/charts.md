---
paths:
  - "src/app/components/shared/bar-chart/**"
  - "src/app/components/shared/line-chart/**"
  - "src/app/components/shared/trend-chart/**"
  - "src/app/components/shared/donut-chart/**"
  - "src/app/components/shared/metric-chart-card/**"
  - "src/app/components/shared/state-timeline/**"
  - "src/app/components/shared/stat-grid/**"
  - "src/app/components/shared/summary-cards/**"
  - "src/app/components/shared/insight-list/**"
  - "src/app/components/shared/hour-heatmap/**"
  - "src/app/components/shared/calendar-heatmap/**"
  - "src/app/components/shared/run-strip/**"
  - "src/app/components/shared/lorawan-signal-card/**"
  - "src/app/components/shared/chart-tooltip.ts"
  - "src/app/components/shared/recent-reads.ts"
  - "src/app/components/shared/styles/_heat.scss"
  - "src/app/**/*-reports/**"
---

# Charts and report pages

Every chart component, the shared chart tooltip, palette, figures strips, insights, summary cards, heat maps, and a time picked elsewhere on a chart.

## Charts

`tb-line-chart` / `tb-metric-chart-card` / `tb-bar-chart` /
`tb-trend-chart` — a bar chart over time is a plain one (the user's pick,
19 November 2026): every bar in full, every slot labelled, no bar
standing out for now — never `tb-bar-chart [highlight]` (now's bars in
full, the others dimmed, a pill on top) or `[axisEnds]` (its ends alone
labelled), which no page uses (the Fuel and Asphalt Reports pages'
charts dropped them) — series coloured by the chart palette tokens
(`var(--c-chart-1)` … `--c-chart-5`, in that fixed order, never hex — on
dark one tonal family on the navy card, an even softened chroma, checked
with the dataviz validator against the card;
`paletteCharts` colours a card's series one after another across its
charts) — except a status split, in the status marks' colours: online / offline
devices (Home's ranked lines' bars, `SummaryRow.shareParts`) `var(--c-bg-success-normal)` and the Offline pill's
grey, `var(--c-text-pill-neutral)`; a QC Lab excursion's way (too cold, too warm, too dry, too wet — the Reports
page's hours out of range, `OUT_WAYS`) its pill's colour — one
shared tooltip (`chart-tooltip.ts` — every chart's the Fuel Reports
page's look: a surface a step above the card, `--c-tooltip-rich-bg` /
`-text` — white on light, a navy step over the navy card on dark (`#172034`, its edge `#2a3550`) — a
hairline of its text colour round it, 6px corners, compact (12px text,
tight padding, as wide as its content); drawn on the page (`appendTo:
"body"`, its colours resolved from the chart), so no panel, card or table
clips it — the line, bar and trend charts keep it over their plot
(`confine`), flipping inward near an edge; its content laid out
by `chartTooltipHtml` — what's hovered as its title (`tb-bar-chart
[tooltipTitles]`: "Tue, Nov 10"), a row a series — a bar in its colour
down its left, its name muted, its value right-aligned; a line chart's
every series at its reading nearest the hovered time (within its reach),
never ECharts' own pick, which lists only the series with the very nearest
reading (an hour average stored a second after its rate went missing),
and no box at a time where no series has one (the hover line alone, never
a time with no rows — the user's pick, 1 December 2026: the formatter
returns "", which ECharts hides) —
its title the reading's time: the hover line snaps to the reading nearest
the pointer (the x axis' `axisPointer: { snap: true }`, ECharts' own
"auto" animation: gliding between readings over 15px apart, stepping
between closer ones — ThingsBoard's own charts' feel), its text redrawn
only as the readings under the pointer change (`tooltipKey`, plain
numbers, no date formatting a move: ECharts' cached content,
`_lastDataByCoordSys`, dropped then alone; ECharts' item-tooltip handler,
`_tryShow`, kept from dropping and hiding the hovered chart's box on every
move — `tooltipView`), and the box gliding after
the pointer as ThingsBoard's own charts' tooltips do (`transitionDuration:
0.4`, ECharts' default, every chart's — the user's pick, 7 December 2026,
side by side with ThingsBoard's Home charts) — a
synced chart's box beside its line, at its first series' reading then
(`placeRelayed`), never pinned to one height — a hairline and
the stack's Total — the line, bar, trend and doughnut charts all through
it; hidden as the pointer leaves the chart, `hideChartTooltipOnLeave` —
ECharts' own hiding can miss a quick exit, a doughnut's tooltip left up —
and, a finger never leaving, on a touch anywhere else and as the chart
goes out of sight: its tab switched, or scrolled away after a touch; a
mouse's click elsewhere keeps a time picked elsewhere on it).
One look for every chart: no per-chart tooltip look. Every chart's ECharts
runs outside Angular's zone (`zone.runOutsideAngular` at `echarts.init` —
`tb-line-chart`, `tb-bar-chart`, `tb-donut-chart`, `tb-trend-chart`; a new
chart the same) — its pointer moves and animation frames, run on every
chart of a synced group, would otherwise run the whole dashboard's change
detection each move and drop frames; what a hover changes on screen the
chart redraws itself (`detectChanges`), and its `hoverTime` re-enters the
zone only where a page listens (`tb-metric-chart-card`'s `onChartHover`,
`hoverTime.observed`: Marine's map; `tb-bar-chart`'s `categoryHover`, the
Fuel Reports strip — only as the bar under the pointer changes). A report page's insights: `tb-insight-list`
(`components/shared/insight-list/`, above its figures) — what stands out,
a short plain sentence a card, its icon in its tone (the status scale; just
so: the brand accent), worked out by the page's own fixed rules over what
it has read (never a model — the Fuel Reports page's `fuelInsights`:
denials up and where and why, a pump idle, a few vehicles or users taking
most of the fuel, one station most of it, the night's share, the busiest
weekday), warnings first, four at most, a card's `target` opening its
folded section and scrolling to it; nothing standing out, one card saying
so (so the strip never pops in or out), placeholders while read. A card
that names things (tanks, their sites, a date) is a short headline and a
muted `detail` line under it, one line cut with "…" (whole in its bubble):
"2 tanks under 15%" over "Spyhill: Tank 02, Tank 01" — never the names
in the sentence, which wrapped to three lines (the user's pick, 2
December 2026; Asphalt's `inventoryInsights`). Key figures: `tb-stat-grid` (a figure's muted `note` after its
value — "Thu, Nov 5"); a report page's This period vs last (beside its
chart: Fuel's, Asphalt's, QC Lab's) four figures, its card as tall as
the chart's — both cards `tb-collapsible-card [fill]`, its figures
`tb-stat-grid [fill]` spread over it, the last at its foot (the user's
pick, 30 November 2026) — each figure's change against the period
before a chip after its value, the headline's look (`StatItem.change`,
`periodChange`: neutral, or the status scale where the page says which
way is good — Fuel's fuel and denials, QC Lab's excursions and time out
of range down green; the user's pick, 2 December 2026), the period
before's figure a muted line under it (`caption`); a report page's figures strip: `tb-stat-grid
[headline]` — a card of its own, the headline figure at its left (large,
its change against the previous period as a chip — neutral, or in the
status scale where the page says which way is good, `change.tone`: the
Fuel Reports page's fuel down green, up red — its trend over the
window as a line along its foot), the other figures in `columns` beside
it, a hairline between every cell, the headline over them when narrow
(the Fuel Reports page's: fuel dispensed, then dispenses, denials, best
day, pumps dispensing); summary
rows: `tb-summary-cards` — a ranked list ("Top …", "By …": a report's top
sites, users, vehicles, its stations) is a card of ranked lines (a
device's: its label, its site's name muted after it — `SummaryRow.sub`,
"Richmond Lab", no code, cut before the label is; the user's pick, 30
November 2026), each its
`share` as a thin bar under it (the list's largest a full one) and its
share of the whole muted before its value (`meta`: "23%") — a time out of
range, its share of its own time, its bar that same share (QC Lab's Out of
range by device: a % and its bar never disagree) — never a
horizontal bar chart of its own; a card whose lines are still read is
`wireframe`d alone (its title shown, placeholders for its lines — never a
"Loading…" line); a count per day over the last year (GitHub-style
calendar, one blue ramp, with its figures): `tb-calendar-heatmap`; when
in the week (the days by the hours): `tb-hour-heatmap` — both the heat
maps' ramp, `heat.tb-heat-levels` (`styles/_heat.scss`); a thing's states
over a window as one thin bar (in a table cell): `tb-run-strip`; a bar
chart's slots with no data at all
(`tb-bar-chart [gaps]`: a striped grey bar the plot's height, "No data" — never a zero), the slot hovered
(`(categoryHover)` — the Fuel Reports page's strip reads for it), its
ticks compact from a thousand ("1.2k"); a line chart's time labels
spaced for its width, at least 60px apart (`timeAxisLabels`: ECharts
ticks the window finely, and only the ticks on a step the plot has room
for are labelled — the hour's multiples, alternate days, or Mondays a
week or more apart, in local time, so they don't move as the window does;
a month in a side panel a label a week — the user's pick, 30 November
2026); an alarm's limit a threshold
line (`tb-line-chart [thresholds]`, `MetricChartSection.thresholds`: a
dashed line in the Major orange, `LINE_CHART_THRESHOLD_COLOR`, captioned
with its value — a threshold alarm's limits while it's on, by its
condition, `thresholdAlarmLines`: QC Lab's probes' and ambience sensors',
an Asphalt tank's level and temperature), the y axis
always reaching it, a baseline range or not, and its label always room
over the plot (the plot starts 10px lower while a captioned line is
drawn, `THRESHOLD_LABEL_ROOM_PX` — a line at the plot's top had its
label cut by the chart's edge); a comparison line (the period
before) `LineChartSeries.dashed`; a reference line (an average of the line
it follows — Aria's Hour average) `dotted` (`MetricChartKey.dotted`: round
dots, over the line and its fill, no area) — drawn only on the windows
where it adds something (`MetricChartKey.timeframes`: the Hour average on
1D and 3D, where the line it follows is finer than an hour); a chart's axis held at a
floor (`MetricChartSection.yFloor`, `tb-line-chart [yFloor]`: never under
it whatever the readings — Aria's Rate at 0; `yMin` is only a baseline the
data can pass); a chart's axis in steady steps (`MetricChartSection.yRanges`,
`tb-line-chart [yRanges]`, in place of yMin / yMax: the first range, the
narrowest first, that holds every reading and limit line, growing past the
last — QC Lab's humidity 20–80 %, else 0–100 %; the user's pick, 30
November 2026); a device's state over the window as a thin bar right
under a chart's plot, over its time labels (`MetricChartSection.stateStrip`
→ `tb-line-chart [strip]`, `line-chart/chart-strip.ts`: its string key read
apart, never averaged — each report holding `staleAfterMs`, a silence
hatched "Offline" — no data, not a state, so the quietest thing in the bar:
a solid neutral fill a step above the track (the Offline pill's grey at
16% over the card), soft 1.5px "/" stripes (its grey at 42%, every 5px —
a pattern, never a colour alone), no outline (the bar's own rounded ends
frame it, as every state); each run's bubble its state and how
long it lasted, "Producing · 1h 23m" (`formatDuration`, `time-format.ts`), never its times — the state card's
runs (`tb-state-timeline`, a panel's State card) the same — its runs placed on the chart's own time axis, so they
line up with the lines; the picked time a line across it — Aria's Time
Machine cards: the rate over the belt's state); a chart key's stored averages
by window (`MetricChartKey.nameByTimeframe` — a custom range the shortest
named window at least as long as it), its raw readings (`fallbackName`)
where they have none — the whole window, or before a first point well
into it; the card's subscription holds the window's own keys alone (a window
needing others opens a new one: it aggregates all it holds, so a month's raw
readings beside its daily averages would cost seconds a device); a
`tb-metric-chart-card`'s plots wireframed until its lines are
drawn — "No data" only once a quick read (a point a plotted key over the
window, `probeEmpty`) finds nothing; never a timer showing "No data"
before slow lines, nor ThingsBoard's own `dataLoading` (it comes with the
first reply, often before the time series); `loadTimeoutMs` (30 s) only
when that quick read fails; a card's history kept a couple of minutes once
read — the chart card's lines and state bars, the state card's reports —
module wide (`RecentReads`, `recent-reads.ts`, `RECENT_READ_MS`: by device,
window and charts), so a panel closed and opened again on the device shows
them at once and its subscription brings them up to date (the read never
skipped, only the wait; never a history read ahead for every row); a line denser than the plot (minute
readings over a day) drawn averaged, its readings in time buckets about
3px of the plot wide (`bucketByTime`: a whole step — 1, 2, 5, 10, 15, 20,
30 minutes, an hour … — each bucket one point at its readings' mean time
and value, an empty one none, so a gap stays a gap; bucketed again as the
chart's width changes by a fifth), never every reading (ECharts' LTTB
sampling keeps every spike: a jagged band) — its tooltip and readings the
buckets' averages; a whole split into parts on a summary
card, one bar under its title (`SummaryCard.composition`), a ranked
line's course (`SummaryRow.trend`, small bars) and its move since the
period before (`rankChange`); how fresh a strip's figure is
(`StatHeadline.note`, "As of 10:32 PM"); a
settings-style section menu: `tb-section-nav` (a group or an entry may
show a logo in its icon's place — `logo`, an SVG's markup drawn as a mask
in the icon's colour, lit with it).

## A chart tooltip's motion: leave it as it is

The user's pick (7 December 2026, side by side with ThingsBoard's Home
charts, after the hover turned choppy three times). Before touching a
chart's tooltip, hover line or `updateAxisPointer` handler, keep all of
these:

- The box glides: `transitionDuration: 0.4` in `chartTooltipStyle`
  (ECharts' default, ThingsBoard's own). Never 0 (it jumps from spot to
  spot), never a per-chart value.
- The hover line's `axisPointer` is `{ snap: true }` with ECharts' own
  animation. Never `animation: false`.
- ECharts' tooltip box (`TooltipHTMLContent`: `show`, `moveTo`, its
  `cssText`) is never patched or skipped: it writes the glide's
  `transition` only from the box's second show, so a `show` held back
  leaves the box with no glide at all.
- Nothing rebuilds the box on every pointer move: `_lastDataByCoordSys` is
  dropped only when `tooltipKey` changes, `_tryShow` takes the axis
  pointer's shows alone (`tooltipView`), and no date is formatted, no
  layout read (`offsetWidth`, `getBoundingClientRect`, `getComputedStyle`)
  and no `detectChanges` runs a move outside a `requestAnimationFrame`.
- A change to any of it is checked in the user's browser on a live
  dashboard beside ThingsBoard's Home chart, never called done from a
  type-check: a hovered box's `style.cssText` must carry
  `transition: … transform 0.4s`.

## A time picked elsewhere on a chart

(`tb-line-chart [pointerTime]`,
passed through `tb-metric-chart-card`): its axis line there, a dot on each
line at its reading then (an 8px dot in the line's colour, no ring — a
hovered point is the same, in both themes, never ECharts' white-filled
hollow circle) (the nearest within a quarter-hour, or twice the
series' spacing) and the readings at its title row's end — the time muted,
each value after a dot in its series' colour ("4:16 AM ● 21.4 °C ● 20.9 °C";
no title: the plot's top-right corner) — no tooltip box; hovered itself, its
own tooltip instead. Its move is its own (not passed on to its `syncGroup`:
each chart is given the time). A hover on one chart of a `syncGroup` shows
on each of the others at the hovered time, placed on its own plot
(`placeRelayed`): ECharts' connect relays the hovered chart's reading by
its index, which a chart of fewer readings doesn't have — it hid its line
and tooltip. A chart with nothing drawn takes no relayed hover (ECharts has
no model before its first line: converting a pixel on it threw inside the
relay and cut the hovered chart's tooltip short — a tank's Temperature
beside an empty Level and Tonnage showed its hover line, never its box).
A long, scrolling list of cards sharing one
`syncGroup` is `[syncTooltips]="false"`: only the chart under the pointer
shows its box, the others the hovered time as a picked one (a box drawn on
the page for a chart scrolled out of view would float over what's there).
`[hoverable]="false"`: the pointer over the chart moves nothing (no hover
line, tooltip or readings, nothing synced) — its time set from elsewhere
alone. A list of cards' charts are all alike, `[inlineReadout]="true"`: never a
box — the chart hovered too shows its line, dots and readings — and live,
nothing hovered or picked, each series' latest reading in the title row
(its time muted before them; no dots) — QC Lab's Time Machine cards.
A card of the host's own holds the charts without theirs:
`tb-metric-chart-card [shell]="false"`.
