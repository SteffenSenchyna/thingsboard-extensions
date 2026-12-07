---
paths:
  - "src/app/components/shared/alarm-list/**"
  - "src/app/components/shared/alarm-panel/**"
  - "src/app/components/shared/severity-boxes/**"
  - "src/app/components/shared/dashboard/dashboard-alarms.ts"
  - "src/app/components/shared/organization/alarms-per-day.ts"
  - "src/app/components/shared/device-settings-card/**"
---

# Alarms and notifications

The alarm panel and lists, alarms per day, the critical-alarm watchdog email, numeric threshold alarms.

## Alarms

The alarms side panel is `tb-alarm-panel` (in the dashboard
root, `[ctx]="ctx"`: under each device's name, its stored `site` by its
label and code, "Richmond Lab (4R20)" (`siteLocationLabel`; the Site
assets read once, `loadNamedAssets`) — read by the panel, once per
originator; a dashboard sets no sub-label of its own);
a row's alarm / error count is `tb-count-mark`; a details panel's Alarms
tab (its button group's bell) is `alarmsTab(alarms)` (`dashboard-alarms.ts`
— its badge the active alarms it lists), never written by hand. A site's Google Chat
space is its `googleChatUrl` server attribute — set in Organization › Sites'
panel (the masked "Google Chat webhook" card, read only as the panel opens,
never with the list). The Alarm Routing chain (from Root: created and
cleared alarms — a cleared one its "Alarm Cleared" card) posts alarms there:
- a Site's own;
- a device's (or anything's) at the site its `site` attribute names;
- anything without a `site` (a vehicle or user code, a market): each parent
  Site with a webhook, and for a parent Market — or a market's own alarm —
  each of that market's Fuel sites (`applications` holding "Fuel") with a
  webhook, each site once.
A card is subtitled with the originator's display name: its label, else
its name.
A masked field (`tb-secret-box`) is a text field masked by CSS — its text
transparent under a drawn dot a character (a `1ch` pattern: never the
browser's `-webkit-text-security`, large on an iPhone) — never a
password field, and marked for password managers to ignore
(`data-1p-ignore`, …) — a webhook isn't a sign-in.

Home's panel (`[pageLink]`) has no sub-label: its title is "Alarms ›" (`tb-entity-detail-panel [nameLink]`, a muted chevron,
brand on hover) — a link to Home's Alarms page (`tb-alarm-manager`, `home/components/alarm-manager/`; the `alarms` page, in the
URL): every active alarm the user can see (Home's own list, live) in a full-page `tb-data-table` with the filters column every
dashboard page has (the search; when they started, `tb-timeframe-picker` — All, 1D … 1M, a calendar range; the severities'
dotted boxes, `tb-severity-boxes`; Statuses, Assignees, Types, Sites, each counted; "Clear filters"), its Severity column the
dotted bar (`tb-severity-bar`) — the user's pick, 7 December 2026 — the worst first,
every column sorting, a row opening the details. The rail's Alarms badge is always every active alarm the user can see, in an
app too, and the rail's Alarms opens that page (never Home's panel, which stays only for the details dialog it holds) (the user's
picks, 7 December 2026). The sites come from `AlarmSites`
(`alarm-panel/alarm-sites.ts`), the panel's and the page's.

## An alarm's actions and details

