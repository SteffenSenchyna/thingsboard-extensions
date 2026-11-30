///
/// Copyright © 2016-2025 The Thingsboard Authors
///
/// Licensed under the Apache License, Version 2.0 (the "License");
/// you may not use this file except in compliance with the License.
/// You may obtain a copy of the License at
///
///     http://www.apache.org/licenses/LICENSE-2.0
///
/// Unless required by applicable law or agreed to in writing, software
/// distributed under the License is distributed on an "AS IS" BASIS,
/// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
/// See the License for the specific language governing permissions and
/// limitations under the License.
///

import type { BarChartSeries } from "../../../components/shared/bar-chart/bar-chart.component";
import type { SummaryCard, SummaryRow } from "../../../components/shared/summary-cards/summary-cards.component";
import type { StatHeadline, StatItem } from "../../../components/shared/stat-grid/stat-grid.component";
import type { StatusPillTone } from "../../../components/shared/status-pill/status-pill.component";
import type { Insight } from "../../../components/shared/insight-list/insight-list.component";
import type { LineChartSeries, LineChartThreshold } from "../../../components/shared/line-chart/line-chart.component";
import type { TrendPoint } from "../../../components/shared/trend-chart/trend-chart.component";
import { formatClockTime, formatDateTime, formatDuration, formatShortDate } from "../../../components/shared/time-format";
import { fmtNumber } from "../../../components/shared/value-utils";

// The QC Lab Reports page: how well each channel kept to its range over a window — the range its own threshold alarm is set to
// (a probe channel's `temperatureChnNAlarmConfig`, an ambience sensor's `temperatureAlarmConfig` / `humidityAlarmConfig`) — from
// what the "QC compliance" calculated fields store as each reading comes in ({@link StoredChannel}; a window before they reach back:
// the raw readings). A reading stands for the time until the next one (at most {@link MAX_HOLD_MS} — past that, no data), so a probe
// reporting hourly gives its time in range to the hour; an excursion runs from its first reading out of range to the first back in
// it, both the readings' own times — and ends only once back in range for {@link EXCURSION_SETTLE_MS}.

/** A reading stands for at most this long: a longer silence is no data (neither in range nor out). */
export const MAX_HOLD_MS = 2 * 60 * 60 * 1000;

/** A ranked card's lines: its top five (the Devices section lists every device). */
const CARD_ROWS = 5;

/** A channel in range for less of the time than this (%) is named (an insight). */
export const LOW_IN_RANGE_PERCENT = 95;

/**
 * An excursion ends once its channel has been back in range this long: a reading flickering across its limit (a probe sitting at
 * 25.0 °C — 25.1, 24.9, 25.1 a minute apart) is one excursion, not many. Its time out of range still counts only the time out.
 */
export const EXCURSION_SETTLE_MS = 15 * 60 * 1000;

/** The longest window read by the hour (the temperature chart's buckets); a longer one by the day. */
export const QC_HOURLY_MAX_DAYS = 93;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

export type Quantity = "temperature" | "humidity";

/** Which way a reading was out of its range: too cold or too warm (a temperature), too dry or too wet (a humidity). */
export type OutWay = "cold" | "warm" | "dry" | "wet";

/**
 * A way out as shown: its words, its pill's tone and icon, and its colour in the out of range chart — its pill's (the light blue,
 * the red, the amber, the brand blue), so a bar reads as the excursions' pills do.
 */
export const OUT_WAYS: Record<OutWay, { label: string; tone: StatusPillTone; icon: string; color: string }> = {
  cold: { label: "Too cold", tone: "sky", icon: "ac_unit", color: "var(--c-bg-sky-normal)" },
  warm: { label: "Too warm", tone: "error", icon: "local_fire_department", color: "var(--c-bg-error-normal)" },
  dry: { label: "Too dry", tone: "minor", icon: "humidity_low", color: "var(--c-bg-minor-normal)" },
  wet: { label: "Too wet", tone: "brand", icon: "humidity_high", color: "var(--c-chart-1)" },
};

const WAYS = Object.keys(OUT_WAYS) as OutWay[];

/** The way out of a reading under its range ("low") or over it ("high"). */
export function outWay(quantity: Quantity, state: "low" | "high"): OutWay {
  if (quantity === "humidity") {
    return state === "low" ? "dry" : "wet";
  }
  return state === "low" ? "cold" : "warm";
}

/** A channel's range: what its threshold alarm leaves alone. `inverted`: it alarms inside [low, high] (its condition "between"). */
export interface ChannelRange {
  low: number | null;
  high: number | null;
  inverted: boolean;
}

/** An alarm config attribute as an object (it arrives JSON-stringified, or as an object). */
function configOf(raw: unknown): Record<string, unknown> {
  if (raw && typeof raw === "object") {
    return raw as Record<string, unknown>;
  }
  if (typeof raw === "string" && raw.trim()) {
    try {
      const o = JSON.parse(raw);
      return o && typeof o === "object" ? o : {};
    } catch {
      return {};
    }
  }
  return {};
}

/**
 * A channel's range from its threshold alarm's config — `enable`, `condition` (outside: in range between min and max; below: from
 * min up; above: up to max; between: anywhere but between them), `thresholdMin`, `thresholdMax` — in °C (a device showing °F has
 * its thresholds in °F: converted). Null: the alarm is off or incomplete (the channel has no range).
 */
export function channelRange(raw: unknown, fahrenheit: boolean): ChannelRange | null {
  const cfg = configOf(raw);
  if (cfg["enable"] !== true && cfg["enable"] !== "true") {
    return null;
  }
  const num = (v: unknown): number | null => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
  const c = (v: number | null) => (v === null ? null : fahrenheit ? Math.round((((v - 32) * 5) / 9) * 10) / 10 : v);
  const min = c(num(cfg["thresholdMin"]));
  const max = c(num(cfg["thresholdMax"]));
  switch (String(cfg["condition"] ?? "").toLowerCase()) {
    case "outside":
      return min !== null && max !== null ? { low: min, high: max, inverted: false } : null;
    case "below":
      return min !== null ? { low: min, high: null, inverted: false } : null;
    case "above":
      return max !== null ? { low: null, high: max, inverted: false } : null;
    case "between":
      return min !== null && max !== null ? { low: min, high: max, inverted: true } : null;
    default:
      return null;
  }
}

/** Where a reading stands against a range: in it, under it or over it (an inverted range: "high" inside it). */
export function rangeState(v: number, r: ChannelRange): "in" | "low" | "high" {
  if (r.inverted) {
    return r.low !== null && r.high !== null && v >= r.low && v <= r.high ? "high" : "in";
  }
  if (r.low !== null && v < r.low) {
    return "low";
  }
  if (r.high !== null && v > r.high) {
    return "high";
  }
  return "in";
}

const num1 = (v: number) => fmtNumber(v, Number.isInteger(v) ? 0 : 1);
/** A reading to a tenth, as the cards show it ("21.4"). */
const r1 = (v: number) => num1(Math.round(v * 10) / 10);

/** A scale a card's spread bars share (`SummaryRow.spread`): its lowest to highest value, a little room each side; places a value
 *  on it, 0–1. */
function spreadScale(values: (number | null | undefined)[]): (v: number) => number {
  const ends = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
  const lo = ends.length ? Math.min(...ends) : 0;
  const hi = ends.length ? Math.max(...ends) : 1;
  const pad = (hi - lo) * 0.04 || 1;
  return (v) => (v - lo + pad) / (hi - lo + 2 * pad);
}

