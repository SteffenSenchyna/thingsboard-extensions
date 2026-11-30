---
paths:
  - "src/app/fuel-management/**"
---

# Fuel management

Fuel codes and their places, daily totals, pump events and their release, fuel alarms, fuel limits. The Obsidian "Pump Events" note is the spec for the event codes.

## Fuel codes

A user / vehicle code is its `USR-` / `VEH-` asset
(FuelUser / FuelVehicle) at its **places**, picked with the plant tree a
user's form picks plants with (`plantTreeOptions`, `organization.models.ts`
— "All plants" › each market › its Fuel plants, `tb-filter-list
[treeToggle] [field]`; the create, import and Settings forms alike): a
market whose every Fuel plant is ticked is a place — its own list, its
sites to come too (every plant ticked: every market's) — any other plant
ticked is one (`placesOfPlants`, as a user's plants make default groups;
`CodePlace`). Each place links it (`FuelUser` / `FuelVehicle`) and holds its
slot in its `userCodes` / `vehicleCodes` server list; a market's code entry
a place (`MarketNode.codes`, `siteId` "" for the market's own). The backend carries them
down: the Market's "Push fuel codes to sites" (over `Contains`:
`marketUserCodes` / `marketVehicleCodes` on each site), the Site's "Push
fuel codes to PLC" (over `FuelPLC`, never `Contains`: the market's codes,
then the site's, each once, to its PLC), the PLC's own fields to the gateway — so a
dashboard writes only its places' lists. A dispense reaches the code's
asset by its name (the FuelPump Transactions chain: `USR-<code>`), wherever
it's placed; a report names a code by its number. Room for a pick is the
fullest station's of its places (`placesRoom` — a moved code's own slots
not counted). Access groups take a code where it
works (`SITE_WIDE_RELATIONS`, `access.models.ts`: its market's sites the Fuel
app runs at — a plant's group too): at their sync, as it's assigned
(`AccessStore.joinCoveringGroups`) and as it moves (joining its new
plants' groups, leaving those covering none of them —
`leaveCoveringGroups`). Only an **active** code holds a slot: a
code's server attribute `codeStatus` (active — none — / disabled; an
older "suspended" or "expired" reads as disabled); Disable takes it out of
its lists (its slots freed, its asset and keypad code kept) and Enable
puts it back where there's room. Codes don't expire: no expiry date, no
expiry chain. An active user code's Manage has Reset PIN: at each station
of its places (`atPlaces`) its PLC gets the code — read back with `get`
before the flag goes up: gateway 3.8 reports an all-digit string write as
failed ("'int' object has no attribute 'encode'") while the PLC takes it,
so what the PLC holds counts — then the flag — the
gateway's OPC UA connector's reserved `set` RPC, by the keys it maps to the
PLC's tags as attributes (`pinResetUserKey` `delUserPin` → `GVL.sDelUserPin`,
`pinResetRequestKey` `delUserPinRequest` → `GVL.xDelUserPin`: true, the PLC
clears it once done; refused while it's still up). The flag's RPC is
persistent, carrying `PinResetInfo`: once the PLC has taken it the **"Fuel
PIN Reset" rule chain** (from the FuelPLC profile's Fuel Device Lifecycle,
on RPC Successful — a gateway's reply with an `error` is no success) logs a
`code_pin_reset` event on the station's market (its stored `market`) — the
dashboard never logs it itself. Every
change is a `code_*` event on each of its markets — the same event at the
same time on each (`logCodeEvents`), naming its places
(`placesText`: "all sites in GEA", "GEA and Richmond Lab (4R20)") and
shown once in a list of several markets (`codeChangeKey`) — (assigned,
edited, disabled, enabled, revoked — a deleted code's; older suspended,
resumed and expired events still show in the history). The Codes page's flow is
the Settings tables': its table — a row a code (`toAccessCodeRows`), the
code in full, its copy button copying it; its last dispense ("Last used",
"Never": its asset's latest `fuelVolume` point — one entity query over
the code assets as a Codes page first shows, the page waiting for it;
read again 2 s after a pump's change); its Attention ("Doesn't fit at
2 stations" — generic, how many, no bubble: the panel's note names
them — a station at a site it works at whose list the backend built
it into, the PLC's server list, but sent full without it, the shared list
cut at the PLC's capacity — the site's own codes come last, so they're the
ones cut; not while that list loads: `codeMisfits`, `codeAttention`; over the code's panel, on every tab, a warning
`tb-callout` titled as the pill — which stations, that it won't work at
their pumps, what to do — in a `tb-fold`, through `tb-entity-detail-panel`'s
`panel-note` slot, the note over an entity's tabs — a fold there takes
`margin-top: 0`: a closed fold's pull would drag the first card into the
body's padding (and a fold never shrinks, `flex-shrink: 0` — in the
panel's fixed-height body it would be squeezed under the cards); its "View where it's
assigned" (and its Insights' Assigned count) opening a `tb-ext-dialog`
filling the dashboard, the code's tree in a card on the help drawings'
dotted canvas (`diagram.tb-docs-canvas`), the legend under it — the
canvas moved as a map's (the shared `PanZoom`,
`components/shared/pan-zoom/`, and `diagram.tb-map-canvas` /
`tb-map-layer` / `tb-map-controls` — every pannable drawing's, the ESF
Wire graph's too): a drag pans, the wheel, a pinch or a double
click zoom about the pointer (0.2–2.5) — but a drawing in a page that
scrolls, the Wire graph, zooms by its buttons alone (`buttonZoom`: the
wheel scrolls the page past it, no pinch or double-click zoom, the
user's pick) — the dots moving and scaling with
it (the view a transform on the laid-out tree — its measured offsets
stay as laid out); its controls at its top left, the map's look: the
flip (left to right — lit, an active icon button, while on; the user's
pick, kept in their settings, `fuelCodeMapHorizontal`), Show all (the
whole tree centred, never past 1:1 — what it shows on opening, and again
as the tree changes until the viewer moves it), zoom in, zoom out —
`tb-fuel-code-map` (`codeMapOf`: top down or left to right, the code › its markets › a
layer of each market's sites — those it works at lit, the rest dimmed —
› each lit site's stations, every node its own dashed box named over it,
filled with a faint tint of its border's colour (solid over the canvas);
a drawing, not text — the arrow cursor, nothing selectable
(a market's and a site's with an info icon's bubble), "Assigned" on its
own places, dotted arrows from each node to its children — an SVG
layer drawn from the boxes' measured layout offsets (rounded elbows, one
dash pattern a path — dots, a hair-long dash's round caps — ending at its
arrowhead marker's base, the head running on to the tip, so no dot shows past it;
again on every resize), never CSS borders, which don't line up; a station
whose table, read back, holds the code in the brand accent; full in red —
its box too, and its connector: red, a red arrowhead, a ✕ in a red ring
over it; the arrows that reach (a market, a site it works at, a station
holding it) flow — their dots moving on toward their heads, all started
together (a dash offset's animation) — the still ones (red, dimmed, not
loaded yet) under them, masked out where a flowing one runs (a shared
stem shows the flow alone);
not loaded yet grey — no bubble on a station, the legend under the tree
says which; built again as the code refreshes)); its markets and sites by their
codes ("All sites": its markets' own lists); its sidebar's Sites filter
the shared site tree (a code passing where it works — placed at the site
or at its market, `AccessCodeRow.siteIds`; a branch counting a code
once) — with "Create new |
Manage | Import" at its foot, Manage's "Delete (n)"; a row opens the
code's panel (`tb-entity-detail-panel`, its icon its asset profile's, a
stop on the dashboard's trail), laid out as QC Lab's device panel —
Insights, then Settings, no Alarms (a code has none): Insights (first
what it is, `tb-detail-rows` in a card — Type, Added, Added by, Last
used, and Assigned: the sites it works at, a `tb-table-count` whose click
opens the Assignment tree, a warning icon before it in the note's orange
while it has an Attention flag (the flag in its `tbTip`); then `tb-fuel-code-activity` — its Usage card, a chart card with its own
1W | 1M | 3M picker (1W to start — every pump of its places is read over
it, a busy pump's week of events ~300 KB; a pump's read is reused for 2
minutes, `EVENT_CACHE_MS`, so the next code of the scope or one opened
after the Activity page comes at once): its use at its places' pumps — its litres a day (a week
over 3M, `tb-bar-chart`, `chartWindow`; no figures over it — its facts
card has its last use), then its activity: its latest 10
events — its use and its changes — a `tb-event-list` with no search,
newest first, "View full activity" at its foot (`moreLabel`: the Activity
page's Pumps over the panel's window, its User or Vehicle filter on the
code alone — its changes a switch away on Codes — the filters that would
hide its rows cleared)) and Settings
(`tb-fuel-code-form` — the code in full in a `tb-copy-box`; holder,
plants (the plant tree: a move links and takes a slot at each new
place first, then frees each old one);
Manage: Disable / Enable, Delete; `tb-form-actions`). "Create new" and
"Import" are panels of their form alone (Details: the plant tree first —
the Codes page's Sites filter's sites ticked, else none); the import's preview a
`tb-detail-table` grouped by what becomes of each line. The pumps' events
and the codes' changes are the dashboard's Activity page (its rail's, after
Stations and Codes — a page of its own, never a tab of theirs): "Pumps |
Codes" atop its sidebar, each list with its search, CSV export and columns
under the page's one window (`tb-timeframe-picker`, its custom range) — the
Pumps list filtered by its Events, the Stations page's product line
and site picks and its Pump filter (each station › its pumps), the
Codes list by its Type and the Codes page's sites (a change passing when
its market holds a site picked), both by one User and
Vehicle pick (each list's sections, the codes in its rows by holder:
"Jane Doe (1234)" — a row passes with its user or its vehicle code
picked). A panel's "View full activity" opens the Pumps list on its
entity (a station's: its pumps picked; a code's: the code picked). An older link to Stations' or Codes' Activity tab opens it there
(`MOVED_VIEWS`).

