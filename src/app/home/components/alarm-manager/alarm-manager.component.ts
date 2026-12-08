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

import { ChangeDetectorRef, Component, DestroyRef, ElementRef, EventEmitter, Input, NgZone, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { Observable, Subject, of } from "rxjs";
import { catchError, switchMap } from "rxjs/operators";
import { FormsModule } from "@angular/forms";
import { WidgetContext } from "@home/models/widget-component.models";
import { DataTableCellDirective, DataTableColumn, DataTableComponent, DataTableSort } from "../../../components/shared/data-table/data-table.component";
import { SidebarLayoutComponent } from "../../../components/shared/sidebar-layout/sidebar-layout.component";
import { SearchBoxComponent } from "../../../components/shared/search-box/search-box.component";
import { FilterSectionsComponent } from "../../../components/shared/filter-sections/filter-sections.component";
import { FilterSectionComponent } from "../../../components/shared/filter-section/filter-section.component";
import { FilterListComponent, FilterListOption } from "../../../components/shared/filter-list/filter-list.component";
import { CheckFilterComponent } from "../../../components/shared/check-filter/check-filter.component";
import { StatusPillComponent } from "../../../components/shared/status-pill/status-pill.component";
import { SeverityBoxesComponent } from "../../../components/shared/severity-boxes/severity-boxes.component";
import { SeverityBarComponent } from "../../../components/shared/severity-boxes/severity-bar.component";
import { TB_CUSTOM_TIMEFRAME, TB_WINDOW_TIMEFRAMES, TB_WINDOW_TIMEFRAME_OPTIONS, TimeframePickerComponent } from "../../../components/shared/timeframe-picker/timeframe-picker.component";
import { DateRangePickerComponent, TbDateRange } from "../../../components/shared/date-range-picker/date-range-picker.component";
import { SegmentOption } from "../../../components/shared/segmented-control/segmented-control.component";
import { PageViewsComponent } from "../../../components/shared/page-views/page-views.component";
import { SelectComponent } from "../../../components/shared/select/select.component";
import { SkeletonCardComponent } from "../../../components/shared/skeleton-card/skeleton-card.component";
import { AlarmScheduleStore } from "../../../components/shared/access/alarm-schedule";
import { AlarmScheduleComponent } from "../../../components/shared/access/alarm-schedule/alarm-schedule.component";
import { isPhoneLayout } from "../../../components/shared/dashboard/dashboard-root.directive";
import { TipDirective } from "../../../components/shared/tip/tip.directive";
import { AlarmListItem, AlarmNotices } from "../../../components/shared/alarm-list/alarm-list.component";
import { AlarmSites } from "../../../components/shared/alarm-panel/alarm-sites";
import { findAlarmDetails } from "../../../components/shared/alarm-details/alarm-details-dialog.component";
import { currentAssignee } from "../../../components/shared/alarm-details/alarm-actions";
import { DashboardAlarm, alarmSeverityRank, uniqueAlarms } from "../../../components/shared/dashboard/dashboard-alarms";
import { formatDateTime, formatDuration } from "../../../components/shared/time-format";

/** The window picker's first option: every active alarm, whenever it started (the page's default). */
const ALL_TIME = "all";

/** The Alarms page's views: the alarms' table, the Schedule. */
export type AlarmsView = "alarms" | "schedule";

/** The status filter's values. */
const UNACKED = "unacknowledged";
const ACKED = "acknowledged";
const CLEARED = "cleared";

/** How far back "All" reads the cleared alarms (the active ones: whenever they started). */
const CLEARED_ALL_TIME_MS = 30 * 24 * 60 * 60 * 1000;

/** Reads the alarms created in a window that were cleared since (the dashboard's). */
export type ClearedAlarmsLoader = (from: number, to: number) => Observable<DashboardAlarm[]>;

/** The assignee filter's value for nobody, and for the viewer. */
const NOBODY = "__nobody";

/** The filters picked (each empty: everything). */
interface AlarmFilters {
  severities: string[];
  statuses: string[];
  types: string[];
  sites: string[];
  assignees: string[];
}

const NO_FILTERS: AlarmFilters = { severities: [], statuses: [], types: [], sites: [], assignees: [] };

/** A row of the table: the alarm (with what was done to it here, before the live list shows it) and what its columns show. */
interface AlarmRow extends AlarmListItem {
  /** Its site's code ("4R20"); its label alone ("Richmond Lab"; "" when that's the code) — the cell's bubble; both ("Richmond Lab (4R20)") — the filter's. */
  site: string;
  siteName: string;
  siteLabel: string;
  severityLabel: string;
  activeFor: string;
  activeMs: number;
  started: string;
  clearTs?: number | null;
  status: string;
  assignee: string;
}

/** A row's value in the status filter. */
function statusOf(r: AlarmListItem): string {
  return r.cleared ? CLEARED : r.acknowledged ? ACKED : UNACKED;
}

/** "CRITICAL" → "Critical". */
function titleCase(s: string): string {
  return s ? s.charAt(0) + s.slice(1).toLowerCase() : "";
}

/**
 * Home's Alarms page (the alarm panel's "Alarms ›"): every active alarm the user can see — Home's own list, live — in a full-page
 * table, the filters beside it as every dashboard page's (the search; when they started — All, 1D … 1M or a range from the
 * calendar, `tb-timeframe-picker`; the severities' dotted boxes, `tb-severity-boxes`; then Statuses, Assignees, Types and Sites,
 * each counted; "Clear filters"). The Severity column is the same dotted bar (`tb-severity-bar`). The worst first, then the longest active; every column sorts. A row opens the alarm's details
 * (the dashboard root's `tb-alarm-details-dialog`: acknowledge, assign, comment, clear there). A cleared alarm leaves the table —
 * unless Statuses' Cleared is picked: then the alarms created in the window that were cleared since are read ({@link loadCleared};
 * "All": the last 30 days) and listed, their "Active for" how long they were.
 */
@Component({
  selector: "tb-alarm-manager",
  templateUrl: "./alarm-manager.component.html",
  styleUrls: ["./alarm-manager.component.scss"],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    SelectComponent,
    DataTableComponent,
    DataTableCellDirective,
    SidebarLayoutComponent,
    SearchBoxComponent,
    FilterSectionsComponent,
    FilterSectionComponent,
    FilterListComponent,
    CheckFilterComponent,
    StatusPillComponent,
    SeverityBoxesComponent,
    SeverityBarComponent,
    TimeframePickerComponent,
    DateRangePickerComponent,
    TipDirective,
    PageViewsComponent,
    SkeletonCardComponent,
    AlarmScheduleComponent,
  ],
})
export class AlarmManagerComponent implements OnInit, OnChanges, OnDestroy {
  @Input() ctx: WidgetContext | null = null;
  /** Every active alarm the user can see (Home's). */
  @Input() alarms: AlarmListItem[] = [];
  @Input() loading = false;
  /** Reads the cleared alarms in a window (the dashboard's) — none: no Cleared status to pick. */
  @Input() loadCleared: ClearedAlarmsLoader | null = null;
  /** The dashboard's toasts (the details dialog's). */
  @Input() notices: AlarmNotices | null = null;
  /** Clear was pressed (the details dialog's): the dashboard clears it, as from its panel (greyed out at once, then gone). */
  @Output() clear = new EventEmitter<AlarmListItem>();
  /** The page's view: the alarms' table, or the Schedule (the dashboard's, in its URL). */
  @Input() view: AlarmsView = "alarms";
  @Output() viewChange = new EventEmitter<AlarmsView>();
  /** The Schedule's store (the dashboard's; made once the Schedule first shows) — none: the switch still offers it. */
  @Input() schedule: AlarmScheduleStore | null = null;