/** How far a reading is past its range: under its low limit or over its high one (an inverted range: into it, to its nearer
 *  edge), in the reading's unit; 0 in range or with none. */
function pastLimit(v: number | null, r: ChannelRange | null): number {
  if (v === null || !r) {
    return 0;
  }
  if (r.inverted) {
    return r.low !== null && r.high !== null && v >= r.low && v <= r.high ? Math.min(v - r.low, r.high - v) : 0;
  }
  if (r.low !== null && v < r.low) {
    return r.low - v;
  }
  return r.high !== null && v > r.high ? v - r.high : 0;
}

/**
 * The devices out of range at their latest reading, the farthest out first (the Out of range now card's, its insight's): each once,
 * by its channel farthest past its limit — the one out longer on a tie.
 */
function farthestOut(ongoing: Excursion[], ranged: { c: ReportChannel; s: ChannelStats }[]): Excursion[] {
  const past = (e: Excursion) => {
    const r = ranged.find((x) => x.c.id === e.channelId);
    return pastLimit(r?.s.last ?? null, r?.c.range ?? null);
  };
  const byDevice = new Map<string, { e: Excursion; d: number }>();
  ongoing.forEach((e) => {
    const d = past(e);
    const had = byDevice.get(e.device);
    if (!had || d > had.d || (d === had.d && e.start < had.e.start)) {
      byDevice.set(e.device, { e, d });
    }
  });
  return [...byDevice.values()].sort((a, b) => b.d - a.d || a.e.start - b.e.start).map((x) => x.e);
}

/** A range as shown: "21–25 °C", "≥ 21 °C", "≤ 25 °C", "not 21–25 °C". */
export function rangeText(r: ChannelRange, unit: string): string {
  const u = unit === "%" ? "%" : ` ${unit}`;
  if (r.inverted) {
    return `not ${num1(r.low!)}–${num1(r.high!)}${u}`;
  }
  if (r.low !== null && r.high !== null) {
    return `${num1(r.low)}–${num1(r.high)}${u}`;
  }
  return r.low !== null ? `≥ ${num1(r.low)}${u}` : `≤ ${num1(r.high!)}${u}`;
}

/** An hour of a channel's readings as the QC compliance field stores it (`qcHour_<key>`: "lowest,highest,sum,count" at its start). */
export interface HourStats {
  ts: number;
  min: number;
  max: number;
  sum: number;
  n: number;
}

/**
 * What a channel's "QC compliance" calculated field stores, written only as something changes — the report's source:
 *  - `qcState_<key>`: at a reading where its state changes, "i" in range, "l" under, "h" over, "u" no range set — "!" after it when
 *    more than {@link MAX_HOLD_MS} pass before the next reading (its hold ends then); at a limits change (or where its history was
 *    rebuilt from), the state then with "~" — not a reading: the state changes, the hold goes on;
 *  - `qcOut_<key>`: a reading out of range that's the most extreme of its run within its hour — a window starting on an hour finds
 *    the run's peak in it among these;
 *  - `qcHour_<key>`: each hour's lowest, highest, sum and count.
 */
export interface StoredChannel {
  /** Its states, oldest first: the last few before the read's start (the state it starts in), then every one to its end. */
  states: { ts: number; value: string }[];
  /** Its readings out of range kept, oldest first. */
  outs: TrendPoint[];
  /** Its hours in the window (the window before needs none). */
  hours: HourStats[];
  /** Its newest reading (its hold ends {@link MAX_HOLD_MS} after it); null: none. */
  latestTs: number | null;
  /** Its reading at the window's end (the Out of range now card's): its latest, a window to now; else read for it; null: unknown. */
  lastValue: number | null;
}

/** One channel in the report: its device, which reading, where, its range, and what's stored for it — or its raw readings over the
 *  window (and the one before), a window from before the stored history. */
export interface ReportChannel {
  /** `<device id>|<key>`. */
  id: string;
  deviceId: string;
  device: string;
  /** What the summary cards call it, its site beside it: its label (its own name when another device at its site shares the label). */
  label: string;
  /** "Channel 1", "Channel 2" (a probe's), "Temperature", "Humidity" (an ambience sensor's). */
  channel: string;
  /** Its site as the dashboards name one ("Richmond Lab (4R20)"; "" none). */
  site: string;
  /** Its site's name alone ("Richmond Lab"; its code without a name): what the summary cards show beside its label. */
  siteName: string;
  siteId: string;
  /** An ambience sensor's (its temperature and humidity) — else a probe's. */
  ambience: boolean;
  quantity: Quantity;
  unit: string;
  range: ChannelRange | null;
  /** What its QC compliance field stores (over the window and the one before); null: its raw readings below. */
  stored: StoredChannel | null;
  points: TrendPoint[];
  previousPoints: TrendPoint[];
}

/** A run out of range: from its first reading out to the first back in (or the readings' end — `ongoing` at the window's end). */
export interface Excursion {
  channelId: string;
  device: string;
  /** Its device as the summary cards name it ({@link ReportChannel.label}). */
  label: string;
  channel: string;
  site: string;
  /** Its site's name alone, as the summary cards show it. */
  siteName: string;
  kind: "low" | "high";
  /** Which way, by its quantity: too cold / too warm, too dry / too wet. */
  way: OutWay;
  start: number;
  end: number;
  /** Its most extreme reading. */
  peak: number;
  unit: string;
  range: string;
  ongoing: boolean;
}

/** A channel's figures over a window: its readings' spread, its excursions, and the stretches its readings stand for. */
export interface ChannelStats {
  readings: number;
  min: number | null;
  max: number | null;
  /** Its readings' average. */
  mean: number | null;
  last: number | null;
  excursions: Excursion[];
  /** The stretches its readings stand for (each reading's hold, touching ones joined), and those under and over its range — what its
   *  device's figures are made of. */
  heldSpans: Span[];
  lowSpans: Span[];
  highSpans: Span[];
}

/** A stretch of time, [from, to) in ms. */
type Span = [number, number];

/** Stretches joined where they overlap or touch, in order (two probes of one tank out together: one tank out). */
function mergeSpans(spans: Span[]): Span[] {
  const merged: Span[] = [];
  [...spans]
    .sort((a, b) => a[0] - b[0])
    .forEach(([from, to]) => {
      const last = merged[merged.length - 1];
      if (last && from <= last[1]) {
        last[1] = Math.max(last[1], to);
      } else {
        merged.push([from, to]);
      }
    });
  return merged;
}

const spanMs = (spans: Span[]) => spans.reduce((t, [from, to]) => t + to - from, 0);
/** How much of [from, to) the stretches cover. */
const overlapMs = (spans: Span[], from: number, to: number) => spans.reduce((t, [a, b]) => t + Math.max(0, Math.min(b, to) - Math.max(a, from)), 0);

/**
 * A channel's figures over [start, end]: each reading stands until the next one — at most {@link MAX_HOLD_MS}, and never past the
 * window's end — in range, under it or over it (no range: in range); its excursions.
 */
