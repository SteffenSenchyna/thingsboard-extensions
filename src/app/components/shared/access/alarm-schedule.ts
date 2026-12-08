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

import { DestroyRef } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { EMPTY, Observable, Subscription, forkJoin, of } from "rxjs";
import { catchError, expand, map, reduce, switchMap } from "rxjs/operators";
import { defaultHttpOptionsFromConfig } from "@core/public-api";
import { WidgetContext } from "@home/models/widget-component.models";
import { QUIET_REQUEST, apiMessage, quietWriteOptions } from "../value-utils";
import type { TbSelectOption } from "../select/select.component";
import type { FilterListOption } from "../filter-list/filter-list.component";
import type { AlarmService } from "@core/http/alarm.service";
import { DashboardAlarm, alarmSeverityRank, clearDashboardAlarm, toDashboardAlarm, uniqueAlarms } from "../dashboard/dashboard-alarms";
import { ManagedPlant, PlantUser, PlantUsersNotices, PlantUsersStore, ScheduleManagement } from "./plant-users";
import { readUserSettings, saveUserSettings } from "../dashboard/dashboard-preferences";

/** The user's settings key of the site last picked on the Schedule page: shown again when the page opens (the URL's wins). */
export const ALARM_SCHEDULE_SITE_SETTING = "alarmScheduleSite";

// An app's Schedule page: one site's month as a calendar — who handles its alarms when (its on-call shifts), and the alarms raised
// there each day. Days are Mountain time; the shifts are kept on the Site asset (server attribute `alarmOnCall`, a list of
// `{"id", "userId", "start": "YYYY-MM-DD", "end": "YYYY-MM-DD"}`, days inclusive, never overlapping; their users' names beside it in
// `alarmOnCallNames`) and the "Alarm On-call" rule chain assigns each new alarm at the site to the user whose shift covers its
// day. An older Site's weekly map (`{"<Monday>": "<userId>"}`) reads as Monday-to-Sunday shifts. Its editors (a tenant
// administrator, a Manager of the region, a market or a site — `scheduleManagementOf`) add, change and delete the shifts; anyone
// else at the app's plants reads them, named from the Site alone.