  readonly viewOptions: SegmentOption[] = [
    { id: "alarms", label: "Alarms", icon: "notifications", tooltip: "Alarms" },
    { id: "schedule", label: "Schedule", icon: "event", tooltip: "Schedule" },
  ];
  /** The Schedule's search box. */
  scheduleTerms: string[] = [];
  scheduleText = "";

  readonly columns: DataTableColumn[] = [
    { key: "severity", header: "Severity", nowrap: true, sortValue: (r) => alarmSeverityRank(r["severity"]), phone: "badge" },
    { key: "type", header: "Alarm", emphasis: "strong", phone: "title" },
    { key: "originatorName", header: "Originator", phone: "sub" },
    // The site by its code ("4R20"), its label in the bubble — every table's site column.
    { key: "site", header: "Site", tooltipKey: "siteName", phone: "sub" },
    { key: "detailsData", header: "Details", emphasis: "muted", truncate: true, phone: "note" },
    { key: "activeFor", header: "Active for", nowrap: true, sortKey: "activeMs", tooltipKey: "started", phone: "trail" },
    { key: "status", header: "Status", nowrap: true, phone: "hide" },
    { key: "assignee", header: "Assignee", nowrap: true, phone: "hide" },
  ];
  readonly searchKeys = ["type", "originatorName", "site", "siteName", "detailsData", "assignee", "severityLabel"];