export function channelStats(
  c: Pick<ReportChannel, "id" | "device" | "label" | "channel" | "site" | "siteName" | "quantity" | "unit" | "range">,
  points: TrendPoint[],
  start: number,
  end: number
): ChannelStats {
  const pts = points.filter((p) => Number.isFinite(p.value) && p.ts < end).sort((a, b) => a.ts - b.ts);
  const stats: ChannelStats = { readings: pts.length, min: null, max: null, mean: null, last: null, excursions: [], heldSpans: [], lowSpans: [], highSpans: [] };
  if (!pts.length) {
    return stats;
  }
  const rangeLabel = c.range ? rangeText(c.range, c.unit) : "";
  // The excursion running (a holder: the closures below change it).
  const run: { e: Excursion | null } = { e: null };
  const close = (at: number, ongoing = false) => {
    if (run.e) {
      run.e.end = at;
      run.e.ongoing = ongoing;
      stats.excursions.push(run.e);
      run.e = null;
    }
  };
  const addSpan = (from: number, to: number, state: "in" | "low" | "high") => {
    const join = (list: Span[]) => {
      const prev = list[list.length - 1];
      if (prev && prev[1] === from) {
        prev[1] = to;
      } else {
        list.push([from, to]);
      }
    };
    join(stats.heldSpans);
    if (state !== "in") {
      join(state === "low" ? stats.lowSpans : stats.highSpans);
    }
  };
  pts.forEach((p, i) => {
    stats.min = stats.min === null ? p.value : Math.min(stats.min, p.value);
    stats.max = stats.max === null ? p.value : Math.max(stats.max, p.value);
    const next = i + 1 < pts.length ? pts[i + 1].ts : end;
    const until = Math.min(next, p.ts + MAX_HOLD_MS, end);
    const state = c.range ? rangeState(p.value, c.range) : "in";
    if (state === "in") {
      close(p.ts);
    } else {
      if (run.e && run.e.kind !== state) {
        close(p.ts);
      }
      const e: Excursion = run.e ?? {
        channelId: c.id,
        device: c.device,
        label: c.label,
        channel: c.channel,
        site: c.site,
        siteName: c.siteName,
        kind: state,
        way: outWay(c.quantity, state),
        start: p.ts,
        end: until,
        peak: p.value,
        unit: c.unit,
        range: rangeLabel,
        ongoing: false,
      };
      run.e = e;
      e.peak = state === "low" ? Math.min(e.peak, p.value) : Math.max(e.peak, p.value);
      e.end = until;
      // A silence past its hold ends what's known of it there.
      if (until < next && until < end) {
        close(until);
      }
    }
    if (until > Math.max(p.ts, start)) {
      addSpan(Math.max(p.ts, start), until, state);
    }
  });
  const last = run.e as Excursion | null;
  if (last) {
    close(last.end, last.end >= end - 1);
  }
  // Excursions one way with less than EXCURSION_SETTLE_MS back in range between them are one.
  stats.excursions = stats.excursions.reduce<Excursion[]>((list, e) => {
    const prev = list[list.length - 1];
    if (prev && prev.kind === e.kind && e.start - prev.end < EXCURSION_SETTLE_MS) {
      prev.end = e.end;
      prev.ongoing = e.ongoing;
      prev.peak = e.kind === "low" ? Math.min(prev.peak, e.peak) : Math.max(prev.peak, e.peak);
    } else {
      list.push(e);
    }
    return list;
  }, []);
  stats.last = pts[pts.length - 1].value;
  stats.mean = pts.reduce((t, p) => t + p.value, 0) / pts.length;
  return stats;
}

/** The stored states as stretches [from, to, state], touching ones of a state joined: each holds until the next point — after a
 *  reading marked "!" {@link MAX_HOLD_MS} at most, a "~" point keeping the hold it falls in; the last until its newest reading's
 *  hold ends (or `end`). Past a hold, nothing ("n" — not a stretch). */
function storedStretches(s: StoredChannel, end: number): [number, number, string][] {
  const out: [number, number, string][] = [];
  let holdEnd: number | null = null;
  s.states.forEach((p, i) => {
    const state = p.value.charAt(0);
    if (!p.value.endsWith("~")) {
      holdEnd = p.value.endsWith("!") ? p.ts + MAX_HOLD_MS : null;
    }
    const next = i + 1 < s.states.length ? s.states[i + 1].ts : null;
    let to = next ?? end;
    if (next === null && s.latestTs !== null) {
      to = Math.min(to, s.latestTs + MAX_HOLD_MS);
    }
    if (holdEnd !== null) {
      to = Math.min(to, holdEnd);
    }
    if (to > p.ts) {
      const last = out[out.length - 1];
      if (last && last[2] === state && last[1] === p.ts) {
        last[1] = to;
      } else {
        out.push([p.ts, to, state]);
      }
    }
  });
  return out;
}

/** The first index of `list` (by `ts`, oldest first) at or after `ts`. */
function firstAtOrAfter(list: { ts: number }[], ts: number): number {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (list[mid].ts < ts) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  return lo;
}

/**
 * A channel's figures over [start, end] from what its QC compliance field stores — the same figures {@link channelStats} gives from
 * the raw readings, a reading from before the window holding into it: its stretches in range, under and over it from its states;
 * its excursions their runs out one way, clipped to the window, each its most extreme kept reading in the window (one held in from
 * before it alone: its run's before it); its readings' count, lowest, highest and average from its hours.
 */
export function storedChannelStats(
  c: Pick<ReportChannel, "id" | "device" | "label" | "channel" | "site" | "siteName" | "quantity" | "unit" | "range">,
  s: StoredChannel,
  start: number,
  end: number
): ChannelStats {
  const stats: ChannelStats = { readings: 0, min: null, max: null, mean: null, last: s.lastValue, excursions: [], heldSpans: [], lowSpans: [], highSpans: [] };
  let sum = 0;
  s.hours.forEach((h) => {
    if (h.ts >= start && h.ts < end) {
      stats.readings += h.n;
      sum += h.sum;
      stats.min = stats.min === null ? h.min : Math.min(stats.min, h.min);
      stats.max = stats.max === null ? h.max : Math.max(stats.max, h.max);
    }
  });
  stats.mean = stats.readings ? sum / stats.readings : null;
  const rangeLabel = c.range ? rangeText(c.range, c.unit) : "";
  const join = (list: Span[], from: number, to: number) => {
    const prev = list[list.length - 1];
    if (prev && prev[1] === from) {
      prev[1] = to;
    } else {
      list.push([from, to]);
    }
  };
  const runs: Excursion[] = [];
  storedStretches(s, end).forEach(([a, b, state]) => {
    const from = Math.max(a, start);
    const to = Math.min(b, end);
    if (to <= from || (state !== "i" && state !== "l" && state !== "h")) {
      return;
    }
    join(stats.heldSpans, from, to);
    if (state === "i") {
      return;
    }
    const kind = state === "l" ? "low" : "high";
    join(kind === "low" ? stats.lowSpans : stats.highSpans, from, to);
    // Its peak: the most extreme kept reading of it in the window — none (a reading from before it holds it in): its run's before.
    const i = firstAtOrAfter(s.outs, from);
    const j = firstAtOrAfter(s.outs, to);
    let vs = s.outs.slice(i, j).map((p) => p.value);
    if (!vs.length) {
      vs = s.outs.slice(firstAtOrAfter(s.outs, a), i).map((p) => p.value);
    }
    runs.push({
      channelId: c.id,
      device: c.device,
      label: c.label,
      channel: c.channel,
      site: c.site,
      siteName: c.siteName,
      kind,
      way: outWay(c.quantity, kind),
      start: from,
      end: to,
      peak: vs.length ? (kind === "low" ? Math.min(...vs) : Math.max(...vs)) : NaN,
      unit: c.unit,
      range: rangeLabel,
      ongoing: to >= end - 1,
    });
  });
  // Excursions one way with less than EXCURSION_SETTLE_MS back in range between them are one.
  stats.excursions = runs.reduce<Excursion[]>((list, e) => {
    const prev = list[list.length - 1];
    if (prev && prev.kind === e.kind && e.start - prev.end < EXCURSION_SETTLE_MS) {
      prev.end = e.end;
      prev.ongoing = e.ongoing;
      if (Number.isFinite(e.peak)) {
        prev.peak = !Number.isFinite(prev.peak) ? e.peak : e.kind === "low" ? Math.min(prev.peak, e.peak) : Math.max(prev.peak, e.peak);
      }
    } else {
      list.push(e);
    }
    return list;
  }, []);
  return stats;
}

