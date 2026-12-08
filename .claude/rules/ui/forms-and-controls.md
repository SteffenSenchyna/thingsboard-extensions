---
paths:
  - "src/app/components/shared/select/**"
  - "src/app/components/shared/switch/**"
  - "src/app/components/shared/checkbox/**"
  - "src/app/components/shared/number-box/**"
  - "src/app/components/shared/slider-stepper/**"
  - "src/app/components/shared/slider-input.component.*"
  - "src/app/components/shared/button-group/**"
  - "src/app/components/shared/radio-group/**"
  - "src/app/components/shared/segmented-control/**"
  - "src/app/components/shared/setting-object/**"
  - "src/app/components/shared/device-settings-card/**"
  - "src/app/components/shared/tag-picker/**"
  - "src/app/components/shared/icon-picker/**"
  - "src/app/components/shared/date-field/**"
  - "src/app/components/shared/date-range-picker/**"
  - "src/app/components/shared/file-field/**"
  - "src/app/components/shared/secret-box/**"
  - "src/app/components/shared/form-actions/**"
  - "src/app/components/shared/form-utils.ts"
  - "src/app/components/shared/styles/_form.scss"
  - "src/app/components/shared/styles/_button.scss"
  - "src/app/**/*-form/**"
---

# Forms and controls

Which control for which choice, true/false fields, selects, the shared form classes, settings cards and the field components (tags, icons, dates, files, numbers), plain labels.

## Choosing a control

— by the choice, never by habit (the guide every
form follows; a form built from a definition — the ESF interface,
settings and firewall rule forms — decides a pick per field with
`pickControl` / `fitsButtonGroup`, `button-group.component.ts`):
- a switch (`tb-ext-switch`) — an on / off that acts at once or opens
  more fields (see "True / false in a form");
- a checkbox (`tb-ext-checkbox`) — a true / false of a form, sent with
  its Apply;