## Fuel totals

Never total a pump's events in the page (a busy pump has
more than one read returns) — read what the **"Fuel Daily Totals" rule
chain** stores on each pump (as each event is logged: FuelPump
Transactions hands it on through the SequentialByOriginator queue, one at
a time a pump — its quarter counted again from its events, a changed
quarter's day summed again): a point a quarter-hour, `fuelQtrLitres` / `fuelQtrDispenses` /
`fuelQtrDenied` (denials and timeouts) — a stop with litres counted as a
dispense — and a point a day at its
midnight (America/Edmonton), `fuelDay*` — the Stations page's cards'
"today" (`PumpRow.today`; its three cards, in the Reports page's look:
Stations — its stations by state, a split bar in its lines' marks'
colours (offline the neutral mark's grey, `--c-icon-neutral-light`; a
state with none draws no part), and Needs attention; Dispensing today; Top stations today,
ranked lines with their share — `buildStationSummary`); the Reports page reads the quarters as
stored (one query a key — they're written only where a pump was used) and sums them by the hour (by
the day past `REPORT_HOURLY_MAX_DAYS`) in the page, each bucket at its middle as ThingsBoard's SUM
placed it (`sumQuarterTotals`, checked bucket for bucket against SUM; never ThingsBoard's `SUM`,
which ran a query a bucket and a key: a month's reads at once took 13 s, now under a second —
29 November 2026) (`buildFuelReport`, `fuel-reports.models.ts`) — and its previous window,
the same window shifted back by its days (`previousReportWindow`: the
same days, to the same time — today so far against yesterday to now's
time), as one sum each of litres, dispenses and denials: its figures
strip's "vs previous period" and its "This period vs last" card beside
the daily chart (fuel dispensed, dispenses, denied, average dispense —
`tb-stat-grid` figures, each its change as the `note`
and the previous window's figure as its `caption`, "Yesterday to 2:15
PM: 1,234 L"); under its charts, its folded sections, ARIA's look —
Days (a day's window: Hours — those with anything in them), Pumps,
Users, Vehicles (the code lists picked), Denials: a report page's
details, each a flat heading with its count (`tb-collapsible-card [flat]
[expanded]="false" [count]` — "Days 6") over a sortable fit-size
`tb-data-table` (no header, its figures right-aligned, sorting by the
numbers behind them), folded to start; its volumes in litres or US
gallons (the sidebar's Units, `ReportUnit` — converted once, as the
report is built), with its running total against the period before's,
its dispense sizes, its weekday × hour map, by shift, and "vs last"
columns (a pill — more fuel red, less green, about the same neutral, as
the strip's chip, "New" blue; the Denials table's reason the Activity
page's pill)
(no pump availability: a pump has no online / offline state —
it reports only when something happens; the PumpConnectivity field is
gone, its old events left out of Activity); its
events a page at a time back to its start (`readReportEvents`, at most
`REPORT_EVENT_PAGES` a pump — past that, a note says from when the
event figures run) — and so does a station's
panel (`readPumpTotals`). That panel is laid out as QC Lab's device
panel: Insights — its Station card (`tb-detail-card`, the shared facts
card's label / value rows, one column: pumps, last dispense, then each
list's codes as the Stations table's cell — its icon and count
(`tb-table-count`, a link to the Codes page on the station's codes, the
panel closing), "/ its capacity", its sync mark — then ⟲, repush; no sync
rows of their own. The sync mark (`codeSyncMark`, its icon in its tone,
named in its `tbTip`): Synced while its PLC's table, read back as
`plcUserCodes` / `plcVehicleCodes`, holds the list it was sent; Loading,
Not synced, Offline, Unknown — `plcCodeSync`, `PLC_CODE_SYNC_META`), then one
chart card, `tb-fuel-station-totals` ("Fuel dispensed": its picker, bound
two-way to the station's window, `stationTimeframe`; the window's figures
— fuel dispensed, average dispense; then two bar charts, a divider
between them as a metric chart card's: the litres, a pump a stacked
segment, and the dispenses, the denials stacked on them in the status
scale's red (`--c-bg-error-normal`, not a palette slot), no figures, its
legend naming them — by the hour over 1D, by the day over 1W / 1M,
`chartWindow`), then its pumps (`tb-fuel-station-pumps`: a block a
pump, nothing in it opening anything — the station manages its pumps —
its name and fuel type, its state's pill (the worst of an overload trip,
a full event buffer, events stalled, a release under way; else OK), its
fuel today / this month / this year against its limits, its dispenses
today, its last dispense, its PLC's overload trip and event
buffer for it (`overloadTrip`, `eventBufferFull`), its latest report
(`lastActivityTime`) — its PLC flags as pills, OK green, Tripped / Full
red; its events held at the PLC only in its state's pill (no row of
their own) — a pump everywhere named by its
`pumpLabel`, its panel's Label, else the device's label, else its name; a
change followed live — the pumps' subscription watches every key the card
shows, the flags and the period totals too, but its latest report (the
PLC's heartbeat would reload every pump every 30 s)) and
its Activity card (its pumps' latest 10 events over the window, a
`tb-event-list` with no search — each its pump and litres beside its
time, its user and vehicle (by their holders' names) on a line under it,
`EventListItem.sub` — "View full activity" at its foot) —
Alarms (`alarmsTab`, `tb-alarm-list`: its PLC's and its pumps', each row
naming its device after its time — `[showOriginator]`, "P01" — and its
message whole, never cut (`event-row`'s `-message`) — every
pump alarm rule propagates over `FuelPump`, so ThingsBoard lists a pump's
alarm on its station's PLC (and its site) too; the shared alarm reads
keep each alarm once, `uniqueAlarms`; its Notifications its PLC's alarms,
then its pumps' — `[memberIds]`, "Pumps", a pick saved for each pump) and
Settings (its PLC, its site, its pumps — the device settings card; "Create new"
under them adds a pump; its Manage card a stalled pump's "Release events
· P01"). The pump's own panel is no longer opened from the station (an
older link or a trail's stop still opens it). The Stations table — a row a station, its PLC
(a pump shows only under the PLC that links it, `FuelPump`) — has "Create
new" at its foot: a "New station" panel (`tb-fuel-add-station-form`,
Details alone) — its plant (every plant of the Organization), its number
and its pumps (a section each: number, fuel type; "Create new" adds one),
each device named after the plant, product-site-plc-# / -pump-#
(`plantDevicePrefix`: its product line's code and its own, "agg-3h32"),
the PLC "PLC01", a pump "P01". The PLC is linked from the plant (`FuelPLC`)
and placed there (`placeDevice`: Site —Contains→ device, the backend
derives its location), each pump from the PLC and the plant (`FuelPump`)
and placed there too (a station's "Add pump" the same); any failure
deletes what was made. The "Application Sites" chain then makes the plant a
Fuel site. Who took the fuel (a
user's, a vehicle's litres) still comes from the dispense events; their
litres also as `fuelVolume`, a point a dispense.

## Fuel pump events

A pump's events drain from its PLC a frame at a
time — its gateway reports `eventArray` + `eventReady` (on change), the
ParseTransaction calculated field (FuelPump profile) parses a ready frame,
the "FuelPump Transactions" chain logs it (`event`, `ackEventId` /
`ackEventTs`) and acks it (shared `eventArrayRead=false`, which the gateway
writes to the PLC's `xPumpxArrayRead`); unacked, the PLC holds that frame
and every one after it. Its event codes are the Obsidian "Pump Events"
note's, each type's label, icon, tone and Activity filter `EVENT_META`
(Dispense, Denied — the denials and a timeout, the only ones a denial
figure counts — Error — an odometer or hours entry — and Stopped — an
emergency stop, code 8, or an overload trip, code 9: at any point of a
fueling, with whatever the PLC had then — any of the user, vehicle,
odometer, hours and litres, a blank or 0 cell not given; with litres the
stop row is that fueling's only record, so it carries a dispense's
transaction keys and counts as one everywhere — its litres and the
dispense count: the daily totals, Reports, a code's Usage, the limits —
`isFueling` / `hasFuelingDetails`; the press or trip itself an alarm,
see "Fuel alarms"); a new code goes into
ParseTransaction, `EVENT_META` and the note together. **A frame is logged and acked once:** the field
emits every ready frame and dedupes nothing (its own output never reaches
its arguments); the chain takes an event message one at a time a pump (a
checkpoint into the SequentialByOriginator queue) and, before any fork,
drops one whose key — `<ackEventId>@<ackEventTs>` — the pump's server
attribute `loggedEventFrame` holds, else marks it there first (the PLC's
counter reset: a lower id, another time — a new frame). Never re-run the
field over a window. Each pump also reads the PLC's heartbeat
(`GVL.xHeartbeat` → client `heartbeat`, every 30 s — every fuel
gateway's connector maps it on each pump), so an idle pump keeps
reporting and its session stays open (ThingsBoard closes a gateway's
device after 600 s without data and drops what it's sent). A frame held
5 min since its last report — the later of `eventReady`'s and
`eventArray`'s times (each on change; a drain still moving reports each
frame's array), **never the pump's `lastActivityTime`**, which the
heartbeat keeps fresh (`EVENT_STALL_MS`, `pumpEventsStalled`,
`eventArrayKey`) — is the Stations table's "Events
stalled"; the **"Fuel Event Release" chain** (a sweep every 30 s) releases
it by the same measure, one step a sweep: its session closed — its gateway's
OPC UA connectors re-sent unchanged, so the gateway reloads them and
reconnects its devices; logged — acked again once no frame report has
come for 30 s; not logged — its `eventArray` saved again 1 ms on, so the field runs
and the chain logs and acks it. 90 s for the PLC to move on, 4 steps a
frame, then it gives up (again an hour on, or on request); each step
logged on the pump (time series `eventHeal`), its state the server
attributes `eventHealFrame` / `eventHealStep` / `eventHealAt` /
`eventHealTries`. While a pump is stalled its panel's Settings tab has a
Manage card, "Release events" (confirmed; the server attribute
`eventReleaseRequest` — the sweep takes it, a given-up frame tried again),
"Releasing" while asked or while the chain is on a step, how it went a
toast (`checkReleaseWatch`, from its `eventHeal`).

## Fuel alarms

Are alarm rules (ALARM calculated fields) on the device
profiles, never raised by the dashboard (the Obsidian "Fuel Alarms" note
lists them). The PLC's own flags are read by the gateway's OPC UA
connector as on-change time series: the station's `emergencyStopOk`
(`GVL.EmgStopOk`, on its PLC's device — one a station) and each pump's
`overloadTrip` / `eventBufferFull` (`GVL.xPumpxOloadTrip` /
`GVL.xPumpxEventBufferFull`) — every fuel gateway's connector needs them.
FuelPLC:
- "Emergency stop": `emergencyStopOk` false (Critical), cleared when true;
- "Station offline": `active` false 15 min (Major), 60 min (Critical);
- "Codes not synced": a list as sent (shared) unlike the PLC's table
  (client `plc…Codes`, the dashboard's comparison) for 15 min (Minor),
  60 min (Major); quiet while offline;
- "PIN reset stuck": `delUserPinRequest` up 5 min (Minor).
Both of the first two leave out a station that never connected
(`lastConnectTime`: the SIM stations). FuelPump:
- "Overload trip": `overloadTrip` true (Major), cleared when false;
- "Event buffer full": `eventBufferFull` true (Critical), cleared when
  false;
- "Events stalled": `eventReady` true 15 min (Major), or the release
  given up (Critical);
- "Repeated failed attempts": 3 events in a row without fuel — denied,
  error, timeout — (Warning), 6 (Major); a dispense clears it.
They reach the dashboard by the usual paths: the Alarms tabs, the bell,
a station's Attention, Alarm Routing to the site's Google Chat, Alarm Chat
— its sweep publishes a profile's rules as each device's `alarmRules`.
A new fuel alarm is a rule there too.

## Fuel limits

Litres per day, month and year on a vehicle code, a user
code, a pump, a site or a market, Mountain time.
- Limits are server attributes `fuelLimitDay` / `fuelLimitMonth` /
  `fuelLimitYear` (0 or unset: none) and `fuelLimitWarnPercent`
  (default 80).
- Use is time series `fuelUsedDay` / `fuelUsedMonth` / `fuelUsedYear`,
  kept by calculated fields, never summed in the page: a code's and a
  pump's from their dispenses' `fuelVolume` (ENTITY_AGGREGATION, 0 as each
  period starts), a site's its pumps' (over `FuelPump`), a market's its
  sites' (over `Contains`).
- Alarms "Daily fuel limit", "Monthly fuel limit", "Yearly fuel limit"
  (ALARM rules on the five profiles — FuelVehicle, FuelUser, FuelPump,
  Site, Market; a pump's posted to its site's Google Chat as any
  device's): Warning from the warn %, Major from
  100 %, Critical from 120 %; cleared under the warn % — a new period, or
  the limit raised (`fuelLimitBand`, `FUEL_PERIOD_META` mirror it).
- The limits (`tb-fuel-limits-fields`, `[scale]` code / pump / site / market:
  its sliders' ranges) are one of QC Lab's settings cards, built of the
  shared setting pieces (see "Settings cards"), "Fuel limits" with no
  info icon: "Warn at" (%) first, then a period a `tb-setting-object`,
  its switch heading it ("Daily limit") folding open its litres
  (`tb-setting-field` "Litres", a `tb-slider-stepper`), a
  `tb-setting-divider` before each. A code's are on its Settings form,
  saved with its Apply; its Insights' card shows each period's use
  against them (`fuelUseRows`).
- Markets, sites and pumps: Settings › Fuel limits
  (`tb-fuel-limits-settings`, `FUEL_LIMITS_SECTION`; nested in Home its
  app's own page, no column — Home's rail its menu, `hasSidebar`). The
  table starts at the highest level the viewer can read: each market they
  can read, its Fuel sites under it, each site's pumps under it — a
  folding tree, a panel's grouped list's look (`treeParentKey` +
  `[treeCollapsible]`: + / −, "(n)", tree lines, folded to start) — (the
  pumps by their stored `site`; named by
  their pump label and station, "P01 · PLC02" — a site's stations each
  have a P01 — the device name in the bubble), a Fuel site whose
  market isn't theirs at the top. Each period's use against its limit, a
  pill when near, over or well over. A row opens its panel
  (`tb-fuel-limits-form`; a pump's subtitled with its site, its limits
  saved on the device).