/** A channel's readings over a window as hours (stored) or as readings, each one sample (the temperature chart's and slots'). */
function samplesOf(c: ReportChannel, start: number, end: number): HourStats[] {
  if (c.stored) {
    return c.stored.hours.filter((h) => h.ts >= start && h.ts < end);
  }
  return c.points.filter((p) => p.ts >= start && p.ts < end && Number.isFinite(p.value)).map((p) => ({ ts: p.ts, min: p.value, max: p.value, sum: p.value, n: 1 }));
}

/** A channel's QC compliance hours from their stored text ("lowest,highest,sum,count"); a malformed one left out. */
export function parseHourStats(points: { ts: number; value: unknown }[]): HourStats[] {
  return points
    .map((p) => {
      const [min, max, sum, n] = String(p.value).split(",").map(Number);
      return { ts: Number(p.ts), min, max, sum, n };
    })
    .filter((h) => Number.isFinite(h.ts) && Number.isFinite(h.min) && Number.isFinite(h.max) && Number.isFinite(h.sum) && h.n > 0)
    .sort((a, b) => a.ts - b.ts);
}

export interface QcReportInput {
  /** The window: its first day's local midnight, its end, how many days (1: that day, by hour). */
  start: number;
  end: number;
  toNow: boolean;
  days: number;
  channels: ReportChannel[];
  /** The readings are being read. */
  loading: boolean;
  /** When they were read (the strip's "As of …"). */
  readAt?: number;
}

/** The QC Lab Reports page: its insights, figures strip, cards, charts and folded sections. */
export interface QcReport {
  insights: Insight[];
  figures: { headline: StatHeadline; items: StatItem[] };
  /** This period against the last (the same days, to the same time): time in range, excursions, time out of range. */
  versus: StatItem[];
  summary: SummaryCard[];
  /**
   * The ambience sensors' cards — none in the report (its Types and Sites filters): none — their time in range (worst first, its
   * course a slot), then their temperature and their humidity (each its average, its lowest and highest).
   */
  ambience: SummaryCard[];
  /** Hours out of range a slot (an hour of a day's window, else a day): too cold, too warm — too dry, too wet with a humidity in the
   *  report — a plain stacked bar chart. */
  outOfRange: { categories: string[]; titles: string[]; series: BarChartSeries[] };
  /** The tank probes' temperature channels an hour (a day past {@link QC_HOURLY_MAX_DAYS}) — never an ambience sensor's: their highest,
   *  average and lowest readings, the limits most of them use; `shown` while the report has a probe. */
  temperature: { shown: boolean; series: LineChartSeries[]; thresholds: LineChartThreshold[]; xMin: number; xMax: number };
  details: { slots: Record<string, unknown>[]; devices: Record<string, unknown>[]; excursions: Record<string, unknown>[] };
}

const pct = (part: number, whole: number) => (whole ? (part / whole) * 100 : null);
const pctText = (p: number | null) => (p === null ? "—" : p >= 99.95 && p < 100 ? "99.9" : fmtNumber(p, p === 100 || p === 0 ? 0 : 1));
const hours = (ms: number) => Math.round((ms / HOUR_MS) * 10) / 10;
const duration = (ms: number) => (ms > 0 ? formatDuration(ms) : "0");
const changeText = (now: number, before: number) => {
  if (!before) {
    return now ? "New" : "—";
  }
  const c = (now - before) / before;
  return `${c > 0 ? "+" : c < 0 ? "−" : ""}${Math.round(Math.abs(c) * 100)}%`;
};

/** A device's figures: its channels together — a probe's two, an ambience sensor's temperature and humidity — one device. */
interface DeviceFigures {
  deviceId: string;
  device: string;
  /** As the summary cards name it, its site beside it. */
  label: string;
  site: string;
  /** Its site's name alone ("Richmond Lab"): what the summary cards show beside it. */
  siteName: string;
  /** An ambience sensor (its temperature and humidity) — else a probe. */
  ambience: boolean;
  /** Its channels' ranges, each once ("21–25 °C · 45–56%"); none: no range set. */
  ranges: string[];
  /** The stretches its ranged channels' readings stood for, those any was out each way (too cold, …), and those any was out. */
  held: Span[];
  ways: Record<OutWay, Span[]>;
  out: Span[];
  heldMs: number;
  waysMs: Record<OutWay, number>;
  /** The time any of its ranged channels was out of range, and its share in range of the time they stood for (null: no readings). */
  outMs: number;
  inPct: number | null;
  /** A reading of it with no range (its threshold alarm off): left out of the time in range. */
  unranged: boolean;
  excursions: number;
  longestMs: number;
  /** Its temperature channels' lowest and highest readings. */
  lowest: number | null;
  highest: number | null;
  /** Each quantity's readings: their average (its channels' readings together), lowest and highest; null: none. */
  spread: Record<Quantity, { mean: number; min: number; max: number } | null>;
  /** Each quantity's range — its first ranged channel's (an ambience sensor has one of each); null: none set. */
  rangeOf: Record<Quantity, ChannelRange | null>;
  readings: number;
}