  rows: AlarmRow[] = [];
  sort: DataTableSort | null = { key: "severity", direction: "desc" };
  searchTerms: string[] = [];
  searchText = "";
  sidebarOpen = true;
  filters: AlarmFilters = NO_FILTERS;

  readonly timeframeOptions: SegmentOption[] = [{ id: ALL_TIME, label: "All" }, ...TB_WINDOW_TIMEFRAME_OPTIONS];
  timeframe = ALL_TIME;
  range: TbDateRange | null = null;
  rangePickerOpen = false;
  rangeAnchor: HTMLElement | null = null;

  statusOptions: FilterListOption[] = [];
  assigneeOptions: FilterListOption[] = [];
  typeOptions: FilterListOption[] = [];
  siteOptions: FilterListOption[] = [];

  /** The cleared alarms in the window (read while Statuses' Cleared is picked), and whether they're being read. */
  cleared: DashboardAlarm[] = [];
  clearedLoading = false;
  private clearedRead = false;
  private readonly clearedReads = new Subject<{ from: number; to: number }>();

  /** The alarm whose details are open (its row lit). */
  detailsId: string | null = null;

  /** What was done to an alarm here (acknowledged, assigned), by id — until the live list shows it. */
  private readonly changes = new Map<string, Partial<AlarmListItem>>();
  private sites: AlarmSites | null = null;
  private all: AlarmRow[] = [];
  private ticker: ReturnType<typeof setInterval> | null = null;
  private readonly cd = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly zone = inject(NgZone);
  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;

  /** A phone's layout: the switch atop the page, not the sidebar's. */
  get phone(): boolean {
    return isPhoneLayout(this.host);
  }

  pickView(id: string): void {
    this.viewChange.emit(id === "schedule" ? "schedule" : "alarms");
  }

  clearScheduleFilters(): void {
    this.scheduleTerms = [];
    this.scheduleText = "";
    this.schedule?.clearFilters();
  }

