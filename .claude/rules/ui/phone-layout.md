---
paths:
  - "src/app/components/shared/dashboard/dashboard-root.directive.ts"
  - "src/app/components/shared/dashboard/phone-title-actions.ts"
  - "src/app/components/shared/dashboard/mobile-app.ts"
  - "src/app/components/shared/nav-rail/**"
  - "src/app/components/shared/bottom-sheet/**"
  - "src/app/components/shared/detail-panel/**"
  - "src/app/components/shared/sidebar-layout/**"
  - "src/app/components/shared/styles/_rail.scss"
  - "src/app/components/shared/styles/_glass.scss"
  - "src/app/components/shared/app-card/**"
  - "src/app/components/shared/app-grid/**"
  - "src/app/components/shared/app-picker/**"
  - "src/app/scss/**"
---

# Phone layout

How every dashboard lays out under 600px: the glass title bar and its app picker, Home's apps grid, sheets and pushed pages, condensed tables, one page scroll.

## Phone layout

Every dashboard's root carries `tbDashboardRoot`
(`components/shared/dashboard/dashboard-root.directive.ts`): narrower than
600px (`PHONE_MAX_WIDTH`), or a phone on its side (under 960 × 480), by
the root's own size (the widget's, so a nested app goes by its own), it
carries `tb-phone`, and the shared frame lays out for a phone — the root a
column the whole height, framed by a phone's 8px edge (`rail.$phone-edge`
— the frame's `--tb-frame-padding`; a side panel's and a sheet's sides the
same), a title bar across its top (`tb-nav-rail`'s `.nr-top`, below).

**The title bar** is UniFi's and iOS's: glass the page scrolls up under,
in a phone's browser (in the IoTA app the app draws it natively above the
web view, and the page leaves its own out — below). It sits over the
root's top (`position: absolute`, `panel.$rail-z`), `rail.$phone-bar-room`
tall — the status bar's room (`rail.$phone-safe-top`: the app's
`--tb-mobile-safe-top`, or the browser's `safe-area-inset-top`) and the
60px bar under it — its sides 16px in; its surface `glass.tb-glass-bar`
(a blurred, tinted `::before` whose foot fades out over 20px, no line).
The main column starts that far down (`--tb-frame-padding` past it) and
scrolls on up under it; what sticks in the column sticks under it
(`--tb-phone-sticky-top`, `tb-sticky-tabs`). In it, every control 44px
round glass (`glass.tb-glass-control`):

