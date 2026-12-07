---
paths:
  - "src/app/**/*.{ts,html,scss}"
---

# Dashboard UI — the core rules

Every dashboard (QC Lab, Fuel, Asphalt, Aria, Marine, Water metering, the
gateways, Home and new ones) looks and behaves the same, so a design change
made for one reaches all. Change the **shared source**
(`src/app/components/shared/`), never one dashboard, and never re-declare a
shared look per dashboard.

This file is the short form. The detail lives in `.claude/rules/ui/` and
`.claude/rules/domains/`; each file loads by itself when you open the shared
component it describes, but **not** when you open a dashboard that uses it. So
before building or changing a page, panel, table, chart or form, read the
matching file:

| Building or changing | Read |
|---|---|
| A dashboard's frame, the rail, a sidebar, a Settings page, a nested app, form vs full width | `ui/frame-and-navigation.md` |
| How any of it lays out on a phone (every page must) | `ui/phone-layout.md` |
| A table, a filters column, a search box, a column picker, a panel's list | `ui/tables-and-filters.md` |
| A detail panel: header, tabs, Insights, Settings, the panel trail | `ui/panels.md` |
| A form, a settings card, a field, which control to use | `ui/forms-and-controls.md` |
| A chart, a report page, a figures strip, insights, heat maps | `ui/charts.md` |
| A Time Machine view | `ui/time-machine.md` |
| A loading state | `ui/loading.md` |
| Colours, the status scale, pills, callouts | `ui/colours-and-status.md` |
| A tooltip | `ui/tooltips.md` |
| The Organization, places, device names, profiles and their icons, Home | `domains/organization.md` |
| Access: users, groups, roles, Health | `domains/access.md` |
| Alarms and a user's notifications | `domains/alarms.md` |
| Feedback | `domains/feedback.md` |
| Fuel, Asphalt, QC Lab, ESF units | `domains/fuel.md`, `asphalt.md`, `qc-lab.md`, `esf.md` (+ `esf-settings-form.md`, `esf-wire-graph.md`) |
| Anything on ThingsBoard itself (rule chains, calculated fields, alarm rules, attributes) | `backend.md` |

Text in those files marked "the user's pick" is a decision the user made:
keep it, don't revisit it.

## The rules in short

