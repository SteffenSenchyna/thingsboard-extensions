---
paths:
  - "integrations/**"
  - "scripts/**"
  - "src/app/**/*-reports/**"
  - "src/app/**/*.models.ts"
---

# ThingsBoard backend: event-based logic and stored reads

How backend logic (rule chains, calculated fields, alarm rules) is built, and how a report reads data. Read this before any change on ThingsBoard itself, whatever file is open.

## Backend logic is event-based wherever it can be

(the user's rule, 29
November 2026): a value that follows from data or a change — a reading, an
attribute, a relation, an entity made, renamed or deleted, an alarm — is
worked out when that event happens and written only when it changes. Its
tools:
- a calculated field: Script, Related entities aggregation, Propagation,
  ENTITY_AGGREGATION;
- a rule chain on the event: Root's Entity Created / Updated / Deleted,
  Relation Added / Deleted, Alarm Created / Cleared, a profile chain's
  telemetry.

Never a generator sweeping every device on a timer to find what changed. A
timer is only for what time itself causes, which no event marks: a silence
or a delay running out (a station offline, events stalled, a critical alarm
active N days, a day or a period closing). Even there the events keep the
state, and the timer only checks the clock against it. Roll-ups up the
hierarchy (site, market, product line, tenant) are relation aggregations,
never sweeps.

A device's events go to its profile's rule chain, not to Root. Its lifecycle
events (Entity Created / Updated / Deleted) and its alarms all start there.
So a chain that follows devices takes them from three places:
- **Root:** the devices whose profile chain is Root, or passes their events on to it.
- **"Device Changes":** the profile chains that skip Root (ChirpStack, Belt scale, RMX Truck, Modicon, Water
  Metering) hand their devices' lifecycle events here. It passes them to Device Naming and Application
  Sites. A new follower goes there too.
