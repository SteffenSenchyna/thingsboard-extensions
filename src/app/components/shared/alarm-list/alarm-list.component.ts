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

import { ChangeDetectorRef, Component, DestroyRef, ElementRef, EventEmitter, Input, NgZone, OnChanges, Output, SimpleChanges, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { SharedModule } from "@shared/public-api";
import { WidgetContext } from "@home/models/widget-component.models";
import { SeverityBarComponent } from "../severity-boxes/severity-bar.component";
import { SEVERITY_BOXES, SeverityBoxesComponent } from "../severity-boxes/severity-boxes.component";
import { SearchBoxComponent } from "../search-box/search-box.component";
import { DataTableCellDirective, DataTableColumn, DataTableComponent } from "../data-table/data-table.component";
import { TB_DATE_AT_TIME, formatDuration } from "../time-format";
import { TipDirective } from "../tip/tip.directive";
import { PHONE_TITLE_ACTIONS, PhoneTitleAction } from "../dashboard/phone-title-actions";
import { inMobileShell } from "../dashboard/mobile-app";
import { isPhoneLayout } from "../dashboard/dashboard-root.directive";
import { SidebarLayoutComponent } from "../sidebar-layout/sidebar-layout.component";
import { CheckFilterComponent } from "../check-filter/check-filter.component";
import { FilterSectionsComponent } from "../filter-sections/filter-sections.component";
import { FilterListOption } from "../filter-list/filter-list.component";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { apiMessage } from "../value-utils";
import { ackAlarm, alarmWriteAllowed, assignAlarm, assigneeInitials, currentAssignee, unassignAlarm } from "../alarm-details/alarm-actions";
import { ActionMenuComponent, ActionMenuItem } from "../action-menu/action-menu.component";
import { findAlarmDetails } from "../alarm-details/alarm-details-dialog.component";

/** One alarm in an {@link AlarmListComponent}. */
export interface AlarmListItem {
  id: string;
  createdTime: number;
  /** Originator entity id — groups the list per device in grouped mode. */
  originatorId: string;
  /** Display name of the originator (group card title). */
  originatorName: string;
  /** Muted line under that title in grouped mode — the originator's owning customer. */
  originatorSub?: string;
  type: string;
  /** ThingsBoard severity, UPPER_CASE (CRITICAL / MAJOR / MINOR / WARNING / …). */
  severity: string;
  cleared: boolean;
  /** Optional extra detail shown after the date (e.g. the reading). */
  detailsData?: string;
  /** Acknowledged (its row's check lit). */
  acknowledged?: boolean;
  /** The user it's assigned to ("" / unset: nobody), and their name. */
  assigneeId?: string;
  assigneeName?: string;
}

/** One originator's card in grouped mode. */
interface AlarmGroup {
  id: string;
  name: string;
  /** The muted line under the name — the first alarm carrying {@link AlarmListItem.originatorSub}. */
  sub: string;
  rows: AlarmListItem[];
}

/** Where a list reports what it sends (the dashboard's toasts). */
export interface AlarmNotices {
  success(message: string): void;
  error(message: string): void;
}

/**
 * Alarm list with a 4-box severity filter (any of them picked; none: every severity) above either one
 * header-less table or, when {@link grouped}, one compact card per originator —
 * or, {@link searchBar} (a phone's alarms page), a search with a filter button
 * over the severities as pills.
 * Each row shows the type, a segmented severity bar, the date and an optional
 * detail, then its actions (ThingsBoard's alarm table's): the assignee (their initials; nobody: "Assign to me"), Acknowledge
 * (a ring, a filled check once acknowledged), and a "more" menu (`tb-action-menu`: Acknowledge, Assign to me / Unassign, Open
 * details, then Clear in red, emitting {@link clear}). The line under the type shows how long the alarm's been active (its start
 * in the bubble); a click on the row opens it out — the reading and message whole. With {@link ctx}, the menu
 * opens the alarm's details (`tb-alarm-details-dialog`, the dashboard root's);
 * acknowledging and assigning are sent from here, a failure a toast in {@link notices}. Who may only look at alarms
 * (`alarmWriteAllowed`) sees the marks alone, no actions. A grouped card's title
 * carries {@link AlarmListItem.originatorSub} (its customer) as a sub-label.
 */
@Component({
  selector: "tb-alarm-list",
  templateUrl: "./alarm-list.component.html",
  styleUrls: ["./alarm-list.component.scss"],
  standalone: true,
  imports: [
    CommonModule,
    SharedModule,
    DataTableComponent,
    DataTableCellDirective,
    SeverityBarComponent,
    SeverityBoxesComponent,
    SearchBoxComponent,
    TipDirective,
    SidebarLayoutComponent,
    CheckFilterComponent,
    FilterSectionsComponent,
    ActionMenuComponent,
  ],
})
export class AlarmListComponent implements OnChanges {
  /** "Sep 21 at 9:05 AM" — the shared 12-hour format. */
  readonly dateFormat = TB_DATE_AT_TIME;
  @Input() alarms: AlarmListItem[] = [];
  @Input() loading = false;
  @Input() ctx: WidgetContext | null = null;
  @Input() notices: AlarmNotices | null = null;
  /** One card per originator (titled with its name) instead of a single table. */
  @Input() grouped = false;
  /**
   * One list of several devices' alarms (a fuel station's: its PLC's and its pumps'): each row names its device
   * ({@link AlarmListItem.originatorName}, "P01") after its time.
   */
  @Input() showOriginator = false;
  /**
   * A phone's alarms page: a search on top (`tb-search-box [capsule]`, an alarm's type, device, site or reading) with a round
   * filter button beside it, which shows the severities as pills under them (`tb-severity-boxes [pills]`) — the IoTA app's app
   * picker's, UniFi's — held there as the list scrolls; not the row of severity boxes.
   */
  @Input() searchBar = false;
  /**
   * The IoTA app's Alarms tab: the search and the filter button in the app's title bar instead (`PHONE_TITLE_ACTIONS`, one
   * capsule there; the search's field over the title bar), the filters in a `tb-sidebar-layout` as every dashboard's: its Filters
   * button beside the search, its Filters page (the severities' check filter), "n Selected" and "Clear Filters".
   */
  @Input() titleSearch = false;
  /** Emits the alarm whose Clear button was pressed. */
  @Output() clear = new EventEmitter<AlarmListItem>();

  /** The viewer may change alarms (acknowledge, assign, clear) — read once {@link ctx} is known; else the marks alone. */
  canWrite = false;
  /** The rows opened out (clicked): their values and message whole. */
  private readonly expanded = new Set<string>();
  /** The rows whose text is cut ("…") as drawn — only these open out ({@link measureCuts}). */
  private readonly cut = new Set<string>();
  private measureQueued = false;

  /** The alarm whose details are open (its row lit). */
  detailsId: string | null = null;
  /** What was changed here before the live alarms say so (acknowledged, assigned), by alarm id. */
  private readonly changes = new Map<string, Partial<AlarmListItem>>();
  /** The "more" menus' items, by what they depend on ({@link menuItems}). */
  private readonly menus = new Map<string, ActionMenuItem[]>();
  private readonly destroyRef = inject(DestroyRef);
  private writeAsked: WidgetContext | null = null;

  readonly columns: DataTableColumn[] = [{ key: "alarm", header: "" }];
  /** The severities picked (UPPER_CASE, any of them); none: every severity. */
  severityFilter: string[] = [];
  /** `searchBar`: the severities' pills shown (its filter button lit). */
  filtersShown = false;
  /** `searchBar`: the search's chips and the text being typed (`tb-search-box`'s), and the two together, lower case. */
  searchChips: string[] = [];
  searchText = "";
  private search: string[] = [];
  /** Alarms after the severity filter and the search. */
  filtered: AlarmListItem[] = [];
  /** {@link filtered} grouped per originator, in order of each one's newest alarm. */
  groups: AlarmGroup[] = [];

  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly cd = inject(ChangeDetectorRef);
  private readonly zone = inject(NgZone);
  private titleActions: { search: PhoneTitleAction } | null = null;
  private removeTitleActions: (() => void) | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.removeTitleActions?.());
    // How long each alarm's been active moves on: the rows redrawn each minute (outside Angular's zone — only this list).
    const destroyRef = inject(DestroyRef);
    this.zone.runOutsideAngular(() => {
      const tick = setInterval(() => this.cd.detectChanges(), 60_000);
      destroyRef.onDestroy(() => clearInterval(tick));
      // The list's width changing (a panel resized, a phone turned) cuts different rows: measured again.
      const resize = new ResizeObserver(() => this.queueMeasure());
      resize.observe(this.host);
      destroyRef.onDestroy(() => resize.disconnect());
    });
  }

  /** How long the alarm's been active: "3d 5h", "12m", "<1m". */
  activeFor(row: AlarmListItem): string {
    return row.createdTime ? formatDuration(Math.max(0, Date.now() - row.createdTime)) : "—";
  }

  isExpanded(row: AlarmListItem): boolean {
    return this.expanded.has(row.id);
  }

  /** It has more to show: some of its text is cut — or it's open (to close it). */
  isExpandable(row: AlarmListItem): boolean {
    return this.expanded.has(row.id) || this.cut.has(row.id);
  }

  /** A click on a row with text cut (or its "More" / "Less"): opened out, or closed again. A row with nothing cut takes none. */
  toggleExpanded(row: AlarmListItem): void {
    if (!this.isExpandable(row)) {
      return;
    }
    if (!this.expanded.delete(row.id)) {
      this.expanded.add(row.id);
    }
    this.cd.markForCheck();
    this.queueMeasure();
  }

  /** Measured on the next frame (the rows drawn): once a frame at most. */
  private queueMeasure(): void {
    if (this.measureQueued) {
      return;
    }
    this.measureQueued = true;
    this.zone.runOutsideAngular(() =>
      requestAnimationFrame(() => {
        this.measureQueued = false;
        this.measureCuts();
      })
    );
  }

  /**
   * Which closed rows have text cut ("…": the title, a value, the message past its two lines) — read from the rows as drawn, so a
   * row gets its "More" only when there's more to show, at any width. Redrawn only when that changes.
   */
  private measureCuts(): void {
    const next = new Set<string>();
    this.host.querySelectorAll<HTMLElement>(".al-cell[data-alarm-id]:not(.al-expanded)").forEach((cell) => {
      const cutHere = Array.from(cell.querySelectorAll<HTMLElement>(".al-clip")).some(
        (el) => el.scrollWidth > el.clientWidth + 1 || el.scrollHeight > el.clientHeight + 1
      );
      if (cutHere) {
        next.add(cell.dataset["alarmId"] ?? "");
      }
    });
    const same = next.size === this.cut.size && [...next].every((id) => this.cut.has(id));
    if (!same) {
      this.cut.clear();
      next.forEach((id) => this.cut.add(id));
      this.cd.detectChanges();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["alarms"]) {
      this.dropSettledChanges();
    }
    if (changes["ctx"] && this.ctx && this.writeAsked !== this.ctx) {
      this.writeAsked = this.ctx;
      alarmWriteAllowed(this.ctx)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((allowed) => {
          this.canWrite = allowed;
          this.cd.markForCheck();
        });
    }
    this.apply();
    if (changes["titleSearch"]) {
      this.syncTitleActions();
    }
  }

  /** `titleSearch`: the search and the filter in the title bar; else gone (the search cleared). */
  private syncTitleActions(): void {
    if (this.titleSearch && !this.titleActions) {
      const search: PhoneTitleAction = {
        id: "alarms-search",
        icon: "search",
        label: "Search Alarms",
        el: this.host,
        run: () => undefined,
        query: "",
        search: (text) => {
          search.query = text;
          this.setSearch(text.split(/\s+/));
          this.cd.markForCheck();
        },
      };
      this.titleActions = { search };
      this.removeTitleActions = PHONE_TITLE_ACTIONS.add(search);
    } else if (!this.titleSearch && this.titleActions) {
      this.removeTitleActions?.();
      this.removeTitleActions = null;
      this.titleActions = null;
      this.filtersShown = false;
      this.setSearch([]);
    }
  }

  /** The Filters page's severities, each with how many alarms it has. */
  get severityOptions(): FilterListOption[] {
    return SEVERITY_BOXES.map((s) => ({
      id: s.value,
      label: s.label,
      count: this.alarms.filter((a) => (a.severity || "").toUpperCase() === s.value).length,
    }));
  }

  setSeverities(values: string[]): void {
    this.severityFilter = values;
    this.apply();
  }

  setSearch(terms: string[]): void {
    this.search = terms.map((t) => t.trim().toLowerCase()).filter((t) => !!t);
    this.apply();
  }

  /** None to list: none at all, or none the filters keep. */
  get emptyText(): string {
    return this.alarms.length && (this.search.length || this.severityFilter.length) ? "No matching alarms" : "No alarms";
  }

  onClear(alarm: AlarmListItem, event?: Event): void {
    this.released(event);
    if (!alarm.cleared) {
      this.clear.emit(alarm);
    }
  }

  /** A row as shown: the live alarm with what was changed here on top. */
  shownRow(row: AlarmListItem): AlarmListItem {
    const change = this.changes.get(row.id);
    return change ? { ...row, ...change } : row;
  }

  /** Rows open the alarm's details (a list given the widget's context). */
  get opensDetails(): boolean {
    return !!this.ctx;
  }

  /**
   * In the IoTA app on a phone: a row is a link, as a settings list's — no actions on it, a chevron at its end, and a tap opens the
   * alarm's details page (where Acknowledge, the assignee and Clear are).
   */
  get linkRows(): boolean {
    return this.opensDetails && inMobileShell() && isPhoneLayout(this.host);
  }

  /** A tap on a row: its details ({@link linkRows}), or opened out (its text cut). */
  rowClick(row: AlarmListItem): void {
    if (this.linkRows) {
      this.openDetails(row);
    } else {
      this.toggleExpanded(row);
    }
  }

  initials(row: AlarmListItem): string {
    return assigneeInitials(this.shownRow(row).assigneeName || "");
  }

  /** Opens the alarm's details in the dashboard root's dialog. */
  openDetails(row: AlarmListItem, event?: Event): void {
    this.released(event);
    const dialog = this.ctx ? findAlarmDetails(this.host) : null;
    if (!dialog) {
      return;
    }
    this.detailsId = row.id;
    dialog.show(this.shownRow(row), {
      clear: (a) => this.onClear(this.alarms.find((x) => x.id === a.id) ?? a),
      changed: (a, change) => this.mark(a.id, change),
    });
    // The row stays lit while its details are open.
    dialog.closedOnce(() => {
      if (this.detailsId === row.id) {
        this.detailsId = null;
        this.cd.markForCheck();
      }
    });
  }

  acknowledge(row: AlarmListItem, event?: Event): void {
    this.released(event);
    const ctx = this.ctx;
    if (!ctx || this.shownRow(row).acknowledged || row.cleared) {
      return;
    }
    this.mark(row.id, { acknowledged: true });
    ackAlarm(ctx, row.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => this.notices?.success("Alarm acknowledged"),
        error: (err) => {
          this.unmark(row.id, "acknowledged");
          this.notices?.error(`Couldn't acknowledge the alarm${apiMessage(err)}`);
        },
      });
  }

  /** Nobody assigned: to the viewer. Assigned: its details, where the assignee is picked. */
  assign(row: AlarmListItem, event: Event): void {
    this.released(event);
    const ctx = this.ctx;
    const me = ctx ? currentAssignee(ctx) : null;
    if (!ctx || !me) {
      return;
    }
    if (this.shownRow(row).assigneeId) {
      this.openDetails(row);
      return;
    }
    this.assignTo(row, true);
  }

  /** To the viewer (`toMe`), or to nobody — the row marked at once, put back if ThingsBoard refuses. */
  private assignTo(row: AlarmListItem, toMe: boolean): void {
    const ctx = this.ctx;
    const me = ctx ? currentAssignee(ctx) : null;
    if (!ctx || !me) {
      return;
    }
    this.mark(row.id, toMe ? { assigneeId: me.id, assigneeName: me.name } : { assigneeId: "", assigneeName: "" });
    (toMe ? assignAlarm(ctx, row.id, me.id) : unassignAlarm(ctx, row.id)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.notices?.success(toMe ? "Alarm assigned" : "Alarm unassigned"),
      error: (err) => {
        this.unmark(row.id, "assigneeId", "assigneeName");
        this.notices?.error(`${toMe ? "Couldn't assign the alarm" : "Couldn't unassign the alarm"}${apiMessage(err)}`);
      },
    });
  }

  /** A row's "more" menu: what applies to it now (kept per state, so the menu's input only changes when the row does). */
  menuItems(row: AlarmListItem): ActionMenuItem[] {
    const v = this.shownRow(row);
    const me = this.ctx ? currentAssignee(this.ctx)?.id ?? "" : "";
    const mine = !!v.assigneeId && v.assigneeId === me;
    const key = [this.canWrite, v.acknowledged, v.cleared, !!v.assigneeId, mine].join("|");
    let items = this.menus.get(key);
    if (!items) {
      items = [];
      if (this.canWrite && !v.acknowledged && !v.cleared) {
        items.push({ id: "ack", label: "Acknowledge", icon: "check" });
      }
      if (this.canWrite && !v.cleared) {
        items.push(mine ? { id: "unassign", label: "Unassign", icon: "person_remove" } : { id: "assign", label: "Assign to me", icon: "person_add" });
      }
      items.push({ id: "details", label: "Open details", icon: "open_in_new" });
      if (this.canWrite && !v.cleared) {
        items.push({ id: "clear", label: "Clear", icon: "close", danger: true, divider: true });
      }
      this.menus.set(key, items);
    }
    return items;
  }

  runAction(row: AlarmListItem, id: string): void {
    switch (id) {
      case "ack":
        this.acknowledge(row);
        break;
      case "assign":
        this.assignTo(row, true);
        break;
      case "unassign":
        this.assignTo(row, false);
        break;
      case "details":
        this.openDetails(row);
        break;
      case "clear":
        this.onClear(row);
        break;
    }
  }

  /** The assign button's bubble: who it's assigned to, or what it does. */
  assignTip(row: AlarmListItem): string {
    const v = this.shownRow(row);
    return v.assigneeId ? `Assigned to ${v.assigneeName || "a user"}` : "Assign to me";
  }

  /**
   * A row button's click: kept off the row (which opens the details), and — clicked with the pointer — the button let go of the
   * keyboard focus, so the row's hover actions hide and no focus ring stays once the pointer leaves (a key press keeps it).
   */
  private released(event?: Event): void {
    if (!event) {
      return;
    }
    event.stopPropagation();
    if ((event as MouseEvent).detail > 0) {
      (event.currentTarget as HTMLElement | null)?.blur();
    }
  }

  private mark(id: string, change: Partial<AlarmListItem>): void {
    this.changes.set(id, { ...this.changes.get(id), ...change });
    this.cd.markForCheck();
  }

  private unmark(id: string, ...keys: (keyof AlarmListItem)[]): void {
    const change = { ...this.changes.get(id) };
    keys.forEach((k) => delete change[k]);
    if (Object.keys(change).length) {
      this.changes.set(id, change);
    } else {
      this.changes.delete(id);
    }
    this.cd.markForCheck();
  }

  /** The live alarms caught up (or the alarm is gone): what was marked here is dropped. */
  private dropSettledChanges(): void {
    for (const [id, change] of [...this.changes]) {
      const live = this.alarms.find((a) => a.id === id);
      const settled = !live || (Object.keys(change) as (keyof AlarmListItem)[]).every((k) => (live[k] ?? "") === (change[k] ?? ""));
      if (settled) {
        this.changes.delete(id);
      }
    }
  }

  /** What the search looks in: the type, the device and its site, the reading, the severity — lower case. */
  private searched(a: AlarmListItem): string {
    const severity = SEVERITY_BOXES.find((s) => s.value === (a.severity || "").toUpperCase())?.label ?? a.severity;
    return [a.type, a.originatorName, a.originatorSub, a.detailsData, severity].join(" ").toLowerCase();
  }

  trackByGroupId(_: number, g: { id: string }): string {
    return g.id;
  }

  severityLabel(severity: string): string {
    return severity ? severity.charAt(0) + severity.slice(1).toLowerCase() : "";
  }

  /** Short readings ("20.2 °C", "95.13%") sit beside the time; anything longer is a message, shown on its own line. */
  isMessage(row: AlarmListItem): boolean {
    return (row.detailsData ?? "").length > 24;
  }

  private apply(): void {
    this.queueMeasure();
    const f = this.severityFilter;
    const terms = this.search;
    this.filtered = this.alarms.filter(
      (a) => (!f.length || f.includes((a.severity || "").toUpperCase())) && (!terms.length || terms.every((t) => this.searched(a).includes(t))),
    );
    const byId = new Map<string, AlarmGroup>();
    for (const a of this.filtered) {
      let g = byId.get(a.originatorId);
      if (!g) {
        g = { id: a.originatorId, name: a.originatorName || "Unknown device", sub: "", rows: [] };
        byId.set(a.originatorId, g);
      }
      if (!g.sub && a.originatorSub) {
        g.sub = a.originatorSub;
      }
      g.rows.push(a);
    }
    this.groups = [...byId.values()];
  }
}