- on an app's page, the **capsule** at its start: the app's icon or logo,
  its name, the page shown muted after it (not while the app's pages are
  the IoTA app's tabs), a chevron — it opens the app picker;
- on Home's own page (the apps grid, below), the account's initials
  (`widgetCtx.currentUser`: first and last name, else the email) and
  "Apps" centred — the initials open the picker's menu;
- at its end, the buttons the pieces under it put there
  (`PHONE_TITLE_ACTIONS`, `dashboard/phone-title-actions.ts` — a
  `tb-sidebar-layout`'s filters drawer, a nested app's too), by their
  `order` (lowest first, then as they came: the timeframe's calendar,
  `order: -1`, before the filters'); one with `active: false` is grey (the
  calendar always, the filters' while none are picked), then one for
  each entry marked `phoneTitleButton` — the alarms, their count on it
  (99+);
- out of sight under an open sheet (`tb-sheet-open`).

**The app picker** (`tb-app-picker`, `components/shared/app-picker`) is a
glass popover (`glass.tb-glass-panel`, 28px corners) from the bar's
top-left corner, scaling out of it (`motion.tb-popover-pop`), the
screen's width but 12px a side (at most 420px), stopping above the
IoTA app's tab bar or the home indicator; closed by a pick, a tap beside
it (nothing dimmed), Escape, and the app's back. Its `mode`:

- `apps` (the capsule, while the rail has apps): UniFi's site selector — a
  search capsule and a round filter button showing All / In alarm /
  Offline as pills, the apps as their cards two to a row
  (`tb-app-card`, the one open on the brand tint), an "All apps" capsule
  to Home's own page;
- `menu` (Home's initials): the rest of the rail as tiles two to a row
  in its groups — not the apps, nor the page shown — then the second group
  and the foot (Settings, feedback, Account) as chips;
- `pages` (a rail with no apps: a dashboard on its own): every page as
  tiles, then the chips.

Below the cards or tiles, the open app's pages as a grouped list, the one
shown ticked — only where no tab bar has them (`showPages`: a phone's
browser). A pick goes through the rail's `openEntry` (the unapplied
edits' guard, the URL state, as ever); picking the app or page shown
only closes it. No menu drawer: the rail's column is hidden on a phone,
the picker is the way between apps and pages — a new rail entry, page or
title-bar button reaches it with no change there.

**Home's own page on a phone is the apps grid** (`tb-app-grid`), UniFi's
sites list: a search capsule, then a card per app two to a row — the
app's icon or logo, its name, a warning sign while it has alarms, its
sites, gateways and devices (`factory`, `router`, `sensors`; "–" until
loaded) and "n active alarms" by a green or amber dot. A card opens the
app's first page. The counts are Home's `buildRailStats` (an app's devices
those of its Application's device profiles — `NESTED_APP_APPLICATION`
names it — its gateways those its Application is applied to, as the
Gateways page's Applications filter counts them, its alarms theirs, each
once, its sites the readable ones of `apps.sites`; each `null` until
loaded), handed to the rail as `appStats` for the picker's cards too.
Only an app with an Application has a tally: Gateways has none, so it's
no card — it's in the initials' menu. Home's summary stays a wider
screen's page. Filters: In alarm `alarms > 0`; Offline `online <
gateways + devices` (`filterApps`).

**the filter sidebar a pushed page**
(`tb-sidebar-layout`: no column beside the content — its button in the
title bar, beside the alarms', opens the sidebar in a `tb-bottom-sheet
from="right" [page]` titled "Filters", as the alarms' page is: the whole
screen from the right, its own title bar's back button and title (in the
IoTA app the app's), closed by the back button or a swipe right — never a
drawer over the title bar — its search a filled capsule, each filter's options
an inset card of 52px rows under its grey name, a long list's first five
and "Show More" (`.sl-sheet`'s styles, `tb-filter-list`'s `phoneCapped`),
no "Selected (n)" row, and a tree filter's parents (the sites' markets)
rows that fold their children open and shut (`tb-filter-list`'s
`phoneTree`: a lone unpickable root, "All sites", left out; a parent with
a pick, or any while searching, open):
its search, filters, view
switch and section menu at the sheet's width, a Settings page's menu over
its filters, "Customize columns" in the filters' place while open, no
"Clear filters" (`.tb-clear-filters`, hidden by
`tb-dashboard-sidebar-links` on `.tb-phone`, its row too when it was the
only link); a
section or a view picked closes it, a filter doesn't — so a phone view
never clears its filters, and what only a wide screen can show (QC Lab's
Time Machine switches) is left out of the sheet, `*ngIf="!phone"`); a
table of more than two columns QC Lab's condensed table (`tb-data-table`'s
`phoneCompact`: two columns — the row's name with a
muted line under it, its "sub" values and its "meta" ones after their
headings, a rule between two, a "note" on a line of its own; the row's key
values right-aligned in the second ("trail", a rule between two — its
heading `phoneHeader`, shown on a wider screen); still a table, never a list
of cards or stacked labelled values);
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
home indicator, or in the IoTA app of its tab bar
(`--tb-mobile-bottom-inset`: the column runs on under the bar, a nested
app's too, so what scrolls shows through its glass); every page's own scroll box (whatever
scrolls a page on a wider screen: its host, its body, a view —
`dashboard.tb-dashboard-view`, `tb-settings-page`) flows instead,
`@include rail.tb-phone-page-flow` (its overflow, shrink and min-height
from the phone root's `--tb-page-*`) — a new page's scroll box takes it
too; a table filling a page is as tall as its rows (`tb-data-table`'s
`phoneFlow`: what's above it, then its title, then its rows) — never a
table squeezed under what's above it, never a scroll inside a scroll;
every paged table on a phone is UniFi's list (`tb-data-table`'s
`phone`): **no column headings** (but a multi-select table's select-all),
**no footer** and **one endless list** — 50 rows, 50 more as the page's
end (or its card's) nears; a server-paged one (`serverTotal`) asks for a
longer first page (`pageChange` page 0, 100 rows more); one with nothing
scrolling it shows every row; no page controls — its footer's links in
its header instead (`dt-footer`, projected once: `tb-table-links` draws
"Create new" as a round + button beside the search; a headerless table
gets a row of its own atop its rows, `.dt-phone-tools`; either place takes no room while it draws no button — Manage only, which a phone has not — `dt-links-none`, set after each check, never a `:has()` rule); a page's tab
group atop a list (Temperature | Ambience) is part of the page's header
(`tb-segmented-control [pinned]`, set on a phone: the control as it is,
on a band of the page's background pinned under the title bar, the list
scrolling under the band — UniFi's Insights tabs; not a glass capsule); every table hugs its rows — as tall as its rows and header, never
stretched to the window, whatever its page gives it (`fillHeight`, a
flex stretch: `tb-data-table`'s `.dt-phone` rule, `max-height:
max-content`), a short list ending at its last row; a phone's cards are rounder (`--tb-card-radius`
20px on the phone root, `card.$card-radius`: UniFi's inset cards); and no scrollbar shows anywhere in a phone's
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
never handles that swipe); a page a piece pushes (`tb-bottom-sheet from="right" [page]`: the
alarms', each dashboard's own — an app's, Home's every one: while an app
is open, Home's alarms entry is the app's, its count the app's
`NestedDashboard.nestedAlarmCount`, re-read on
`DashboardHost.alarmsChanged`, and a tap its `toggleAlarms`) is UniFi's
System Logs and iOS's push: the whole screen, no scrim, sliding in from
the right, its own glass title bar (`.bs-pagebar`: a round back button
at its start, its title centred; its body starting under it and
scrolling up under it) — it covers the page's title bar and the IoTA
app's tab bar; swiped right — anywhere on it, a move more across than up
or down — it follows the finger and closes past a quarter of its width
or with a flick; its back button and Escape too; a page move closes it.
The alarms' list there has a search on top (`tb-alarm-list
[searchBar]`: `tb-search-box [capsule]`) with a round filter button
showing the severities as pills (`tb-severity-boxes [pills]`) — the app
picker's search and filters — scrolling with the list. Every severity
filter on a phone is pills, `[pills]` or not (a device's Alarms and
Notifications tabs too), centred in their row, filled with no outline,
the picked one black with a blue ring, any number picked at once (each
on or off by itself; none: every severity — the web's too) — in the Notifications table, on a card, from
the left and filled black (`--svb-pill-align`, `--svb-pill-fill`); only `readonly` marks keep their boxes. A
`tb-segmented-control`'s selected box slides to the option picked
(UniFi's; every group but `tb-timeframe-picker`'s, which has no box), and
its hover box is a pointer's only (`@media (hover: hover)`) — a tap's
would flash on the option before the box gets there. A
device page's Insights tab (QC Lab's) has one timeframe picker on a phone,
floating under its tabs (sticky, centred, a shadow) for every chart card
under it — the cards' own pickers hidden (`.mcc-tf`). A
`tbTip` shows no bubble on a tap that lands on a control, its own or
one inside it (a `tb-round-toggle`'s button): the tap is the control's. A drawer
(`tb-bottom-sheet from="right" [headless]`; none uses one now) is
UniFi's filter drawer over everything, from the screen's top to its foot, its
content clear of the status bar (`rail.$phone-safe-top` + 12px).
`tb-bottom-sheet`'s default — a sheet from the bottom, swiped down — is
for one that rises; the toasts across the top; a form's date field
(`tb-date-field`: a history request's range, an expiry) opens UniFi's Time
Range card instead of the calendar (`tb-date-range-sheet`, through the
root's `tb-date-picker-host`): up from the screen's foot over the page
dimmed, the quick ranges as chips (1 Hour … 1 Month, Custom), "Starts at" /
"Ends at" rows of date and time pills — the phone's own pickers — then
Apply and Cancel (a day: one "Date" row); the timeframe picker's calendar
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

## In the IoTA app

The IoTA app (thingsboard-mobile's Home tab) draws the title bar itself,
natively in Liquid Glass, above the web view: the app picker's capsule
and its popover, the title bar's buttons, Home's apps grid, and a pushed
page's back button and title. The web view starts below that bar, so the
page leaves its own out — `tb-nav-rail`'s `.nr-top` (`:host(.nr-shell)`)
and a pushed page's `.bs-pagebar` (`:host-context(.tb-mobile-shell)`) —
and keeps no room for it (`--tb-phone-bar: 0px` under
`html.tb-mobile-shell`, the global stylesheet's, so
`rail.$phone-bar-room` is the safe top alone, which is 0 there). The app
keeps its glass tab bar under the page. A phone's browser keeps the web
title bar, picker and grid above. The bridge
(`components/shared/dashboard/mobile-app.ts`, version 1):

- **App → page.** `html` classes: `tb-mobile-shell` (set before the page
  starts: the Home tab) and the tab bar's lens classes
  (`tb-mobile-tab-bar`, `-dark`, `-away`). Variables:
  `--tb-mobile-safe-top` (0: the web view starts below the app's bar),
  `--tb-mobile-safe-bottom` (the home indicator) and
  `--tb-mobile-bottom-inset` (the tab bar's room: what scrolls runs on
  under its glass and ends clear of it). The app moves none of the page.
- **Page → app** (`announceMobileRail` → `tbMobileRailHandler`, again
  whenever it changes, `null` once no rail shows): `{version: 1, items,
  group, foot, active, title, actions, buttons, page, drawer}` — the
  rail's entries (`MobileRailEntry`: an app's pages its `children`, its
  tally `stats` on Home for the grid's cards), the page shown, the title
  bar's buttons (`actions`: the pieces' own, the filters'; `buttons`: the
  alarms with their count), `page` (`{title}` of a page pushed over the
  page, `MOBILE_PAGES` of kind `page`: the app's bar shows its back
  button and title, and the tab bar goes under its edge) and `drawer`.
  An app's pages (two or more) are the app's tab bar's tabs, and the open
  app's last tab is always **Alarms** (`id: "alarms"`, icon `warning`):
  `tb-alarm-panel` shows its list in place as a `tab` page
  (`tb-bottom-sheet [tab]`, `MOBILE_PAGES` kind `tab`: no slide, no
  drag, no Escape, the title bar and tab bar stay). An action with
  `search: true` (and its `query`) is a search: the app draws it with
  the actions after it as one glass capsule (the alarms': search |
  filter, springing on press as a round button does), and a tap on it
  opens a Liquid Glass search field over the title with a round X: the
  field grows out of the capsule (its size and place, the capsule's icons
  fading inside it) to the bar's width as the bar under it fades and
  steps back, the X popping in past its size, the field's text and icons
  inking in once it's grown; closed, the text goes first, then the field
  shrinks back into the capsule. It opens as the finger touches the
  button (not on the lift), and the field takes focus only once it's out:
  the first focus wakes iOS's text input, a third of a second's stall that
  would freeze the grow. A search leads its capsule (`order: -2`). A
  page's search is one too in the app: its sidebar's `tb-search-box`
  with `titleSearch="Search Devices"` (its name there) takes itself out
  of the Filters page and into the title bar, beside the filters' button
  — the box's own doing, as the timeframe picker's calendar, so a
  dashboard sets the one attribute and writes no title action of its
  own (every dashboard's page search has it: QC Lab's devices, Aria's
  scales, Asphalt's tanks, Marine's vessels — not its map —, Fuel's
  stations, codes and activity, the gateways, Home's entities; one box
  over two lists, the fuel codes' Users and Vehicles, binds the name and
  the field's hint follows). A search inside a pushed page (a gateway's
  Logs) stays where it is: that page's bar is a back button and a title,
  no actions. The field's text is one term,
  as the box sends its text, no chips; each box is its own search to the
  app (`search-<n>`), so another page closes the field, and the page
  come back to starts unsearched. In a phone's browser and on a wider
  screen the box stays in the sidebar. The alarms' filter is the shared Filters
  page: the Alarms tab's list sits in its own `tb-sidebar-layout` (only
  its sheet shows, `.al-filters-host`, no height), a `tb-check-filter` of
  the severities in its sidebar — "Hide empty filters", the inset card,
  "n Selected" / "Clear Filters" as every dashboard's — never pills under
  the title bar. While a `tab` page is up the title bar's actions are
  only those inside it, in the state and for the commands alike (the
  rail's `shownActions`): every `tb-sidebar-layout`'s button is
  "filters", so a tap must run the one the bar shows, not the page's
  under the tab. A page pushed over a `tab` page slides in from the
  right as any (`tb-bottom-sheet`'s variants style only the host's own
  sheet, `:host(.x) > .bs-sheet`: the host is `display: contents`, and a
  plain descendant selector would reach a nested sheet's too). `sheet` is a card up from the screen's foot (the time range):
  the tab bar steps aside, the title bar stays. A title action that opens
  one says so (`card: true` on its `PhoneTitleAction`, carried in the
  state's `actions` — the timeframe picker's calendar): the app takes any
  other action's tap for a page on its way and starts its tab bar under
  the page's edge before the page says so; a card's tap taken that way
  left a piece of the bar over the card and flashed it back once the
  guess ran out. The app also drops that guess at once when a drawer or
  a card comes instead of a page.
- **The bell.** The app's own: its notifications, top right on every
  page once signed in — the dashboard's title bar (the rail's `alarms`
  button is drawn as it, never the page's alarms) and every native page
  (`TbAppBar`, `TbNotificationsBell`), but the notifications' own. It
  pushes `/notifications/page`, a route outside the main shell: the page
  slides in from the right over whatever it's opened from, the tab bar
  under it (`/notifications` stays the shell's, for a layout that makes it
  a tab). It needs its own `MaterialPage`: a plain builder route there gets
  go_router's no-transition page. A shell page opened from it closes it
  first (`ThingsboardAppRouter`), else it would open behind it. Its
  Unread / All control is in the tab bar's colours (`TbTabBarColors`: the
  lens's body, the selected tab's dark pill); mark all as read is a round
  icon button (a double check, Material's `done_all`).
- **App → page commands** (a `tbMobileRailCommand` window event,
  `{kind, id, text?}`): `entry` — an entry picked (an app, a page, a tab),
  run by the rail's `openEntry` (the unapplied edits' guard and the URL
  state as ever; an open `tab` page closes first); `action` — a title bar
  button of the pieces' run (`PHONE_TITLE_ACTIONS`); `search` — the
  search field's `text` as it's typed ("" when its X closes it), to the
  action's `search`; `back` — the app's back button or gesture: the top
  page or drawer closes (`MOBILE_PAGES.topWithin`). `onMobileRailCommand`
  lets only known kinds through: a new kind is added there too.

So a new rail entry, page or title-bar button needs no change in the
app (but its icon: the app knows the Material Symbols names it maps,
`tbRailIcon`, and shows a generic one for the rest — a new icon is added
there); a field the app should read is a field added to
`MobileRailState` and the app's `TbDashboardRail`, never a second
channel. Nothing the page puts over itself may need the room above the
web view: what would cover the title bar is a pushed page instead (the
filters'), whose title and back button the app draws.

Glass on the web is frosted, not refracted: WebKit's `backdrop-filter`
has no displacement (an SVG filter there works only in Chrome), so the
title bar, the round buttons and the picker are blur, tint, an inset rim
and a shadow (`_glass.scss`) — never an SVG `url()` backdrop filter.
iOS's WebKit cuts a fixed box at any ancestor that both clips and stacks
(`overflow` with a `z-index`): don't give a box around a drawer, a
pushed page or the picker both.

## A note is its own page (UniFi's)

On a phone, a free-text note isn't a text box in the card. It's a row (its label, the note cut to one line, muted, and a chevron)
that pushes a page titled after it (`tb-bottom-sheet from="right" [page]="true"`) holding one filled text box. The box is bound
to the same form control, so the edit stays in the card's form: back keeps it, and the card's ✓ saves it as any other edit.
Wider screens keep the textarea. First one: the device Settings card's Note (`device-settings-card`, `phone` via `isPhoneLayout`).

## Info icons: one size

Every info icon (`tb-info-icon`, a label's `tb-label-info`, a chart's) takes its glyph from `form.tb-info-glyph`: 15px, 18px on a
phone. Don't size an info icon's `mat-icon` anywhere else.