**Frame.** A dashboard's stylesheet includes `dashboard.tb-dashboard-frame(…)`
once and takes its sidebar, views and links from the `dashboard.*` mixins.
Every dashboard is `tb-nav-rail [ctx]` beside a main column with a 16px frame;
with filters, `tb-sidebar-layout [collapseToggle]="true"` (no top bar). Its root
carries `tbDashboardRoot` and holds `tb-dashboard-loading`, `tb-ext-toasts`,
`tb-ext-confirm-dialog` (and `tb-date-picker-host` where there's a date field).
It runs standalone or nested in Home (`NestedDashboard`, `@Input() host`, a
static `nestedPages`) — no second nav column: its pages are its menu in Home's
rail. Its page lives in the URL (`writeDashboardUrlState` /
`readDashboardUrlState`), the user's picks in their settings
(`readUserSettings` / `saveUserSettings`), the theme in `DashboardTheme`. Width
goes by the content: forms, facts cards, notes and a single command box at the
form width (`card.tb-form-width`); tables, logs and charts full width (the ESF
views' exceptions are in `domains/esf.md`). No dashboard-only size, colour or
timing knobs.

**Phone.** Under 600px the root carries `tb-phone`: a title bar, no navbar,
the rail a drawer, the filters a sheet from the right, side panels from the
right edge, one page scroll and no scrollbar anywhere, tables condensed by
each column's `phone` role (every new column gives one). Shared pieces key
their phone styles on `:host-context(.tb-phone)` and their behaviour on
`DashboardRootDirective` / `isPhoneLayout(el)` — never a media query on the
window, never a phone variant of one dashboard. A new dashboard's layout needs
`mobileAutoFillHeight`.

**Colours.** Tokens from `styles/_theme.scss` only — never a local `--c-*`
token, never a hex where a token exists. A brand accent is
`var(--c-brand-accent)`; chart series `var(--c-chart-1)` … `--c-chart-5` in
order. One status scale for every status mark (`status.$success` …
`status.$error`, the `--c-bg-<status>-normal` tokens); nothing yellow but the
Warning alarm severity. A pill's colours are set once per tone in
`status-pill.component.scss`. A CSS custom property from a Sass variable needs
interpolation: `--x: #{status.$error};`.

**Shared pieces, never rebuilt.** Tables are `tb-data-table` (sortable, a
computed column's `sortValue`, the sort kept in the user's settings; Settings
tables `[fillPage]`, a panel's lists `[fitPageSize]`; one row style, no
per-table row height). A filters column: the search box, then
`tb-filter-sections` (plural headings, no "All …" option, each option counted
under the other filters, "Clear filters" at the foot); a Site filter is the
plant tree (`siteFilterTree`), never a Market filter beside it. A detail panel
is `tb-entity-detail-panel` — icon-only tabs Insights, Alarms (`alarmsTab`),
History, Settings — its facts `tb-detail-card`, its lists `tb-detail-table` /
`tb-event-list`; a panel reached from another joins the `PanelTrail`; never
animate a panel change yourself. Forms take the shared form mixins and the
setting pieces (`SETTING_PIECES`), their buttons `tb-form-actions` as the
form's last element. Charts are `tb-line-chart` / `tb-metric-chart-card` /
`tb-bar-chart` / `tb-trend-chart` — plain bar charts, one shared tooltip
(`chart-tooltip.ts`), ECharts started outside Angular's zone; ranked lists
`tb-summary-cards`, figures `tb-stat-grid`, insights `tb-insight-list`.

**Controls by the choice** (`pickControl`): a switch acts at once or heads the
section it opens; a checkbox is a form's true / false; a button group picks
among 2–4 short options; radios only where buttons won't do; a `tb-select` for
more (blank when nothing is picked; `[floating]` inside something that
scrolls); a number is `tb-number-box` or `tb-slider-stepper`, never
`type="number"`; dates `tb-date-field`, files `tb-file-field`, several picks
`tb-tag-picker`, icons `tb-icon-picker`, a masked value `tb-secret-box`.

**Loading.** The logo spins only for an app's first load
(`tb-dashboard-loading`, a `FirstLoad`); everything else loading is a
wireframe (`styles/_skeleton.scss`, `tb-skeleton-card`, the pieces'
`[wireframe]`), never a spinner or a "Loading…" line. A page shows once
everything its first view needs is in — never a value shown and then replaced.

**Notices and tooltips.** Toasts are `tb-ext-toasts` and confirmations
`tb-ext-confirm-dialog` (ThingsBoard's own ignore the theme); a note set apart
is `tb-callout`; unapplied edits register with `registerUnsaved` and moves go
through `guardLeave`. Every new tooltip is the `tbTip` directive — never a CSS
bubble inside something that clips, never `matTooltip` in its place, never the
browser's native `title`.

**Data.** Never walk relations to count or place devices — read what's stored
(the `site` / `market` / `productLine` server attributes,
`loadHierarchyCounts`). Never a multi-entity time-series subscription. A
report reads stored points, never ThingsBoard's aggregation over many buckets
(`backend.md`).

The rules below apply word for word wherever you write dashboard code.

## UI pieces

Use the shared components (`tb-data-table`, `tb-status-pill`,
`tb-table-count` (a count in a table cell — its icon and the number; with
its `(open)` bound, a link to what it counts, brand blue while there's any:
a group's Members, a role's Members, an Organization item's
Users; else plain, a summary row's sum),
`tb-battery-mark` (a battery level in a table cell — a small battery
filled to the level, then the %; coloured by the "Low Battery" alarm's
bands, `BATTERY_ALARM_BANDS` — amber Minor ≤30%, orange Major ≤20%, red
Critical ≤10%, green above — and a panel's battery card by `batteryTone`
too, so both match the alarm; a muted dash with no reading),
`tb-header-icon-button`, `tb-alarm-list`,
`tb-entity-detail-panel`, `tb-manage-card` (a Settings detail panel's
"Manage" card, under its form's last card: a `tb-manage-action` row an
action, the delete last in red — an Organization item's, an application's,
an access group's a plain "Delete"; a user's, their account's actions),
`tb-icon-badge` (an icon on the panel header's
rounded tile — a panel's header, "sm" beside a detail's value: a group's
scope type, its level), `tb-segmented-control`, `tb-split-toggle`,
`tb-radio-group` (a single choice whose options need explaining — round
options, each with an info tooltip; an access scope's type and a level are
selects beside their `tb-icon-badge`),
`tb-filter-list` (its list capped at 280px; while it hides rows, an
expand button at its footer's right — Select all, Reset, then it — opens
it: in a sidebar's `tb-filter-sections` the other filters hide (the
"Hide empty filters" box too; its own section's heading stays — the list
marks its way up, `data-tbfss-chain`, filter-sections.component.scss
hides the rest) and the list takes its content's height, up to what the
filters column holds — shortened by as much as the column would overflow,
scrolling inside past that, refitted as the column resizes (`fitOpenList`)
— and the button again brings them back; elsewhere (a form's plants) it
shows whole, the column scrolling instead — on a phone always whole, no
button: no scroll inside the sheet's),
`tb-check-filter` (a short checkbox group with a heading),
`tb-filter-section` (divider + folding heading around any sidebar filter),
`tb-collapsible-section` (a folding section inside a card; a settings
card's sections that always show — a station's pumps, "Pump 1" — are
`tb-setting-section`, its heading fixed; `form.tb-section-divider` between
them), the Organization, applications and Access pieces (`OrganizationStore`,
`ApplicationStore`, `AccessStore` — `.claude/rules/domains/organization.md`,
`.claude/rules/domains/access.md`),
`tb-ext-confirm-dialog`, `tb-timeframe-picker` (the
"1D | 1W | 1M" picker for every chart and table — a page's sidebar window
`TB_WINDOW_TIMEFRAME_OPTIONS`, 1D | 3D | 1W | 2W | 1M: the fuel Activity and
Reports pages', QC Lab's cards; a detail panel's Insights has one, at the
top of the tab — `tb-entity-detail-panel [(timeframe)]`, the cards' own
off (`ui/panels.md`); `customRange` adds a
calendar segment that opens `tb-date-range-picker`, placed in the dashboard
root, or the dashboard's `tb-date-picker-host` — `findDatePickerHost(anchor).toggle(…)`), `tb-time-machine` and a page's Time Machine view — `TimeMachineState`, `tb-time-machine-switches`, `tb-time-machine-picker`, `tb-time-machine-view` (see "Time Machine"), …) instead of re-building
them in a dashboard.

## Plain labels

A search box (and a picker's search) says "Search", a
table's create link "Create new", a delete action "Delete" — never "Search
roles", "Add tank", "Delete gateway"; no info tooltips or helper text on
buttons, search boxes or inputs (an action that can't run says why in a
toast when clicked). A field that does need a note (the site's Google
Chat webhook) gets an info icon beside its label, its text in the `tbTip`
bubble (`form.tb-label-info`) — never helper text under the field.
**An info icon's note is concise** (every `tb-info-icon`: a field's, a
figure's, a card's, a chart's): a few plain words, one short line — what
the figure counts or the setting does, never its title said again, never a
second sentence, no "Each …" / "The …" lead-in ("Total time out of range,
by kind" — not "Each device's time out of its range, added up, by which way
it was out"). The exception: a summary card whose bars carry meaning in
their colours — its note says what the card shows, then a short line for
each colour ("Devices out of range right now, farthest out first" /
"Green: the acceptable range" / "Red: how far the reading is out"; "\n"
between them; never the dot or the figures, which need no telling — the
user's pick, 30 November 2026, QC Lab Reports' cards). A card without
coloured bars: its one line alone.

## Times

12-hour clock with AM/PM in the viewer's browser time zone —
format with `components/shared/time-format.ts` (`formatClockTime`,
`formatDateTime`, …; `TB_DATE_AT_TIME` for the Angular `date` pipe), never
`HH:mm` or a hand-built `getHours()` string.

## Confirmations

Use `tb-ext-confirm-dialog` (placed in the dashboard root —
near its top, 96px down, every one alike, never the middle of its
height), never `ctx.dialogs.confirm` — ThingsBoard's dialog opens in its own overlay
outside the dashboard, so it ignores the dashboard's light/dark theme.

## A toast's words are generic

What happened, never the device or
gateway it happened on (the page shown says which) — "Settings applied",
"Wire graph applied", "Snapshot taken", "Gateway saved", "Site saved",
"User created", "Couldn't save the site: …" — never "… on
dev-inf-gw-01", "agg-3a12-gw-01's site saved" (the user's pick). A
thing on it may be named where it says which of several (a package
installed, the users deleted).

## Toasts

Use `tb-ext-toasts` (placed in the dashboard root — they show at
its top-left corner, past the rail, over everything of the dashboard's —
its side panels and its dialogs too (z-index 3100, dialogs 3000) — in every dashboard — an app opened inside
Home, `[nested]="!!host"`: at its own edge, Home's rail being outside it; call it via
`@ViewChild("toasts", { static: true })` — `toasts.success(…)`, `warn`,
`error`, `info`), never `ctx.show*Toast`, which opens ThingsBoard's own toast
in its overlay and ignores the theme. A write sent quietly (`QUIET_REQUEST`:
ThingsBoard shows nothing) never fails silently — its error is a toast with
ThingsBoard's reason (`apiMessage`: "You don't have permission to perform
this operation!" for a user who may only look); a shared piece that saves
takes the dashboard's toasts, `[notices]="toasts"` (`tb-device-settings-card`,
`tb-alarm-list`). A toast with something to do has a link under its
message (`show(…, { action: { label, run } })`: it runs, the toast closes).

## Links out to other sites

(the Eclipse Marketplace, a gateway guide)
never animate: ThingsBoard's own link look — a `border-bottom` in its
blue sliding in on hover and focus — is off in every dashboard of ours
(the global stylesheet, `[tbdashboardroot] a[href]`), and our own
`button.tb-link-underline` shows its underline at once. An action that
only opens a page beside a page's own actions is a `tb-table-link`
(`window.open(url, "_blank", "noopener")`): "Install | Eclipse
Marketplace".

## Other rules

- Don't add dashboard-only size/colour/timing knobs (CSS variables or inputs a
  single dashboard sets). If a shared piece should look different, change it
  for everyone.
- Material Symbols Rounded icons: add the dashboard root class to the selector
  list in `src/app/scss/style.scss`. A dashboard loads the font with `loadIconFont()`
  (`cdn-loader.ts`): only size 24, weight 400, fill 0–1, grade 0 (~0.55 MB;
  the whole font is 5.4 MB). Use no other weight or grade: it won't draw.

## Component conventions

- Component selector prefix: `tb-` (enforced by ESLint). Dashboards import
  ThingsBoard's `SharedModule`, so a selector that ThingsBoard already uses
  clashes at runtime ("NG0300: Multiple components match node with tagname …").
  Use `tb-ext-` for those (`tb-ext-checkbox`, `tb-ext-switch`,
  `tb-ext-confirm-dialog`), and check a new selector against ThingsBoard's
  (`grep -rn '"tb-<name>"' node_modules/thingsboard/src/app`) before using it.
- Elements a component creates in code (`document.createElementNS`, an SVG
  drawn from measured places) get none of its encapsulated styles — a class
  alone leaves the browser's defaults (SVG: a black fill): set their look
  inline (`el.style.stroke = "var(--c-brand-accent)"`). A static preview of
  the compiled CSS won't show this (it has no encapsulation).
- New components should use `standalone: true`
- Reactive forms via `FormBuilder`
- RxJS subscriptions use `takeUntilDestroyed(this.destroyRef)` — the
  no-argument form throws NG0203 in this extension (no injection context)
- Barrel exports through `public-api.ts` files per module

## No class name or id an ad blocker hides

Browser ad blockers (Brave's
built-in one, uBlock Origin, AdGuard) hide any element whose class or id is
on their lists' generic rules — EasyList's and AdGuard's `##.ad-sidebar`,
`##.ad-main`, `##.ad-bar`, `##.ad-link`, thousands more — whatever our
styles say. Asphalt's prefix was `ad-`: a colleague's Brave hid its whole
sidebar (20 November 2026; now `asph-`, the ESF asset view's `eav-`). So no
class or id starts with `ad-` / `ads-` / `adv-`, and none is a word like
`banner`, `sponsor`, `promo` or `advert`; a new component's prefix is
checked against EasyList (`easylist.to/easylist/easylist.txt`: no
`##.<class>` or `###<id>` line for it).

## No `:has()` rule whose subject could be any element, nor one hanging on `:empty` / `:not(:has(…))`

(`*:has(> x)`, `.a:has(> .b:empty):not(:has(…))`):
the browser then re-matches it on every DOM change anywhere on the page, and a
chart tooltip — ECharts writes its HTML and measures it on each pointer
move, a box a chart of a synced group — forced ~10 ms of style
recalculation a box (Aria's three Metrics charts: 77 ms frames; with the
two rules gone, 16). Set a class from the component instead
(`tb-data-table`'s `dt-footer-hidden`, the column picker's
`tb-column-picker-parent`); a `:has()` on a classed subject keyed on a class
(`html:has(.tb-phone)`) measured harmless. Measure in the user's browser,
not a static page: the page's own stylesheets are the cost.

## A shared component's icon colour is set as a descendant of its box

(`.tbs-trigger .tbs-chevron`, `.cb-box .cb-check`, `.nb-step mat-icon`,
`.tp-box .tp-chevron`), never on the icon's class alone: ThingsBoard
paints every icon in a table's cell near-black (`.tb-default
.mat-mdc-cell .mat-icon`, three classes), so a control put in a table
(an ESF asset's channels grid) showed its chevron, check and arrows
black. A new control's icons the same.

## NEVER let a component show the browser's native `title` tooltip

Any
component that exposes a `@Input() title` (or is ever used with a static
`title="…"` attribute) MUST strip the reflected attribute from its host:
```ts
@HostBinding("attr.title") readonly hostTitle: string | null = null;
```
Otherwise the browser renders its own tooltip ("Metrics", "Signal", …) on
hover. Applies to every card/widget/chart component — verify there is no
native hover tooltip anywhere before considering a widget done.
