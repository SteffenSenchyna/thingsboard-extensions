---
paths:
  - "src/app/asphalt-monitoring/**"
---

# Asphalt monitoring

Tank charts' steady scales and the Asphalt Reports page's inventory books.

## Asphalt tank charts

(a tank panel's Metrics card): each on a steady
scale, never auto-scaled to its readings (a tonne's jitter on 668 t
filled the plot — the user's pick, 20 November 2026): Level 0–100%,
Temperature 100–200 °C, Tonnage from 0 t (`MetricChartSection.yMin` /
`yMax`: a baseline the axis grows past for a reading or a threshold
outside it). Over 1W, 2W and 1M the charts plot the stored averages, never
a week of readings (~24,000 a tank, ~900 KB, a second) nor ThingsBoard's AVG
over a month of them (2.8–7 s a tank cold): each key through
`tankAveragedKey` — `<key>Avg30m` for 1W, `<key>AvgHr` for 2W, `<key>AvgDay`
for 1M, from the profile's "Tonnage 30-min / hourly / daily averages" and
"Level and temperature 30-min / hourly / daily averages" (ENTITY_AGGREGATION, Edmonton time, history
reprocessed from 29 January 2026, 7 December 2026); the shared
`tb-metric-chart-card` subscribes to the window's own keys alone.

## Asphalt inventory

(the Asphalt Reports page — a page of its own, as Fuel's: Asphalt's rail and, nested, its menu in Home's rail, `nestedPages` Devices — Tanks | Burners, the button group atop its sidebar — and Reports): never a tank's raw
readings summed in the page, nor ThingsBoard's own `AVG` over the window
(a month's took 83 s, most reads failing — see "A report reads what's
stored") — each tank's `tonnage` averaged a bucket (`inventoryInterval`:
10 minutes up to 3 days — the day tank cycles within the hour — 30 up to
two weeks, an hour up to 93 days, a day past that) as the AsphaltTank
profile's calculated fields store it ("Tonnage 10-min / 30-min / hourly /
daily averages", ENTITY_AGGREGATION, Edmonton time, 2 decimals:
`tonnageAvg10m`, `tonnageAvg30m`, `tonnageAvgHr`, `tonnageAvgDay` — each
at its interval's start, the current one updated every 5 minutes; their
history rebuilt by ThingsBoard PE's own reprocessing, 29 November 2026), read as
stored, one query a tank (`storedAverageKey`, `bucketStoredAverages`:
each placed at its bucket's middle, as ThingsBoard's AVG placed it), and
the window before's the same way (its "vs
last"), in tonnes alone (the tanks' volumes are in different units).
Each tank's books are `tankLedger` (`components/asphalt-reports/
asphalt-reports.models.ts`): a change booked once the level has moved by
the tank's dead band from the last booked level (`moveBand`: 0.5% of its
full tonnage — its tonnage now ÷ its level — at least 5 t; a big tank's
sensor wanders ~20 t and comes back), a rise a fill (received), a fall a
draw (dispensed — the page's word for it, never "used": the user's pick,
20 November 2026), steps one way close together one movement, what's left
under the band settled at the window's end — so opening + received −
dispensed = closing, a tank's, a slot's and the window's (checked on real
1D, 1W and 1M readings). A transfer between tanks is a draw from one and
a fill of the other — not matched up (the products don't tell one), the
figures' notes say so. The page is the Fuel Reports page's pieces
(`tb-asphalt-reports`, `buildAsphaltReport`, `inventoryInsights`): the
window picker (custom range: `tb-date-range-picker` in the root), its
own Products and Sites filters (rebuilt from what's read), insights, the
figures strip (On hand now, its change since the first day and its
course — its chip green when it rose, red when it fell, `change.tone`;
Received, Dispensed, Dispensed a day, Days of supply, Lowest, Tanks
reporting), By product / On hand by tank / Dispensed by tank (a tank's
line its site's name muted after it, `SummaryRow.sub` — two sites each
have a Tank 01; the user's pick, 2 December 2026 — the insights'
detail lines name the tanks under their site's name when the tanks shown
are at more than one site, `tankPlaces`, and Movements has a Site
column) (/ by site),
On hand over time a line a product (its axis from 0 t), Received and dispensed a slot (a plain
bar chart — every bar in full, no pill on now's, every slot labelled;
the user's pick) beside This period vs last (received, dispensed,
received a day, dispensed a day), then Days, Tanks and
Movements folded. **A movement's times are its raw readings', never the
buckets'** (the user's pick — the buckets made every duration a whole
30 minutes): once the window's averages are in, each movement's raw
readings are read over its span (`movementWindows`: a bucket either
side, never into the tank's next movement; four at a time), its start
the last reading before the level left its old level and its end the
first from which it stays at its new one (`refineMovement`: within a
quarter of the dead band, 3% of the move, 0.5 t); one whose readings
show no step (a slow drift booked once it passed the band — Tank 04's
16 t a week) isn't listed, its tonnes still in the books; the Movements
section and the insights wireframed until they're checked.