function deviceFigures(rows: { c: ReportChannel; s: ChannelStats }[]): DeviceFigures[] {
  const by = new Map<string, { c: ReportChannel; s: ChannelStats }[]>();
  rows.forEach((r) => (by.get(r.c.deviceId) ?? by.set(r.c.deviceId, []).get(r.c.deviceId)!).push(r));
  return [...by.values()].map((list) => {
    const ranged = list.filter((r) => r.c.range);
    const held = mergeSpans(ranged.flatMap((r) => r.s.heldSpans));
    // Each way out: its channels out that way together (a probe's two too cold at once: one stretch too cold).
    const ways = Object.fromEntries(
      WAYS.map((w) => [
        w,
        mergeSpans(ranged.flatMap((r) => [...(outWay(r.c.quantity, "low") === w ? r.s.lowSpans : []), ...(outWay(r.c.quantity, "high") === w ? r.s.highSpans : [])])),
      ])
    ) as Record<OutWay, Span[]>;
    const out = mergeSpans(WAYS.flatMap((w) => ways[w]));
    const heldMs = spanMs(held);
    const outMs = spanMs(out);
    const temps = list.filter((r) => r.c.quantity === "temperature" && r.s.readings);
    const spreadOf = (q: Quantity) => {
      const read = list.filter((r) => r.c.quantity === q && r.s.readings);
      const n = read.reduce((t, r) => t + r.s.readings, 0);
      return n
        ? {
            mean: read.reduce((t, r) => t + r.s.mean! * r.s.readings, 0) / n,
            min: Math.min(...read.map((r) => r.s.min!)),
            max: Math.max(...read.map((r) => r.s.max!)),
          }
        : null;
    };
    return {
      deviceId: list[0].c.deviceId,
      device: list[0].c.device,
      label: list[0].c.label,
      site: list[0].c.site,
      siteName: list[0].c.siteName,
      ambience: list[0].c.ambience,
      ranges: [...new Set(ranged.map((r) => rangeText(r.c.range!, r.c.unit)))],
      held,
      ways,
      out,
      heldMs,
      waysMs: Object.fromEntries(WAYS.map((w) => [w, spanMs(ways[w])])) as Record<OutWay, number>,
      outMs,
      inPct: ranged.length ? pct(heldMs - outMs, heldMs) : null,
      unranged: list.some((r) => !r.c.range),
      excursions: ranged.reduce((t, r) => t + r.s.excursions.length, 0),
      longestMs: ranged.reduce((m, r) => r.s.excursions.reduce((n, e) => Math.max(n, e.end - e.start), m), 0),
      lowest: temps.length ? Math.min(...temps.map((r) => r.s.min!)) : null,
      highest: temps.length ? Math.max(...temps.map((r) => r.s.max!)) : null,
      spread: { temperature: spreadOf("temperature"), humidity: spreadOf("humidity") },
      rangeOf: {
        temperature: ranged.find((r) => r.c.quantity === "temperature")?.c.range ?? null,
        humidity: ranged.find((r) => r.c.quantity === "humidity")?.c.range ?? null,
      },
      readings: list.reduce((t, r) => t + r.s.readings, 0),
    };
  });
}

