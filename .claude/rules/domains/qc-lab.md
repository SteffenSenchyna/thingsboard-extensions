---
paths:
  - "src/app/qc-lab-monitoring/**"
---

# QC Lab compliance

The QC Lab Reports page and the "QC compliance" calculated fields it reads.

## QC Lab compliance

(the QC Lab Reports page — `tb-qc-lab-reports`, `components/qc-lab-reports/`, `buildQcReport`, `qcInsights`; a page of its own, QC Lab's rail and its menu in Home's): how well each device
kept to its range — **a device, never a channel, is what's counted**
(the user's pick): its channels together (`deviceFigures` — a probe's
two, an ambience sensor's temperature and humidity), its time out of
range the time any of them was out, overlaps counted once (each
channel's `lowSpans` / `highSpans`, merged a device, `mergeSpans`), its
time in range its share of the time they stood for — every time figure,
the strip, the days, the chart and the cards, its devices' added up.
Each reading against the range its own threshold alarm is set to
(`channelRange`: a probe channel's shared `temperatureChnNAlarmConfig`,
an ambience sensor's server `temperatureAlarmConfig` /
`humidityAlarmConfig`: `outside` in range between min and max, `below`
from min up, `above` up to max, `between` anywhere but between them;
off or incomplete: no range, left out of the time in range; a device
showing °F has its thresholds in °F) — from what the **"QC compliance"
calculated fields** store as each reading comes in, never the raw
readings (a month's took 64 s: 526 reads, 12.8 MB, six timing out —
29 November 2026). One SCRIPT field a channel on the four QC profiles
("QC compliance · Channel 1 / 2", the TS302-V2's "· Channel 1 / 2 humidity"
— a temperature-and-humidity probe's `humidityChnN`, its range the shared
`humidityChnNAlarmConfig`, sent down as the temperature ones — and "· Temperature / Humidity"; a channel
that never reports stops only its own), its rolling argument the
channel's last 600 readings over a year (~22 KB of state, under
ThingsBoard's 32 KB): a gap is always seen, and a History replay up to
600 readings late is fitted in — the probes' History backfill field
marks it, `qcBackfill` "first,last". Written only as something changes,
judged by the limits in force at each reading: `qcState_<key>` at a
reading whose state changes (`i` in range, `l` under, `h` over, `u` no
range; `!` after it — more than 2 h to the next reading; `~` at a limits
change or a rebuild's start, not a reading: the state changes, the hold
goes on); `qcOut_<key>` (a reading out of range, the most extreme of its
run within its hour — a window starting on an hour finds its peak among
these); `qcHour_<key>` ("lowest,highest,sum,count" at the hour's start).
The page reads each device's states and kept readings over the window
and the one before, the last three states before them and its hours
over the window — three light reads a device, 24 at a time
(`readStoredWindow`, `storedChannelStats`: the raw rules' figures,
checked window for window on 60 days of every device's readings); a
window from before the stored history (`QC_STORED_SINCE`, 2026-07-01 —
before it the probes reported every minute, ~21 million readings to
rebuild) its raw readings (`channelStats`). A reading from before the window
holds into it (the raw path showed only the window's readings: time in
range within 0.1 point). "QC out of range" keeps each device's
`qcOutOfRange` (its latest states, a server attribute) and "QC devices
out of range" each Site's and Market's `qcDevicesOut` (over Contains).
A reading stands for
the time until the next one, at most 2 h (`MAX_HOLD_MS`; a longer
silence is no data); an excursion (a channel's) runs from its first
reading out to the first back in — the readings' own times — and ends
only once back in range for 15 minutes (`EXCURSION_SETTLE_MS`: a probe
flickering at 25.0 °C is one excursion, not dozens; its time out still
the time out). The page is the Asphalt Reports page's pieces: the
window, Types (probes, ambience) and Sites; insights across the devices
— never a channel by channel breakdown, a short line each, none the
strip shows (`qcInsights`): the devices out of range now (the one farthest out
named, as the card), those with no readings, those out of range
a day or more (past a day's window), the lowest site under 95% in range
(only where the viewer sees more than one — most see one site), mostly
too cold or too warm (three quarters of the time out), the quarter of
the day half the excursions start in;
the strip (Time in range — its change against the period before as a
percentage of it, the Fuel Reports pill's "+0.1% vs previous period",
never points; success up / error down — Excursions, Out of range,
Longest, Always in range "/ n devices", Devices reporting, Without a
range — the devices with a reading whose alarm is off); Out of range by
device, Excursions by device (how often each went out: a probe sitting
at its limit), Out of range now (each device out at its latest reading,
once — its channel farthest past its limit — the farthest out first
(the user's pick, 30 November 2026; `farthestOut`, `pastLimit`), shown as the
ambience cards show a reading: its range where they show the lowest to
highest ("21–25"), the reading its figure ("19.6 °C"), a spread bar —
the range a band, the reading a dot outside it joined to the limit it's
past by a red stretch (every spread bar's fill past its band is red — the
ambience cards' too, `tb-summary-cards`) — on a scale the card's rows of a quantity share; the user's pick,
30 November 2026; a past window's "Out of range at the end") — every
card's info note says what it shows in one line — and, on a card whose
bars' colours mean something (Out of range now, Ambient temperature and
humidity), a line for each colour ("Green: the acceptable range", "Red:
how far the reading is out"); never the dot or the figures (see
`ui-core.md` › Plain labels) — each device
on these and the ambience cards by its label, its site muted after it
("Tank 03  Innovation Hub" — its site's name alone, no code; its own name after the label when
another device at its site shares it — the user's pick, 30 November
2026) — no Ranges
card, no Time in range by site card (the user's picks); Hours out of
range a slot (too cold / too warm, a plain stacked bar chart) beside
This period vs last (time in range, excursions, out of range, longest
excursion); the tank probes' temperature channels' Highest /
Average / Lowest an hour — never an ambience sensor's, a room's, not a
tank's (the user's pick, 29 November 2026; the card hidden with no probe
in the report) — the lower and upper limits drawn, each the one most of
them use (one tank at 23–25 °C never hides the others' 21 °C); Days (its
lowest and highest the probes' too), Devices (a row a device, never a
channel's — an ambience sensor's its own) and Excursions folded. A
channel set to "None" counts when it sent readings (a row without the
attribute says "None").

## A probe gone or failing

The TS302 / TS302-V2 profiles' "Probe disconnected channel N" / "Probe status channel N" fields write `probeChnNDisconnected`
(and, the V2's, `probeChnNFault`, its fault in words); their alarm rules "Channel N Probe Disconnected" / "Channel N Probe
Fault" raise them. The devices table shows "No probe" / "Probe fault" in the alarm red in a channel's reading's place
(`probeTrouble`, `DeviceRow.chnNProbe`). A V2's expected probe is its own `sensorChnNType` (PT100 / SHT4X / DS18B20; a
MAGNET is a contact switch), else the channel's `sensorChannelN` setting — the V1 has only the setting.

## QC Lab's Users page

QC Lab's third page, its Managers' alone (`page=users` in the URL; a
viewer who manages no one there lands on Devices): the users of the QC
plants they manage — the shared Users page (`PlantUsersStore` with QC
Lab's Application, `tb-plant-users`, `tb-plant-users-panels`; the
sidebar's search, Roles and Sites). See `access.md` › An app's Users
page.
