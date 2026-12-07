---
paths:
  - "src/app/components/shared/time-machine/**"
  - "src/app/qc-lab-monitoring/states/**"
  - "src/app/aria-monitoring/**"
---

# Time Machine

The shared Time Machine timeline and a page's Time Machine view (QC Lab's is the example; Aria's too).

## Time Machine

(`tb-time-machine`, `components/shared/time-machine/`, as
UniFi's): a column at the main column's left, beside the table or cards, on
the page's canvas (`--c-bg-neutral-min`, a card's edge and corners round
it; what blends with it, the canvas too) —
"Last 24h (n Events)" ("Last 7d" …) and its zoom (− slider +: 0.02 to 8 px a
minute — a day starts at 5, a week at 0.5, a month at 0.1), then a vertical
axis of the window (`span`), newest at the top, a
labelled tick every 10 minutes (wider zoomed out, up to two days) and small ones between,
in 12-hour time (a midnight's the date); its track sections, each a rounded
bar with a 2px gap where one ends and the next begins — not yet (above now)
the empty-value colour, up a brand tint, down (`spans`) hatched in that
tint, its stripes the Offline pill's grey mixed into it (part of the
timeline) — those overlapping or touching one run (its edges on whole
pixels, its `tbTip` the charts' rich look, as close marks' — a row each
device, its bar the Offline pill's grey — at
the middle of what shows of it), its stripes a
whole-pixel 45° tile anchored to the track (fine lines, ~1.4px), so every
stripe is alike and they run on from one run to the next; every bubble in
it (a mark's, a run's, the zoom's, Live) opens to the right
(`tbTipPlacement="right"`); its events (`events`: `TimeMachineEvent`
— an alarm's mark in its severity's tone, `alarmEvents`; a device going
offline grey, `cloud_off`; coming back online — its next reading ending
the stretch — green, a cloud, "Online") a dot each on the track at its own time (a plain 8px circle, no
ring) in its mark's colour — the status scale's itself, the icon's (several
close together: the worst's, as their one icon) — and a tile beside it in the status pills' tints, its icon in
that colour too (the alarm filter's severity bars' — `tb-severity-bar`), marks
closer than a tile one (its worst tone, its count on a badge in the tile's
own tint and edge, its number in the icon's colour), named in their `tbTip`
bubble — the charts' rich tooltip (`TipRich`, `chartTooltipHtml`), no
time or date in it: its device with the device's site by its label and
code its title (`TimeMachineEvent.subject`, `timeMachineSubject`: "RMC
Tank 10 · Richmond Lab (4R20)"), then a row an event, newest first — a
bar in its tone down its left (an alarm's severity, the status scale's;
offline the Offline pill's grey, online green) and what happened, muted
(its alarm's type, "Offline", "Online"); marks of several devices no title, each row its device
on the right; and the marker — a line fixed near the
axis' top (`PLAYHEAD_PX`), its pill "LIVE" or the time under it ("4:16:16
AM"): scrolling the axis scrubs it (the scroll's top is now — live — the
axis under it newest first, room under its oldest time to bring it up), as
do a drag of the pill (down: back in time), a click on the axis or a mark
(that time brought up to the marker) and ↑ / ↓ (Shift: ten minutes; Home:
live — a scrub only moves the pill's time, never lays the axis out again,
and each event shows once); the clock moving on keeps the picked time under it — back with the
arrow button at its foot (the axis glides to its top). The picked time is `[(time)]` (`null`: live):
the dashboard passes it to its charts' `pointerTime`, and back at LIVE they
hover as ever. Its events are read as `time-machine.models.ts` does —
`readAlarmsInWindow` (a tenant administrator's `/api/v2/alarms`, a
page at a time, kept to its devices, each alarm once — an alarm raised
meanwhile shifts the pages; anyone else's device by device), and a
device's offline stretches from its readings' gaps (`readReadingTimes`, one
REST read a device — past a day, its readings counted a bucket, ThingsBoard's
COUNT: a week's an hour, a month's two hours, an empty bucket offline —
`offlineStretches`) — never a multi-entity time-series
subscription; again every few minutes while it's on, the alarms raised
meanwhile from the page's live subscription — all of it
`TimeMachineEvents` (`time-machine-events.ts`: a page's devices, the
window; the devices read only grow, so narrowing and widening the list
reads nothing again). An offline stretch is its "Offline" mark (always)
and a hatched run on the track — the run a page's choice:
`tb-time-machine-view [offlineSpans]` (`TimeMachineEvents.setOfflineSpans`),
on by default (QC Lab's); `[offlineSpans]="false"` keeps the marks and
their bubbles but draws no hatched runs (Aria's belt scales, quiet all
night when their belts stop).

**A page's Time Machine view is the shared pieces, never built again**
(QC Lab's is the example): `TimeMachineState` (`time-machine-state.ts`,
made in `ngOnInit`, `settingsPrefix` its user settings' keys' — QC Lab's
"qcLab"; `restore(settings)` from the page's `readUserSettings`) holds its
switch, its view switches, its window and the picked time (`tm.time` —
the page's device panel's Metrics card's `pointerTime` too);
`tb-time-machine-switches [machine]` under the sidebar's search and
window picker, over its filters (`*ngIf="!phone"`; `(switched)` — QC Lab's ends its table's Manage) —
"Time Machine", then while it's on "Large charts" (two cards a row — one
when the view is narrower than two 360px cards — their charts 320px,
`tb-metric-chart-card [chartHeight]`) and "Alarms on top" (the devices
with alarms active at the picked time first — live, now's — worst
severity first, then the most; the rest in the page's order), all
`tb-ext-switch [labelFirst]` rows, a divider under them, a page's own
switches projected after them; `tb-time-machine-picker [machine]` under
the search box while it's on (the switches under it) — the cards' window, the fuel Activity page's
picker (`tb-timeframe-picker [fullWidth] [customRange]`,
`TB_WINDOW_TIMEFRAME_OPTIONS`, its calendar the dashboard's
`tb-date-picker-host`): the timeline spans it, read afresh, back to live —
a range read as history (`tb-metric-chart-card [range]`, a fixed window;
two weeks binned by the hour, a month by the day) and the timeline's
`[end]` its end (its header the dates, "Nov 10 – Nov 14", its top that end,
nothing moving, read once); and `tb-time-machine-view` in the list's place
(`*ngIf="tm.on && !phone"`; `[devices]` — a `TimeMachineDevice` each: its
name, `detail`, `site`, `charts`, `readingKeys`, `reportInterval` —
`[alarms]` the live subscription's, `[loading]` the devices' first read,
`(deviceOpen)`): the timeline beside a card a device shown
(`tb-time-machine-card`, in the page's order — QC Lab's the table's filters
and search, by name — its name opening its panel, its state's pill beside
it when the page gives one (`TimeMachineDevice.status`: live, its list's
pill; at a picked time its state bar's state then, `stateRunsChange`,
`stripRunAt` — Aria's Producing / Blackbelt / Stopped / Offline), its
detail (QC Lab's DevEUI) and its site by label and code ("Richmond Lab (4R20)"), its alarm
count — those active at the picked time (raised by then, not yet cleared:
`DashboardAlarm.clearTs`, `alarmsActiveAt`), live now's, named in its
`tbTip` an alarm a line, worst first ("Channel 1 Temperature Alarm ·
Critical · Today 9:42 AM") — no readings in its header (its charts' title
rows have them), its chart(s) over the window (a page's charts built
afresh are kept while their content holds), every card's charts one
`syncGroup`), a card's charts made as it scrolls into view, its charts not
hoverable (`[hoverable]="false"`: the bar alone scrubs them); the view
gone, every chart back to live. 

**The "Time Machine" switch is never
saved** — off on every load (a reload, a new visit, an app opened from
Home: nothing in the URL, local storage or the host's state brings it
back); "Large charts", "Alarms on top" and the window are kept in the
user's settings (`<prefix>LargeCharts`, `<prefix>AlarmsFirst`,
`<prefix>Timeframe`, `<prefix>Range` — QC Lab's `qcLabLargeCharts`, …; an
older `qcLabMetricsView` is no longer read).