/** The report from the channels' readings: every figure, card, chart and table from the same spans. */
export function buildQcReport(input: QcReportInput): QcReport {
  const { start, end, toNow, days } = input;
  const dayWindow = days <= 1;
  const now = Date.now();
  const shownEnd = Math.min(end, now);
  const dayStarts = Array.from({ length: Math.max(1, days) }, (_, i) => {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    return d.getTime();
  });
  const slots = dayWindow ? Array.from({ length: 24 }, (_, h) => new Date(start).setHours(h, 0, 0, 0)) : dayStarts;
  const labels = dayWindow ? slots.map((ts) => formatClockTime(ts, true)) : slots.map((ts) => formatShortDate(ts));
  const titles = dayWindow
    ? slots.map((ts, h) => `${formatClockTime(ts, true)} – ${formatClockTime(new Date(start).setHours(h + 1), true)}`)
    : slots.map((ts) => `${new Date(ts).toLocaleDateString("en-US", { weekday: "short" })}, ${formatShortDate(ts)}`);
  const lastSlot = Math.max(0, slots.filter((s) => s <= shownEnd).length - 1);

  // Each channel's figures over the window, and over the window before (the same days, to the same time).
  const back = (ts: number) => {
    const d = new Date(ts);
    d.setDate(d.getDate() - Math.max(1, days));
    return d.getTime();
  };
  const rows = input.channels.map((c) => ({
    c,
    s: c.stored ? storedChannelStats(c, c.stored, start, shownEnd) : channelStats(c, c.points, start, shownEnd),
    p: c.stored ? storedChannelStats(c, c.stored, back(start), back(shownEnd)) : channelStats(c, c.previousPoints, back(start), back(shownEnd)),
  }));
  const ranged = rows.filter((r) => r.c.range);
  // Each device — never a channel — its channels together: a probe's two, an ambience sensor's temperature and humidity. Its time
  // out of range the time any of them was out; its time in range its share of the time they stood for. Every time figure is theirs.
  const devices = deviceFigures(rows);
  const rangedDevices = devices.filter((d) => d.ranges.length);
  const prevDevices = deviceFigures(rows.map((r) => ({ c: r.c, s: r.p }))).filter((d) => d.ranges.length);
  const sumHeld = rangedDevices.reduce((t, d) => t + d.heldMs, 0);
  const sumOut = rangedDevices.reduce((t, d) => t + d.outMs, 0);
  const prevHeld = prevDevices.reduce((t, d) => t + d.heldMs, 0);
  const prevOut = prevDevices.reduce((t, d) => t + d.outMs, 0);
  const inPct = pct(sumHeld - sumOut, sumHeld);
  const prevPct = pct(prevHeld - prevOut, prevHeld);
  const excursions = ranged.flatMap((r) => r.s.excursions).sort((a, b) => b.start - a.start);
  const prevExcursions = ranged.reduce((t, r) => t + r.p.excursions.length, 0);
  const longest = excursions.reduce<Excursion | null>((m, e) => (!m || e.end - e.start > m.end - m.start ? e : m), null);
  const prevLongestMs = ranged.reduce((m, r) => r.p.excursions.reduce((n, e) => Math.max(n, e.end - e.start), m), 0);
  const ongoing = excursions.filter((e) => e.ongoing && toNow);
  const deviceIds = [...new Set(input.channels.map((c) => c.deviceId))];
  const reporting = new Set(rows.filter((r) => r.s.readings).map((r) => r.c.deviceId));
  const silentDevices = deviceIds.filter((id) => !reporting.has(id)).map((id) => input.channels.find((c) => c.deviceId === id)!.device);
  const unranged = devices.filter((d) => d.readings && d.unranged).length;
  const alwaysIn = rangedDevices.filter((d) => d.readings && d.outMs === 0).length;
  // Each slot's figures, the devices' added up: the time they stood for, out of range, and out each way (too cold, …).
  const slotEnd = (i: number) => (i + 1 < slots.length ? slots[i + 1] : shownEnd);
  const slotFigures = slots.map((ts, i) => {
    const sum = (spans: (d: DeviceFigures) => Span[]) => rangedDevices.reduce((t, d) => t + overlapMs(spans(d), ts, slotEnd(i)), 0);
    return {
      held: sum((d) => d.held),
      out: sum((d) => d.out),
      ways: Object.fromEntries(WAYS.map((w) => [w, sum((d) => d.ways[w])])) as Record<OutWay, number>,
    };
  });
  const slotPct = slotFigures.map((f) => pct(f.held - f.out, f.held));

  // The figures strip: the time in range — its change against the period before, its course a slot — then the excursions.
  const asOf = input.readAt ? `As of ${formatClockTime(input.readAt)}` : undefined;
  // Its change against the period before, as a share of it (the Fuel Reports page's pill): more time in range is good.
  const change = inPct !== null && prevPct ? (inPct - prevPct) / prevPct : null;
  const headline: StatHeadline = {
    label: "Time in range",
    value: pctText(inPct),
    unit: inPct === null ? "" : "%",
    change:
      change === null
        ? undefined
        : {
            text: `${change >= 0 ? "+" : "−"}${Math.abs(change * 100).toFixed(1)}% vs previous period`,
            direction: change > 0.0005 ? "up" : change < -0.0005 ? "down" : "flat",
            tone: change > 0.0005 ? "success" : change < -0.0005 ? "error" : undefined,
          },
    trend: slotPct.slice(0, lastSlot + 1).map((p) => p ?? 100),
    note: asOf,
  };
  const items: StatItem[] = [
    { label: "Excursions", value: String(excursions.length), note: ongoing.length ? `${ongoing.length} ongoing` : undefined, info: "Times a channel went out of range" },
    { label: "Out of range", value: duration(sumOut), info: "Total time out of range, all devices" },
    { label: "Longest excursion", value: longest ? duration(longest.end - longest.start) : "—", note: longest ? longest.device : undefined },
    { label: "Always in range", value: String(alwaysIn), unit: `/ ${rangedDevices.length} devices` },
    { label: "Devices reporting", value: String(reporting.size), unit: `/ ${deviceIds.length}` },
    { label: "Without a range", value: String(unranged), unit: unranged === 1 ? "device" : "devices", info: "Threshold alarm off, so not in time in range" },
  ];
  const versus: StatItem[] = [
    { label: "Time in range", value: pctText(inPct), unit: inPct === null ? "" : "%", caption: `Period before: ${pctText(prevPct)}${prevPct === null ? "" : "%"}` },
    { label: "Excursions", value: String(excursions.length), note: changeText(excursions.length, prevExcursions), caption: `Period before: ${prevExcursions}` },
    { label: "Out of range", value: duration(sumOut), note: changeText(sumOut, prevOut), caption: `Period before: ${duration(prevOut)}` },
    {
      label: "Longest excursion",
      value: longest ? duration(longest.end - longest.start) : "—",
      note: changeText(longest ? longest.end - longest.start : 0, prevLongestMs),
      caption: `Period before: ${prevLongestMs ? duration(prevLongestMs) : "—"}`,
    },
  ];

  // The cards: the devices by their time out of range — its share of the time it reported, its % and its bar the same figure
  // (a full bar: out the whole window) — by their excursions, and those out of range now.
  const worst = devices.filter((d) => d.outMs > 0).sort((a, b) => b.outMs - a.outMs);
  const deviceRows: SummaryRow[] = worst.length
    ? worst.slice(0, CARD_ROWS).map((d) => {
        const share = d.heldMs ? d.outMs / d.heldMs : 0;
        return { label: d.label, sub: d.siteName || undefined, meta: `${Math.round(share * 100)}%`, value: duration(d.outMs), share };
      })
    : [{ label: "Always in range", value: "" }];
  // How often each device went out of range: a probe sitting at its limit goes out again and again, a short while each time.
  // Its excursions' average length beside the count: many short ones (a probe at its limit) or a few long ones.
  const excursionsBy = new Map<string, { n: number; ms: number; label: string; site: string }>();
  excursions.forEach((e) => {
    const had = excursionsBy.get(e.device) ?? { n: 0, ms: 0, label: e.label, site: e.siteName };
    excursionsBy.set(e.device, { ...had, n: had.n + 1, ms: had.ms + e.end - e.start });
  });
  const busiest = [...excursionsBy].sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0]));
  const excursionRows: SummaryRow[] = busiest.length
    ? busiest.slice(0, CARD_ROWS).map(([, x]) => ({
        label: x.label,
        sub: x.site || undefined,
        meta: `avg ${duration(x.ms / x.n)}`,
        value: String(x.n),
        share: x.n / busiest[0][1].n,
      }))
    : [{ label: "No excursions", value: "" }];
  // The sites by their time in range, worst first (an insight's, where the viewer sees more than one).
  const bySite = new Map<string, { held: number; out: number }>();
  rangedDevices.forEach((d) => {
    const v = bySite.get(d.site || "No site") ?? { held: 0, out: 0 };
    v.held += d.heldMs;
    v.out += d.outMs;
    bySite.set(d.site || "No site", v);
  });
  const sites = [...bySite]
    .map(([label, v]) => ({ label, pct: pct(v.held - v.out, v.held) }))
    .filter((x): x is { label: string; pct: number } => x.pct !== null)
    .sort((a, b) => a.pct - b.pct || a.label.localeCompare(b.label));
  // The devices out of range at their latest reading (the window's end, a window in the past): each once — its channel farthest
  // past its limit — the farthest out first; as the ambience cards show a reading: its range where they show the lowest to highest, the reading
  // its figure, and a bar — the range a band, the reading a dot outside it, joined to the limit it's past — on a scale the card's
  // rows of a quantity share (a temperature's, a humidity's).
  const nowList = farthestOut(excursions.filter((e) => e.ongoing), ranged).slice(0, CARD_ROWS);
  const nowChannel = (e: Excursion) => ranged.find((r) => r.c.id === e.channelId);
  const nowScales = new Map<Quantity, (v: number) => number>(
    (["temperature", "humidity"] as Quantity[]).map((q) => [
      q,
      spreadScale(nowList.map(nowChannel).flatMap((r) => (r && r.c.quantity === q ? [r.s.last, r.c.range?.low, r.c.range?.high] : []))),
    ])
  );
  const nowRows: SummaryRow[] = nowList.length
    ? nowList.map((e) => {
        const r = nowChannel(e);
        const reading = r?.s.last ?? null;
        const range = r?.c.range ?? null;
        const at = nowScales.get(r?.c.quantity ?? "temperature")!;
        // The limit it's past: the low one under the range, the high one over it.
        const edge =
          reading === null || !range || range.inverted
            ? reading
            : range.low !== null && reading < range.low
              ? range.low
              : range.high !== null && reading > range.high
                ? range.high
                : reading;
        return {
          label: e.label,
          sub: e.siteName || undefined,
          icon: OUT_WAYS[e.way].icon,
          meta: range ? rangeText(range, "").trim() : "",
          value: reading === null ? "—" : r1(reading),
          unit: reading === null ? undefined : e.unit,
          spread:
            reading === null || edge === null
              ? undefined
              : {
                  from: at(Math.min(reading, edge)),
                  to: at(Math.max(reading, edge)),
                  mark: at(reading),
                  band: range && !range.inverted ? { from: range.low === null ? 0 : at(range.low), to: range.high === null ? 1 : at(range.high) } : undefined,
                },
        };
      })
    : [{ label: "Every device in range", value: "" }];
  const summary: SummaryCard[] = [
    // Each card's note: what it shows — and, where its bar's colours mean something, a line for each colour.
    {
      id: "devices",
      title: "Out of range by device",
      info: "Devices by their time out of range",
      rows: deviceRows,
    },
    {
      id: "excursions",
      title: "Excursions by device",
      info: "How often each device went out of range",
      rows: excursionRows,
    },
    {
      id: "now",
      title: toNow ? "Out of range now" : "Out of range at the end",
      info: `${toNow ? "Devices out of range right now" : "Devices out of range at the window's end"}, farthest out first\nGreen: the acceptable range\nRed: how far the reading is out`,
      rows: nowRows,
    },
  ];

  // The ambience sensors' cards: their time in range, worst first — its course a slot — then their temperature and humidity.
  const ambient = devices.filter((d) => d.ambience);
  const slotWord = dayWindow ? "hour" : "day";
  const ambienceRanked: SummaryRow[] = [...ambient]
    .sort((a, b) => (a.inPct ?? 101) - (b.inPct ?? 101) || a.device.localeCompare(b.device))
    .slice(0, CARD_ROWS)
    .map((d) => {
      // Its time out of range a slot, up to the last shown (a window of a month or less: a bar a slot stays readable).
      const outBy = slots.length <= 31 && d.inPct !== null ? slots.slice(0, lastSlot + 1).map((ts, i) => overlapMs(d.out, ts, slotEnd(i))) : undefined;
      const peak = outBy?.length ? outBy.reduce((at, v, i) => (v > outBy[at] ? i : at), 0) : -1;
      return {
        label: d.label,
        sub: d.siteName || undefined,
        meta: !d.readings ? "No readings" : !d.ranges.length ? "No range set" : undefined,
        value: d.inPct === null ? "—" : pctText(d.inPct),
        unit: d.inPct === null ? undefined : "%",
        share: (d.inPct ?? 0) / 100,
        trend: outBy,
        trendTip: outBy && peak >= 0 && outBy[peak] > 0 ? `Out of range a ${slotWord} · most ${titles[peak]}: ${duration(outBy[peak])}` : undefined,
      };
    });
  // A quantity's line a sensor, by name: its average, its lowest and highest before it, and its bar — its lowest to highest, its
  // average a dot, its range a band — on a scale the card's sensors share (their lowest reading or limit to their highest).
  // Their note: what the card shows, then a line for each colour on its bars.
  const ambienceSpreadInfo = (q: Quantity) =>
    `Each sensor's ${q} over the window\nGreen: the acceptable range\nBlue: its lowest to highest reading\nRed: readings outside the range`;
  const ambienceSpread = (q: Quantity, unit: string): SummaryRow[] => {
    const shown = [...ambient].sort((a, b) => a.device.localeCompare(b.device)).slice(0, 10);
    const at = spreadScale(shown.flatMap((d) => [d.spread[q]?.min, d.spread[q]?.max, d.rangeOf[q]?.low, d.rangeOf[q]?.high]));
    return shown.map((d): SummaryRow => {
      const s = d.spread[q];
      if (!s) {
        return { label: d.label, sub: d.siteName || undefined, meta: "No readings", value: "—", share: 0 };
      }
      const range = d.rangeOf[q];
      const band = range && !range.inverted ? { from: range.low === null ? 0 : at(range.low), to: range.high === null ? 1 : at(range.high) } : undefined;
      return {
        label: d.label,
        sub: d.siteName || undefined,
        meta: `${r1(s.min)}–${r1(s.max)}`,
        value: r1(s.mean),
        unit,
        spread: { from: at(s.min), to: at(s.max), mark: at(s.mean), band },
      };
    });
  };
  const ambience: SummaryCard[] = ambient.length
    ? [
        {
          id: "ambienceInRange",
          title: "Ambience in range",
          info: "Share of time temperature and humidity were both in range",
          rows: ambienceRanked,
        },
        { id: "ambienceTemperature", title: "Ambient temperature", info: ambienceSpreadInfo("temperature"), rows: ambienceSpread("temperature", "°C") },
        { id: "ambienceHumidity", title: "Ambient humidity", info: ambienceSpreadInfo("humidity"), rows: ambienceSpread("humidity", "%") },
      ]
    : [];

  // Hours out of range a slot, each way: too cold and too warm — too dry and too wet with a ranged humidity in the report.
  const shownWays: OutWay[] = ranged.some((r) => r.c.quantity === "humidity") ? WAYS : ["cold", "warm"];
  const outOfRange = {
    categories: labels,
    titles,
    series: shownWays.map((w) => ({ name: OUT_WAYS[w].label, color: OUT_WAYS[w].color, data: slotFigures.map((f) => hours(f.ways[w])) })),
  };

  // The tank probes' temperature channels an hour (a day past QC_HOURLY_MAX_DAYS) — never an ambience sensor's (a room, not a
  // tank): their highest, average and lowest readings; their limits. The Days section's lowest and highest are theirs too.
  const bucket = days <= QC_HOURLY_MAX_DAYS ? HOUR_MS : DAY_MS;
  const temps = rows.filter((r) => r.c.quantity === "temperature" && !r.c.ambience);
  // Each bucket: its readings' highest, sum and count, lowest — from the channels' hours (stored) or readings.
  const buckets = new Map<number, HourStats>();
  temps.forEach((r) =>
    samplesOf(r.c, start, shownEnd).forEach((h) => {
      const b = start + Math.floor((h.ts - start) / bucket) * bucket + bucket / 2;
      const had = buckets.get(b);
      if (had) {
        had.min = Math.min(had.min, h.min);
        had.max = Math.max(had.max, h.max);
        had.sum += h.sum;
        had.n += h.n;
      } else {
        buckets.set(b, { ...h, ts: b });
      }
    })
  );
  const times = [...buckets.keys()].sort((a, b) => a - b);
  const line = (fn: (h: HourStats) => number) => times.map((ts) => ({ ts, value: Math.round(fn(buckets.get(ts)!) * 10) / 10 }));
  // Each limit the one most of the temperature channels use (94 at 21–25 °C, one at 23–25 °C: 21 and 25 drawn).
  const usual = (values: (number | null | undefined)[]): number[] => {
    const counts = new Map<number, number>();
    values.forEach((v) => typeof v === "number" && counts.set(v, (counts.get(v) ?? 0) + 1));
    const top = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
    return top ? [top[0]] : [];
  };
  const limit = "var(--c-bg-major-normal)";
  const temperature = {
    shown: temps.length > 0,
    series: [
      { name: "Highest", color: "var(--c-chart-2)", data: line((h) => h.max) },
      { name: "Average", color: "var(--c-chart-1)", data: line((h) => h.sum / h.n) },
      { name: "Lowest", color: "var(--c-chart-3)", data: line((h) => h.min) },
    ],
    // The range's lower and upper limits, each the one most of the probes' channels use.
    thresholds: [...usual(temps.map((r) => r.c.range?.low)), ...usual(temps.map((r) => r.c.range?.high))].map((v) => ({ value: v, color: limit, label: `${num1(v)} °C` })),
    xMin: start,
    xMax: toNow ? now : end,
  };

  const report: QcReport = {
    insights: qcInsights({ ranged, devices, silentDevices, excursions, ongoing, sites, days }),
    figures: { headline, items },
    versus,
    summary,
    ambience,
    outOfRange,
    temperature,
    details: {
      slots: slots
        .map((ts, i) => {
          const inSlot = temps.flatMap((r) => samplesOf(r.c, ts, slotEnd(i)));
          const lowest = inSlot.length ? Math.min(...inSlot.map((h) => h.min)) : null;
          const highest = inSlot.length ? Math.max(...inSlot.map((h) => h.max)) : null;
          const outMs = slotFigures[i].out;
          return {
            id: String(i),
            slot: titles[i],
            slotSort: i,
            inRange: slotPct[i] === null ? "—" : `${pctText(slotPct[i])}%`,
            inRangeSort: slotPct[i] ?? -1,
            out: duration(outMs),
            outSort: outMs,
            excursions: String(excursions.filter((e) => e.start >= ts && e.start < (i + 1 < slots.length ? slots[i + 1] : shownEnd)).length),
            excursionsSort: excursions.filter((e) => e.start >= ts && e.start < (i + 1 < slots.length ? slots[i + 1] : shownEnd)).length,
            lowest: lowest === null ? "—" : `${num1(lowest)} °C`,
            lowestSort: lowest ?? Number.MAX_SAFE_INTEGER,
            highest: highest === null ? "—" : `${num1(highest)} °C`,
            highestSort: highest ?? -Number.MAX_SAFE_INTEGER,
          };
        })
        .filter((_, i) => i <= lastSlot),
      devices: [...devices]
        .sort((a, b) => Number(b.readings === 0) - Number(a.readings === 0) || (a.inPct ?? 101) - (b.inPct ?? 101) || a.device.localeCompare(b.device))
        .map((d) => ({
          id: d.deviceId,
          device: d.device,
          site: d.site || "—",
          range: d.ranges.length ? d.ranges.join(" · ") : "No range set",
          inRange: d.inPct === null ? "—" : `${pctText(d.inPct)}%`,
          inRangeSort: d.readings === 0 ? -1 : (d.inPct ?? 101),
          out: d.ranges.length && d.readings ? duration(d.outMs) : "—",
          outSort: d.outMs,
          excursions: d.ranges.length && d.readings ? String(d.excursions) : "—",
          excursionsSort: d.excursions,
          longest: d.longestMs ? duration(d.longestMs) : "—",
          longestSort: d.longestMs,
          lowest: d.lowest === null ? "—" : `${num1(Math.round(d.lowest * 10) / 10)} °C`,
          lowestSort: d.lowest ?? Number.MAX_SAFE_INTEGER,
          highest: d.highest === null ? "—" : `${num1(Math.round(d.highest * 10) / 10)} °C`,
          highestSort: d.highest ?? -Number.MAX_SAFE_INTEGER,
          readings: d.readings ? String(d.readings) : "None",
          readingsSort: d.readings,
        })),
      excursions: excursions.map((e, i) => ({
        id: `${e.channelId}|${e.start}|${i}`,
        started: formatDateTime(e.start),
        startedSort: e.start,
        device: e.device,
        channel: e.channel,
        kind: OUT_WAYS[e.way].label,
        tone: OUT_WAYS[e.way].tone,
        icon: OUT_WAYS[e.way].icon,
        duration: e.ongoing && toNow ? `${duration(e.end - e.start)}, ongoing` : duration(e.end - e.start),
        durationSort: e.end - e.start,
        peak: Number.isFinite(e.peak) ? `${num1(Math.round(e.peak * 10) / 10)}${e.unit === "%" ? "%" : ` ${e.unit}`}` : "—",
        peakSort: Number.isFinite(e.peak) ? e.peak : e.kind === "low" ? Number.MAX_SAFE_INTEGER : -Number.MAX_SAFE_INTEGER,
        range: e.range,
      })),
    },
  };
  return report;
}