- a button group (`tb-button-group`) — a pick among 2–4 short, fixed
  options, all visible, one click (`fitsButtonGroup`: each 14
  characters at most, 36 in all; five or more — an ESF Wi-Fi's Wireless
  Security, the user's pick — a select): a scale, a system and its units
  (a tank's Metric | Imperial, mm | cm | m, L | mm³ | cm³ | m³), Using
  DHCP | Manually, TCP | UDP — a "Custom" last, opening its field;
- a radio group (`tb-radio-group`) — a few modes whose consequences
  need a sentence each, an info icon an option (a tank sensor's
  Remaining space | Fill height — the first adds its gap field) — on
  one row where it fits at its usual width, else one option a line
  (`[column]`: an ESF interface's IPv4 / IPv6 Status, each mode with ESF
  console's own explanation, `STATUS_INFO`; its IPv6 Configure and
  Privacy); **never a wrapping row** (a wrapped label reads as the next
  circle's, the order is lost). **Radios only where buttons won't do:**
  2–4 short options are a button group even when each needs explaining
  (Router Mode, Wireless Mode, Address Generation Mode, GPS Mode) — their
  notes the label's info icon, an option a line, "EUI64: from the
  hardware address …" (`pickNote`); a radio group is for longer options
  that each need a sentence. A definition's pick decides by
  `pickControl` (`IfOption.info` the options' notes). **A form across
  its page** (`wide` — the ESF Drivers and assets view's: a driver's
  settings, `tb-gm-esf-settings [wide]`, an asset's, `tb-gm-esf-field
  [wide]`): 2–5 options too long for a button group but that one row of
  radios fits (`fitsWideRadioRow`, ~840px) are that row, explained or not
  — the room the form has, used (a Modbus driver's Parity, Stop Bits,
  write modes; an asset's Timestamps, each option's note its info icon);
- an option or a table cell naming a long id (an ESF factory's PID) — a
  readable name, the id as a muted line under it, wrapping, never cut
  (`TbSelectOption.note`, the search matching it; in a table, the name
  alone, the id in the cell's bubble — the cloud table's Factory column): "Raw MQTT Subscriber" over
  `org.eclipse.kura.cloudconnection.raw.mqtt…` — never the id alone, cut
  with "…";
- a select (`tb-select`) — more options, longer labels, or a list from
  data (networks, sites, channels, an ESF interface's Band), searchable
  past about ten;
- a number (`tb-number-box`) — its unit inside the box ("s", "dBm",
  "bytes"), never in its label ("Lease Time (s)"): an ESF interface's
  lease times, MTU, WAN priority, retries (`IfField` `kind: "number"`,
  `unit`, `min` / `max` — its value still text, as the form's others);
  allowed values with gaps are its `[ranges]` (an MTU's 0, then 576–1500;
  a modem's reset timeout 0, then 2 and up), the steppers and the arrow
  keys skipping them — up from 0 is 576, never 1;
- a bounded number (a sensible floor and ceiling) — a slider beside its
  number box (`tb-slider-stepper`): QC Lab's report intervals, a fuel
  limit, an ESF interface's DHCP lease times (1 minute to 1 day, a
  minute a step — `IfField.slider`; its `[ranges]`, if any, snap a gap's
  value to the nearer edge); an unbounded one (a WAN priority, retries)
  and an MTU (the user's pick: its box, its `[ranges]` skipping 1–575)
  the number box alone;
- chips (`tb-tag-picker`) — several picks of things;
- a field's note that says what its options or special values mean (an
  ESF form's info icon — the interface, firewall rule and settings
  forms' hand-written notes, `CURATED` in `esf-notes.models.ts`) — one
  a line ("\n" in its `tbTip`): "SLAAC: from the network's prefix" /
  "DHCPv6: from a server", "On: …" / "Off: …", "0: never" — never
  several run together with semicolons;
- a value worked out from others (a tank's capacity) — a line of text,
  `tb-setting-note` ("Holds 846,026.65 gal"), never a field-shaped box;
- `tb-segmented-control` — switching what's shown (a page's lists, a
  panel's sections), never a form's value.

## True / false in a form

A value sent with the form's button (a
setting among others — "Apply changes", "Create", "Save": an ESF
setting, a device profile's "Mobile", a new user's "Send activation
email") is a
`tb-ext-checkbox`, the setting's name its label, right before it: a
checkbox says "a value of this form"; its note the `info` input, or — a
`tbTip` bubble — an info icon right after it (`form.tb-check-field`
around both: the ESF forms'). A `tb-ext-switch` says "this happens now",
so it's only for a flip that acts at once (a connector's Enabled in the
Connectors card, a filter column's view switches — Tree
grouping) or one heading the section it folds open (`[heading]`: a
connector's Remote logging, the gateway's report strategy; a true / false
whose true shows more fields is always this switch, never a checkbox —
the gateway's Statistics, Custom statistics, Check device inactivity —
its note an info icon right after it, `tb-info-icon`) — never a
plain setting of a draft, and never at a row's far end from its name.
Never a Yes | No pair of buttons for one (`tb-button-group` is a pick
among named options: Google | Password).

## Selects

A `tb-select` with nothing picked shows a blank box
(`SELECT_EMPTY`, "", its default placeholder; the icon picker and an empty
date field too) — never a placeholder of its own ("Select a market"), never
dashes; a bulk edit's ("Edit (n)") "leave each as it is" is blank as well.
An empty value that means something is an option with its label ("None",
"Home", "Tenant (no customer)"). A `tb-select` in
something that scrolls or clips (a table's cell — an ESF asset's channels
grid) is `[floating]="true"`: its panel on the window (fixed) under the
box, above it when there's no room below, the box's own width, any
scroll or resize closing it — never cut by its container.

## Forms

A form's stylesheet takes its classes from the shared set —
`@include form.tb-panel-form("xx");` (a side panel's form: host, `.xx`,
`.xx-fields`, `.xx-field`, `.xx-label`, `.xx-input`, `.xx-hint` /
`.xx-error`, `.xx-actions`, `.xx-cancel`, `.xx-submit`) or
`form.tb-form-fields("xx")` / `form.tb-form-actions("xx")` — and only adds
what is particular to it. A disabled field (a setting that doesn't
apply — an ESF interface's Gateway on a LAN) is dimmed and out of reach:
no text to select, no caret, a textarea not resizable (the shared
`:disabled` of `form.tb-text-input`, `tb-number-box`, `tb-secret-box`:
`user-select: none` and `caret-color: transparent` — Chrome still puts a
click's caret in a disabled input's text and draws it blinking; never
`pointer-events: none`, which lets the click through to the row behind
and leaves a caret there); never only dimmed. A tree of picks in a form (a user's plants) is
`tb-filter-list [field]="true"`: a field's fill, as the form's selects,
not the card's. Also shared: `form.tb-pane-title`,
`form.tb-field-button` (an icon button beside a field, in the field's own
box — a fuel code's "Generate", **a row's delete** (a gateway statistics
command's, a template's field row): every button beside a field is styled
as the inputs, never a round or bare icon button there),
`form.tb-section-note`, `form.tb-code-chip`, a card's sections
(`form.tb-field-section` + `form.tb-section-heading`, `form.tb-section-divider`
between them — a device's channels, a station's pumps), `form.tb-info-line`
(an inline editor's note with an info icon), `card.tb-figure-head` /
`tb-figure-title` / `tb-figure-foot`, `card.tb-meter-track` /
`tb-meter-fill`, `badge.tb-count-badge`, `table.tb-cell-title`,
`table.tb-cell-meta-classes`, `table.tb-table-footer-links`,
`table.tb-cell-icon-text` (a cell's icon before its text — the Settings
tables' scopes and levels, `iconOf`'s profile icons; its icon styled as a
descendant, or ThingsBoard's mat-icon colour turns it near-black in dark mode).

## Settings cards

(QC Lab's: Calibration, Alarm reporting, Threshold
alarm — every card of `tb-device-settings-card` — and every Settings tab
and panel form laid out as them: the fuel app's station, pump and code
Settings, its New station, New pump, Create code, Import and fuel limits
panels) are a `tb-card` / `tb-collapsible-card` (its `info`) around the
shared setting pieces (`components/shared/setting-object/`,
`SETTING_PIECES` for a component's imports): `tb-setting-stack` (the
card's body, the form's field gap), `tb-setting-section [heading]` (its
settings under the shared section heading — "Pump 2" — anything at the
heading's end `[section-action]`, a pump's "Remove"), `tb-setting-object`
(a setting: its switch `[gate]` — `tb-ext-switch [heading]` — anything
beside it `[gate-extra]`, its fields folding open while `[open]`;
`[gated]="false"` its plain `label`), `tb-setting-field` (a muted label —
`inputId` its `<label for>` — its `info` an info icon's `tbTip` bubble,
over its control; a native `input` / `textarea` given the forms' text
box; under it its `hint`, or its `error` in the hint's place, the box
red-edged), `tb-setting-note` (a short muted line, its icon before it —
"Creates agg-3h32-pump-01, shown as P01."; `icon=""` none),
`tb-setting-checks` (checkboxes two a row), `tb-setting-row` (short
fields side by side; `[even]` — equal columns: two selects, a tank's
height and diameter) and `tb-setting-divider` (the rule between two); a
worked-out value shown read only (a tank's capacity, an RPC's method) is
the forms' dashed box, `form.tb-readout`; a number is `tb-number-box`
(its unit inside the box, up / down chevrons — a tank's height, a port),
or `tb-slider-stepper` where a slider helps (a threshold) — never a
native `type="number"` input with the browser's spinner;
its buttons `tb-form-actions`. A panel form keeps `form.tb-panel-form`
for its host and its stack of cards alone. Never a card's own field,
label, hint, heading or divider classes.

## Multi-pick fields

(applications, groups, profiles, dashboards) are
`tb-tag-picker`: one look, a searchable select — the picks as chips in the
box, a chevron, "None" when empty; no "Edit (n)" link.

## Icon fields

(a profile's icon) are `tb-icon-picker`
(`components/shared/icon-picker/`), laid out as the scope forms' pickers
(`form.tb-icon-detail`): the icon picked on its `tb-icon-badge` tile ("sm"),
then a box like a select's (the icon's name, its border, its chevron) that
opens on a search ("Search") over a grid of the Material Symbols Rounded
icons — the icons alone, no names under them (each named in the bubble on
hover), drawn as the grid scrolls — "Default" first when the field has one
(`[defaultIcon]`, the value ""). The icons are every one of the font's
(`material-symbols.ts`, bundled — made by `make-material-symbols.py` from
Google Fonts' icon metadata; run it again for new icons), never
ThingsBoard's own list (`/assets/metadata/material-icons.json`: the older
Material Icons set, ~2 000 icons short — `humidity_indoor`), which only
lends its search words to the icons it has.

## Date fields

(a history request's range) are
`tb-date-field` (`components/shared/date-field/`), never a native
`type="date"` input: the form's input box with a calendar icon and the
date picked, a form control — `mode="day"` ("YYYY-MM-DD", "" none — a
native date input's value; `future`, `min`) or `mode="range"`
(`TbDateRange`). Nothing picked shows a blank box, as a select, or what the
empty value means (`placeholder="Never"`). It opens the dashboards' one
calendar, `tb-date-range-picker` (a range, or `mode="day"`: one month, a
day — its picked days, range and focused segment in `--c-brand-accent`, light blue in dark mode with dark text on it, the
user's pick), through `tb-date-picker-host` — placed in the dashboard root of
every dashboard with a date field, so no side panel clips it.

## File fields

(a package to upload) are `tb-file-field`
(`components/shared/file-field/`), never the browser's own file input
(its "Choose file" / "No file chosen" can't be themed): the form's input
box with a file icon, the file's name and its size muted after it
(`fileSizeText`), a click opening the browser's picker (`accept`), a file
dropped on it picked too (the brand ring while one is dragged over); a
form control, its value the `File` (null none); nothing picked a blank
box, as a select.

## Number fields

Use the shared number box, whenever the value is a number (a count, days, a limit, a port,
a threshold): `tb-number-box` (`components/shared/number-box/`).
- **What it is:** the forms' text box with the value, an optional muted `unit` after it, and up / down chevrons
  stepping by `step` within `min` / `max`. It's a form control, its value a number or null while empty, and the
  form's validators judge a typed value. Its error border is `[invalid]`; `inputId` serves a `<label for>`.
  Password managers leave it alone (autofill off, `data-1p-ignore` and the others' marks, as `tb-secret-box`).
- **Never a native `<input type="number">`:** not in a panel form (a site's watchdog Threshold), not in a settings card
  (`tb-setting-field` around it — the device settings card's `number` kind), not in a dialog.
- **A number with a slider** is `tb-slider-stepper`, the slider with the same box.
- **Not yet converted:** the old TS302 sensor widget's Material form (`sensors/`) keeps its `matInput` boxes.
