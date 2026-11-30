---
paths:
  - "src/app/gateway-management/components/esf/**"
  - "src/app/gateway-management/components/esf-asset-data/**"
  - "src/app/gateway-management/components/esf-asset-editor/**"
  - "src/app/gateway-management/components/esf-cell/**"
  - "src/app/gateway-management/components/esf-cloud-panel/**"
  - "src/app/gateway-management/components/esf-instance-create/**"
  - "src/app/gateway-management/components/esf-interface/**"
  - "src/app/gateway-management/components/esf-user/**"
  - "src/app/gateway-management/models/esf*.ts"
  - "integrations/esf/**"
  - "scripts/esf-connector.mjs"
---

# ESF units — connector, twin and views

The ESF connector RPCs, the unit's twin, the gateway page's ESF menu and each ESF view. The settings form and the Wire graph have files of their own (`esf-settings-form.md`, `esf-wire-graph.md`).

## ESF units

(Eurotech ESF — Eclipse Kura): the ThingsBoard IoT Gateway
runs on the ESF unit (Docker, host networking), so the unit is the
gateway's own device. Its ESF connector (a Request connector,
`integrations/esf/request-connector.json` = `ESF_CONNECTOR_CONFIG`) points
at the unit's own REST API (`https://127.0.0.1`) and makes no device; the
dashboard's calls are connector RPCs to the gateway's device
(`request_<call>`, `esfRpc`: the gateway hands them to its first Request
connector, which makes the HTTP call the params give — the URL, method,
headers and timeouts from the connector's own `serverSideRpc` entry, the
body as `params.body`). The calls are one catalog, `ESF_CALLS`
(`models/esf.models.ts`, by the REST permission each needs — the connector
file is generated from it); `EsfClient` (`models/esf-api.models.ts`, with
a tolerant parser per API) sends them. 