interface InsightInput {
  /** The ranged channels (an out of range device's reading) and the devices. */
  ranged: { c: ReportChannel; s: ChannelStats }[];
  devices: DeviceFigures[];
  silentDevices: string[];
  excursions: Excursion[];
  ongoing: Excursion[];
  /** The sites by their time in range, worst first. */
  sites: { label: string; pct: number }[];
  days: number;
}

/** A quarter of the day an excursion starts in, by its hour: "12–6 AM", "6 AM–12 PM", "12–6 PM", "6 PM–12 AM". */
const DAY_PARTS = ["12–6 AM", "6 AM–12 PM", "12–6 PM", "6 PM–12 AM"];

/**
 * What stands out across the devices and sites — never a channel by channel breakdown — by fixed rules: a short sentence a card, two
 * lines at most, warnings first, four at most, none repeating the strip under it; a card's `target` the folded section it opens:
 *  - the devices out of range now (the reading, one alone);
 *  - the devices that sent no readings;
 *  - the devices out of range a day or more in all (a window longer than a day) — its specimens' curing in doubt;
 *  - the site with the lowest time in range, under {@link LOW_IN_RANGE_PERCENT}% — only where the viewer sees more than one;
 *  - which way it went: three quarters or more of the time out of range one way — too cold, too warm, too dry or too wet;
 *  - when: half or more of the excursions (eight or more) starting in one quarter of the day ("12–6 AM").
 * Nothing: one card saying so.
 */
