---
paths:
  - "src/app/components/shared/dashboard/**"
  - "src/app/components/shared/nav-rail/**"
  - "src/app/components/shared/sidebar-layout/**"
  - "src/app/components/shared/settings-sidebar/**"
  - "src/app/components/shared/section-nav/**"
  - "src/app/components/shared/widget-header/**"
  - "src/app/components/shared/styles/_dashboard.scss"
  - "src/app/components/shared/styles/_rail.scss"
  - "src/app/components/shared/styles/_card.scss"
  - "src/app/components/shared/styles/_motion.scss"
  - "src/app/scss/**"
  - "src/app/home/states/**"
---

# Page frame, rail, nested apps and layout widths

The shared page frame every dashboard includes, the nav rail, how a dashboard runs standalone or nested in Home, form width vs full width, spacing, and the shared dashboard helpers.

## Frame styles

A dashboard's stylesheet includes the shared page frame
once — `@include dashboard.tb-dashboard-frame(".xx-dashboard", ".xx-main");`
(`components/shared/styles/_dashboard.scss`): the host (font, the light
colour tokens, themed scrollbars), the root (rail | main column, the dark
tokens under `.dark`) and the main column's 16px frame. Its sidebar slot and
its views use `dashboard.tb-dashboard-sidebar` / `dashboard.tb-dashboard-view`;
the links at the sidebar's foot ("Clear filters", "Customize columns")
`dashboard.tb-dashboard-sidebar-links`. A sidebar with a column picker is
`dashboard.tb-dashboard-sidebar-columns` (a row) around a
`dashboard.tb-dashboard-filters` column (its scrollbar a little room off
the filters: a wider gutter, the thumb kept to its right). A sidebar's
button tab group (Pumps | Codes, Users | Groups, a nested app's views)
stands on top, outside the filters' scroll — the filters a
`tb-dashboard-filters` column under it, in a
`dashboard.tb-dashboard-filters-column` (Fuel's; `tb-settings-filters`'
`filters-top`) or a `tb-dashboard-sidebar` (QC Lab's, Asphalt's) — so it
keeps the column's full width whether or not a scrollbar shows, and the
scrollbar starts under it. One heading a column it can't stand outside of
(a page's sections in its scrolling column — the gateway page's Settings:
General, Logs, Storage, gRPC server, Statistics, Other — ThingsBoard's
own General configuration's tabs, `GATEWAY_CONFIG_SECTIONS`, by name as
the ESF views' groups, no icons) is pinned instead
(`dashboard.tb-sticky-tabs`: on the dashboard's background, covering the
gap under it) and the column's scrollbar starts under it while it shows
(`dashboard.tb-scrollbar-under-tabs`, plus any padding above it — a
panel's body: `card.$card-stack-gap`; the group's height
`form.$tab-group-height`). A gateway's panel's Settings tab is its
identity card alone (name, label, site, applications, note); its
configuration is its page's. Only the tab group stays: the search box
and the window picker under it scroll with the filters, and a page
without a tab group (Fuel's Stations, Reports) scrolls from the top. A
new page or panel with a tab group does the same.

## Form width or full width — by the content, never by the page

A
form, a facts card (label / value rows), a note (`tb-callout`) and a
single command box are at the form width (`card.tb-form-width`:
`$narrow-page-width`, left-aligned) — they read a line at a time; a
table, a log and a chart take the full width — their width is
information; a view's tabs sit at its top left, each its text's width
(the charts' picker look, `tb-timeframe-picker` — the ESF views'
Device, Software, Security), never stretched across. A page mixing both sizes each
block, never the whole page. **The ESF views are the exception, the
user's pick: their tables too at the form width** (the Security view's
Certificates and SSL tables, Software's, Snapshots', the Network view's
interfaces and firewall rules) and the command's output (in the gateway
RPC results' reply look, `styles/_reply.scss`). **But the Drivers and
assets view, the user's pick: every block across the view** (its
tables, notes, a driver's settings — `tb-gm-esf-settings [wide]` — and an
asset's), so an asset's channels' table has room; still wider, it
scrolls sideways in its card. The shared pieces carry it, so a new view needs no CSS of
its own: the ESF views' `esf.view` (`_esf.scss`) caps its cards, facts,
notes, tables and placeholders (`ev-form` any other block), `tb-gm-esf-settings`' fixed set is a form and its
firewall card at the form width; the ESF section itself is full width
(`gm-esf`).

## Spacing / shape

`card.$card-radius`, `card.$card-stack-gap` (gap between
cards stacked in panels / sidebars), `form.*`, `button.*` (incl.
`button.$link-hover-color`; `button.tb-trailing-dots` after a running action's label — every running action's animation, never a spinner: a Manage card's, `tb-manage-action [busy] busyLabel="Activating"`, and a table's, `tb-table-link [busy] busyLabel="Installing"` (its `progress` after the dots: "Deleting... 2 / 4")), `tooltip.*`, `motion.*` (`$expand-duration` —
the open/close speed of cards, settings sections, the filter sidebar and
detail panels) from `components/shared/styles/`.

## Page frame

Every dashboard is `tb-nav-rail` (`[ctx]="ctx"` — expanded
or collapsed, the toggle first at its foot: expanded a list, each
entry's icon where it stands collapsed and its name, the page shown on
the brand tint, its icon and name in the accent, an app's pages folding open under it on a line — with the
collapsible cards' motion (a grid row 0fr → 1fr, the shared expand timing) — (its
row's click — its chevron at the row's end; the page shown's app open
to start; every app's pages fold shut once a page not its own shows (the Alarms
too), one folded open by hand too (the user's pick, 7 December 2026);
collapsed, an app's click opens its first page), no bubbles — its
pages and second group scrolling on their own when taller than the room
above the foot, which stays put, a divider over it once they reach it
(less room left between them than the divider takes, or scrolling; its
scrollbar the dashboard's themed one with the filters column's gutter,
`theme.tb-scrollbar-gutter`); an entry hovered — collapsed or expanded,
an app's page too — a faint wash of the strong text colour, its icon
and name in it, white on dark (`rail.$entry-hover-bg` / `-color`;
ThingsBoard's own side nav keeps its grey) — 212px
(`rail.$expanded-width`), its width easing (`nr-wide`) — the list look
(`nr-expanded`) kept until it has eased shut, an app's pages folding in
step, so nothing jumps; a click on the toggle never brings its bubble
back until the pointer leaves; collapsed its icons — the
user's pick on every dashboard, the rail's own: read from and saved in
their settings, `navRailExpanded`, and this browser's for the next
start; expanded until they pick (the user's pick, 30 November 2026); it marks its width on the dashboard root, `--tb-rail-width` —
what's placed past the rail, the toasts, follows it; a phone's drawer
always its list) (its pages, with the
alarms (a click opens their panel, another closes it) — and, on a dashboard with a Settings page, Settings — as the
rail's second group, right under its pages after a divider
(`bottomItems`); at the rail's foot, top to bottom, the development
switch (`footItems`), the theme toggle, Send feedback (`foot` items of
`dashboardRailItems`) and Account (Home's — everyone's: a user's Settings
page is its Account section alone) at its bottom edge. The theme toggle is a tenant administrator's alone, on every rail
(`dashboardRailItems(dark, alarms, { settings?, themeToggle: isTenantAdmin(ctx) })`, for development) — everyone else
picks the theme in Settings › Account (Home's rail, everyone's); a dashboard with a Settings page has it in the toggle's place (Home's rail also
has the development switch, `[footItems]="dashboardRailFootItems(…)"` — the `code_blocks` icon, first at the foot, lit on "Home
Development", opening the other version on the same page), the theme then its
Settings page's Account section, `tb-account-settings` — with the user's
profile, as ThingsBoard's Profile page; Home's rail is its own: Home, the
Alarms right under it, Entities, Gateways, the apps after a divider and —
a tenant administrator's — the Settings page's sections after another
(`settingsRailItems`: Applications, Organization and Access with their
pages as an app's menu), the development switch, the theme toggle, Send
feedback and Account at its foot; its
Settings page has no section menu — the rail is it — only an Access page's
or Sites' filters as its sidebar, `.tb-settings-filters-alone`) beside a main column
with a 16px frame; a dashboard with filters wraps the column in
`tb-sidebar-layout` with `[collapseToggle]="true"` (the sidebar's edge tab —
no top bar). A table's search is a `tb-search-box` in the sidebar feeding
the table's `search` input (the table itself `[showHeader]="false"`); table
actions go in the table's `dt-footer` slot as `tb-table-links` (see "Settings
tables, panels and forms"). The exception, the user's pick: the gateway
page's Logs keeps its search, source and CSV export in the logs table's
title row, before its level group and window picker (the export after
them), at the pickers' compact height (`tb-search-box [compact]`,
`tb-select [compact]`); on a phone they're in the filters' sheet. A title
row's controls wrap onto a second line, right-aligned, when the row is too
narrow (`tb-widget-header`, `tb-data-table`'s `dt-header-actions`).

## Standalone or nested

Every dashboard runs as its own widget or inside
the Home dashboard, whose rail opens them in place (Home, Entities — its
Devices, Assets, Device profiles and Asset profiles pages, tenant
administrators' — Gateways, a divider,
QC Lab, Marine, Fuel, Asphalt, Aria — a user's rail shows only the apps running
at a site they can read (the Site assets' `applications` server attribute,
one entity query — `NESTED_APP_APPLICATION`); Gateways, tenant
administrators'; the rail shows the way, the user's access still decides
what an app shows). Nested (`@Input() host`,
`components/shared/dashboard/nested-dashboard.ts`) it shows no rail of its
own — it implements `NestedDashboard` (`railActive`,
`selectRailPage`, `onResize`) and attaches to the host; its pages (a static
`nestedPages` on the component) are the menu beside its app's icon in
Home's rail (`NavRailItem.children`: on hover, in the tooltip's place — a
page picked opens the app on it; `NavRailItem.divider` starts the apps'
group; an app with a mark of its own shows it in its icon's place —
`NavRailItem.logo`, an SVG's markup drawn as a mask in the icon's colour,
muted, hovered and lit as an icon is: Aria's, `ARIA_LOGO_SVG`). No second nav column: every app's pages are its menu in
Home's rail (`nestedPages` — Fuel's, Marine's, QC Lab's Devices and
Reports (and Users, its Managers' — `NavRailItem.managersOnly`, left out
for anyone else by `railPagesFor` in Home's rail and the app's own:
`domains/access.md` › An app's Users page), Asphalt's Devices and
Reports), and a page holding several
lists switches them with the button group atop its sidebar, on its own
and nested alike (QC Lab's Devices: Temperature | Ambience; Asphalt's
Devices: Tanks | Burners; Fuel's Activity: Pumps | Codes — the user's
pick, 19 November 2026). It takes the host's theme, reads the widget settings
the host passes (`dashboardWidgetSettings`: Home's CARTO key; else its defaults), keeps a Settings page only for
sections of its own (`nestedSettingsSections` — the shared ones are on
Home's), and writes its URL state with its app (`nestedUrlParams`),
ignoring another app's (`ownsUrlState`). A new dashboard does the same.

**Each app loads as it opens.** The bundle's entry is Home and the shared
code (one "core" chunk); each app's dashboard is a chunk of its own. An
app's selector (its widget type's, Home's) is a stand-in —
`<app>/<app>-dashboard.lazy.ts`, extending `LazyDashboard`
(`components/shared/dashboard/lazy-dashboard.ts`), same selector, a
dynamic `import()` of the dashboard — exported from `public-api.ts` and
imported by the root module and Home in the dashboard's place; its static
`nestedPages` come from a light `<app>/<app>-pages.ts` that Home reads.
Home, the shared code and `public-api.ts` never import an app's module,
barrel or component, or the app is back in the entry (`@defer` doesn't
split here: local compilation keeps its dependencies eager). A new app
does the same. How the chunks load on ThingsBoard: `src/chunk-loader.js`
(put before the entry by the build, `patches/ng-packagr+*.patch`).
ThingsBoard sends resources uncompressed, so `install.js` writes each
chunk's gzipped copy (`<chunk>.js.gz`), `yarn upload` uploads it beside the
chunk, and the loader reads the copy and unzips it (`DecompressionStream`),
falling back to the plain chunk where it can't.

## Unapplied edits warn before they're lost

(`components/shared/dashboard/
unsaved-changes.ts`): a page holding edits not applied yet registers
them (`registerUnsaved({ dirty, ask })` — `ask(proceed)` its own themed
dialog, "Leave without applying?"); what moves the page away asks first
(`guardLeave(proceed)`: the rail's pages and its second group's — not the
alarms, the theme or Send feedback, which open over the page — the
gateway page's back button, another gateway); closing or reloading the
tab gets the browser's own warning (`beforeunload`). The ESF Wire graph
view's draft is the first; a new page with a draft of its own does the
same.

## Shared dashboard code

(`components/shared/dashboard/`): the alarms
(`subscribeActiveAlarms`, `clearDashboardAlarm`, `countAlarmsByOriginator`,
`alarmSeverityTone` / `alarmSeverityRank`, the `DashboardAlarm` type), the user's saved settings and the rail's second
group (`readUserSettings`, `saveUserSettings` — a save runs to its end even
if the dashboard goes meanwhile, so a switch flipped right before leaving is
kept — `dashboardRailItems`), the
theme (`DashboardTheme`: light / dark / system — the device's setting,
followed live — made in `ngOnInit`, started in the theme last shown in
this browser (local storage, so a reload doesn't flash the system's),
restored from the user's settings,
`.dark` bound to its `dark`; the rail's toggle is `toggle()`, the Account
section `set()`; both, and the restore, mark it on ThingsBoard's app root,
`tb-root[data-tb-theme]` — kept as the user moves on to ThingsBoard's own
pages, where the white-labeling's custom CSS keeps its side nav, top bar
and menus in it), the page kept in the URL so a reload lands on it
(`writeDashboardUrlState` on each move — a page pushes, a tab / section
replaces — `readDashboardUrlState` at start, `watchDashboardUrlState` for
Back / Forward), and the live refresh of a table
(`subscribeLatestChanges`, `removeSubscriptions`, `byNamePageLink`). Parsing /
formatting helpers are in `components/shared/value-utils.ts` (`parseNumber`,
`parseObject`, `parseBool`, `parseDescription`, `fmtNumber`, `apiMessage`,
`QUIET_REQUEST`) and `time-format.ts` (`formatWhen`, `relativeTime`). Never
copy these into a dashboard or its models.
