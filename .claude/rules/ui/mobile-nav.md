---
paths:
  - "src/app/components/shared/dashboard/mobile-app.ts"
  - "src/app/components/shared/nav-rail/**"
  - "src/app/components/shared/segmented-control/**"
  - "src/app/components/shared/page-views/**"
  - "src/app/components/shared/sidebar-layout/**"
  - "src/app/components/shared/styles/_rail.scss"
  - "src/app/aria-monitoring/**"
  - "src/app/asphalt-monitoring/**"
  - "src/app/fuel-management/**"
  - "src/app/gateway-management/**"
  - "src/app/home/**"
  - "src/app/marine-monitoring/**"
  - "src/app/qc-lab-monitoring/**"
  - "src/app/sensors/**"
  - "src/app/water-metering/**"
---

# Mobile navigation in the IoTA app

The one structure every app dashboard follows in the IoTA app
(thingsboard-mobile). Steffen settled it on 2026-12-08 and asked that it
be the rule for all app dashboards. Where `phone-layout.md` still says an
app's pages are the tab bar's tabs, this file wins.

## The structure

Three levels, each in one fixed place. A dashboard never moves a level to
another place and never adds a fourth.

1. **The bottom bar is the app's, and never changes.** Apps, Alarms,
   Devices, More, in Liquid Glass. Opening an app dashboard does not swap
   its tabs for the dashboard's pages. Apps again, inside an app, goes
   back to the apps' grid.
2. **An app's pages are pills under the title bar.** The rail's pages
   (the open app's `children`) show as glass pills in a row under the app
   picker, the page shown in the brand accent. The app's own Alarms entry
   is left out of the pills: the bar's Alarms is the way there. An app
   with one page shows no pills.
3. **A page's views are a list on its own pill.** A page with more than
   one view (QC Lab's Devices: Temperature, Ambience; a list's Table /
   Map) keeps the page's name on its pill, with a chevron after it. A tap
   opens a glass list of the views under the pill, the one shown ticked.
   There is no second row of pills and no separate pill for the view.

## What a dashboard does

- **Pages:** give the rail the app's pages, as on any screen. Nothing
  else: the app draws the pills.
- **Views:** use `tb-page-views` (`components/shared/page-views`), the
  one reusable piece for a page's views. Put it in twice with the same
  options: `place="sidebar"` atop the sidebar and `place="page"` atop the
  page's column. Each shows only where it belongs: the sidebar's on a
  wider screen, the page's on a phone, where in the app it hands its
  options to the app's pill and draws nothing. Bind `null` on a page with
  no views. Never place a `tb-segmented-control [pinned]` by hand, and
  write no `phone` condition or class for it.
- **No navigation of its own on a phone in the app:** no tab strip, no
  second segmented control for the same choice, no pills under the title
  bar, no drawer of pages. Filters stay on the Filters page, search in
  the title bar (`phone-layout.md`).

## How the pills behave (the app's side, for reference)

- **The chevron says "this pill has a list", and only that.** A page with
  views carries it always, shown or not; a page with none never does. It
  does not appear or disappear as pages are picked.
- **A tap brings up the list, a pick goes there.** A tap on a pill with
  a chevron opens its list and changes nothing else, whether its page
  shows or not. Picking a view shows that page on that view, and its pill
  becomes the selected one. A tap beside the list closes it and the page
  stays where it was. Never a tap to pick the page and a second for the
  list. (The app remembers each page's views, so the list can open before
  the page does.)
- **The list's glass is the bottom bar's glass**, drawn by the page under
  the pill so it bends the page behind it; the chevron turns up while it
  is open. A tap beside it or a pick closes it.

## Adding a page or a view

A new page is a new rail entry, and gets its pill. A new way to look at a
page's list is a new option in the page's pinned segmented control, and
gets a line in the pill's list. If something fits neither (a page inside
a page), it is a pushed page with a back button (`phone-layout.md`), not
a new kind of navigation.
