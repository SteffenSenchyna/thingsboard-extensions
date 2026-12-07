---
paths:
  - "src/app/components/shared/organization/**"
  - "src/app/components/shared/applications/**"
  - "src/app/components/shared/profile-icons/**"
  - "src/app/home/**"
---

# Organization, places, profiles and Home

Home's scope, device counts, profiles and their icons, where a device is, device names, mobile devices, a site's applications, the Organization and application stores, the help drawings.

## Home's page follows the viewer's scope

(`scopeOf`, from the sites,
markets and product lines they can see): a plant, a market, a product line
or everything. A scope gets its own card first (its title "Plant · …",
"Market · GVA", what it holds), then Devices, Active alarms, By app; the
ranked cards break down a level under it (`SCOPE_DIMENSIONS` — a plant's by
device type, a market's by site and product line, …), the devices from
their stored `site` / `market` / `productLine`; beside them a scope's Top
alarms (its five most frequent active alarm types). Home is in the Fuel
Reports page's look: "By app" a split (`SummaryCard.composition` and its
lines, as Fuel's fuel types — no doughnut); "Devices by …" and "Top
alarms" ranked lines (each its share, its bar — a device count's bar in
online / offline parts, `SummaryRow.shareParts`, named in the line's bubble over its bar — `tbTipAnchor`), never a bar chart of
their own; the alarms a figures strip at the page's top (`tb-stat-grid
[headline]`: the last 30 days against the 30 before — its chip red when
more, green when fewer, `change.tone` — its trend; today, per day,
busiest day, days with alarms) and, after the cards, "Alarms by
day and hour" — the Fuel Reports page's
dispenses' map (`tb-hour-heatmap`): the last 30 days' alarms, every status,
by their start's weekday and hour (a tenant administrator's from
`/api/v2/alarms`, the 30 days cut into six slices read side by side, each
in pages — `ALARM_SLICES`: the server takes ~3–4 ms an alarm it returns,
so one read of a month's took seconds; anyone else's device by device —
the alarm query the server refuses them), read again every 10 minutes.

## Device counts by the hierarchy

Never walk the relations to count —
read what the calculated fields store (`components/shared/organization/
hierarchy-counts.ts`, `loadHierarchyCounts`): `devices` / `devicesOnline` on
sites, markets and trucks, a product line's own as `lineDevices` /
`lineDevicesOnline` (ThingsBoard never re-runs a calculated field for its own
output, so a line can't sum its sub lines'), kept by "Hierarchy device
counts" (asset profiles), "Created device counts" and "Mark created devices"
(`hasCreator`: a gateway-created device counts once, through its gateway) on
the gateway profiles.

## Profiles

(Home's Entities menu: Device profiles, Asset profiles —
`home/components/profile-manager/`, one component, `[kind]`; tenant
administrators'), as ThingsBoard's own Profiles pages: no sidebar — a
table of every profile, titled as the rail names its page with its icon,
its search in its corner (`tb-data-table [compactHeader]`, as every table
without a filters column; `PROFILE_PAGE`) (`/api/deviceProfiles`, read in full — a
tenant has few: name with its icon, description, its Devices / Assets — a
count a profile, `/api/entitiesQuery/count` by its name, opening its panel
on that tab — created; every column sorting, the sort kept in the user's
settings, `SavedTableSort`), "Create new | Manage" (Delete (n)); a row opens its
`tb-entity-detail-panel`: the Details form (`tb-profile-form`: name, icon,
a device profile's "Mobile" (its devices are vehicles — the tenant's
`mobileProfiles`, saved with it, under its new name when renamed),
description, default rule chain, queue, default dashboard, image — one of
the gallery's) with its Manage card (Set as default, Delete — the default
named in the panel's subtitle, no column), then its Devices / Assets tab (a
`tb-detail-table` of the first 1 000 by name, grouped by their stored
`site`, named by its label and code — a note says when it's cut short; a row opens that device's /
asset's Details panel, `tb-entity-panel`, the Devices and Assets pages'
own — the next stop on the page's own `PanelTrail`, its `tb-panel-trail`
beside its panels). A save keeps
everything else the profile holds — a device profile's transport, alarm
rules and provisioning stay ThingsBoard's own page's to edit. ThingsBoard
refuses to delete the default profile or one in use: its reason is the
toast's.

## A device or an asset shows by its profile's icon

— everywhere: a detail
panel's header (`tb-entity-detail-panel [icon]`, `tb-icon-badge`), a
table's name column (`DataTableColumn.iconOf`), a card, a map marker, a
panel-trail stop (`PanelStop.icon` as a getter — icons come in later);
a panel for a new one, the profile it'll be made with. Beside a name in a
list — a table's rows, a card's rows — only while the rows' icons differ:
an app whose devices share one profile (QC Lab, Fuel, Marine, Asphalt)
shows none there (`tb-data-table` drops an `iconOf` column's icons by
itself; a card's rows leave theirs out); the gateway dashboard's tables
show none at all (no `iconOf`: a gateway's devices name their profile in
a column). Read it with
`profileIconsOf(ctx).of(kind, profileName)` (`components/shared/
profile-icons/profile-icons.ts`: one per widget — the nested apps share
Home's; a device's / asset's `type` names its profile; `ofId` by id) and
repaint on its `changes`; a profile without one shows its kind's
(`DEFAULT_PROFILE_ICON`: a device's "sensors", an asset's "category"). Never
an icon a dashboard picks for a kind of device or asset. The icon is the
profile's `icon` server attribute (`PROFILE_ICON_KEY`, a Material Symbols
Rounded name), set with the profile form's `tb-icon-picker` — a profile has
no additional info, and a save drops any key ThingsBoard doesn't know (in
its JSON or its profile data). A tenant administrator's are read in one
entity query a kind. ThingsBoard refuses a customer's user a profile's
attributes (and its list) whatever their role, so a tenant administrator's
dashboard mirrors every icon — `profileIcons` (`PROFILE_ICONS_MIRROR_KEY`:
each kind's profiles with an icon, id, name, icon) on every Application
asset, shared with each access group whose plants run the app — written
where it differs, as the dashboard starts and after a profile's icon is
saved or deleted (`syncMirror`); anyone else reads the icons there (none
there yet: the kind's default shows).

**What a sensor monitors stands in for its profile's icon** (the user's
pick, 7 December 2026 — QC Lab's temperature probes in freezers and
ovens; not its ambience sensors, which are the rooms'): the
device's `monitoredAsset` server attribute (`MONITORED_ASSET_KEY`, one of
`MONITORED_ASSETS` — Freezer, Fridge, Oven, Tank — or
`MONITORED_ASSET_NONE`; `profile-icons/monitored-asset.ts`), picked in its
Settings tab's identity card ("Asset type", `tb-device-settings-card
[identitySelects]` — the bulk editor's on a card of its own), shows its
kind's icon wherever the device's would (QC Lab's `rowIcon`: a row, its
panel's header); none set, the profile's. QC Lab's Device column always
shows its icons, alike or not (`DataTableColumn.iconAlways` — the user's
pick, 7 December 2026). The Temperature list's filters have an
"Asset types" `tb-check-filter`: every kind, then "None", counted under
the other filters. A new kind is a new `MONITORED_ASSETS` entry.
**A TS302-V2 with a temperature-and-humidity probe is an ambience
sensor by its hardware** (the user's pick, 7 December 2026: no ChirpStack
profile of its own, no asset type needed — ambience assets other than
rooms may come): its `sensorChn1Type` / `sensorChn2Type` time series says
"SHT4X" (channel 1 first; `humidityChannel`) → the Ambience list, its
readings and threshold that channel's (`humidityChnN`, `temperatureChnN`,
`temperatureChnNAlarmConfig`: `humidityProbeKeys`,
`DeviceRow.ambienceKeys`; its humidity alarm `humidityChnNAlarmConfig`, a
shared attribute sent down to the sensor (the TS302-V2 codec's own key) — the Threshold alarm card's "Channel N humidity",
`humidityCards`, which also add "Channel N humidity" to Calibration and Mutation
alarm: `humidityChnNCalibrationSettings`, `humidityChnNMutationAlarmConfig` — and `humidityChnNAlarm`, the TS302-V2
profile's "HumidityAlarmChannelN" field), keeping a probe's Settings, History and
downlinks (`isProbeType`). Its Asset type offers the ambience kinds
(`humidityProbe`: Room; `AMBIENCE_MONITORED_ASSET_OPTIONS`,
`assetSelectsFor`), a plain probe the others. ThingsBoard's client
attribute `sensorType` (a ChirpStack tag) says only "temperature" — never
read it for this.

## Where a device is

Never walk the relations to place a row — read the
device's server attributes `site` / `market` / `productLine` (codes; their
labels from `loadOrganizationNames`, `components/shared/organization/
site-locations.ts`, `LOCATION_KEYS`). The backend keeps them: the "Device
Site Attributes" rule chain (Root and every device profile's chain route
relation events to it) re-derives an entity's from its parents when a
relation is added or removed and stores each site's / market's / product
line's own code (`siteCode`, `marketCode`, `lineCode`) on create / rename;
the "Propagate …" calculated fields (Market, ProductLine, Site, RMX Truck,
the gateways' "Mark created devices" — every key, "" when the gateway has
none) carry a rename or a move down. A device a gateway created also
stores `gateway` (its creator's name — what it follows), kept by the same
chain with the location its gateway gives. A
filter's counts are the table's own rows under the other filters (in the
page, from rows already loaded) — not the stored totals. Always the
*server* attributes (`SERVER_ATTRIBUTE`): ChirpStack writes client
attributes of the same names ("site: R20"), which an entity query's
any-scope `ATTRIBUTE` key can return instead.

## Device names

A device is named `<product line>-<place>-<type>-<number>`
— the place a Site's code ("agg-3b30-scale-01") or a vehicle's number
("rmx-61080-gw-01", see "Mobile devices"); a LoRaWAN sensor is named by
its DevEUI and carries that name as its `deviceName` client attribute. The
**"Device Naming" rule chain** (on events: a device created or updated —
from Root, or from its profile's chain through the "Device Changes" chain —
or a sensor reporting another `deviceName` settles that device a minute
later; a Site created or renamed, a vehicle's, or the tenant's
`mobileProfiles` changed settles every device) reads the Sites and the
vehicles first, then each name (trimmed) and stores its parts as server attributes: `nameSite`
("3B30" — a Site's code, or a code that's neither), `nameAsset` ("61080" —
a vehicle's number; `nameSite` then ""), `nameLine` ("AGG") and `nameType`
(the type code's category — "gw" → "Gateway": one code covers several
profiles, so it never sets the profile). A device with no site yet, not
created by a gateway, whose `nameSite` is a Site is placed there (Site
—Contains→ device; the Device Site Attributes chain derives the rest); one
that has a site is never moved, a vehicle's gateway never placed by its
name (its site is the vehicle's) — Access › Health lists the devices at
another site than their name says (a name whose code is a Site's), or
named for a place that isn't one; a device a gateway created (`hasCreator`:
named by the gateway's config, placed where the gateway is) and a test
device (the "DEV" line, `TEST_NAME_LINES`) are left out of both.

## Mobile devices

A vehicle (an RMX truck, a tugboat) is a device of a
mobile profile — the tenant's server attribute `mobileProfiles` (`["RMX
Truck", "Tugboat"]`) — created by its own gateway and named by its number
in that gateway's config ("61080"); its gateway is named for it
(`<line>-<number>-gw-<nn>`). It goes where its gateway is: the gateway
sits at the site the vehicle is at (Site —Contains→ gateway), "Mark
created devices" carries that to the vehicle — a vehicle moves when its
gateway's site does. Its link is ThingsBoard's Created relation (stored as
the vehicle's `gateway`), which a replacement gateway doesn't remake — it
only updates `additionalInfo.lastConnectedGateway`. A device a gateway
created is never renamed from the dashboards (the gateway would make a
new one under the old name). The RMX Truck *assets* are the tickets' side,
not the place model. In a dashboard, read and change all this with
`components/shared/organization/device-places.ts` — the keys
(`NAME_KEYS`, `GATEWAY_KEY`, `DEVICE_PLACE_KEYS`), `devicePlaceOf`,
`loadMobileProfiles` / `saveMobileProfiles`, `readDeviceContext` and
`deviceNoteOf` (a device panel's), `placeDevice` (a device put at a site —
the Gateways dashboard's Site picker too: the relations only, never the
attributes), `relinkGateway`, `renamedFor`.

## A site's applications

Follow its devices: an app runs at a plant with
a device of one of its `deviceProfiles`. The **"Application Sites" rule
chain** (on events: a device created, updated, deleted or moved — Root's,
Device Site Attributes', the profile chains' through "Device Changes" — or
an Application edited, gathered 30 s) keeps the Application → Site `Contains`
relations (`ApplicationStore.sites` — what runs where) and each Site's
`applications` server attribute (its apps' names, sorted: `["Fuel", "QC
Lab"]`); no form sets them. An application's Sites tab lists where it runs
(view only), a row opening the site. An app lists its profiles by
name, so a rename is followed by the **"Profile Renames" rule chain** (Root's
Entity Created / Updated / Deleted of a device or asset profile; each
profile's last name kept in the tenant's `profileNames`, `"device:<id>"` →
name): a profile saved under another name is put in its place in every
Application's `deviceProfiles` / `assetProfiles` (the asset saved, so
Application Sites runs again) and the tenant's `mobileProfiles` — never a
profile id stored there instead, nor a rename handled in the page. A new plant is one form: name,
product line, market — its default groups and their sync follow.

## An Organization item's panel

Is its hub: its form, then Users and, a
site's, Devices (those stored at it) — each a `tb-detail-table`, grouped:
Users by role (a user's from the `AccessStore`, `userRoleOf` — without it,
one list), Devices by profile. No Groups tab: the groups are the access
model's own detail (Access › Users' Groups list shows them). Every row opens what it
is in place, on the page shown — the next stop on the dashboard's trail,
the item the stop before it: a user's panel; a device's, its Details panel
(`tb-organization-panels (deviceOpen)` → the dashboard root's
`tb-entity-panel [trail]`, the Devices page's own). Unbound, the device
rows open nothing.

## Shared Organization pieces

The Organization's product lines /
markets / sites (`OrganizationStore` + `tb-organization-settings` on the
Settings page + `tb-organization-panels` in the dashboard root —
`components/shared/organization/`; each table's Users column — the users
whose own scope is the item, `loadItemUsers`; a product line's or a
market's, everyone whose scope reaches it — scoped to it (a line: or to a
line above or under it), to one of its plants, or to a wider scope
holding any of its sites (a market, a product line, regional): a user
spanning several lines or markets counts under each (`usersWithin`, the
store's `usersOf` — its Users tab names each one's scope, but for the
item's own) — a count opening the item's
panel on its Users tab, as a group's Members — and Sites' Devices (the
stored `devices` count) the same, opening its tab. No settings table has a
Groups column (Organization's, Access › Roles, Access › Users: the groups
are the access model's own detail — a panel's Groups tab still lists
them); a product line may have a parent product
line — any depth, the parent `Contains` it (Manage's "Edit (n)" sets several
lines' parent), shown as `tb-data-table`'s tree (`treeParentKey`: a round dot a
level before a child's name — "·", "· ·" — no lines or collapsing), its scope covering its sub
lines' sites: `lineWithin`, `productLineOptions`; others follow its edits
with `org.follow(…)`)

## Shared application pieces

The applications (`ApplicationStore` +
`tb-application-settings` + `tb-application-panels` —
`components/shared/applications/`; a dashboard applying them to devices
passes `memberRelation`; one with an Organization passes `siteRelation` and
sets `apps.org`, giving the panel a Sites tab — where the app runs (an
Application → site relation each, the "Application Sites" chain's — see
"A site's applications"), a view-only
`tb-detail-table` grouped by market ("GVA (5)", + / −) whose site row
opens the site's panel, the trail's next stop; an application
names its device / asset profiles (where it runs; a market's fuel codes
apply at its sites) and its dashboards)

## Help with drawings

(the Organization, Applications and Access › Users (its Users and Groups lists) / Roles tables' "?" beside their title — a table's
`dt-title-actions` slot, the compact header's — `tb-organization-help
[kind]`, the store's `help`: how the table's items fit in the organization,
nothing else, written for whoever
administers it — what relates to what, no subtitle, no intro line, no backend terms (rule chains,
relations, attributes), no examples, never addressing the reader (no
"you" / "your"), the entities named as code — lower case, each
bullet's first mention of one — no caption: a
`tb-ext-dialog [fit]` in the dashboard root (at its top, as tall as its
content, as every info dialog — a dialog of panes or editors fills the dashboard), one `tb-collapsible-card` (no icon),
its text — the tables' 13px, every element sized in the component, as
ThingsBoard sizes paragraphs of its own — beside its drawing) draws in the
ThingsBoard docs' look —
`diagram.tb-docs-diagram` (`styles/_diagram.scss`) in the app's colours:
a group a chart palette slot (`.dg-c1` … `.dg-c5`, the brand blue first) or
`.dg-neutral` (a chip in a coloured group in its colour, `.dg-chip-hued`),
the entity the help describes a filled node out of any
group (`.dg-filled`) — drawn more than once (a product line and its sub
product line), its filled nodes share a group — a dotted
canvas on the field surface (`diagram.tb-docs-canvas`: every drawing's
ground, a CSS-laid one's too — the fuel code's Assignment tree), dashed tinted groups
with a pill-like name tag, cards with a tinted icon tile, chips outlined as
fields, connectors in their parent's colour; Inter,
`loadDocsDiagramFont`), inline SVG in their units (a 720-wide canvas).