/** The Site's server attribute: its on-call shifts (a JSON list; an older Site's, a map of weeks by their Mondays). */
export const ALARM_ON_CALL_KEY = "alarmOnCall";
/** The Site's server attribute naming the users its schedule holds (`{"<userId>": "<name, else email>"}`): read by those who can't read users. */
export const ALARM_ON_CALL_NAMES_KEY = "alarmOnCallNames";
/** The weeks' and days' time zone (the Alarm On-call chain's, and the alarms per day's). */
export const ON_CALL_TIME_ZONE = "America/Edmonton";
/** Days a shift is kept after it ends when a Site's schedule is saved (older ones dropped): a year. */
const ON_CALL_KEEP_PAST_DAYS = 365;
/** The action that handles alarms (acknowledge, clear): its roles' users are listed first, the rest (Viewers) after. */
const HANDLES_ALARMS = "alarms.edit";
/** The alarms read a request (a month's are read in pages). */
const ALARMS_PAGE = 1000;
const DAY = 86_400_000;
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const DATE_PARTS = new Intl.DateTimeFormat("en-CA", { timeZone: ON_CALL_TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit" });
const ZONE_PARTS = new Intl.DateTimeFormat("en-US", {
  timeZone: ON_CALL_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

/** A chip's start time, Mountain time as its day ("9:05 AM"). */
const CLOCK = new Intl.DateTimeFormat("en-US", { timeZone: ON_CALL_TIME_ZONE, hour: "numeric", minute: "2-digit", hour12: true });

/** A moment's day in Mountain time, `YYYY-MM-DD`. */
export function onCallDayKey(ts: number): string {
  const parts = DATE_PARTS.formatToParts(new Date(ts));
  const part = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

/** A `YYYY-MM-DD` as a UTC day number (days since 1970-01-01) — the calendar's own arithmetic, no time zone in it. */
function dayNumber(key: string): number {
  return Math.round(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10))) / DAY);
}

function dayKeyOf(dayNo: number): string {
  return new Date(dayNo * DAY).toISOString().slice(0, 10);
}

/** A week's Monday (Mountain time) as `YYYY-MM-DD`, `weeksAhead` from the week of `now`. */
export function onCallWeekKey(now: number, weeksAhead = 0): string {
  const day = dayNumber(onCallDayKey(now));
  const weekday = (day + 3) % 7; // 1970-01-01 a Thursday; Monday 0
  return dayKeyOf(day - weekday + weeksAhead * 7);
}

/** Mountain time's midnight starting a day (`YYYY-MM-DD`), epoch ms. */
function zonedMidnight(key: string): number {
  const utc = dayNumber(key) * DAY;
  const offset = (ts: number) => {
    const p = ZONE_PARTS.formatToParts(new Date(ts));
    const n = (t: string) => Number(p.find((x) => x.type === t)?.value);
    return Date.UTC(n("year"), n("month") - 1, n("day"), n("hour"), n("minute"), n("second")) - Math.floor(ts / 1000) * 1000;
  };
  const guess = utc - offset(utc);
  return utc - offset(guess);
}

/** The Schedule's Statuses filter: ThingsBoard's three alarm statuses (an active one acknowledged or not; cleared). */
export const SCHEDULE_STATUSES: { id: string; label: string }[] = [
  { id: "ACTIVE_UNACK", label: "Active unacknowledged" },
  { id: "ACTIVE_ACK", label: "Active acknowledged" },
  { id: "CLEARED", label: "Cleared" },
];

/** An alarm's status for the Statuses filter. */
function scheduleStatus(a: DashboardAlarm): string {
  return a.cleared ? "CLEARED" : a.acknowledged ? "ACTIVE_ACK" : "ACTIVE_UNACK";
}

/** An on-call shift: a user's days at a site (Mountain time, inclusive); a repeat's shifts share their `series` id. */
export interface OnCallShift {
  id: string;
  userId: string;
  start: string;
  end: string;
  /** The repeat it was made by (its shifts' shared id) — nothing the "Alarm On-call" chain reads. */
  series?: string;
}

/** A new shift's repeat: every 1–4 weeks, the last starting on or before `until`. */
export interface ShiftRepeat {
  everyWeeks: number;
  until: string;
}

/** A change to a shift of a series: it alone, or it and the series' later shifts. */
export type SeriesScope = "one" | "following";

/** A repeat's last start: at most this many days after its first (and after today). */
export const ON_CALL_REPEAT_MAX_DAYS = 365;

/** The panel's Repeat options (weeks between starts; "0" none). */
export const REPEAT_OPTIONS: TbSelectOption[] = [
  { value: "0", label: "Does not repeat" },
  { value: "1", label: "Every week" },
  { value: "2", label: "Every 2 weeks" },
  { value: "3", label: "Every 3 weeks" },
  { value: "4", label: "Every 4 weeks" },
];

/** A shift's piece in a week's row: its first column (0 Monday) and its days there; whether it goes on before / after the row. */
export interface ShiftBar {
  shift: OnCallShift;
  col: number;
  span: number;
  before: boolean;
  after: boolean;
}

const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;

/** A day key's day `n` days on ("2026-12-07", 6 → "2026-12-13"). */
export function onCallDayAfter(key: string, n: number): string {
  return dayKeyOf(dayNumber(key) + n);
}

/** A Site's shifts as stored: the list; an older weekly map as a Monday-to-Sunday shift a week; anything else none. By start. */
export function parseShifts(value: unknown): OnCallShift[] {
  let v = value;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v);
    } catch {
      return [];
    }
  }
  let shifts: OnCallShift[] = [];
  if (Array.isArray(v)) {
    shifts = v
      .filter((e) => e && typeof e === "object")
      .map((e: Record<string, unknown>): OnCallShift => ({
        id: String(e["id"] ?? ""),
        userId: String(e["userId"] ?? ""),
        start: String(e["start"] ?? ""),
        end: String(e["end"] ?? ""),
        ...(e["series"] ? { series: String(e["series"]) } : {}),
      }))
      .filter((e) => !!e.userId && DAY_KEY.test(e.start) && DAY_KEY.test(e.end) && e.start <= e.end)
      .map((e, i) => ({ ...e, id: e.id || `s${i}-${e.start}` }));
  } else if (v && typeof v === "object") {
    shifts = Object.entries(v as Record<string, unknown>)
      .filter(([k, u]) => DAY_KEY.test(k) && typeof u === "string" && !!u)
      .map(([k, u]) => ({ id: `w-${k}`, userId: u as string, start: k, end: onCallDayAfter(k, 6) }));
  }
  return shifts.sort((a, b) => a.start.localeCompare(b.start));
}

/** A new shift's id: short, random. */
function shiftId(): string {
  return Math.random().toString(36).slice(2, 10);
}

/** A Site's names (`alarmOnCallNames`) as stored (a JSON object, or its text); anything else: none. */
function parseSchedule(value: unknown): Record<string, string> {
  let v = value;
  if (typeof v === "string") {
    try {
      v = JSON.parse(v);
    } catch {
      return {};
    }
  }
  if (!v || typeof v !== "object" || Array.isArray(v)) {
    return {};
  }
  return Object.fromEntries(Object.entries(v as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === "string" && !!e[1]));
}

function quiet(params?: Record<string, string>): { headers: any; params: any } {
  return defaultHttpOptionsFromConfig({ ...QUIET_REQUEST, queryParams: params });
}

/** An alarm on the calendar: the shared alarm with its start's clock time. */
export interface ScheduleAlarm extends DashboardAlarm {
  time: string;
}

/** A day of the calendar's grid. */
export interface ScheduleDay {
  key: string;
  day: number;
  /** Its weekday and day ("Mon 7"), a phone's day list's label. */
  label: string;
  inMonth: boolean;
  today: boolean;
  alarms: ScheduleAlarm[];
}

/** A week (a row) of the calendar's grid: its Monday, its days, the on-call shifts across them. */
export interface ScheduleWeek {
  monday: string;
  days: ScheduleDay[];
  bars: ShiftBar[];
}

/**
 * The Schedule page: one site (the sidebar's pick) and a month of it as a calendar — a row a week (Monday to Sunday, Mountain time),
 * its on-call shifts as bars across their days, each day its alarms (the Site's own and those of the devices whose `site` is its
 * code — Alarm Routing's rule) as chips. An editor adds, changes and deletes shifts in the shift panel (`addShift`, `editShift`,
 * `saveShift`, `askDelete`): any of the site's users, those who handle alarms first; saved to the Site's `alarmOnCall` and
 * `alarmOnCallNames`. Its sites and users come from its own {@link PlantUsersStore} on `scheduleManagementOf` (started here).
 */
