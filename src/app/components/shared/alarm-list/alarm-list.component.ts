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

import { ChangeDetectorRef, Component, DestroyRef, ElementRef, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { SharedModule } from "@shared/public-api";
import { WidgetContext } from "@home/models/widget-component.models";
import { AlarmSubscriptionNotices, AlarmSubscriptionsComponent } from "../alarm-subscriptions/alarm-subscriptions.component";
import { SegmentOption } from "../segmented-control/segmented-control.component";
import { SeverityBarComponent } from "../severity-boxes/severity-bar.component";
import { SEVERITY_BOXES, SeverityBoxesComponent } from "../severity-boxes/severity-boxes.component";
import { SearchBoxComponent } from "../search-box/search-box.component";
import { TimeframePickerComponent } from "../timeframe-picker/timeframe-picker.component";
import { DataTableCellDirective, DataTableColumn, DataTableComponent } from "../data-table/data-table.component";
import { TB_DATE_AT_TIME } from "../time-format";
import { TipDirective } from "../tip/tip.directive";
import { PHONE_TITLE_ACTIONS, PhoneTitleAction } from "../dashboard/phone-title-actions";
import { SidebarLayoutComponent } from "../sidebar-layout/sidebar-layout.component";
import { CheckFilterComponent } from "../check-filter/check-filter.component";
import { FilterSectionsComponent } from "../filter-sections/filter-sections.component";
import { FilterListOption } from "../filter-list/filter-list.component";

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
}

/** One originator's card in grouped mode. */
interface AlarmGroup {
  id: string;
  name: string;
  /** The muted line under the name — the first alarm carrying {@link AlarmListItem.originatorSub}. */
  sub: string;
  rows: AlarmListItem[];
}

/** A device's list's two views (the picker on top). */
const VIEWS: SegmentOption[] = [
  { id: "alarms", label: "Alarms" },
  { id: "notifications", label: "Notifications" },
];

/**
 * Alarm list with a 4-box severity filter (any of them picked; none: every severity) above either one
 * header-less table or, when {@link grouped}, one compact card per originator —
 * or, {@link searchBar} (a phone's alarms page), a search with a filter button
 * over the severities as pills.
 * Each row shows the type, a segmented severity bar, the date and an optional
 * detail, with a Clear button emitting {@link clear}. A grouped card's title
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
    AlarmSubscriptionsComponent,
    SeverityBarComponent,
    SeverityBoxesComponent,
    SearchBoxComponent,
    TimeframePickerComponent,
    TipDirective,
    SidebarLayoutComponent,
    CheckFilterComponent,
    FilterSectionsComponent,
  ],
})
export class AlarmListComponent implements OnChanges {
  /** "Sep 21 at 9:05 AM" — the shared 12-hour format. */
  readonly dateFormat = TB_DATE_AT_TIME;
  @Input() alarms: AlarmListItem[] = [];
  @Input() loading = false;
  /**
   * The device whose alarms these are (a device's panel): a picker on top
   * then switches between the alarms and the user's notifications for the
   * device's alarms (`tb-alarm-subscriptions` — it reads through {@link ctx}
   * and says why a pick didn't take in {@link notices}). None: the list alone.
   */
  @Input() deviceId: string | null = null;
  @Input() ctx: WidgetContext | null = null;
  @Input() notices: AlarmSubscriptionNotices | null = null;
  /**
   * The devices the device manages too (a fuel station's pumps, whose alarms propagate to it): their alarms in its notifications
   * after its own, `memberLabel` after each ("Pumps"), a pick saved for each of them (`tb-alarm-subscriptions`).
   */
  @Input() memberIds: readonly string[] = [];
  @Input() memberLabel = "";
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

  readonly views = VIEWS;
  /** A device's list: the alarms, or the user's notifications. */
  view = "alarms";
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
  private titleActions: { search: PhoneTitleAction } | null = null;
  private removeTitleActions: (() => void) | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => this.removeTitleActions?.());
  }

  ngOnChanges(changes: SimpleChanges): void {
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

  /** A device's list (its picker and notifications show). */
  get forDevice(): boolean {
    return !!this.ctx && !!this.deviceId;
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

  onClear(alarm: AlarmListItem): void {
    if (!alarm.cleared) {
      this.clear.emit(alarm);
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