- **Alarm Routing:** the alarms of Root's profiles, and of the LoRaWAN sensors (Chirpstack Device Rule Chain → LoRaWAN
  Device), Water Metering Main and Modicon. Belt scale, FuelPump, FuelPLC, DynaGATE, TE Connectivity and RMX Truck don't
  pass theirs on. An alarm made through the REST API (`POST /api/alarm`) never reaches a chain as Alarm Created: test a
  follower with a real alarm (a calculated field's).

Saving a calculated field reaches Root as Entity Created / Updated /
Deleted, with the field as the originator. A field's own saves reach its
entity's chain as Attributes Updated only with its output's
`sendAttributesUpdatedNotification` on (RequestCodeTransfer's).

A step that an event and the clock check could both take is decided in one message. That message runs in the
SequentialByOriginator queue (one at a time an entity), from the state read there, and records the step before
anything goes out (a claim). What it sends (an RPC) goes out afterwards, back in Main, where a slow answer can't
trip that queue's 2 s retry. A failure takes the claim back. Fuel Code Transfer's command is the example.

A new field's history comes from ThingsBoard PE's
reprocessing (see "A report reads what's stored"), never a script. A new
chain or field follows this, and an existing sweep is turned into events
when it's next touched.

## A report reads what's stored, never ThingsBoard's aggregation over many buckets

ThingsBoard's AVG / SUM runs a database query a bucket and a key,
so a report's reads at once (every device, by the hour over a month, this
window and the one before) pile up on the server and fail at its 30 s
timeout (29 November 2026: Asphalt's 1M took 83 s, 21 of its 24 reads
failing; Fuel's 13 s). Read stored points (a chain's or a calculated
field's totals or averages) as stored, one query a key, and bucket them in
the page; raw readings in bulk are no way round it (six tanks' months at
once timed out too, ~9 MB, uncompressed). A report whose readings have
no stored totals gets them first — calculated fields, their history
rebuilt by ThingsBoard PE's reprocessing (`GET /api/calculatedField/
{id}/reprocess?startTs&endTs`, its job at `…/reprocess/job`, the field's
Reprocess dialog), never a script of our own (Asphalt's tonnage averages,
29 November 2026).

## Where each backend piece is described

The rule chains, calculated fields and alarm rules the dashboards rely on are
described with the feature they serve. Read that file before changing one.

| Backend piece | What it keeps | File |
|---|---|---|
| "Device Site Attributes" chain, "Propagate …" calculated fields | a device's stored `site` / `market` / `productLine`, the places' own codes | `domains/organization.md` › Where a device is |
| "Device Naming" chain, "Device Changes" chain | `nameSite` / `nameAsset` / `nameLine` / `nameType`, placing a device by its name; the lifecycle hand-off for profile chains that skip Root | `domains/organization.md` › Device names; this file › Backend logic |
| "Hierarchy device counts", "Created device counts", "Mark created devices" calculated fields | `devices` / `devicesOnline`, `lineDevices`, `hasCreator`, a vehicle's place | `domains/organization.md` › Device counts, Mobile devices |
| "Application Sites" chain | Application → Site `Contains`, a site's `applications` | `domains/organization.md` › A site's applications |
| "Profile Renames" chain | `profileNames` on the tenant; a renamed profile in every Application's `deviceProfiles` / `assetProfiles` and the tenant's `mobileProfiles` | `domains/organization.md` › A site's applications |
| "Organization Lifecycle" chain, Device Site Attributes' "Place owner" | market and site customers made and renamed; a site's devices and assets owned by its customer | `domains/access.md` › The customer hierarchy |
| "Alarm Routing" chain | alarms posted to a site's Google Chat | `domains/alarms.md` › Alarms |
| "Alarm On-call" chain (fed Alarm Created by Alarm Routing) | a new unassigned alarm assigned to the user whose shift covers its day at its site (`alarmOnCall`: a list of {id, userId, start, end}; an older weekly map still read), REST assign with the `tbApi` secret | `domains/alarms.md` › The Alarms page's Schedule |
| "Alarms Per Day" chain | `alarmsPerDay` on sites, markets, lines, regions, the tenant | `domains/alarms.md` › Alarms per day |
| "Critical Alarm Email" chain | the site watchdog's emails, `criticalAlarmEmailed` | `domains/alarms.md` › Long-standing critical alarms |
| Threshold ALARM calculated fields (QC Lab probes, ambience sensors, AsphaltTank "Level" / "Temperature") | alarms from a `{ enable, condition, thresholdMin, thresholdMax }` attribute | `domains/alarms.md` › A numeric threshold alarm |
| "Feedback" chain | feedback items as time series of the "Feedback" asset | `domains/feedback.md` |
| "Push fuel codes to sites" / "to PLC" calculated fields, "Fuel PIN Reset" chain | the code lists down to the PLCs, `code_pin_reset` events | `domains/fuel.md` › Fuel codes |
| "Fuel Daily Totals" chain | `fuelQtr*` / `fuelDay*` on each pump | `domains/fuel.md` › Fuel totals |
| ParseTransaction calculated field, "FuelPump Transactions" chain, "Fuel Event Release" chain | a pump's events logged and acked once, a stalled frame released | `domains/fuel.md` › Fuel pump events |
| Fuel ALARM calculated fields (FuelPLC, FuelPump) | emergency stop, offline, codes not synced, PIN reset stuck, overload, buffer full, stalled, failed attempts | `domains/fuel.md` › Fuel alarms |
| `fuelUsed*` calculated fields and the fuel limit ALARM rules | use against `fuelLimit*` on codes, pumps, sites, markets | `domains/fuel.md` › Fuel limits |
| "Fuel Code Transfer" / RequestCodeTransfer | the claim-then-send pattern for an RPC | this file › Backend logic |
| "QC compliance" calculated fields, "QC out of range", "QC devices out of range" | `qcState_*`, `qcOut_*`, `qcHour_*`, `qcOutOfRange`, `qcDevicesOut` | `domains/qc-lab.md` |
| "Tonnage 10-min / 30-min / hourly / daily averages" calculated fields | `tonnageAvg10m` … `tonnageAvgDay` | `domains/asphalt.md` › Asphalt inventory |
| "Level and temperature 30-min / hourly / daily averages" calculated fields (AsphaltTank) | `tankLevelAvg30m` … `temperatureAvgDay` | `domains/asphalt.md` › Asphalt tank charts |
| The ESF connector (gateway Request connector) and its twin polls | `request_<call>` RPCs, the `esf.*` client attributes | `domains/esf.md` |

Gotchas written down with their feature:

- A rule-chain script's comments: no apostrophes near quoted words and nothing
  that reads like SQL — the instance's AWS firewall refuses the request (a bare
  nginx 403). `domains/alarms.md` › A user's own alarm notifications.
- Free text that reads like an injection travels base64; a script node takes
  at most 100 000 characters; a user record's additional info at most ~100 000.
  `domains/feedback.md`.
- An RPC reply must fit ThingsBoard's MQTT payload limit (262,144 bytes on
  ours) or the gateway's session closes. `domains/esf.md`.

For API and script syntax use the skills: `thingsboard-rest-api`,
`tb-calculated-field`, `tbel`, `tb-alarm-rules`.
