---
paths:
  - "src/app/components/shared/alarm-chat/**"
  - "src/app/components/shared/alarm-list/**"
  - "src/app/components/shared/alarm-panel/**"
  - "src/app/components/shared/alarm-subscriptions/**"
  - "src/app/components/shared/severity-boxes/**"
  - "src/app/components/shared/round-toggle/**"
  - "src/app/components/shared/dashboard/dashboard-alarms.ts"
  - "src/app/components/shared/organization/alarms-per-day.ts"
  - "src/app/components/shared/device-settings-card/**"
---

# Alarms and notifications

The alarm panel and lists, alarms per day, a user's own notifications (Google Chat, email), the critical-alarm watchdog email, numeric threshold alarms.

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
cleared alarms — a cleared one its "Alarm Cleared" card, and to Alarm
Chat's subscribers too) posts alarms there:
- a Site's own;
- a device's (or anything's) at the site its `site` attribute names;
- anything without a `site` (a vehicle or user code, a market): each parent
  Site with a webhook, and for a parent Market — or a market's own alarm —
  each of that market's Fuel sites (`applications` holding "Fuel") with a
  webhook, each site once.
A card — a site's or a user's (Alarm Chat) — is subtitled with the
originator's display name: its label, else its name.
A masked field (`tb-secret-box`) is a text field masked by CSS — its text
transparent under a drawn dot a character (a `1ch` pattern: never the
browser's `-webkit-text-security`, large on an iPhone) — never a
password field, and marked for password managers to ignore
(`data-1p-ignore`, …) — a webhook isn't a sign-in.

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

## A user's own alarm notifications (Google Chat, email)

A user keeps, on
their own profile (its additional info — the one record every user may
edit, with `PROFILE` on the access groups' generic role), `googleChatUrl`
(their space's webhook: Settings › Account, masked) and `alarmChat` —
`{ <device id>: { <alarm type>: { severities, chat, email } } }`: the
severities that tell them — any of them; none named: every severity — and
where (older entries still
read: a severity alone means Google Chat from it up; `severity`, from it up) (`components/shared/alarm-chat/`: the keys, the parsers,
`ownProfileOf(ctx)` — the user's record, one copy a widget, its saves one
at a time through `SerialQueue`; a user's record is saved with
`saveUserRecord`, never ThingsBoard's `userService.saveUser`). A device's
Alarms tab is `tb-alarm-list [ctx] [deviceId] [notices]`: a picker on top
("Alarms | Notifications", the timeframe picker's look) switches between
the alarms and `tb-alarm-subscriptions` — the device's alarms (its server
attribute `alarmRules`), each with two round toggles (the bell: Google
Chat; the envelope: email) and, once told somewhere, the alarm's own
severities as boxes folding open under it (`tb-fold` around
`tb-severity-boxes mode="many"`: all lit to start — every severity, saved
as none named — each on or off by itself; the lit ones tell them, the last
put out turns both toggles off; the Account table lights all for none
named too) —
a form as the panels' others: the picks are a draft until "Apply changes"
(`tb-form-actions`, shown while something changed; Cancel puts them back).
A device that manages others (a fuel station's PLC, its pumps' alarms
propagated to it) passes them, `tb-alarm-list [memberIds] memberLabel`:
their alarms follow its own, each type once, "Pumps" muted after it — a
pick saved for each member, shown as their picks together.
The bell on with no webhook on the user's profile folds a warning
`tb-callout` open above the list, its link opening Settings › Account
(`openAccountSettings(ctx)`, `dashboard-url-state.ts`: the place written
into the URL, which the dashboard — Home, for a nested app — follows).
Everything a user has set shows in one table on Settings › Account
(`tb-alarm-notifications`: device, alarm, where and severities — the
form's own toggles and boxes, only shown); a row opens that device's form in the side panel
(`tb-alarm-notification-panel [ctx] [notices]`, in the dashboard root of a
dashboard with an Account page; `notificationPanelOf(ctx).show(…)`). The
round toggle is `tb-round-toggle` (`[readonly]`: a table's mark), named
with `tbTip`. Severities everywhere are
`tb-severity-bar` (the 1–4 segment bar) and `tb-severity-boxes` (the row of
boxes — an alarm list's filter: one; a notification's severities: any
number; `[readonly]` in a table's cell: the picked ones, only shown — on a
phone compact, the four fitting a panel's row). The **"Alarm
Chat" rule chain** does the rest: it publishes each profile's alarm rules
on its devices (`alarmRules` — a user can't read a profile's rules) as
they change — an alarm rule (an ALARM calculated field: its save reaches
Root as Entity Created / Updated / Deleted) or a device profile saved
republishes that profile's devices, a device created or updated its
profile's, a rule on one device every profile, gathered 30 s; a user saved (Root's Entity Updated), it copies their
changed `alarmChat` onto the devices (`alarmChat_<user id>`); an alarm of a
device (from the Alarm Routing chain's switch), it tells each user who
asked for that type at that severity — a card to their
Google Chat, an email to their account's address, or both — while they can
still read the device (asked as them). Never read alarm rules or other
users for this in a dashboard; a new device panel passes its device to
`tb-alarm-list`. (A rule-chain script's comments: no apostrophes near
quoted words, and nothing that reads like SQL — "(1 to 30; unset or not a
number: 3)" was refused — the instance's AWS firewall reads such text as an
injection and refuses the request that carries it, a bare nginx 403.)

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