**The unit's twin** (reported
state, as Kapua keeps a Kura unit's: `models/esf-twin.models.ts`): the
connector's `mapping` polls the unit locally into the gateway device's
client attributes, a value sent only when it changed (ON_CHANGE, again
daily) — through the gateway's reserved device name
`currentThingsBoardGateway` (its own device; the gateway also connects one
stray device of that name for the tenant): each component's settings
`esf.cfg.<pid>` (a minute; passwords as ESF gives them, "placeholder") and
definition `esf.def.<pid>` (an hour), `esf.components` (the pids — what's
there now), `esf.snapshots`, `esf.cloud.endpoints` / `.pubsub` (with each
connection's state), `esf.bundles`, `esf.props.framework` / `.kura`
(`ESF_TWIN_POLLS`; `node scripts/esf-connector.mjs` writes them into the
connector file; a list ESF gives in another order each read is sent every
poll — never map one that's large). `EsfClient.call` answers the reads the
twin covers from it (`ESF_TWIN_READS`, in ESF's own reply shapes — no view
knows), when the gateway's connector carries the polls
(`esfTwinEnabled`): at once, and while the gateway is offline; a value not
reported yet goes to the unit, and every read does for 5.5 minutes after a
change is sent (`ESF_TWIN_SETTLE_MS` — kept in this browser for the
gateway, local storage `tbEsfLiveUntil:<gateway id>`, so a reload or
another tab in that time still reads from the unit, never the twin's
older copy: a Wire graph applied, then the page reloaded, showed the old
graph). Live, always: network status (it
changes on every read), the position, the components with their
factories, the containers and images, the replies that are a bare list
(packages, users, keystores, permissions — the connector converts a list
item by item), the system packages, and every action. Desired state through shared
attributes (a rule chain's persistent RPC, for an offline unit) is the
next step, not built. 

The gateway page's menu is
Overview, then two groups by their logos (`SectionNavItem.logo`,
`models/brand-logos.ts`): ThingsBoard — the gateway's Connectors, Logs,
RPC, Statistics, Alarms, Settings — and ESF (always there), the unit's
views, each a section of the page (`esf-<view>` in the URL — an older
`esf` link opens Configuration), in the menu Status, then Device, then the
rest (`ESF_VIEWS` — the order the others are read ahead in too; Status the
default), shown by `tb-gm-esf [view]`
(`gateway-management/components/esf/`) — or, with no ESF connector, "Add
ESF connector" (only once the gateway's connectors are read,
`connectorsReadFor`: a placeholder card meanwhile, never that state's
blip on a reload) (the add-connector panel started from the template, the
connector form's `[preset]`). 

The views — Configuration, 

- Snapshots (`tb-gm-esf-snapshots`: the unit's
snapshots, newest first, "Take snapshot", a row's Rollback — confirmed;
from ESF 7.6.3 a rollback needs `kura.admin`, ESF's 403 says so), 

- Network
(the interfaces' status — read with the network configuration, an
interface it disables (IPv4 and IPv6 Disabled) "Disabled" as in ESF's
console — a row opens that interface's settings in the
dashboard's side panel, `tb-gm-esf-interface` (starting from that read), laid out as ESF's own
console's Network page: the panel's tabs by the interface's type — IPv4,
IPv6, then Wireless, 802.1x, DHCPv4 & NAT (Wi-Fi), Cellular, GPS, Antenna
(a modem) or DHCPv4 & NAT (any other but the loopback), Advanced,
Hardware (its status, read only) — each tab's fields in the console's
order with its labels, choices and rules: a field greyed out where it
doesn't apply, a tab that doesn't apply saying when it does, a change
carrying what the console's does (IPv4 Disabled → Using DHCP, not LAN →
Router Mode Off); the tabs `models/esf-interface-tabs.models.ts`, checked
against ESF 7.6.2's console and Kura's web UI source, the form
`esf-interface-form.models.ts` (`IfForm`: values as text, read from and
written to `net.interface.<id>.…` with the console's conversions — a
subnet mask for a prefix, a list one a line for its commas — only the
changed settings sent); the configuration read once for the gateway; then
the firewall — one card, IPv4 | IPv6 in its title row, the network
configuration left out, `[hidePids]`),

- Cloud connections (as ESF's Cloud Connections page: one table — each
connection, then its publishers and subscribers, each marked by its
type's icon (a cloud, an arrow up, an arrow down — the column's `iconOf`)
— Service PID, Type, Status (Disconnected in red, as ESF's), Factory (its
name — `esfFactoryName` — its PID in the cell's bubble, the user's pick;
the creation form's picker the name over the PID, `esfFactoryOptions`);
a row opens its settings in the dashboard's side panel,
`tb-gm-esf-cloud-panel` — a connection's a tab a stack component,
CloudService / DataService / MqttDataTransport / …, read ahead: the
stacks, then every component's settings, one at a time while the unit
is quiet (`EsfClient.idle$`), kept for the panel (`EsfCloudOpen.configs`
— a row opens on them at once, reading only what's missing), read again
after a refresh or a change; under the
component's own tab its Manage card, a connection's Connect / Disconnect
and its Delete, a publisher's / subscriber's Delete; "Create
new" a connection or a publisher / subscriber from the unit's factories,
its PID checked against the factory's pattern; Manage's "Delete (n)",
confirmed — `models/esf-cloud.models.ts`), 

- Software (its tabs across its top — the charts' picker look, each its
text's width —
Packages | Bundles | Containers | Images | System packages, one section
shown at a time, the system packages read when their tab first opens;
Packages its "Install a package" card over its table — Source URL | File
(`tb-button-group`): a URL ESF fetches (a path on the unit sent as a
`file:` one), or a `.dp` of this computer's (`tb-file-field`; its
manifest read in the browser — its name and version under the field, a
bundle or a non-package refused before anything is sent — at most 32 MB,
`ESF_UPLOAD_MAX_BYTES`) with the command service's password: ESF's own
upload is a multipart POST the gateway's Request connector can't carry
(it sends a body as text), so the file goes through Command v1 —
`EsfPackageUpload` (`models/esf-upload.models.ts`): a folder of its own
under /tmp, then the file in 64 KB pieces (`ESF_UPLOAD_PIECE_BYTES` —
87 KB as base64: far under the MQTT limit even if the connector echoes a
failed request whole into its error reply and log), each a one-file
stored zip as `zipBytes`, which ESF unzips into the working directory
before running the command in a shell — `dd … seek=<n> conv=notrunc`,
so a piece sent again (a timeout's one retry) changes nothing — its size
and SHA-256 checked, then `_install` from its `file:` URL; ESF moves the
file into its packages folder, so the file gone is the install done
(waited for up to 2 minutes, `ESF_UPLOAD_INSTALL_WAIT_MS`), the folder
removed after, whatever happened (but while ESF may still be installing
from it). Install's running words "Uploading... 3 / 12", "Checking...",
"Installing..."; Cancel beside it until ESF is asked; a wrong password
(ESF's 400) or the service off (503) said plainly; Bundles every row
on one page, `[paginated]="false"`, the user's pick; Containers and
Images only while ESF's Container Orchestration is on — found off, it's
checked again as the view shows again (`[shown]`) or either tab is
picked, so turning it on in Configuration brings them without a reload;
each a Refresh at its foot; a container's "Framework managed" — ESF's
console's — Yes when ESF runs it, a Container Instance component of its
name (`esfComponentFactories`, `pidsWithFactory`: the inventory's
containers don't say), No when started outside it, the gateway's own),

- Status (as ESF's
Status page — `tb-gm-esf-status`: Cloud Services, the Cellular / Ethernet
/ Wireless Settings an interface each, Position Status — the position read
only with a GNSS lock (`esfPositionLocked` first: without one ESF answers
the position 500, an ERROR line in the gateway's log at every load) —
Tamper Detection Status — a unit without a tamper detection service
(`tamper/v1/list` 404: dev-inf-gw-01, dev-nb-gw-03) remembered in this
browser by the gateway's id, not asked again, its card saying so with
"Check again"; a refusal's status read from gateway 3.8.6's error text
too, "Not Found (code: 404)", `esfUnwrap`), 

- Device (as ESF's Device page — `tb-gm-esf-system`, its tabs across its
top in the charts' picker look, `tb-timeframe-picker` sized to their text: Profile | Framework properties | ESF properties |
Security; the Profile its Device,
Hardware, Software and Java Information from the framework properties,
the cards stacked, each value beside its label, the client id and the
serial number in copy boxes; the framework's and ESF's
properties a Name | Value table each, searchable, every row on one page
(`[paginated]="false"`, the user's pick: the view scrolls) — ESF's arrive wrapped in
one `kuraProperties` object, `parseEsfProperties` opens it; Security; an
older `esf-system` link opens it),

- Security (as ESF's Security page — `tb-gm-esf-security`, its tabs across
its top in the charts' picker look, sized to their text — always the same
seven, `ESF_SECURITY_TABS`, shown at once, nothing read for them (the
user's pick: every unit's ESF has them); what each holds is the unit's,
wireframed until its components are read (an instances table's rows, a
settings tab's card), a tab it has nothing of saying so: Certificates — every keystore's certificates and keys,
read only, searchable, a Refresh, the keystore by its name (a class-named
one's words, "Crypto Service", its PID in the bubble and searched; one
named by hand, "SSLKeystore", as it is) — ESF failing the whole read
(one keystore it can't open fails it for all, 500: a PKCS11 module whose
library isn't on the unit), each keystore read apart
(`esfKeystoreEntriesOf`, the unit's keystore instances and ESF's
CryptoService), the others listed and a warning naming the unread ones,
"Open Keystores" (Keystores v1 `esfKeystoreEntries`,
`rest.keystores` on the gateway's ESF user: refused, a callout says
which permission) — then SSL and Keystores, a factory's instances as
ESF lists them (a table — Service PID, Factory by name, its PID in the
bubble — a row opening its settings in the side panel: `componentOpen`,
the gateway page's ESF component panel, `EsfComponentOpen`, the shared
settings form inside — laid out by hand, `esf-layouts.models.ts` by the
definition's id (an SSL manager: Keystores — its keystore and truststore
picks — TLS — Protocol TLSv1.2 | TLSv1.3 | JVM default, Verify hostname,
Cipher suites one a line — and Revocation check, its switch folding open
Mode, OCSP first | CRLs first | CRLs only, and Soft fail; a filesystem
keystore: Keystore — path, password, Randomize password — and CRL
management, its switch folding open the CRL URLs one a line, "Update
every" and "Check every" each a number beside its unit's select, the
store path, Verify CRLs; a PKCS11 keystore: PKCS11 module — library
path, PIN, Slot, Slot list index — Provider — enabled and disabled
mechanisms one a line (saved space-separated, `separator`), attributes —
and the same CRL management, its empty store path a file in ESF's
security folder): `EsfForm` names and arranges ESF's own
settings into `cards` — a layout's label, note, options, button group,
one-a-line list (saved with its separator), a number's unit setting beside it —
a setting a layout doesn't place (a newer ESF's) in an "Other settings"
card, never hidden; "Create new | Manage" — ESF's New / Delete:
a new instance's form in the side panel, `tb-gm-esf-instance-create`
(its factory — the unit's that make them, `esfFactoryComponents` — and
its PID, checked: `esfInstancePidError`), made with its defaults and a
snapshot (`esfCreateFactoryComponent`), the panel then on its settings;
Manage's "Delete (n)" confirmed, `esfDeleteFactoryComponents`, a
snapshot taken; its table there even with no instance yet), then HTTP service, Web console, Network threats
(flooding protection, Fail2ban) and Tamper detection, each its
components' settings in place, `tb-gm-esf-settings picker="fixed"
[components]` (several — flooding protection and Fail2ban, the tamper
detection services — one form: a card each, one under another, one
Apply for all of them, one update and one snapshot, `esfUpdateManyRequest`),
each tab made when first opened — `esf-security.models.ts`:
`esfSecuritySections`, each tab's components by pid or factory from
`esfComponentFactories`; the Configuration list leaves them out,
`esfSecurityPids`),

- Users (as ESF's Identities page: a table, a row opening the user in the
dashboard's side panel — `tb-gm-esf-user`: a new one's name, its
Password (authentication and a change at next login as checkboxes, a new
password and its confirmation), its Permissions ticked (`tb-filter-list [field]`), its
Delete card — "Create new" a new one there, Manage's "Delete (n)"),

- Command, Drivers and assets (as ESF's Drivers and Assets page,
`tb-gm-esf-assets`, Configuration v2 — `esf-drivers.models.ts`: a driver
an instance of a driver factory, `…driver.modbus`, `…opcua`, an asset of
the Wire asset factory naming its `driver.pid`; an older `esf-assets`
link opens it): one table, each driver by its kind ("Modbus", "OPC UA" —
`esfDriverTypeName`, its factory PID in the bubble) with its assets under
it (`treeParentKey`: each its channels' count and description; an asset
whose driver the unit hasn't at the top, "Asset · no driver"); a row
picked shows it under the table, as ESF's page does (named over it,
"modbus · Modbus driver"; the table itself hugging its rows,
`[fitPageSize]`): a driver its settings (the shared form,
`picker="fixed"`); an asset `tb-gm-esf-asset-editor` — its channels'
table (Configuration) or its values' (Data), each the shared
`tb-data-table` at the form width (wider than that, it scrolls sideways
in its card), Configuration | Data in the table's header corner
(`dt-header-actions`; the values' table takes it projected,
`[data-header]`). Configuration: a row a channel, a column a setting —
the ones its driver gives its channels, so they change with the driver:
every channel's, `+enabled` … `+listen`, then its driver's — drawn by
the table's `tbDataTableCell="*"` (the template for every column without
its own: these are only known at run time) — Enabled first, then the
name, then the rest (as ESF's console) — each cell its control,
`tb-gm-esf-cell` (checkbox, compact floating select or number box,
the cell text box), each column given a least width — its control's (a
select's longest option, a number's five digits and unit, measured) or its
header's, whichever is wider (`leastWidth` → `DataTableColumn.minWidth`):
a control takes its cell's width, so no control carries a least width of
its own; headers `esfChannelLabel`; fewer columns to start — `DEFAULT_HIDDEN`: scale,
offset, unit, a listen's details — "Columns (n/m)" at its foot folding
open a card of a box a column, "Default columns", the pick kept by
driver kind this session; "Create new" at its foot adding a row (its
name editable until applied, `esfChannelNameError`; its settings from
ESF's defaults, their shape an existing channel's — this asset's first,
or, it has none, another asset's of a driver of the same kind; neither:
it says why); a row's click picks it (lit — the tint and a brand-accent
bar down its left edge, the control grid's pick) and Delete beside Create new
(off until one is) takes it out — a new one dropped, one the asset has
off the grid and deleted in the draft: Apply sends each of its settings
with a null value, which ESF's configuration update drops (Kura's
`DTOUtil` keeps the null, its dictionary leaves it out — an update merges
with what the asset has, so a setting left out stays; tried on
dev-inf-gw-01, 19 November 2026: a channel deleted, the other kept), then its own settings (the laid-out form, one Asset card:
its description, then Timestamps — a radio row, each option explained —
and the emit switches — its channels
and its driver left out, `EsfLayout.exclude`: ESF doesn't let an asset's
driver change, so it's only named, over the asset), one "Apply changes"
for all of it (the changed
settings, `EsfForm.changes`, and each new channel whole under its name,
`EsfForm.values` — ESF adds a channel it's sent whole). Data: as ESF's —
each channel's name, mode, value type, value as read, a box to type a
writable one's (checked by its type); "Read" (and when), "Write" every
value typed in one request (the Assets REST API, `tb-gm-esf-asset-data`).
"Create new" a driver (its kind) or an asset
(its driver — made with its `driver.pid`, `esfCreateAssetRequest`) in
the side panel's create form (Driver | Asset, `EsfComponentOpen.drivers`),
the new one then picked; Manage's
"Delete (n)" confirmed (an asset of a driver deleted named), Refresh. An
asset's settings run 5–6 KB a channel (measured: OPC UA 6.2, J1939 6.0
— rmx-61016-gw-01's mixer, 27 channels, a 167,253-byte reply — GPIO 4.8,
Modbus 4.7): one past `ESF_ASSET_READ_MAX_CHANNELS` (30 — under the
limit even at 8 KB a channel) is never read whole (nor a channel
added past it) — the table counts its channels with the Assets REST API,
its Configuration says why (ThingsBoard's MQTT limit, 262,144 bytes on ours, would close the
gateway's session), 

- Wire graph (the graph drawn, a component's settings
under it — see below)

— each made
when it's first opened, the others read ahead in the background one at a
time once the unit is quiet (`EsfClient.idle$`), and kept: switching back,
or back from the gateway's other sections, shows a view at once, nothing
read again (its Refresh or an action does; another gateway lets them go);
a destructive action confirmed in the dashboard's dialog (`EsfConfirm`);
**a change done — applied, made, deleted, connected, rolled back, written,
installed — toasts "Settings applied" and nothing else, in every ESF view
and panel (never what or how many); a failure toasts ESF's reason**.

Never read every configuration at once through an RPC (its reply must
fit ThingsBoard's MQTT payload limit): the component list, then one
component — the twin's poll reads them whole on the unit itself, each
component then its own attribute.
