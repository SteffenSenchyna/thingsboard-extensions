---
paths:
  - "src/app/components/shared/data-table/**"
  - "src/app/components/shared/detail-table/**"
  - "src/app/components/shared/event-list/**"
  - "src/app/components/shared/filter-list/**"
  - "src/app/components/shared/filter-section/**"
  - "src/app/components/shared/filter-sections/**"
  - "src/app/components/shared/check-filter/**"
  - "src/app/components/shared/column-picker/**"
  - "src/app/components/shared/settings-filters/**"
  - "src/app/components/shared/table-count/**"
  - "src/app/components/shared/table-links/**"
  - "src/app/components/shared/search-box/**"
  - "src/app/components/shared/dashboard/table-columns.ts"
  - "src/app/components/shared/styles/_table.scss"
  - "src/app/components/shared/styles/_filter.scss"
  - "src/app/components/shared/styles/_event-row.scss"
---

# Tables, filters and lists

Sidebar filters, sorting, column pickers, `tb-data-table` (cells, paging, grouping, trees), the place columns, Settings tables and a panel's lists.

## Table filters, sorting and columns

(as the gateway and fuel dashboards):
the search box, then the filters inside a `tb-filter-sections` (no "All …"
option — "Select all" is it; an item covering every value, a regional
group, passes any pick) ("Hide empty
filters" at their top, on by default: options with nothing in them
hide — a snapshot taken while no other filter has picks, so it follows the
data as it loads and holds as filters are picked, an option then greyed at
0, never hidden) — a short list a `tb-check-filter`, a long
one a `tb-filter-section` + searchable `tb-filter-list`, each headed in the
plural ("Sites", "Statuses", "Product lines" — what its options are) — each option counted
under the *other* filters (a list of thousands of events — the fuel
Activity page's Pumps — prints none, `[showCounts]="false"`: the counts
still grey an option out and hide empty ones), and "Clear filters" at the sidebar's foot. Tables
are `[sortable]="true"`, a computed column given a `sortValue`, the sort kept
in the user's settings (a default until they pick one) — every sortable
`tb-data-table` keeps its own (`saveSortAs`, `data-table/saved-sorts.ts`: one
`tableSorts` map in the user's settings, read once a page load; unset, a table
whose `[sort]` isn't bound is keyed by its title and columns), so a table
needs nothing for it; a page holding `[sort]` itself gives `saveSortAs` (Home's
Alarms, Entities, Fuel's Activity) or keeps it in a `SavedTableSort`. "Customize columns"
is `tb-column-picker` beside the filters with a `TableColumnChoice`
(`components/shared/dashboard/table-columns.ts`: the pick, its defaults, kept
in the user's settings) and the sidebar's `[width]` from `sidebarWidth()`.
A shared Settings table (Organization › Sites, Access › Users' two lists)
keeps its pick in its store (`SavedColumnChoice`) — and every Settings
table (Organization's, Applications, Access) its sort, `SavedTableSort`
(read as its page shows, saved with each header click; the picker marks
it) — the link and the picker
in its filters column (`tb-site-filters`, `tb-access-filters`). A filter
column's Product line and Market (Organization › Sites, the Access pages,
Settings › Feedback) are `tb-org-filters` (`organization/org-filters/`:
both sections and their lists, the options from `orgFilterOptions` — the
lines' tree, the markets by name — never a "No product line" / "No market"
option; given `options.sites`, the Sites tree in the Markets' place —
Access › Users' Users and Groups lists: the plants a scope covers, a
regional (or tenant) one everywhere, each option counting an item once a branch,
`countSiteTreeOnce`), never the two sections written out again. A Settings
page's sidebar is `tb-settings-sidebar` (the section menu — none on Home,
whose rail is it — and the section's filters beside it), its width
`settingsSidebarWidth(section, withMenu, org, access)` (a column without a
menu: the layout's 17px before its divider added, `SIDEBAR_LAYOUT_INSET`).
A page holding several lists (Access › Users: Users | Groups) switches
them with the button group atop its filters column, as the fuel Codes
page's — `tb-segmented-control [showActiveLabel] [fullWidth]`, in
`tb-settings-filters`' `filters-top` slot; each list a section of its own,
the others' `shownOn` the page (`SectionNavItem`: no entry in the menu or
the rail, the page's entry lit — `sectionEntryOf`, `sectionEntries`), so
the pick is the URL's section (the entry rewritten, `sectionChange` of
`tb-settings-sidebar`), an older link to a list opens the page on it, and
the filters beside it are the list shown's. On a phone the group is atop
the page instead, over its list — not in the filters'
sheet: every page's lists switch so there (Access › Users' Users | Groups,
`tb-access-settings`' own, its `sectionChange` the same pick; the fuel
Codes page's Users | Vehicles and Activity's Pumps | Codes; QC Lab's
Devices page's Temperature | Ambience; Asphalt's Devices page's Tanks |
Burners — its Burners then no sheet, `[hasSidebar]`). A new page of
several lists does the same.
Never re-declare these per dashboard.

## Tables

A column's custom cell is `<ng-template tbDataTableCell="key"
let-row>`; `tbDataTableCell="*"` renders every column without its own,
`let-column="column"` saying which — for columns only known at run time
(an ESF asset's channel settings), never a table of a page's own for
them. **A table whose cells hold controls** (a select, a number box, a
text box) is `[controlCells]="true"`: its cells' sides 6px (the
controls' boxes set the columns apart; the table's outer edges 16px), and
each such column has a `minWidth` (its cell's 12px of padding included,
22px at the table's edge — its header then stays on one line), since a
control takes its cell's width and would otherwise be squeezed to
nothing in a table wider than its card (which scrolls sideways instead);
no wash over a hovered row (its controls have their own hover) and the
row picked (`selectedKey`) its tint and a brand-accent bar down its left
edge, so a pick never reads as a hover left behind — its tint kept under
the pointer (a table with `[rowHover]="false"` never clears a picked or
checked row: the click that picks one leaves the pointer on it); a
checkbox in a cell centred on its row (`tb-ext-checkbox`'s host a flex
box — no line of text round its box, which sat it 3px high); the controls
compact (`tb-select [compact] [floating]`, `tb-number-box [compact]`), a
text box `form.tb-cell-text-input` (the text input at the compact
height, red-edged while `.invalid`), a row's icon button
`form.tb-field-button(16px, form.$compact-control-height)`. Every `tb-data-table` shares one row style — rows at least 40px
with 6px vertical cell padding (`$row-height` / `$cell-padding-y` in
`data-table.component.scss`) and 13px text (`table.$table-text-size` in
`styles/_table.scss` — custom cell templates use it too). There is
deliberately no per-table row-height input; change the shared values instead.
A `truncate` / `maxWidth` column's value cut with "…" shows whole in the
`tbTip` bubble while cut (`tbTipIfCut`) — or what the row's `cutTipKey`
holds, built with the rows: the fuel Activity page's Description its
event laid out to read, a `TipRich` (`activityTip`: what happened as its
title — "Dispense", "Unknown user" — then a line a fact: Pump, User,
Vehicle, Litres, Odometer, Hours) — a `tooltipKey` / `tooltipOf`
column's in it while hovered; drawn on the page, never clipped by the
table, a panel or the window's edge; never a CSS bubble in the cell.
Every settings table (and the Entities pages': Devices, Assets, the
profiles) is `[fillPage]="true"`: its card fills the page's height (the
height left under what's above it, `dashboard.tb-settings-page`'s column —
`tb-settings-page-table`), 100 rows a page (`DT_PAGE_ROWS`) scrolling
inside it under the sticky column headers, the page controls only past one
page; a tree table (`treeParentKey`, the product lines) shows all its rows;
never `[paginated]="false"`. A panel's list (`tb-detail-table`,
`tb-event-list`) — and a settings table of a few fixed rows (Access ›
Health) — is `[fitPageSize]="true"` instead: 20 rows a page
(`DT_FIT_PAGE_ROWS`), the card hugging its rows. Similarity grouping (as UniFi's)
is the table's `groupKey`: rows sharing a value fold into a summary row of
their own (`groupSummary`: its cells — a dash where the rows differ, sums),
folded to start — a + / − toggle, its count "(n)" (`groupCountColumn`),
opened its rows under it on tree lines, their `groupSharedColumns` blank;
paged by its top-level rows (100 a page, as every settings table — an open
group's rows come with its summary row, never split across pages). A tree
table (`treeParentKey`) that folds is `[treeCollapsible]="true"`, drawn as
that grouping: a parent row's + / − before its first cell, the count of
the rows right under it "(n)", folded to start (the rows opened kept as
the rows refresh; a search shows what it finds opened), its rows on tree
lines a step in a level — the toggle folds, the row's click is the row's
(it's an entity of its own: Settings › Fuel limits' markets and sites);
never a tree of a table's own. Access › Users' Groups list: the switch atop its
filters groups by scope (the store's `groupSimilar`, a `SavedToggle` kept
in the user's settings): a summary row is named after the scope
(`scopeShortName` — its default groups' name before the level), its
members summed, its scope's type shown, "Created on" a dash.

## A list too long to hold

(the tenant's assets — tens of thousands of
tickets): `tb-data-table` server paging — `[serverTotal]` (the count of
all), `[serverPage]`, `(pageChange)` / `(sortChange)`, the rows one page
fetched with an entity query's `pageLink` (its `textSearch`, its
`sortOrder`); the page's filters counted with `/api/entitiesQuery/count`.
Home's Devices and Assets pages (`home/components/entity-manager/`, one
component, `[kind]`; tenant administrators') are the example — a row's
panel, as a profile's, is Details alone (`tb-entity-panel`
(`entity-manager/`) — the form, `tb-entity-details-form`: name, label,
profile, owner, a device's Site (always there — "Loading…" while read, as
the others; saved with `placeDevice`; locked, showing the site it's at,
when it isn't its own: a gateway's device, one in a truck or a room),
description; a device's gateways (`tb-detail-rows`: Gateway, Served by, a
gateway's Vehicle — each a link, the next stop on the trail); its Manage
card's Delete — reading its own pickers; any page opening a device's or an
asset's details uses it, on a `PanelTrail` — what it read of each kept,
so a stop opened again shows at once; a first one's form starts from the
row it was opened from — its profile, owner's title, site: every opener
passes them — a field no row knows saying "Loading…", never a value it
might not have, as the tenant or "None"). What its place's read adds folds
open (`tb-fold`), never popping in. Over the form, a device's
note (`tb-callout`, `deviceNoteOf`): its name or gateway disagreeing with
where it is — "Rename to …" / "Move to …" fill the form (its Apply saves),
"Follow …" moves its Created relation (`relinkGateway`, confirmed).

## Product line, market, site / plant columns

A table's Site column is always the site's code alone ("4R20"), never its label nor "Richmond Lab (4R20)" — its label alone
("Richmond Lab") in the bubble on hover — the alarms table's too (the user's rule, 7 December 2026). In every table, each by
its asset name (its code: "RMX", "4R20"), its label in the dashboards'
bubble on hover (`tooltipKey` / `tooltipOf` on the column; empty when
the label is the code), sorting by the code, both searchable. A list
(a user's plants) past three shows its first three by code and how many
more ("4B01, 4B02, 4B04 +7"), the whole list in the bubble, each by its
label and code (searched with the cell).
In every filter box, a market and a product line show by their name too
("GVA", "RMX"); a site by its label with its code ("Richmond Lab (4R20)"),
and a list grouped by site the same — its group rows and its rows'
values (`siteLocationLabel`; "Richmond Lab (4R20) (12)"); a picker's (every product line select, a tag picker) product line by its own
name alone ("AAT" — never the lines above it, `productLineOptions`).
Every sidebar's Site filter is the user form's plant tree, built by
`siteFilterTree` (`organization.models.ts`; `countSiteTree` recounts it,
`siteTreeIds` its sites): `tb-filter-section heading="Site"` around
`tb-filter-list [treeToggle]="true"` ("No sites"; its "Tree grouping"
off to start — its sites flat by name; a form's plant tree, `[field]`,
starts grouped) — "All sites" › each market › its plants, "Richmond Lab (4R20)" (no product line: its Product
line filter has them) — a plant counting its rows under the other
filters, a market and the root the sum of theirs (rows at several sites
— a user's plants — once a branch: `countSiteTreeOnce`); it picks site ids alone
(a market's box: its sites). Never a Market filter beside it, nor a site
list or Market › Site tree of a page's own (the Gateways page's, QC
Lab's, the fuel dashboard's Stations, Codes, Activity and Reports pages',
Aria's, Asphalt's Tanks and Reports pages'; QC Lab
groups its sites by the market its devices store). A site's market and product line are its relations, which the
`OrganizationStore` reads only once asked (`org.wantSiteLinks()`, before
`loadAll()` — in the background, the page not waiting); the tree is built
once they and the market and product line lists are in, never every plant
under "No market" first.

## Settings tables, panels and forms

— one set of pieces, never rebuilt
per page:
- a table's footer is `tb-table-links` in `dt-footer`: "Create new |
  Manage" (a phone: no Manage — checking rows for a bulk edit or delete is
  a wider screen's), then the table's own links (`tb-table-link`: "Sync all",
  "Import"); **a table action while it runs** is `tb-table-link [busy]
  busyLabel="Installing"` — its running wording and three dots fading in
  after it (the Manage card's), its `progress` after them ("Deleting... 2 /
  4"), in full colour and not pressable meanwhile — never a spinner; managing, "Edit (n) | Delete (n) | Select all (n) | Done" —
  its state a `TableManage` (`data-table/table-manage.ts`: `[multiSelect]=
  "manage.managing"`, `(selectionChange)="manage.onSelection($event)"`), or
  `tableManageOf(…)` for a table keeping its own (server-paged: `[pageOnly]`);
- a table's common cells are its columns' options — `emphasis: "strong"`
  (the row's name) / `"muted"`, `nowrap`, `pills` (a list, a pill each),
  `count` (a `tb-table-count`, a link while the table's `(countOpen)` is
  bound; none on the row: a dash), `iconOf` (an icon before the value — a
  device's / asset's profile icon) — no cell template or page class for
  them; a count with a rule of its own is `tb-table-count` in a template;
- a Settings page's stylesheet is `dashboard.tb-settings-page("xx")` (the
  page, `.xx-content`, `.xx-note`, `.xx-error`);
- a filters column is `tb-settings-filters` (the search, the page's own
  filters projected, "Clear filters" / "Customize columns", the picker);
- a detail panel's tab is `tb-panel-tab tab-content [shown]="tab === '…'"`
  (kept in the DOM while hidden); its lone Delete is `tb-delete-card`;
- a form's buttons are `tb-form-actions` (Cancel / submit, shown while
  there's something to submit) — inside the form, its last element, so
  they sit under its last card at its right edge; never given a width
  class of their own (`card.tb-form-width` on them made a 760px bar that
  their `margin-left: auto` pushed to the view's far edge); a name field's checks are `nameValidators`
  / `nameErrorOf` (`form-utils.ts`: required, tidy spaces, unique).

## A detail panel's list

(what an entity holds — a plant's users, groups
and devices, a group's members, a role's groups and users, an
application's sites: a tab of its panel) is `tb-detail-table`: a search box ("Search"), then a compact
list in a card titled with what its rows are, its tab's name (`title`:
"Users", "Groups", "Devices", "Members", "Sites" — the table's compact
header) — the shared table with no column headings, a row an entry: its
name bold, then its other columns' values muted after it ("Jane Doe |
jane@… | Viewer", a rule between two, an empty one left out) — on one line
while they fit, the values wrapping under the name past that, each whole,
never cut with "…" — its count (`countKey`,
a `tb-table-count`) at the row's end; 20 rows a page, view only, in the order given; `clickable` rows open
what they are (none stays lit after — what it opened takes the panel's place), `resetKey` (the entity) empties the search; `groupKey`
folds the rows sharing a value into a row named by it — the tables'
similarity grouping: its count "(n)", + / −, folded to start, a click on
it opening or folding it; a row under it leaves that value off its line,
and rows all sharing one value stay one list. Every Settings
panel's list groups: an application's sites by market; an Organization
item's users and groups by role, a site's devices by profile; an access
group's members by role; a role's groups and users by their scope's type
("Plant (40)"); a Health check's devices by what they share
(`AccessHealthItem.group` — the gateway and site they follow, the site
they're at, the gateway serving them, their profile), each row its name
and its own short detail ("named 3D64"); the other checks' items stay one
list (named only, of one kind). A new list groups by what splits it most
usefully — and keeps a row's own values few and short: the panel is narrow,
a value cut to "…" says nothing. A panel is
narrow: never columns side by side in one — what a row says goes in its
entry, on its one line (a user's: the name — the email when they have
none — then where they are and their role; the email is searched, never
shown, everywhere).

## A panel's list of happenings

(a fuel code's activity: its dispenses,
denials and changes) is `tb-event-list` (`components/shared/event-list/`),
not a `tb-detail-table`: the alarm list's rows — what happened over a
muted line of its mark (an icon in its status tone), its time and what
else it says, a rule before each — never wider than the panel: its values
cut with "…", each in full in the bubble while cut (`tbTipIfCut`), or — a
dispense's details, `EventListItem.wrap` — all together on a line of their
own under the time when they don't fit beside it; who it was (a station's
dispense: its user and vehicle) on a muted line of its own under the
time's, `EventListItem.sub`; a market
there by its code, its name the bubble's (`EventListPart.tip`) — the table's own search in its header
(its search icon, as the other tables'), 20 a page, newest first. Both lists draw their rows with `event-row.tb-event-row-classes`
(`styles/_event-row.scss`); change the row there, for both.