A row of `tb-alarm-list` carries ThingsBoard's alarm table's actions at its end: the assignee (their initials on the brand tint;
nobody: `person_add`, "Assign to me"), Acknowledge (a ring, a filled success-green check once acknowledged), then the "more"
button and its menu (`tb-action-menu`, the shared row menu: Acknowledge, Assign to me / Unassign, Open details, a rule, Clear in
red) — the user's pick, 6 December 2026: three buttons, nothing appearing on hover. The line under a row's type shows how long the alarm's been active (`formatDuration`, redrawn each minute; its start in the bubble), never its date; only a row whose text is cut as drawn (its title or a value one line, its message two, "…"; measured, again as the list resizes)
opens out — a small brand "More ⌄" / "Less ⌃" under its text, or a click on the row; a row with nothing cut has no link and takes
no click (the user's pick, 6 December 2026: no underline or hover sign on rows that do nothing; no "Started …" line, the duration's
bubble says it). The details open from the menu.
The details are `tb-alarm-details-dialog` (`components/shared/alarm-details/`): one in each dashboard root, inside
`tb-alarm-panel` (`[notices]="toasts"` on the panel), found from any list in the root (`findAlarmDetails(el)`) — never a dialog
of a dashboard's own, never ThingsBoard's (it ignores the theme). It's `tb-ext-dialog [narrow] [fit]`: the type over the device
(no severity pill in the header — the user's pick, 7 December 2026); it opens once its reads are all in (facts, assignees,
comments, permissions — one `forkJoin`), or after 400 ms on a wireframe of its exact rows, its buttons only once loaded — nothing
pops in (the user's pick, 7 December 2026); a `tb-detail-card` of facts with the assignee a `tb-select` (ThingsBoard's assignable users,
`/api/users/assign/{id}`); the activity a timeline (`tb-timeline`, the shared one — the user's pick, 6 December 2026, to fit the dashboards: each icon on `tb-icon-badge`'s "sm" tile tinted in its tone as the pills are, a thin neutral line between, the text an event row's — what happened over "time | who"; ThingsBoard's notes in a few words, "Assigned to Jane Doe", "Severity Minor → Major"; newest first, the user's pick, so a posted comment lands under the box — still active, a pending "Active for …" step, ThingsBoard's notes and the comments, then "Raised as <severity>", the severity it started at: the first severity change's old one) with the comment box on top; Acknowledge and Clear at the foot. Clear always
goes back through the dashboard's own `clearAlarm` (the list's `(clear)`); acknowledging, assigning and comments are sent from
the shared pieces (`alarm-actions.ts`), quietly, a failure a toast with ThingsBoard's reason. Who may only look — no `WRITE` on
`ALARM` in their generic permissions (`alarmWriteAllowed`: the Viewer role's `ALARM: READ`) — gets the marks and the details
alone, no buttons. An alarm's `acknowledged`, `assigneeId` and `assigneeName` come with the dashboards' alarms
(`toDashboardAlarm`); a change made here shows at once, until the live subscription says the same.

## Alarms per day

Never read a year of alarms (or ThingsBoard's API
usage) to count them — read what the backend keeps, the server attribute
`alarmsPerDay` (`{"2026-11-10": 12, …}`: a year, each day in Mountain
time, a day without alarms left out) on every site, market, product line
(its sub lines' included), region (the markets it Contains) and the tenant
(every device's) — `components/shared/organization/alarms-per-day.ts`
(`viewerAlarmsPerDaySource`: a tenant administrator's the tenant's, a
user's their scope's; `loadAlarmsPerDay`). The **"Alarms Per Day" rule
chain** keeps it: an alarm created (Alarm Routing, where every chain sends
its alarms, hands it on; gathered 5 minutes) counts today's and yesterday's
device alarms again by the devices' stored location and merges them in.

## Long-standing critical alarms by email (a site's "Alarm watchdog")

- **The site's settings:** two server attributes on the site.
  - `criticalAlarmEmail`: true is on; false or unset sends nothing.
  - `criticalAlarmEmailDays`: how many days a critical alarm stays active before the first email, and the time
    between reminders. It runs 1 to 30, and unset or not a number means 3 (`WATCHDOG_DAYS`).
- **Where they're set:** the "Notifications" card of Organization › Sites' panel (`tb-asset-form`, a titled
  `tb-collapsible-card`), first in the card, above the Google Chat webhook. "Alarm watchdog" is a
  `tb-ext-checkbox` (a value of the form, see "True / false in a form") heading a `tb-setting-object`, its bubble
  "Alerts managers of stale critical alarms", and its "Threshold" (`tb-number-box`, its unit "days" in the box —
  "day" at 1) folds open under it while it's ticked. Both are read with the webhook as the panel opens, wait for
  that read, and are saved with the form's Apply, written only when changed (`saveSiteWatchdog`). A new site sets
  them too.
- **The "Critical Alarm Email" rule chain** runs on its own generator, every 15 minutes:
  - it reads the Sites switched on, with their days;
  - then the CRITICAL alarms still active on the devices whose stored `site` is one of their codes (never their
    relations);
  - it emails an alarm whose start (`startTs`) is more than the site's days ago, and again every further so many
    days while it stays active and critical.
- **Who gets it:** the site's managers only, the members of the access groups with the Manager role (`level`
  "manager") whose plant scope (`additionalInfo.access.scope.siteIds`) holds the site. That's its default
  "<plant> · Managers" group, and a hand-made plant group of that role too. Never a regional, market or
  product-line group's members. Scopes are read from the group's own definition (an unsynced group has no scope
  attributes).
- **One email an alarm per address:** each group's members are read apart and gathered by a Deduplication node
  (strategy ALL, 15 s — a chain can't loop), so every address gets one email an alarm (letter case aside). The
  window stays far shorter than the sweep, or the next sweep reads the alarms before the last one recorded its
  sends and emails again.
- **The email** is the Airflow reports' frame (`dags/common/report_email.py`: the bordered card, ASCII only,
  inline styles), one a recipient, from the tenant's mail server:
  - its icon (a bell with a clock badge, red, an inline `cid:` image — the to-email node's `images` metadata);
  - the heading "Critical alarm active for N days";
  - an alarm card (a border, no fill): the alarm with a red Critical pill, its device · site, then a timeline —
    Started; on a reminder, "Previous email" (the record's last send, passed as `p`); "Active for …", this email;
    "Next reminder", the site's days on (`r`);
  - then "Open the dashboard": Home opened on the device's app, when one application alone lists its profile and
    Home holds that app (the chain's one read of the Site and Application assets maps profiles to applications;
    the due alarm carries it as `ap`; Home's URL state `{ app }` as `writeDashboardUrlState` writes it, built
    in the chain's script from `HOME_APP_APPLICATIONS`' pairs). Otherwise it opens Home itself.
- **The record of sends** is kept on the device: its server attribute `criticalAlarmEmailed`
  (`{ <alarm id>: <last emailed> }`, its alarms no longer active and critical dropped as it's rewritten).
  - A new alarm emails again.
  - An alarm with no site-level manager is not recorded, so a manager added later gets it at the next sweep.
- A new rule for these emails goes into the chain, never into a dashboard.

## A numeric threshold alarm

(a reading against limits — a probe's
channel, an ambience sensor's temperature or humidity, a tank's level or
temperature; a new one the same, the user's pick, 20 November 2026) is
one JSON attribute a measurement, the Milesight TS302's shape —
`{ enable, condition, thresholdMin, thresholdMax }` — its card QC Lab's
"Threshold alarm" (`tb-device-settings-card [objectCards]`, "Triggers an
alarm when the reading crosses the configured min/max thresholds."), each
measurement `thresholdAlarmObject(key, label, range, scope)`
(`device-settings-card/threshold-alarm.ts`): its switch heading it, then
Condition, Below | Above | Between | Outside (Above to start), then the
limits it reads — Min threshold for Below / Between / Outside, Max for
Above / Between / Outside (`DeviceSettingControl.showWhen`: the other
hides, keeping its value), sliders in the range given (`defaultValue`:
where a limit starts). Never flat threshold attributes or a card of a
dashboard's own. Below raises under the min, Above over the max, Outside
either, Between from the min to the max (inclusive) — `thresholdBreached`,
and the alarm rule reading it the same (an ALARM calculated field on the
profile, a TBEL condition over the attribute and the reading — the
AsphaltTank "Level" / "Temperature" rules' script — clearing when it no
longer holds); off, missing, or without the limit its condition needs: no
alarm. Its chart lines `thresholdAlarmLines`, a table's words
`thresholdAlarmText` ("Above 95%", "Off").