export class AlarmScheduleStore {
  /** The site shown (its Site's id; "" none yet). */
  siteId = "";
  /** The month shown (Mountain time): its year and month (1–12). */
  year = 0;
  month = 0;
  weeks: ScheduleWeek[] = [];
  /** The site's on-call shifts (by start) and their users' names. */
  shifts: OnCallShift[] = [];
  names: Record<string, string> = {};
  /** The severities shown (the sidebar's boxes, UPPER_CASE; none: every one). */
  severities: string[] = [];
  /** The sidebar's other filters (each none: every one) — statuses ({@link SCHEDULE_STATUSES}), assignees (ids; "" nobody), types — and the search's terms. */
  statuses: string[] = [];
  assignees: string[] = [];
  types: string[] = [];
  searchTerms: string[] = [];
  /** Their options, each counted over the month's alarms under the other filters. */
  statusOptions: FilterListOption[] = [];
  assigneeOptions: FilterListOption[] = [];
  typeOptions: FilterListOption[] = [];
  /** The month's alarms shown (its days', any status, of the severities picked): how many, how many active. */
  monthAlarms = 0;
  monthActive = 0;
  loading = true;
  alarmsLoading = true;
  /** The site's schedule has been read once. */
  read = false;
  /** The site's alarms have been read once (the first view needs them: no count shown and then replaced). */
  alarmsIn = false;
  /** A shift being saved or deleted. */
  saving = false;
  /** The shift panel: open, the shift in it (its id "" a new one) — a copy, edited there. */
  panelOpen = false;
  editing: OnCallShift | null = null;
  /** A shift asked to be deleted (the confirmation's), and whether the series' later shifts go with it. */
  deleteAsk: OnCallShift | null = null;
  deleteScope: SeriesScope = "one";
  /** The site's users who handle alarms, by name: the panel's Person options. */
  options: TbSelectOption[] = [];
  siteOptions: TbSelectOption[] = [];
  yearOptions: TbSelectOption[] = [];
  readonly monthOptions: TbSelectOption[] = MONTHS.map((label, i) => ({ value: String(i + 1), label }));

  notices: PlantUsersNotices = { success: () => undefined, error: () => undefined };
  /** The site picked here: the dashboard writes it in its URL. */
  siteChanged: (siteId: string) => void = () => undefined;
  private started = false;
  private alarms: ScheduleAlarm[] = [];
  private alarmsRead: Subscription | null = null;
  private scheduleRead: Subscription | null = null;
  /** The site the URL named before the sites were in. */
  private wantedSite = "";
  /** The user's settings have been read (their last site, {@link ALARM_SCHEDULE_SITE_SETTING}): the first site waits on them. */
  private savedRead = false;
  private savedReading = false;

  constructor(
    private readonly ctx: WidgetContext,
    private readonly destroyRef: DestroyRef,
    /** The page's sites and users. */
    readonly users: PlantUsersStore,
    /** Re-render the dashboard. */
    private readonly changed: () => void
  ) {
    const [y, m] = onCallDayKey(Date.now()).split("-").map(Number);
    this.year = y;
    this.month = m;
    this.buildGrid();
  }

  /** The sites shown that run the app. */
  get plants(): ManagedPlant[] {
    return this.users.plants;
  }

  get site(): ManagedPlant | null {
    return this.plants.find((p) => p.id === this.siteId) ?? null;
  }

  /** The viewer picks the week's users (a tenant administrator, a Manager); anyone else reads them. */
  get editor(): boolean {
    return !!(this.users.management as Partial<ScheduleManagement>).editor;
  }

  /** Everything the page needs has been read once (its first view is in). */
  get ready(): boolean {
    return this.users.loaded && ((this.read && this.alarmsIn) || !this.plants.length);
  }

  get monthLabel(): string {
    return `${MONTHS[this.month - 1]} ${this.year}`;
  }

  /** The page shows: the sites and users, then the picked site's schedule and the month's alarms. */
  start(): void {
    this.users.start();
    this.started = true;
    this.readSavedSite();
    this.refresh();
  }

  /** Once: the site last picked (the user's settings) — the page opens on it, unless the URL names one. */
  private readSavedSite(): void {
    if (this.savedRead || this.savedReading) {
      return;
    }
    this.savedReading = true;
    readUserSettings(this.ctx, this.destroyRef, (settings) => {
      const saved = typeof settings[ALARM_SCHEDULE_SITE_SETTING] === "string" ? settings[ALARM_SCHEDULE_SITE_SETTING] : "";
      if (saved && !this.wantedSite && !this.siteId) {
        this.wantedSite = saved;
      }
      this.savedRead = true;
      this.refresh();
    });
  }

  /** Once the sites and users are in (or again after they change): the site (the URL's, else the last picked, else the first), its options. */
  refresh(): void {
    if (!this.started || !this.users.loaded || !this.savedRead) {
      return;
    }
    this.siteOptions = this.plants.map((p): TbSelectOption => ({ value: p.id, label: p.code && p.code !== p.label ? `${p.label} (${p.code})` : p.label }));
    const wanted = this.wantedSite || this.siteId;
    const next = this.plants.find((p) => p.id === wanted)?.id ?? this.plants[0]?.id ?? "";
    this.wantedSite = "";
    if (next !== this.siteId) {
      this.siteId = next;
      this.loadSite();
    } else {
      this.buildOptions();
      this.changed();
    }
  }

