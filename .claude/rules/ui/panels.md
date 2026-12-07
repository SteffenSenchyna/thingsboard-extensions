---
paths:
  - "src/app/components/shared/detail-panel/**"
  - "src/app/components/shared/entity-detail-panel/**"
  - "src/app/components/shared/panel-trail/**"
  - "src/app/components/shared/panel-tab/**"
  - "src/app/components/shared/detail-rows/**"
  - "src/app/components/shared/figure-card/**"
  - "src/app/components/shared/manage-card/**"
  - "src/app/components/shared/styles/_panel.scss"
---

# Side panels

Detail panels: the panel trail, how panels slide, the facts card, the standard tabs (Insights, Alarms, History, Settings).

## A detail panel's tabs — the standard

(the reference: the fuel
station's panel — Insights — and a QC Lab temperature probe's — Insights
and Settings). Every detail panel is built of these shared pieces, in
this order — a new dashboard's from the start, an existing one's brought
to it whenever it's touched — with no card, head, meter, divider, block
or tab list of a dashboard's own (its stylesheet holds its column and
what's truly its own; a look to change, change it in the shared piece):
- **Header:** `tb-entity-detail-panel` — its profile's icon on the tile
  (`[icon]`, `profileIconsOf`), its name, a subtitle (its site by label
  and code, its label or its id), its state's `tb-status-pill
  size="md"` in `header-actions` ("Online"; a device whose settings go
  down by downlink: "Synced" / "Queued (n)") — or, where it has a page
  of its own, the button to it instead ("Details →": a gateway's, a
  vessel's): **a header with a Details button shows no state's pill** —
  then the close button.
- **Tabs:** icons only, in this order — `INSIGHTS_TAB`, `alarmsTab(…)`
  (the bell, its badge), `HISTORY_TAB` (only a device that replays its
  log), `SETTINGS_TAB` (`entity-detail-panel.component.ts`); a tab of the
  entity's own goes between Insights and Alarms (a pump's "Access codes").
  A panel of a form alone ("New tank", "New station", an import) has
  `DETAILS_TAB`, its name "New …".
- **Insights:** a column of cards (`card.tb-card-stack`), top to bottom:
  1. *What it is now* — `tb-figure-card` (`components/shared/figure-card/`:
     its title, its value at the right in its tone — the status scale's
     or the strong text — a meter under them (`meter`, the chart blue or
     its tone), figures projected (`tb-stat-grid`), a muted foot —
     `foot`, `footEnd` or a projected `[figure-foot]` link: a battery, a
     tank's level, a vessel's position) or a titled `tb-detail-card` (the
     station's "Station": its pumps, last dispense, its codes).
  2. *Its charts* — every chart card of the panel on one window, **its
     one picker at the top of the tab** (the user's pick, 7 December
     2026): `tb-entity-detail-panel [(timeframe)]` puts the
     `tb-timeframe-picker` (1D | 1W | 1M, full width;
     `[timeframeOptions]` for others — a fuel code's 1W | 1M | 3M) right
     under the tabs, outside the body's scroll, so it stays put as the
     cards scroll; each card binds `[timeframe]` one way with its own
     picker off (`[showTimeframePicker]="false"` — every chart card
     takes it; a new one does too). Never a picker inside a card of a
     panel, never one written into the `insights-bar` slot (that slot
     is for anything else the bar needs). `tb-state-timeline` for its state's runs,
     `tb-metric-chart-card` for time series read from ThingsBoard (its
     lines filled under with a fading tint of their colour,
     `MetricChartSection.fill` — Asphalt's, Aria's, the Signal card's),
     `tb-lorawan-signal-card` for a LoRaWAN device's RSSI and SNR, or the
     page's own bars in a `tb-collapsible-card` — the window's figures (`tb-stat-grid`),
     `tb-bar-chart`s parted by `card.tb-chart-card-divider` (the
     station's "Fuel dispensed"). A belt scale's panel (Aria's, Marine's)
     is the exception, the user's pick: its cards always the last 24
     hours, no picker, the Metrics heading fixed — longer windows are its
     Time Machine's. A gateway's cards are its last day too (its Errors
     bars are read for it alone).
     An entity's own page (a gateway's Overview, behind its panel's
     "Details →") is one cohesive page of the same shared cards, laid
     out for its width — two a row, **a row's cards one height**
     (`gm-overview`: `align-items: stretch`, the cards `[fill]` —
     `tb-collapsible-card`'s, `tb-detail-card`'s), a full-width one
     `gm-span`: its state over the day (`tb-state-timeline`); a
     summary strip (`tb-stat-grid [headline]`: its devices online as
     the headline, then its connectors, errors over the day, uptime,
     messages); its charts side by side, each one chart of one height,
     no picker (the gateway's errors bars beside its CPU / memory /
     disk as one chart, `gatewayPageCharts`); its details (a titled
     `tb-detail-card`: version, profile, its site and applications,
     when it last connected) beside what it holds (its connectors —
     the panel's card, one `ng-template` both use); then its devices'
     table. No set-up card; never cards of mismatched heights side by
     side.
  3. *What it holds* — a titled card (`tb-collapsible-card
     [collapsible]="false"`, "Pumps") of `tb-detail-block`s
     (`detail-rows/`: a member each — its name, a muted note after it, its
     state's pill in `block-actions`, then its `tb-detail-row`s; a rule
     between two; no heading: the rows alone — an ESF unit's cloud
     connections). Nothing in it opens anything when the panel manages
     its members; members that open a panel or dialog of their own (a
     gateway's connectors) are a list card's rows instead, each opening
     it, "Create new" under them.
  4. *Its latest happenings* — `tb-event-list title="Activity"
     [searchable]="false"`: its latest 10 over the charts' window, each
     its numbers beside its time and who on a line under it
     (`EventListItem.sub`), "View full activity" at its foot.
  Until its first reads are in: a `tb-skeleton-card` in each card's
  place, every card made at once (`*ngIf … else`), never filled in one by
  one.
- **Alarms:** `<div alarms>` around `tb-alarm-list [ctx] [deviceId]
  [notices]` (a device managing others: `[memberIds]` and
  `[showOriginator]`).
- **Settings:** `tb-device-settings-card` — its identity card (the name
  in a `tb-copy-box`, label, note, its groups; the page's own fields
  projected `[identity]`, a station's Site), then its cards (sensor
  channels, device settings, `objectCards` — alarm reporting, threshold
  and mutation alarms) built of the setting pieces (see "Settings
  cards"), a page's own cards under them, built of the same pieces (the
  tank's set-up, `tb-asphalt-tank-form`; the station's "Pumps": a
  `tb-setting-section` a pump, `tb-setting-divider` between), one Apply /
  Cancel for all of it (`tb-form-actions`).
- **History** (a device that replays its log): one card — what it does,
  its `tb-date-field mode="range"`, its button.

## A detail panel's facts

(label / value rows in a card — a feedback
item's page and browser, its sender, a fuel code's facts, an Aria belt
scale's readings, a device's gateways, an ESF unit's Profile cards) are
one card, `tb-detail-card` (`components/shared/detail-rows/`: the card
shell around `tb-detail-rows`, its `tb-detail-row`s projected; `title` —
a heading, the titled card's look, its `info` an info icon after it; none:
the plain card; `[wireframe]` — a list card's placeholders in its place
while its first read is out, `wireframeRows` of them), never
`tb-card` + `tb-detail-rows` written out again (`tb-detail-rows` alone
only inside a card that holds more than its rows — an error callout in
its place, actions under it; a card of several things' facts is
`tb-detail-block`s, see "A detail panel's tabs"). A row is
`tb-detail-row label="…"` (the label muted at the left, the value at the
right; `info` — a note on what the fact is, an info icon after the
label, its text in the `tbTip` bubble; `stacked` — the label over a
block of text; `divider` — a line above the row) — never a
`tb-stat-grid` of loose figures for what a thing is now; a pick among a few short
options in a card or form is `tb-button-group` (outlined boxes, the picked
one brand blue — the settings card's: QC Lab's time zone, a feedback
item's status), never a hand-made row of buttons.

## Side panels that lead to each other share a trail

(`PanelTrail` +
`tb-panel-trail`, `components/shared/panel-trail/` — as UniFi's): a plant's
panel, a user from its Users tab, a device from its Devices tab — each a tab
on a strip on the open panel's left edge (its icon, "Kind · name" in the
bubble, a × to drop it), the open one lit; a tab opens its panel again on
the tab it was left on. The strip shows from the second stop on; a panel
opened from a table starts a new trail, closing the panel ends it. The
dashboard's `AccessStore` owns the trail and hands it to the Organization
and the applications (`org.trail`, `apps.trail`); `tb-access-panels` shows
the strip. A store joins (`trail.join(this, close)`) and — first thing as
a panel opens, before it closes anything — calls `trail.visit(this, stop)`
for an entity's panel or `trail.reset(this)` for a blank form / bulk edit
(the trail closes the other stores' panels: never close another store's
panel by hand); its panel's `(activeTabChange)` goes to the store's
`noteTab`. A new panel that can be reached from another one joins the
same way — never a back button or a breadcrumb of its own (the fuel
dashboard's station, pump and code panels do: `access.trail.join(this, …)`,
a `PanelStop` each, `onPanelTab`). The panel's
box (`$panel-width`, its z-indexes, edge line, shadow) is
`styles/_panel.scss` — the rail above it and its scrim (`$rail-z`, under
the toasts and dialogs), so the rail's page menus stay reachable with a
panel open — on the canvas's fill (`tb-nav-rail`'s host), so the scrim
never shows through it: the rail stays undimmed, plainly clickable.

## Side panels slide only at the ends

The first panel slides in and the
last one out; a panel opening as another closes swaps in place at once —
`tb-detail-panel` settles every panel whose `open` changed in one pass
together (`queueMove`), so never animate a panel change yourself. A
`dismissible` panel's scrim passes a click on a clickable table row on to
the row (`clickableRowUnder`: the row opens in the panel's place — on a
trail, as its next stop — and looks hovered under the pointer,
`.dt-row-hover`); any other click-off, and a row of a table in Manage,
does nothing — a click-off never closes a panel, only its close button or
Escape — or a move to another page:
- **What counts as a move:** the rail's lit entry changing — a rail click, an app's own page, a Settings section,
  Back / Forward.
- **What happens:** every side panel open in that dashboard closes, the alarms' too, as its close button closes it.
  `tb-nav-rail` tells `tb-detail-panel` through `DASHBOARD_PAGE_MOVES` (`dashboard/page-moves.ts`), once its
  change check is through.
- **What doesn't count:** a list switched within a page (Users | Groups) lights no other entry and closes nothing.
- **A new page:** gets this for free, as long as the rail lights it.

A wheel over the scrim scrolls what's under it (`scrollBoxUnder`:
the nearest box there that can scroll — a table's rows, the page), so the
table still scrolls with a panel open. A panel's name wraps to a second
line rather than being cut ("…" only past two).

## A device's Settings form opens from its row, nothing read on the click

`tb-device-settings-card` takes what the table's query already
holds (name, label, note, attribute values); its one extra read, the
device's groups, a page reads ahead with its rows — `deviceGroupNames`
in the background after its table loads, a few at a time, each device
once — and passes in, `[groupNames]` (Aria's scales); none passed, the
card reads them itself as the device changes.
