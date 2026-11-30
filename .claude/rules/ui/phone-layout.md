---
paths:
  - "src/app/components/shared/dashboard/dashboard-root.directive.ts"
  - "src/app/components/shared/dashboard/phone-title-actions.ts"
  - "src/app/components/shared/nav-rail/**"
  - "src/app/components/shared/bottom-sheet/**"
  - "src/app/components/shared/detail-panel/**"
  - "src/app/components/shared/sidebar-layout/**"
  - "src/app/components/shared/styles/_rail.scss"
  - "src/app/scss/**"
---

# Phone layout

How every dashboard lays out under 600px: the title bar, the rail as a drawer, sheets, condensed tables, one page scroll.

## Phone layout

Every dashboard's root carries `tbDashboardRoot`
(`components/shared/dashboard/dashboard-root.directive.ts`): narrower than
600px (`PHONE_MAX_WIDTH`), or a phone on its side (under 960 × 480), by
the root's own size (the widget's, so a nested app goes by its own), it
carries `tb-phone`, and the shared frame lays out for a phone — the root a
column the whole height, framed by a phone's 8px edge (`rail.$phone-edge`
— the frame's `--tb-frame-padding`; a side panel's and a sheet's sides the
same), a title bar across its top (`tb-nav-rail`'s, 52px): the menu button
at its start, the page shown by name right after it (18px, medium —
never a heavy bold) (`phoneTitle`: the rail entry's label, an app's page with its app muted
after it — no page writes a phone title of its own), and its buttons at
its end: those the pieces under it put there (`PHONE_TITLE_ACTIONS`,
`dashboard/phone-title-actions.ts` — a `tb-sidebar-layout`'s filters
sheet, an app nested in Home's too), then one for each entry marked
`phoneTitleButton` — the alarms, their count on it (`dashboardRailItems`',
Home's) — every one raised (`--c-tooltip-rich-bg` / `-border`, a 36px
rounded square, the brand accent glyph); out of sight under an open
sheet; 

**no navbar** — the rail is a drawer from the left, the menu
button's: its list look (the expanded rail's, `nr-expanded`, whatever the
user's pick — each entry's icon and name, an app's pages folding open
under it, the groups the rail's, its foot at its foot — but the
development switch and the theme toggle, `NavRailItem.phoneHidden`: a
phone's theme is Settings › Account's — and but the entries with a
title-bar button, the alarms (`phoneTitleButton`: the button in their
place); no expand toggle),
on the window over a scrim, `min(280px, 85%)` wide, its right corners
rounded; a page picked closes it (an app's row only folds its pages), as
do a tap on the scrim, Escape and a swipe left — anywhere on it, a move
more across than up or down (that's its list's scroll): it follows the
finger, closing past a quarter of its width or with a flick; 

**the filter sidebar a sheet**
(`tb-sidebar-layout`: no column beside the content — its button in the
title bar, beside the alarms', opens the sidebar in a `tb-bottom-sheet
from="right"`, "Filters", a panel from the right edge swiped right to
close: its search, filters, view
switch and section menu at the sheet's width, a Settings page's menu over
its filters, "Customize columns" in the filters' place while open; a
section or a view picked closes it, a filter doesn't — so a phone view
never clears its filters, and what only a wide screen can show (QC Lab's
Time Machine switches) is left out of the sheet, `*ngIf="!phone"`); a
table of more than two columns QC Lab's condensed table (`tb-data-table`'s
`phoneCompact`: two columns under their headings — the row's name with a
muted line under it, its "sub" values and its "meta" ones after their
headings, a rule between two, a "note" on a line of its own; the row's key
values right-aligned in the second ("trail", a rule between two — its
heading `phoneHeader`); still a table, its headings sorting by the name and
the first key value, never a list of cards or stacked labelled values);
each column's place its `phone` role, `DataTableColumn.phone`: "title",
"sub", "meta", "note", "trail" or "hide" — a column given none isn't on a
phone (the row's panel has it). Every table's columns give theirs, a new
table's too: a phone shows a row's few telling facts. QC Lab and the
gateway's logs keep their own condensed views. The table's `thead` /
`tbody` are Material's own elements, outside the component's style scope
(`::ng-deep`), and ThingsBoard fixes a `.mat-mdc-row`'s height (52px):
never a row laid out as a grid or flex box — its content outgrows the
fixed height and the rows overlap);

**a page one scroll, no scrollbar anywhere**: the dashboard's main column
is the page's one scroll (the frame's — not a root holding a nested app,
`tb-has-nested`, whose app's main column scrolls), what's in it at its
content's height — nothing shrinks to fit — its end clear of a phone's
home indicator; every page's own scroll box (whatever
scrolls a page on a wider screen: its host, its body, a view —
`dashboard.tb-dashboard-view`, `tb-settings-page`) flows instead,
`@include rail.tb-phone-page-flow` (its overflow, shrink and min-height
from the phone root's `--tb-page-*`) — a new page's scroll box takes it
too; a table filling a page is as tall as its rows (`tb-data-table`'s
`phoneFlow`: what's above it, then its title and column headings, then
its rows — the headings scroll with the page, never sticking over it) and one endless list — 50 rows, 50 more as the page's
end nears, no page controls, its footer's links ("Create new | Manage")
after the last row — never a table squeezed under what's above it, never
a scroll inside a scroll; and no scrollbar shows anywhere in a phone's
dashboard (the frame's `.tb-phone` rule) — it scrolls by touch; a side
panel a panel from the right edge (`tb-detail-panel`, every detail panel:
on the window — a nested app's covers Home's title too — its height, its
width but a 56px sliver at the left (`panel.$phone-panel-inset`, the
page showing there, the panels' trail a column of its tabs in it, on the
panel's edge as on a wider screen, 12px off the screen's edge — one unit
with the panel: it moves as the panel is dragged and slides out with it,
`--tb-panel-shift` on the roots), its left corners rounded, no grab
handle, over a scrim — over the rail's whole layer,
`panel.$phone-sheet-z`, its title bar's buttons sitting where a panel's
close button is; the title bar stepping aside while any sheet is open — `markSheetOpen`, the roots' `tb-sheet-open`
(`dashboard-root.directive.ts`); closed with a swipe right — anywhere on
it, a move more across than up or down (that's its body's scroll), not
over something scrolled sideways, nor started on a chart or a heat map
(a move across scrubs it) or a slider (it slides it) — `OWN_SWIPE`;
`data-tb-own-swipe` marks any other piece that takes the move: it follows the finger, closing past a
quarter of its width or with a flick, a short drag springing back — a
tap on the scrim, its close button or Escape; a panel's own content
never handles that swipe); the alarms a panel from the right edge, as on a wider screen
(`tb-alarm-panel` in `tb-bottom-sheet from="right"`: the window's height,
its width but a 56px sliver at the left — `panel.$phone-panel-inset` — its
left corners rounded, no grab handle;
swiped right — anywhere on it, a move more across than up or down, which
is its list's scroll — it follows the finger and closes past a quarter of
its width or with a flick; a tap on the scrim, its close button or Escape
too; `tb-bottom-sheet`'s default — a sheet from the bottom, swiped down —
for one that rises); the toasts across the top; the calendar
one month, its quick ranges under it, across the screen's top (on the
window, the phone's edge round it, no taller than `svh` — not under its
field); and ThingsBoard's own top bar (its
menu, the page's name, its bell and user menu) and its dashboard
toolbar's row hidden — the extension's global stylesheet
(`src/app/scss/style.scss`, `tb-root:has(.tb-phone)`), so the dashboard
takes the screen; there too, a phone's touches (`.tb-phone`): no tap
flash, no double-tap zoom, no hover ring left lit by a tap (a field's
ring on hover under `@media (hover: hover)`, its focus ring the
keyboard's, `:focus-visible` — the date field's, `form.tb-field-button`), and its fields at the dashboards' own text size
— iOS's zoom as a field takes the focus (under 16px) held off by the
viewport's `maximum-scale=1`, set on an iPhone or iPad as a root first
lays out for a phone (`tbDashboardRoot`'s `holdFieldZoom`; a pinch still
zooms there), never by enlarging the fields; a dialog
(`tb-ext-dialog`) the screen but its edge; Settings › Account's Manage card has "Sign out"
(ThingsBoard's own `AuthService.logout`) for it; the page's `theme-color`
is the dashboards' canvas in the user's theme (set with the theme's mark,
`paintSiteTheme`), so a phone's browser bar runs on from the dashboard —
and so is the page's own background (`html` and `body`, while a phone's
dashboard shows: the global stylesheet's `html:has(.tb-phone)`): Brave on
iOS 26 ignores `theme-color`, running the page under its glass status bar
in WebKit's under-page colour, the body's over the html's. A shared piece keys its phone styles on
`:host-context(.tb-phone)` and its behaviour on the directive
(`inject(DashboardRootDirective, { optional: true })`: `phone`, `changes`)
or `isPhoneLayout(el)` — never a media query on the window, never a phone
variant of one dashboard. A dashboard's own phone view, in its component
(`@ViewChild(DashboardRootDirective)`): QC Lab shows its list alone (the
Time Machine's cards need a wider screen). ThingsBoard lays a dashboard out for mobile under
960px: every extension dashboard's layout has `mobileAutoFillHeight` on, so
its one widget fills the screen there — a new one needs it too.