  ngOnInit(): void {
    this.clearedReads
      .pipe(
        switchMap(({ from, to }) => (this.loadCleared ? this.loadCleared(from, to) : of([])).pipe(catchError(() => of([] as DashboardAlarm[])))),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((alarms) => {
        this.cleared = alarms;
        this.clearedLoading = false;
        this.clearedRead = true;
        this.build();
        this.cd.markForCheck();
      });
    // "Active for" moves on: every minute, outside Angular's zone (nothing else to check).
    this.zone.runOutsideAngular(() => {
      this.ticker = setInterval(() => {
        this.build();
        this.cd.detectChanges();
      }, 60_000);
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.ctx) {
      this.sites ??= new AlarmSites(this.ctx, this.destroyRef, () => {
        this.build();
        this.cd.detectChanges();
      });
      this.sites.read(this.alarms);
    }
    // What the live list now shows needs no mark of its own.
    for (const a of this.alarms) {
      const change = this.changes.get(a.id);
      if (change && Object.entries(change).every(([k, v]) => (a as any)[k] === v)) {
        this.changes.delete(a.id);
      }
    }
    // An alarm cleared meanwhile (here, from its details): among the cleared ones.
    if (changes["alarms"] && !changes["alarms"].firstChange && this.wantsCleared) {
      this.readCleared();
    }
    this.build();
  }

  ngOnDestroy(): void {
    if (this.ticker) {
      clearInterval(this.ticker);
    }
  }

  get hasFilters(): boolean {
    const f = this.filters;
    return !!(this.searchTerms.length || this.timeframe !== ALL_TIME || f.severities.length || f.statuses.length || f.types.length || f.sites.length || f.assignees.length);
  }

  get emptyText(): string {
    return this.hasFilters ? "No alarms match the filters" : "No active alarms";
  }

  setTimeframe(id: string): void {
    this.timeframe = id;
    this.range = null;
    this.readCleared();
    this.applyFilters();
  }

  /** The picker's calendar at it — or closed when it's open. */
  openRangePicker(anchor: HTMLElement): void {
    this.rangeAnchor = anchor;
    this.rangePickerOpen = !this.rangePickerOpen;
  }

  onRangeApplied(range: TbDateRange): void {
    this.rangePickerOpen = false;
    this.timeframe = TB_CUSTOM_TIMEFRAME;
    this.range = range;
    this.readCleared();
    this.applyFilters();
  }

  setSearch(terms: string[]): void {
    this.searchTerms = terms;
  }

  setFilter(key: keyof AlarmFilters, selected: string[]): void {
    const hadCleared = this.wantsCleared;
    this.filters = { ...this.filters, [key]: selected };
    if (this.wantsCleared !== hadCleared) {
      this.readCleared();
    }
    this.applyFilters();
  }

  clearFilters(): void {
    this.searchTerms = [];
    this.searchText = "";
    this.filters = NO_FILTERS;
    this.timeframe = ALL_TIME;
    this.range = null;
    this.readCleared();
    this.applyFilters();
  }

  /** Statuses' Cleared is picked: the cleared alarms are read and listed. */
  private get wantsCleared(): boolean {
    return this.filters.statuses.includes(CLEARED);
  }

  /** The window the alarms started in: the calendar's range, the last day … month, or (All) every time — the cleared, the last 30 days. */
  private window(forCleared = false): { from: number; to: number } {
    const custom = this.timeframe === TB_CUSTOM_TIMEFRAME ? this.range : null;
    const windowMs = TB_WINDOW_TIMEFRAMES.find((t) => t.id === this.timeframe)?.ms ?? (forCleared ? CLEARED_ALL_TIME_MS : 0);
    const now = Date.now();
    return {
      from: custom ? custom.start : windowMs ? now - windowMs : -Infinity,
      to: custom ? custom.end : forCleared ? now : Infinity,
    };
  }

  /** The cleared alarms in the window, read again — or, Cleared not picked, none. */
  private readCleared(): void {
    if (this.wantsCleared && this.loadCleared) {
      this.clearedLoading = true;
      this.clearedReads.next(this.window(true));
    } else if (this.cleared.length || this.clearedLoading || this.clearedRead) {
      this.cleared = [];
      this.clearedLoading = false;
      this.clearedRead = false;
      this.build();
    }
  }

  /** A row: its alarm's details, in the dashboard root's dialog. */
  openRow(row: Record<string, any>): void {
    const dialog = this.ctx ? findAlarmDetails(this.host) : null;
    const alarm = this.alarms.find((a) => a.id === row["id"]) ?? this.cleared.find((a) => a.id === row["id"]);
    if (!dialog || !alarm) {
      return;
    }
    this.detailsId = alarm.id;
    dialog.show(this.withChanges(alarm), {
      clear: (a) => this.clear.emit(this.alarms.find((x) => x.id === a.id) ?? a),
      changed: (a, change) => {
        this.changes.set(a.id, { ...this.changes.get(a.id), ...change });
        this.build();
        this.cd.markForCheck();
      },
    });
    dialog.closedOnce(() => {
      if (this.detailsId === alarm.id) {
        this.detailsId = null;
        this.cd.markForCheck();
      }
    });
  }

  private withChanges<T extends AlarmListItem>(a: T): T {
    const change = this.changes.get(a.id);
    return change ? { ...a, ...change } : a;
  }

  /** The rows from the alarms (with what was done here, and their sites), then the filters' options and the rows shown. */
  private build(): void {
    const now = Date.now();
    // The cleared ones first: an alarm cleared that the live list still holds shows as cleared.
    this.all = uniqueAlarms<AlarmListItem & { clearTs?: number | null }>([...this.cleared, ...this.alarms.filter((a) => !a.cleared)])
      .map((source) => {
        const a = this.withChanges(source);
        const end = a.cleared && a.clearTs ? a.clearTs : now;
        const activeMs = a.createdTime ? Math.max(0, end - a.createdTime) : 0;
        return {
          ...a,
          site: this.sites?.codeOf(a.originatorId) ?? "",
          siteName: this.sites?.nameOf(a.originatorId) ?? "",
          siteLabel: this.sites?.of(a.originatorId) ?? "",
          severityLabel: titleCase(a.severity),
          activeFor: a.createdTime ? formatDuration(activeMs) : "—",
          activeMs,
          started: [a.createdTime ? `Started ${formatDateTime(a.createdTime)}` : "", a.cleared && a.clearTs ? `Cleared ${formatDateTime(a.clearTs)}` : ""]
            .filter((s) => !!s)
            .join(" · "),
          status: a.cleared ? "Cleared" : a.acknowledged ? "Acknowledged" : "Unacknowledged",
          assignee: a.assigneeName || "",
        };
      });
    this.buildOptions();
    this.applyFilters();
  }

  private buildOptions(): void {
    const count = (pick: (r: AlarmRow) => string) => {
      const n = new Map<string, number>();
      this.all.forEach((r) => n.set(pick(r), (n.get(pick(r)) ?? 0) + 1));
      return n;
    };
    const byStatus = count(statusOf);
    this.statusOptions = [
      { id: UNACKED, label: "Unacknowledged", count: byStatus.get(UNACKED) ?? 0 },
      { id: ACKED, label: "Acknowledged", count: byStatus.get(ACKED) ?? 0 },
      // Counted once read (they're read only while it's picked).
      ...(this.loadCleared ? [{ id: CLEARED, label: "Cleared", count: this.clearedRead ? byStatus.get(CLEARED) ?? 0 : undefined }] : []),
    ];
    const me = this.ctx ? currentAssignee(this.ctx) : null;
    const byAssignee = count((r) => r.assigneeId || NOBODY);
    const names = new Map(this.all.filter((r) => r.assigneeId).map((r) => [r.assigneeId as string, r.assignee || "Someone"]));
    this.assigneeOptions = [
      { id: NOBODY, label: "Unassigned", count: byAssignee.get(NOBODY) ?? 0 },
      ...(me && !names.has(me.id) ? [{ id: me.id, label: "Me", count: 0 }] : []),
      ...[...names.entries()]
        .sort((a, b) => (a[0] === me?.id ? -1 : b[0] === me?.id ? 1 : a[1].localeCompare(b[1])))
        .map(([id, name]) => ({ id, label: id === me?.id ? `${name} (me)` : name, count: byAssignee.get(id) ?? 0 })),
    ];
    const listOf = (n: Map<string, number>) =>
      [...n.entries()].filter(([id]) => !!id).sort((a, b) => a[0].localeCompare(b[0])).map(([id, c]) => ({ id, label: id, count: c }));
    this.typeOptions = listOf(count((r) => r.type));
    const siteLabels = new Map(this.all.map((r) => [r.site, r.siteLabel || r.site]));
    this.siteOptions = listOf(count((r) => r.site))
      .map((o) => ({ ...o, label: siteLabels.get(o.id) || o.id }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }

  private applyFilters(): void {
    const f = this.filters;
    const has = (picked: string[], value: string) => !picked.length || picked.includes(value);
    const { from, to } = this.window();
    // No status picked: the active ones (as before Cleared); else those of the statuses picked.
    const statusOk = (r: AlarmRow) => (f.statuses.length ? f.statuses.includes(statusOf(r)) : !r.cleared);
    this.rows = this.all.filter(
      (r) =>
        r.createdTime >= from &&
        r.createdTime <= to &&
        has(f.severities, r.severity.toUpperCase()) &&
        statusOk(r) &&
        has(f.assignees, r.assigneeId || NOBODY) &&
        has(f.types, r.type) &&
        has(f.sites, r.site)
    );
  }
}