  /** The URL's site (at start, or as the URL changes): shown once the sites are in. */
  showSite(siteId: string): void {
    if (!siteId || siteId === this.siteId) {
      return;
    }
    if (!this.users.loaded) {
      this.wantedSite = siteId;
      return;
    }
    if (this.plants.some((p) => p.id === siteId)) {
      this.siteId = siteId;
      this.loadSite();
    }
  }

  /** The sidebar's pick. */
  pickSite(ids: string[]): void {
    const id = ids[0];
    if (!id || id === this.siteId) {
      return;
    }
    this.siteId = id;
    this.loadSite();
    this.siteChanged(id);
    saveUserSettings(this.ctx, this.destroyRef, { [ALARM_SCHEDULE_SITE_SETTING]: id });
  }

  // -- the month ----------------------------------------------------------------------------------------

  setYear(value: string | null): void {
    if (value) {
      this.goTo(Number(value), this.month);
    }
  }

  setMonth(value: string | null): void {
    if (value) {
      this.goTo(this.year, Number(value));
    }
  }

  /** A month before (-1) or after (1). */
  step(by: number): void {
    const i = this.year * 12 + (this.month - 1) + by;
    this.goTo(Math.floor(i / 12), (i % 12) + 1);
  }

  /** The year's first (-1) or last (1) month — the month itself already there: the year before or after. */
  jump(to: -1 | 1): void {
    const target = to < 0 ? 1 : 12;
    this.goTo(this.month === target ? this.year + to : this.year, target);
  }

  today(): void {
    const [y, m] = onCallDayKey(Date.now()).split("-").map(Number);
    this.goTo(y, m);
  }

  get isThisMonth(): boolean {
    const [y, m] = onCallDayKey(Date.now()).split("-").map(Number);
    return y === this.year && m === this.month;
  }

  private goTo(year: number, month: number): void {
    if (year === this.year && month === this.month) {
      return;
    }
    this.year = year;
    this.month = month;
    this.buildGrid();
    this.loadAlarms();
  }

  /** The month's grid: from the Monday on or before its 1st to the Sunday on or after its last day. */
  private buildGrid(): void {
    const today = onCallDayKey(Date.now());
    const first = dayNumber(`${this.year}-${String(this.month).padStart(2, "0")}-01`);
    const last = Math.round(Date.UTC(this.month === 12 ? this.year + 1 : this.year, this.month % 12, 1) / DAY) - 1;
    const start = first - ((first + 3) % 7);
    const end = last + (6 - ((last + 3) % 7));
    const weekday = (n: number) => new Date(n * DAY).toLocaleDateString("en-US", { weekday: "short", timeZone: "UTC" });
    this.weeks = [];
    for (let w = start; w <= end; w += 7) {
      this.weeks.push({
        monday: dayKeyOf(w),
        bars: [],
        days: Array.from({ length: 7 }, (_, i): ScheduleDay => {
          const key = dayKeyOf(w + i);
          const day = Number(key.slice(8, 10));
          return { key, day, label: `${weekday(w + i)} ${day}`, inMonth: w + i >= first && w + i <= last, today: key === today, alarms: [] };
        }),
      });
    }
    const years = new Set([this.year - 1, this.year, this.year + 1, Number(today.slice(0, 4))]);
    this.yearOptions = [...years].sort().map((y) => ({ value: String(y), label: String(y) }));
    this.placeAlarms();
    this.placeShifts();
  }

  // -- the site ----------------------------------------------------------------------------------------

  /** The site's options, schedule and the month's alarms. */
  private loadSite(): void {
    // An editor's Person list: the site's users, read now (once a site) — the calendar never waits on them.
    if (this.editor) {
      this.users.usersAt(this.siteId);
    }
    this.buildOptions();
    this.loadSchedule();
    this.loadAlarms();
  }

  /**
   * The signed-in user (an editor may put themself on call though no site role group holds them — a tenant administrator, a
   * region's or market's Manager: ThingsBoard assigns them the site's alarms): their id, name (else email), whether a tenant
   * administrator.
   */
  private get me(): { id: string; name: string; email: string; tenantAdmin: boolean } | null {
    const u = this.ctx.currentUser;
    if (!u?.userId) {
      return null;
    }
    const name = [u.firstName, u.lastName].filter((x) => !!x).join(" ") || u.sub;
    return { id: u.userId, name, email: u.sub, tenantAdmin: u.authority === "TENANT_ADMIN" };
  }

  /** Whether a user's role handles alarms (acknowledge, clear) — a Viewer's doesn't: their alarms are theirs to see, not to act on. */
  handlesAlarms(userId: string): boolean {
    if (this.me?.id === userId) {
      return true;
    }
    const u = this.users.users.find((x) => x.id === userId);
    return !!u && !!this.users.roleOf(u.level)?.actions.includes(HANDLES_ALARMS);
  }