export function qcInsights(i: InsightInput): Insight[] {
  const out: Insight[] = [];
  const warnings: Insight[] = [];
  const reading = (v: number | null, unit: string) => (v === null ? "" : ` (${num1(Math.round(v * 10) / 10)}${unit === "%" ? "%" : ` ${unit}`})`);
  // The device farthest out first, as the Out of range now card.
  const outList = farthestOut(i.ongoing, i.ranged);
  const devicesOut = outList.map((e) => e.device);
  if (devicesOut.length) {
    const first = outList[0];
    const now = i.ranged.find((r) => r.c.id === first.channelId)?.s.last ?? null;
    out.push({
      id: "ongoing",
      icon: "warning",
      tone: "error",
      text:
        devicesOut.length === 1
          ? `${devicesOut[0]} out of range now${reading(now, first.unit)}`
          : `${devicesOut.length} devices out of range now: ${devicesOut[0]} +${devicesOut.length - 1}`,
      target: "excursions",
    });
  }
  if (i.silentDevices.length) {
    warnings.push({
      id: "silent",
      icon: "wifi_off",
      tone: "warning",
      text: i.silentDevices.length === 1 ? `No readings from ${i.silentDevices[0]}` : `${i.silentDevices.length} devices sent no readings`,
      target: "devices",
    });
  }
  const dayOut = i.devices.filter((d) => d.outMs >= DAY_MS);
  if (i.days > 1 && dayOut.length) {
    warnings.push({
      id: "day-out",
      icon: "timer",
      tone: "warning",
      text: dayOut.length === 1 ? `${dayOut[0].device} out of range a day or more` : `${dayOut.length} devices out of range a day or more`,
      target: "devices",
    });
  }
  // The lowest site, where there's more than one to compare (most viewers see one: its figure is the strip's).
  const lowSite = i.sites[0];
  if (i.sites.length > 1 && lowSite.pct < LOW_IN_RANGE_PERCENT) {
    warnings.push({
      id: "site",
      icon: "location_on",
      tone: "warning",
      text: `${lowSite.label} lowest site at ${pctText(lowSite.pct)}% in range`,
    });
  }
  out.push(...warnings);
  const byWay = WAYS.map((w) => ({ w, ms: i.devices.reduce((t, d) => t + d.waysMs[w], 0) })).sort((a, b) => b.ms - a.ms);
  const allWays = byWay.reduce((t, x) => t + x.ms, 0);
  if (allWays >= HOUR_MS && byWay[0].ms >= 0.75 * allWays) {
    const way = OUT_WAYS[byWay[0].w];
    out.push({
      id: "way",
      icon: way.icon,
      tone: "info",
      text: `Mostly ${way.label.toLowerCase()}: ${Math.round((byWay[0].ms / allWays) * 100)}% of the time out of range`,
      target: "excursions",
    });
  }
  const parts = [0, 0, 0, 0];
  i.excursions.forEach((e) => parts[Math.floor(new Date(e.start).getHours() / 6)]++);
  const top = parts.indexOf(Math.max(...parts));
  if (i.excursions.length >= 8 && parts[top] * 2 >= i.excursions.length) {
    out.push({
      id: "when",
      icon: "schedule",
      tone: "info",
      text: `${Math.round((parts[top] / i.excursions.length) * 100)}% of excursions start ${DAY_PARTS[top]}`,
      target: "excursions",
    });
  }
  if (out.length) {
    return out.slice(0, 4);
  }
  return [{ id: "calm", icon: "check_circle", tone: "success", text: i.excursions.length ? "Nothing stands out" : "Everything stayed in range" }];
}
