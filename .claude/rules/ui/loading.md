---
paths:
  - "src/app/components/shared/dashboard-loading/**"
  - "src/app/components/shared/logo-spinner/**"
  - "src/app/components/shared/skeleton-card/**"
  - "src/app/components/shared/styles/_skeleton.scss"
  - "src/app/components/shared/dashboard/bundle-updates.ts"
  - "src/app/components/shared/toasts/**"
  - "src/app/components/shared/app-build.ts"
---

# Loading pages and wireframes

The logo spinner between apps, wireframes within one, what a page waits for, and the new-bundle notice.

## Loading page — the logo between apps, wireframes within one

Every
dashboard shows `tb-dashboard-loading` (last in its root,
`[loading]="pageLoading"`) until its first load is in — an app's first
load (Home's own, an app opened from Home's rail), the only place the logo
spins — `pageLoading` from a `FirstLoad` (`firstLoad.pending(this.xLoading,
…)`), so a reload never brings it back; it gives up after
`DASHBOARD_LOADING_MAX_MS`. **The launch** (a widget's first loading page
— the page the URL opens it on) is one steady screen: over the whole
dashboard, its rail too (`.dl-launch`, over `$rail-z`), the logo at once
at the window's centre (fixed: nothing above the widget has a transform)
— where ThingsBoard's own loaders draw theirs once the theme is marked:
the white-labeling's `$page-covers` (a dashboard's, its layout's and its
only widget's loader, on the loading page's background — `yarn
upload:white-label`), so the logo never re-centres beside ThingsBoard's
menu and toolbar. Before a dashboard has marked the user's theme (a page
loaded afresh) ThingsBoard's loaders — its start-up loader too — draw no
logo, a plain dark page: they can't know the user's theme, and the
device's setting may not be it; the logo comes with the dashboard's own
loader, in the user's theme. Nothing pops in beside it, and the page
comes in whole as it fades.
Home's waits on the app the URL opens it on (`NestedDashboard.pageLoading`
— every nested app's; Home's `launch` `FirstLoad`), so it's one logo, not
Home's and then the app's, each in its own box — and every launch waits on
each loading page of the first view, a section's too (Home opening on its
Entities or Settings page: the section's wireframe stays under the logo;
`loadingNow` / `launches` in `dashboard-loading.component.ts`). After the launch (an app
opened from the rail) the logo covers the app's area under the rail,
easing in a moment on (a quick load shows no logo). The launch is
module-wide (Home's and its app share it) and starts again with a new
widget (all loading pages gone). Its spinner is the app's logo,
`tb-logo-spinner` (the circuit tree and its ring still, an accent arc
bouncing between the two sides of the ring's slit — growing round from one
to the other, drawing in to it, growing back — all of it the brand accent,
the ring a faint tint of it; 96px, no text). Within an app, everything
loading is a **wireframe** (`styles/_skeleton.scss`: placeholders in the
empty-value colour, a shimmer passing over them, none with reduced
motion), never a spinner or a "Loading…" line: a loading table's rows
(`tb-data-table`: with `loading` and no rows, or `[wireframe]`), a chart's
plot (`tb-bar-chart` — columns or rows — and `tb-line-chart`, loading and
empty, or `[wireframe]`), summary cards (`tb-summary-cards [wireframe]`:
each card's shell, its title, ring and lines), a card
(`tb-skeleton-card`: `figures`, `chart`, `list`, `table`, and a sidebar's
`filters`), and a section within the app — a Settings component
(Organization, Applications, Access, Account, an app's own), an Entities
page — `tb-dashboard-loading [section]="true"` over itself (host
`position: relative`), once per section (`FirstLoads.pending(section,
…)`): its content's wireframe, `wireframe="table"` (a table's card
filling it, the default) or `"form"` (a form's cards: Account, Asphalt's
settings) — or, best, the section's own pieces in place at their own size
with `wireframe="none"` (drawing nothing, only telling the launch): the
Entities pages (their table's `[wireframe]`, their filters'
`tb-skeleton-card kind="filters"`), Access › Health (its table's rows, as
many as it has checks — `[wireframeRowCount]` — the card at its size).
**No page shows until everything it shows is in:** its loader's
`pending(…)` takes every read the page's first view needs — its list and
what's read for its rows after it (a user's last login from their own
record, an item's Users count, the access groups behind a site's Groups
count) — never a value shown and then replaced ("Never" turning into a
date, "…" into a count). A read that can fail ends as empty (`catchError`),
so the loader isn't left waiting; after the first view, a reload keeps
what it already had and the rows follow — a card read again for another
window (its picker): its bars stay on show, its sums wireframed meanwhile
(`tb-stat-grid [wireframe]`: a placeholder in each value's place, never a
stale sum or "…"), then the window, its sums and its bars change together
(the fuel station's totals card). A dashboard of several pages
holds each page's first showing the same way — its first page under the
logo (the app's first load), each later one in its wireframes
(`FirstLoads` by page, the pieces' `[wireframe]` bound to it — the fuel
dashboard's `pageLoading` / `pageWireframe` / `pageReads`: Stations waits
on the alarms too, Activity on its window, Reports on
its totals and dispenses; its sidebar's filters a `tb-skeleton-card
kind="filters"` meanwhile, its tab group, search and pickers staying), and
a detail panel's Insights its own first reads, each
entity opened — wireframes in its cards' places, `tb-skeleton-card`
(`components/shared/skeleton-card/`: the card's shell, shimmering bars in
its shape — `figures`, `chart`, `list`), never a spinner over the tab;
the cards made all at once when they're in (`*ngIf … else`, never filled
in one by one — the fuel station's and code's). One read is left out of a page's
`pending(…)`: Home's active alarms. A customer's user reads them device by device
(the alarm query the server refuses them), seconds with many devices, so Home shows
once its devices and counts are in, the alarm cards wireframed (`tb-summary-cards`:
a card's `wireframe`, a line's `SummaryRow.wireframe` — "In alarm") until they are. Read only what the page shown needs
at start (the fuel Stations page: no events at all — its cards read the
pumps' stored day totals — not the Activity page's week of every pump's).

## A newer bundle than the page runs

ThingsBoard loads the extension once a
page and keeps it until the page is reloaded, so a tab left open across a
`yarn upload` runs the old code. Every dashboard's toasts watch
for it (`watchBundleUpdates`, `dashboard/bundle-updates.ts` — the bundle's
ETag by a HEAD as the page first shows a dashboard, every 5 minutes and as
the tab comes back into view; one notice a page, the last non-nested toasts'
— Home's for an app inside it): "A new version is available", until closed,
with Reload (unapplied edits: the browser's own leave warning). The dev
bundle (`appBuild()` "development", `app-build.ts`) never checks.