  /**
   * The Person options: the site's users (its site role groups' members) — those whose role handles alarms first, then the rest
   * (Viewers: ThingsBoard assigns them an alarm too), each by name, its note the role and the email.
   */
  private buildOptions(): void {
    const people = this.users.users.filter((u) => u.plantIds.includes(this.siteId));
    const option = (u: PlantUser): TbSelectOption => {
      const role = this.users.roleOf(u.level)?.label ?? "";
      return { value: u.id, label: u.name || u.email, note: [role, u.name ? u.email : ""].filter((x) => !!x).join(" · ") };
    };
    const byName = (a: TbSelectOption, b: TbSelectOption) => a.label.localeCompare(b.label);
    const me = this.me;
    const mine: TbSelectOption[] =
      this.editor && me && !people.some((u) => u.id === me.id)
        ? [{ value: me.id, label: `${me.name} (you)`, note: me.tenantAdmin ? "Tenant administrator" : me.email }]
        : [];
    this.options = [
      ...mine,
      ...people.filter((u) => this.handlesAlarms(u.id)).map(option).sort(byName),
      ...people.filter((u) => !this.handlesAlarms(u.id)).map(option).sort(byName),
    ];
  }

  private loadSchedule(): void {
    this.scheduleRead?.unsubscribe();
    const siteId = this.siteId;
    if (!siteId) {
      this.shifts = [];
      this.names = {};
      this.placeShifts();
      this.loading = false;
      this.read = true;
      this.changed();
      return;
    }
    this.loading = true;
    this.changed();
    this.scheduleRead = this.ctx.http
      .get<{ key: string; value: unknown }[]>(
        `/api/plugins/telemetry/ASSET/${siteId}/values/attributes/SERVER_SCOPE`,
        quiet({ keys: `${ALARM_ON_CALL_KEY},${ALARM_ON_CALL_NAMES_KEY}` })
      )
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (attrs) => {
          this.shifts = parseShifts(attrs?.find((a) => a.key === ALARM_ON_CALL_KEY)?.value);
          this.names = parseSchedule(attrs?.find((a) => a.key === ALARM_ON_CALL_NAMES_KEY)?.value);
          this.placeShifts();
          this.loading = false;
          this.read = true;
          this.changed();
        },
        error: (err) => {
          this.shifts = [];
          this.names = {};
          this.placeShifts();
          this.loading = false;
          this.read = true;
          this.notices.error(`Couldn't load the schedule${apiMessage(err)}`);
          this.changed();
        },
      });
  }

  /**
   * The grid's alarms at the site, any status: the Site's own and its devices' (`site` its code) — two alarm queries over the
   * grid's days (Mountain time), a page at a time.
   */
  private loadAlarms(): void {
    this.alarmsRead?.unsubscribe();
    const site = this.site;
    this.alarms = [];
    this.placeAlarms();
    if (!site || !this.weeks.length) {
      this.alarmsLoading = false;
      this.alarmsIn = true;
      this.changed();
      return;
    }
    this.alarmsLoading = true;
    this.changed();
    const startTs = zonedMidnight(this.weeks[0].monday);
    const endTs = zonedMidnight(dayKeyOf(dayNumber(this.weeks[this.weeks.length - 1].days[6].key) + 1));
    const devices = {
      entityFilter: { type: "entityType", entityType: "DEVICE" },
      keyFilters: [
        {
          key: { type: "SERVER_ATTRIBUTE", key: "site" },
          valueType: "STRING",
          predicate: { type: "STRING", operation: "EQUAL", value: { defaultValue: site.code }, ignoreCase: false },
        },
      ],
    };
    const own = { entityFilter: { type: "entityList", entityType: "ASSET", entityList: [site.id] } };
    this.alarmsRead = forkJoin([this.readAlarms(devices, startTs, endTs), this.readAlarms(own, startTs, endTs)])
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ([a, b]) => {
          this.alarms = uniqueAlarms([...a, ...b].map((x) => toDashboardAlarm(x)))
            .map((x): ScheduleAlarm => ({ ...x, time: CLOCK.format(x.createdTime) }))
            .sort((x, y) => x.createdTime - y.createdTime);
          this.alarmsLoading = false;
          this.alarmsIn = true;
          this.placeAlarms();
          this.changed();
        },
        error: (err) => {
          this.alarmsLoading = false;
          this.alarmsIn = true;
          this.notices.error(`Couldn't load the alarms${apiMessage(err)}`);
          this.changed();
        },
      });
  }

  /** One alarm query's every page. */
  private readAlarms(query: Record<string, unknown>, startTs: number, endTs: number): Observable<any[]> {
    const page = (n: number) =>
      this.ctx.http.post<{ data: any[]; hasNext: boolean }>(
        "/api/alarmsQuery/find",
        {
          ...query,
          pageLink: {
            page: n,
            pageSize: ALARMS_PAGE,
            startTs,
            endTs,
            searchPropagatedAlarms: false,
            sortOrder: { key: { type: "ALARM_FIELD", key: "createdTime" }, direction: "ASC" },
          },
          alarmFields: [],
          entityFields: [],
          latestValues: [],
        },
        quiet()
      );
    let n = 0;
    return page(0).pipe(
      expand((p) => (p?.hasNext && n < 20 ? page(++n) : EMPTY)),
      reduce((all, p) => all.concat(p?.data ?? []), [] as any[])
    );
  }

  /** The sidebar's severity boxes picked: the calendar shows those alarms alone (none: every one). */
  setSeverities(values: string[]): void {
    this.severities = values;
    this.placeAlarms();
    this.changed();
  }

  /** One of the sidebar's lists picked (statuses, assignees, types). */
  setFilter(key: "statuses" | "assignees" | "types", values: string[]): void {
    this[key] = values;
    this.placeAlarms();
    this.changed();
  }

  setSearch(terms: string[]): void {
    this.searchTerms = terms;
    this.placeAlarms();
    this.changed();
  }

  get hasFilters(): boolean {
    return !!(this.severities.length || this.statuses.length || this.assignees.length || this.types.length || this.searchTerms.length);
  }

  /** "Clear filters": every alarm again (the site stays). */
  clearFilters(): void {
    this.severities = [];
    this.statuses = [];
    this.assignees = [];
    this.types = [];
    this.searchTerms = [];
    this.placeAlarms();
    this.changed();
  }

  /** An alarm passes the filters (all but `skip`: a list's own options are counted under the others). */
  private passes(a: ScheduleAlarm, skip?: "severities" | "statuses" | "assignees" | "types"): boolean {
    const has = (picked: string[], value: string) => !picked.length || picked.includes(value);
    const text = `${a.type} ${a.originatorName} ${a.assigneeName ?? ""}`.toLowerCase();
    return (
      (skip === "severities" || has(this.severities, String(a.severity).toUpperCase())) &&
      (skip === "statuses" || has(this.statuses, scheduleStatus(a))) &&
      (skip === "assignees" || has(this.assignees, a.assigneeId || "")) &&
      (skip === "types" || has(this.types, a.type)) &&
      this.searchTerms.every((t) => text.includes(t.toLowerCase()))
    );
  }

  /** The alarms (those passing the filters) into their days; the month's counts; the lists' options, counted. */
  private placeAlarms(): void {
    const byDay = new Map<string, ScheduleAlarm[]>();
    for (const a of this.alarms) {
      if (!this.passes(a)) {
        continue;
      }
      const key = onCallDayKey(a.createdTime);
      byDay.set(key, [...(byDay.get(key) ?? []), a]);
    }
    let count = 0;
    let active = 0;
    const inMonth = new Set<string>();
    for (const w of this.weeks) {
      for (const d of w.days) {
        d.alarms = byDay.get(d.key) ?? [];
        if (d.inMonth) {
          inMonth.add(d.key);
          count += d.alarms.length;
          active += d.alarms.filter((a) => !a.cleared).length;
        }
      }
    }
    this.monthAlarms = count;
    this.monthActive = active;
    // The lists' options: the month's alarms', each counted under the other filters.
    const month = this.alarms.filter((a) => inMonth.has(onCallDayKey(a.createdTime)));
    const counted = (skip: "statuses" | "assignees" | "types", keyOf: (a: ScheduleAlarm) => string) => {
      const n = new Map<string, number>();
      for (const a of month) {
        if (this.passes(a, skip)) {
          n.set(keyOf(a), (n.get(keyOf(a)) ?? 0) + 1);
        }
      }
      return n;
    };
    const byStatus = counted("statuses", scheduleStatus);
    this.statusOptions = SCHEDULE_STATUSES.map((x) => ({ ...x, count: byStatus.get(x.id) ?? 0 }));
    const byAssignee = counted("assignees", (a) => a.assigneeId || "");
    const names = new Map(month.filter((a) => a.assigneeId).map((a) => [a.assigneeId as string, a.assigneeName || this.nameOf(a.assigneeId as string)]));
    const meId = this.ctx.currentUser?.userId ?? "";
    this.assigneeOptions = [
      { id: "", label: "Unassigned", count: byAssignee.get("") ?? 0 },
      ...[...names.entries()]
        .sort((a, b) => (a[0] === meId ? -1 : b[0] === meId ? 1 : a[1].localeCompare(b[1])))
        .map(([id, name]) => ({ id, label: id === meId ? `${name} (me)` : name, count: byAssignee.get(id) ?? 0 })),
    ];
    const byType = counted("types", (a) => a.type);
    this.typeOptions = [...new Set(month.map((a) => a.type))].sort((a, b) => a.localeCompare(b)).map((t) => ({ id: t, label: t, count: byType.get(t) ?? 0 }));
  }

  /** An alarm changed in its details (acknowledged, assigned, cleared): its chip follows at once. */
  markAlarm(id: string, change: Partial<DashboardAlarm>): void {
    this.alarms = this.alarms.map((a) => (a.id === id ? { ...a, ...change } : a));
    this.placeAlarms();
    this.changed();
  }

  /** Clear pressed in an alarm's details: cleared, its chip muted at once (put back on a failure). */
  clearAlarm(id: string): void {
    const alarm = this.alarms.find((a) => a.id === id);
    if (!alarm || alarm.cleared) {
      return;
    }
    const service = this.ctx.$injector.get(this.ctx.servicesMap.get("alarmService")) as AlarmService;
    clearDashboardAlarm(service, this.destroyRef, alarm, {
      config: { ignoreErrors: true },
      onError: (err) => {
        this.placeAlarms();
        this.notices.error(`Couldn't clear the alarm${apiMessage(err)}`);
        this.changed();
      },
    });
    this.placeAlarms();
    this.changed();
  }

  /** A chip's severity rank (0 none … 4 critical): its colour's class. */
  severityRank(a: ScheduleAlarm): number {
    return alarmSeverityRank(a.severity);
  }

  // -- who's on call ------------------------------------------------------------------------------------

  /** The shifts into the weeks' rows: a bar a shift a row it touches (cut at the row's ends, marked as going on). */
  private placeShifts(): void {
    for (const w of this.weeks) {
      const first = w.days[0].key;
      const last = w.days[6].key;
      w.bars = this.shifts
        .filter((x) => x.start <= last && x.end >= first)
        .map((x): ShiftBar => {
          const from = x.start < first ? first : x.start;
          const to = x.end > last ? last : x.end;
          const col = dayNumber(from) - dayNumber(first);
          return { shift: x, col, span: dayNumber(to) - dayNumber(from) + 1, before: x.start < first, after: x.end > last };
        });
    }
  }

  /** A user's name (else email): the users read, else the Site's `alarmOnCallNames`; one it doesn't name, "Unknown user". */
  nameOf(userId: string): string {
    const u = this.users.users.find((x) => x.id === userId);
    const me = this.me;
    return (u ? u.name || u.email : "") || (me?.id === userId ? me.name : "") || this.names[userId] || "Unknown user";
  }

  /** Who's on call on a day ("" nobody). */
  userOn(day: string): string {
    return this.shifts.find((x) => x.start <= day && day <= x.end)?.userId ?? "";
  }

  /**
   * A new shift's panel. An empty day clicked: from that day to its week's Sunday. "Add schedule": this week, Monday to Sunday (a
   * month shown other than this one: its first week's).
   */
  addShift(day?: string): void {
    if (!this.editor || !this.siteId) {
      return;
    }
    const base = day ?? (this.isThisMonth ? onCallDayKey(Date.now()) : `${this.year}-${String(this.month).padStart(2, "0")}-01`);
    const weekday = (dayNumber(base) + 3) % 7;
    const start = day ?? onCallDayAfter(base, -weekday);
    this.editing = { id: "", userId: "", start, end: onCallDayAfter(base, 6 - weekday) };
    this.panelOpen = true;
    this.changed();
  }

  /** A shift's bar clicked: its panel. */
  editShift(shift: OnCallShift): void {
    if (!this.editor) {
      return;
    }
    this.editing = { ...shift };
    this.panelOpen = true;
    this.changed();
  }

  closePanel(): void {
    this.panelOpen = false;
    this.changed();
  }

  /** The shift a pick would overlap (another of the site's), else null. */
  clashOf(shift: OnCallShift): OnCallShift | null {
    return this.shifts.find((x) => x.id !== shift.id && x.start <= shift.end && shift.start <= x.end) ?? null;
  }

  /** A shift's days as words ("Dec 7 – Dec 13, 2026"; one day "Dec 7, 2026"). */
  shiftDays(shift: OnCallShift): string {
    const f = (k: string, year: boolean) =>
      new Date(dayNumber(k) * DAY).toLocaleDateString("en-US", { month: "short", day: "numeric", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" });
    return shift.start === shift.end ? f(shift.start, true) : `${f(shift.start, shift.start.slice(0, 4) !== shift.end.slice(0, 4))} – ${f(shift.end, true)}`;
  }

  /** A repeat's shifts from a first one: a start every `everyWeeks` weeks, the same length, up to `until` and a year on. */
  repeatShifts(first: OnCallShift, repeat: ShiftRepeat): OnCallShift[] {
    const step = repeat.everyWeeks * 7;
    const length = dayNumber(first.end) - dayNumber(first.start);
    const last = Math.min(
      dayNumber(repeat.until),
      dayNumber(first.start) + ON_CALL_REPEAT_MAX_DAYS,
      dayNumber(onCallDayKey(Date.now())) + ON_CALL_REPEAT_MAX_DAYS
    );
    const series = shiftId();
    const out: OnCallShift[] = [];
    for (let d = dayNumber(first.start); d <= last; d += step) {
      out.push({ id: out.length ? shiftId() : first.id || shiftId(), userId: first.userId, start: dayKeyOf(d), end: dayKeyOf(d + length), series });
    }
    return out;
  }

  /** A series' shifts from this one on (by start), this one first. */
  private following(shift: OnCallShift, among: OnCallShift[]): OnCallShift[] {
    return among.filter((x) => x.id === shift.id || (!!shift.series && x.series === shift.series && x.start >= shift.start));
  }

  /**
   * The change a save makes to the stored shifts: the shifts it replaces (by id) and those it puts in. A new or single shift with a
   * repeat: its series; a series' shift, "following": each later one moved by the change of start, the new length and person.
   */
  private saveChange(stored: OnCallShift[], shift: OnCallShift, repeat: ShiftRepeat | null, scope: SeriesScope): { drop: Set<string>; add: OnCallShift[] } {
    const was = stored.find((x) => x.id === shift.id) ?? (shift.id ? this.shifts.find((x) => x.id === shift.id) : undefined);
    if (was?.series && scope === "following") {
      const move = dayNumber(shift.start) - dayNumber(was.start);
      const length = dayNumber(shift.end) - dayNumber(shift.start);
      const later = this.following(was, stored);
      return {
        drop: new Set(later.map((x) => x.id)),
        add: later.map((x) => ({ ...x, userId: shift.userId, start: dayKeyOf(dayNumber(x.start) + move), end: dayKeyOf(dayNumber(x.start) + move + length) })),
      };
    }
    const saved: OnCallShift = { ...shift, id: shift.id || shiftId(), ...(was?.series ? { series: was.series } : {}) };
    return { drop: new Set(shift.id ? [shift.id] : []), add: repeat && !was?.series ? this.repeatShifts(saved, repeat) : [saved] };
  }

  /** The first shift a save would overlap (one it keeps), with the new shift it overlaps; none: null. */
  private clashIn(stored: OnCallShift[], change: { drop: Set<string>; add: OnCallShift[] }): { kept: OnCallShift; added: OnCallShift } | null {
    const kept = stored.filter((x) => !change.drop.has(x.id));
    for (const added of [...change.add].sort((a, b) => a.start.localeCompare(b.start))) {
      const hit = kept.find((x) => x.start <= added.end && added.start <= x.end);
      if (hit) {
        return { kept: hit, added };
      }
    }
    return null;
  }

  /**
   * The panel's Add / Apply: the shift saved (a new one given its id; a repeat its series; a series' shift it alone or it and the
   * later ones) — refused when anything it makes overlaps a shift it keeps, saying which.
   */
  saveShift(shift: OnCallShift, repeat: ShiftRepeat | null = null, scope: SeriesScope = "one"): void {
    const change = this.saveChange(this.shifts, shift, repeat, scope);
    const clash = this.clashIn(this.shifts, change);
    if (clash) {
      const when = change.add.length > 1 ? ` (the one starting ${this.shiftDays({ ...clash.added, end: clash.added.start })})` : "";
      this.notices.error(`It overlaps ${this.nameOf(clash.kept.userId)}'s shift, ${this.shiftDays(clash.kept)}${when}`);
      return;
    }
    const isNew = !shift.id;
    const done = isNew ? (change.add.length > 1 ? `${change.add.length} schedules added` : "Schedule added") : "Schedule saved";
    this.write(
      (stored) => {
        const again = this.saveChange(stored, shift, repeat, scope);
        // Someone else's change meanwhile that the save would now overlap: theirs stands, the save refused.
        if (this.clashIn(stored, again)) {
          throw new Error("it overlaps a shift just changed");
        }
        return [...stored.filter((x) => !again.drop.has(x.id)), ...again.add];
      },
      done,
      true
    );
  }

  /** The panel's Delete: confirmed first (the dashboard's dialog) — a series' shift alone or with its later ones (`scope`). */
  askDelete(shift: OnCallShift, scope: SeriesScope = "one"): void {
    this.deleteAsk = shift;
    this.deleteScope = shift.series ? scope : "one";
    this.changed();
  }

  get deleteMessage(): string {
    const x = this.deleteAsk;
    if (!x) {
      return "";
    }
    const later = this.deleteScope === "following" ? this.following(x, this.shifts).length - 1 : 0;
    return later > 0
      ? `${this.nameOf(x.userId)} won't be on call ${this.shiftDays(x)}, nor the ${later} repeat${later === 1 ? "" : "s"} after it.`
      : `${this.nameOf(x.userId)} won't be on call ${this.shiftDays(x)}.`;
  }

  confirmDelete(): void {
    const x = this.deleteAsk;
    const scope = this.deleteScope;
    this.deleteAsk = null;
    if (x) {
      this.write(
        (stored) => {
          const gone = new Set((scope === "following" ? this.following(x, stored) : [x]).map((y) => y.id));
          return stored.filter((y) => !gone.has(y.id));
        },
        "Schedule deleted",
        true
      );
    }
  }

  /**
   * The Site's shifts changed: read again as stored (someone may have changed another), the change applied, shifts ended more than
   * {@link ON_CALL_KEEP_PAST_DAYS} ago dropped, written as the list with its users' names; the panel closes once saved.
   */
  private write(apply: (stored: OnCallShift[]) => OnCallShift[], done: string, closePanel: boolean): void {
    const siteId = this.siteId;
    if (!this.editor || !siteId || this.saving) {
      return;
    }
    this.saving = true;
    this.changed();
    const oldest = onCallDayAfter(onCallDayKey(Date.now()), -ON_CALL_KEEP_PAST_DAYS);
    this.readStored(siteId)
      .pipe(
        switchMap((stored) => {
          const next = apply(stored)
            .filter((x) => x.end >= oldest)
            .sort((a, b) => a.start.localeCompare(b.start));
          const names = Object.fromEntries(
            [...new Set(next.map((x) => x.userId))].map((id) => [id, this.nameOf(id)]).filter(([, n]) => !!n && n !== "Unknown user")
          );
          return this.ctx.http
            .post(`/api/plugins/telemetry/ASSET/${siteId}/attributes/SERVER_SCOPE`, { [ALARM_ON_CALL_KEY]: next, [ALARM_ON_CALL_NAMES_KEY]: names }, quietWriteOptions())
            .pipe(map(() => ({ next, names })));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: ({ next, names }) => {
          this.saving = false;
          if (this.siteId === siteId) {
            this.shifts = next;
            this.names = names;
            this.placeShifts();
          }
          if (closePanel) {
            this.panelOpen = false;
          }
          this.notices.success(done);
          this.changed();
        },
        error: (err) => {
          this.saving = false;
          this.notices.error(`Couldn't save the schedule${apiMessage(err)}`);
          this.changed();
        },
      });
  }

  /** A Site's shifts as stored now. */
  private readStored(siteId: string): Observable<OnCallShift[]> {
    return this.ctx.http.get<{ key: string; value: unknown }[]>(`/api/plugins/telemetry/ASSET/${siteId}/values/attributes/SERVER_SCOPE`, quiet({ keys: ALARM_ON_CALL_KEY })).pipe(
      map((attrs) => parseShifts(attrs?.find((a) => a.key === ALARM_ON_CALL_KEY)?.value)),
      catchError(() => of(this.shifts))
    );
  }
}
