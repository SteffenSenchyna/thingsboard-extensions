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

import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  HostListener,
  Input,
  OnDestroy,
  OnInit,
  ViewChild,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { SharedModule } from "@shared/public-api";
import {
  AggregationType,
  AliasFilterType,
  AttributeScope,
  DataSortOrder,
  EntityDataQuery,
  EntityFilter,
  EntityKeyType,
  EntityType,
} from "@shared/public-api";
import { Observable, Subscription, asapScheduler, forkJoin, from, of } from "rxjs";
import { catchError, map, mergeMap, observeOn, retry, switchMap, tap, toArray } from "rxjs/operators";
import type { AlarmService } from "@core/http/alarm.service";
import { CopyBoxComponent } from "../../../components/shared/copy-box/copy-box.component";
import { CountMarkComponent } from "../../../components/shared/count-mark/count-mark.component";
import { BatteryMarkComponent, batteryTone } from "../../../components/shared/battery-mark/battery-mark.component";
import { DashboardAlarm, alarmsTab, clearDashboardAlarm, subscribeActiveAlarms } from "../../../components/shared/dashboard/dashboard-alarms";
import { dashboardRailItems, isTenantAdmin, DashboardTheme, readUserSettings } from "../../../components/shared/dashboard/dashboard-preferences";
import { DashboardHost, NestedDashboard, nestedUrlParams, ownsUrlState } from "../../../components/shared/dashboard/nested-dashboard";
import { readDashboardUrlState, watchDashboardUrlState, writeDashboardUrlState } from "../../../components/shared/dashboard/dashboard-url-state";
import { DashboardRootDirective } from "../../../components/shared/dashboard/dashboard-root.directive";
import { byNamePageLink, removeSubscriptions, subscribeLatestChanges } from "../../../components/shared/dashboard/dashboard-subscriptions";
import { TableLinksComponent } from "../../../components/shared/table-links/table-links.component";
import { tableManageOf } from "../../../components/shared/data-table/table-manage";
import { DataTableCellDirective, DataTableColumn, DataTableComponent } from "../../../components/shared/data-table/data-table.component";
import { SidebarLayoutComponent } from "../../../components/shared/sidebar-layout/sidebar-layout.component";
import { NavRailComponent, NavRailItem, railPagesFor } from "../../../components/shared/nav-rail/nav-rail.component";
import { PlantUsersStore, managesApp, plantManagementOf } from "../../../components/shared/access/plant-users";
import { PlantUsersComponent } from "../../../components/shared/access/plant-users/plant-users.component";
import { PlantUsersPanelsComponent } from "../../../components/shared/access/plant-users-panels/plant-users-panels.component";
import { homeAppApplication } from "../../../components/shared/dashboard/home-apps";
import { ToastsComponent } from "../../../components/shared/toasts/toasts.component";
import { FeedbackDialogComponent } from "../../../components/shared/feedback/feedback-dialog/feedback-dialog.component";
import { FEEDBACK_RAIL_ID, feedbackOf } from "../../../components/shared/feedback/feedback.models";
import { DashboardLoadingComponent, FirstLoad } from "../../../components/shared/dashboard-loading/dashboard-loading.component";
import { SkeletonCardComponent } from "../../../components/shared/skeleton-card/skeleton-card.component";
import { SearchBoxComponent } from "../../../components/shared/search-box/search-box.component";
import { FilterSectionComponent } from "../../../components/shared/filter-section/filter-section.component";
import { FilterSectionsComponent } from "../../../components/shared/filter-sections/filter-sections.component";
import { FilterListComponent, FilterListOption } from "../../../components/shared/filter-list/filter-list.component";
import { LOCATION_KEYS, NamedAsset, loadOrganizationNames } from "../../../components/shared/organization/site-locations";
import { siteFilterTree, siteTreeIds } from "../../../components/shared/organization/organization.models";
import { keepsSidePanelOpen } from "../../../components/shared/detail-panel/side-panel-outside-click";
import { EntityDetailPanelComponent, HISTORY_TAB, INSIGHTS_TAB, SETTINGS_TAB } from "../../../components/shared/entity-detail-panel/entity-detail-panel.component";
import { SegmentOption, SegmentedControlComponent } from "../../../components/shared/segmented-control/segmented-control.component";
import { TB_CUSTOM_TIMEFRAME, TB_WINDOW_TIMEFRAMES, TB_WINDOW_TIMEFRAME_OPTIONS, TimeframePickerComponent } from "../../../components/shared/timeframe-picker/timeframe-picker.component";
import { CheckFilterComponent } from "../../../components/shared/check-filter/check-filter.component";
import type { TrendPoint } from "../../../components/shared/trend-chart/trend-chart.component";
import { QcLabReportsComponent } from "../../components/qc-lab-reports/qc-lab-reports.component";
import {
  MAX_HOLD_MS,
  QcReport,
  ReportChannel,
  StoredChannel,
  buildQcReport,
  channelRange,
  parseHourStats,
} from "../../components/qc-lab-reports/qc-lab-reports.models";
import { MetricChartCardComponent, MetricChartSection } from "../../../components/shared/metric-chart-card/metric-chart-card.component";
import { LineChartThreshold } from "../../../components/shared/line-chart/line-chart.component";
import { LorawanSignalCardComponent } from "../../../components/shared/lorawan-signal-card/lorawan-signal-card.component";
import { FigureCardComponent } from "../../../components/shared/figure-card/figure-card.component";
import {
  AttributeSelect,
  DeviceSettingControl,
  DeviceSettingObject,
  DeviceSettingObjectCard,
  DeviceSettingsCardComponent,
} from "../../../components/shared/device-settings-card/device-settings-card.component";
import { ThresholdAlarmRange, thresholdAlarmLines, thresholdAlarmObject } from "../../../components/shared/device-settings-card/threshold-alarm";
import { loadIconFont } from "../../../components/shared/cdn-loader";
import { CardComponent } from "../../../components/shared/card/card.component";
import { ConfirmDialogComponent } from "../../../components/shared/confirm-dialog/confirm-dialog.component";
import { TbDateRange } from "../../../components/shared/date-range-picker/date-range-picker.component";
import { DateFieldComponent } from "../../../components/shared/date-field/date-field.component";
import { DatePickerHostComponent, findDatePickerHost } from "../../../components/shared/date-field/date-picker-host.component";
import { formatDateTime, relativeTime } from "../../../components/shared/time-format";
import { StatusPillComponent } from "../../../components/shared/status-pill/status-pill.component";
import { AlarmListComponent } from "../../../components/shared/alarm-list/alarm-list.component";
import { AlarmPanelComponent } from "../../../components/shared/alarm-panel/alarm-panel.component";
import { WidgetContext } from "@home/models/widget-component.models";
import { QUIET_REQUEST, apiMessage, parseDescription, parseNumber } from "../../../components/shared/value-utils";
import { ProfileIcons, profileIconsOf } from "../../../components/shared/profile-icons/profile-icons";
import {
  HUMIDITY_PROBE_TYPE,
  MONITORED_ASSET_KEY,
  MONITORED_ASSET_NONE,
  MONITORED_ASSET_OPTIONS,
  AMBIENCE_MONITORED_ASSET_OPTIONS,
  PROBE_MONITORED_ASSETS,
  monitoredAssetOf,
} from "../../../components/shared/profile-icons/monitored-asset";
import { TimeMachineState } from "../../../components/shared/time-machine/time-machine-state";
import { TimeMachineDevice } from "../../../components/shared/time-machine/time-machine-events";
import { TimeMachineViewComponent } from "../../../components/shared/time-machine/time-machine-view/time-machine-view.component";
import { TimeMachineSwitchesComponent } from "../../../components/shared/time-machine/time-machine-switches/time-machine-switches.component";
import { TimeMachinePickerComponent } from "../../../components/shared/time-machine/time-machine-picker/time-machine-picker.component";

/** The user settings' prefix of its Time Machine view's switches and window (`qcLabLargeCharts`, `qcLabAlarmsFirst`, `qcLabTimeframe`,
 *  `qcLabRange`) — the "Time Machine" switch itself is never saved. */
const TIME_MACHINE_SETTINGS = "qcLab";

/**
 * The "QC compliance" calculated fields' stored history reaches back to here (2026-07-01, Edmonton midnight: their rebuild's
 * start — before it the probes reported every minute, ~21 million readings, days of the server's time to rebuild): a window (and
 * the one before it) from here on is read from what they store — each device's states, its out of range readings kept and its
 * hours, three light reads — an older one from the raw readings.
 */
const QC_STORED_SINCE = Date.UTC(2026, 6, 1, 6);
/** The Reports page's reads of what's stored at once (each a few kilobytes). */
const REPORT_STORED_READS_AT_ONCE = 24;

/**
 * The Reports page's raw reads cover at most this many days each — a longer window is read in pieces: a month of a device reporting
 * every minute or two in one read takes ~20 s and stops at its 20 000 points (cutting off the window's start), a week's well under a
 * second.
 */
const REPORT_PIECE_DAYS = 7;
/** The Reports page's reads at once (the server speaks HTTP/2: they share one connection). */
const REPORT_READS_AT_ONCE = 12;
/** A piece read this recently is reused: the page opened again, or a window picked again, comes at once. */
const REPORT_PIECE_CACHE_MS = 2 * 60 * 1000;

/**
 * Its pages: the devices (Temperature | Ambience, a button group atop the sidebar), the Reports page and — its Managers' alone
 * (`managersOnly`) — the Users page — its own rail's, and nested, QC Lab's menu in Home's rail.
 */
const QC_PAGES: NavRailItem[] = [
  { id: "devices", label: "Devices", icon: "device_thermostat" },
  { id: "reports", label: "Reports", icon: "analytics" },
  // Its Managers' alone, last and apart (a divider over it).
  { id: "users", label: "Users", icon: "group", managersOnly: true, divider: true },
];
/** QC Lab's Application: the plants it runs at (its Users page's). */
const QC_APPLICATION = homeAppApplication("qc");
const MINUTE = 60_000;
/** Which History form a draft belongs to: the device panel's tab or the bulk editor's. */
type HistoryScope = "device" | "bulk";

/** One History form's in-progress state. */
interface HistoryDraft {
  /** Replay range (epoch ms), or null until picked. */
  range: TbDateRange | null;
  sending: boolean;
  /** When the last request was queued (this session), epoch ms. */
  sentAt: number | null;
}

/** What a device is: a two-channel temperature probe (TS302) or an ambience
 *  sensor (temperature + humidity). Drives its table cell and detail panel. */
type DeviceKind = "probe" | "ambience";
/** A page: the devices' tables (Temperature | Ambience), the Reports page, or the Users page (a Manager's). */
type QcPage = "devices" | "reports" | "users";
/** The pages a Manager's alone. */
const MANAGER_PAGES: QcPage[] = ["users"];

/** One device row in the Devices list. */
interface DeviceRow {
  deviceId: string;
  name: string;
  label: string;
  /** Device profile / type — picks the hardware version's settings wiring. */
  type: string;
  /** Probe (TS302) or ambience sensor — see {@link DeviceKind}. */
  kind: DeviceKind;
  /** Where it is (the location filters, the Site column) — its stored `site` / `market` attributes (codes, "" for none):
   *  the site's code as its filter id, its label; the market's code. */
  siteId: string;
  site: string;
  /** The Site column: the site by its name (its code), its label for the bubble ("" when it's the code). */
  siteCode: string;
  siteLabel: string;
  marketId: string;
  /** Ambience sensors: latest temperature ("21.4 °C") and humidity ("54 %"), or "—". */
  temperature: string;
  humidity: string;
  /** Ambience sensors: the calculated `temperatureAlarm` / `humidityAlarm`
   *  booleans — colour that reading red while true. */
  temperatureAlarm: boolean;
  humidityAlarm: boolean;
  /** Raw readings (null when missing) — what the table columns sort by. */
  chn1Value: number | null;
  chn2Value: number | null;
  temperatureValue: number | null;
  humidityValue: number | null;
  /** The condensed Readings column's sort value: channel 1, or the ambience temperature. */
  readingValue: number | null;
  /** Each reading's latest time (ms), by key (`temperatureChn1`, …; none: absent) — the Reports page's stored states hold to it. */
  readingTs: Record<string, number>;
  alarmCount: number;
  /** Whether a "Channel N Threshold" alarm is active — colours that channel's value. */
  chn1Alarm: boolean;
  chn2Alarm: boolean;
  /** Latest channel temperatures, preformatted with the °C unit (or "—"). */
  tempChn1: string;
  tempChn2: string;
  /** A channel's probe trouble, shown in its reading's place: "No probe" (`probeChnNDisconnected`, TS302 and TS302-V2) or
   *  "Probe fault" (`probeChnNFault`, the TS302-V2's own fault report); "" none. */
  chn1Probe: string;
  chn2Probe: string;
  /** Latest battery level (%), or null when unavailable. */
  battery: number | null;
  /** Timestamp (ms) of the latest battery reading, or null. */
  batteryTs: number | null;
  // Settings-tab data, pre-fetched here so the panel needs no per-click query.
  /** Raw device name (Hostname). */
  deviceName: string;
  /** Raw device label (Name/Alias). */
  deviceLabel: string;
  /** Device description (Note). */
  description: string;
  /** What it monitors (its `monitoredAsset` server attribute: a freezer, an oven, …; {@link MONITORED_ASSET_NONE} none). */
  monitoredAsset: string;
  /** A probe's channel with a temperature-and-humidity probe (`sensorChnNType` "SHT4X"; channel 1 first), else null — such a
   *  probe is an ambience sensor. */
  humidityChannel: 1 | 2 | null;
  /**
   * Where its ambience readings come from — an ambience sensor's `temperature` / `humidity`, a probe with a humidity probe that
   * channel's `temperatureChnN` / `humidityChnN` — and the threshold alarm configs over them ("" none).
   */
  ambienceKeys: AmbienceKeys;
  /** Sensor-channel server attributes. */
  sensorChannel1: string;
  sensorChannel2: string;
  /** Raw SHARED_SCOPE device-setting values, keyed by attribute key. */
  deviceSettings: Record<string, string>;
  /** Raw SHARED_SCOPE JSON-object attributes (calibration, alarms), by key. */
  objectValues: Record<string, unknown>;
  /** SERVER attr: true once all queued config downlinks have been acked. */
  syncState: boolean;
  /** SERVER attr: number of config downlinks queued but not yet acked. */
  downlinkQueue: number;
}

/** An ambience reading's keys: its two readings and the threshold alarm configs over them ("" none). */
interface AmbienceKeys {
  temperature: string;
  humidity: string;
  temperatureConfig: string;
  humidityConfig: string;
}

/** An ambience sensor's own keys (AM102, EM320-TH). */
const AMBIENCE_SENSOR_KEYS: AmbienceKeys = {
  temperature: "temperature",
  humidity: "humidity",
  temperatureConfig: "temperatureAlarmConfig",
  humidityConfig: "humidityAlarmConfig",
};

/** A probe with a humidity probe: that channel's readings and threshold alarms — the channel's shared `temperatureChnNAlarmConfig`
 *  and `humidityChnNAlarmConfig`, both sent down to the sensor (the TS302-V2's codec encodes them). */
function humidityProbeKeys(channel: 1 | 2): AmbienceKeys {
  return {
    temperature: `temperatureChn${channel}`,
    humidity: `humidityChn${channel}`,
    temperatureConfig: `temperatureChn${channel}AlarmConfig`,
    humidityConfig: `humidityChn${channel}AlarmConfig`,
  };
}

/** The probe trouble keys the TS302 / TS302-V2 profiles' calculated fields write, a channel each. */
const PROBE_TROUBLE_KEYS = ["probeChn1Disconnected", "probeChn2Disconnected", "probeChn1Fault", "probeChn2Fault"];

/** A channel's probe trouble, in a reading's place: its fault first, then a missing probe; "" none. */
function probeTrouble(ts: Record<string, { value?: unknown } | undefined>, channel: 1 | 2): string {
  const fault = String(ts[`probeChn${channel}Fault`]?.value ?? "");
  if (fault !== "" && fault !== "none") {
    return "Probe fault";
  }
  return String(ts[`probeChn${channel}Disconnected`]?.value) === "true" ? "No probe" : "";
}

@Component({
  selector: "tb-qc-lab-monitoring-dashboard",
  templateUrl: "./qc-lab-monitoring-dashboard.component.html",
  styleUrls: ["./qc-lab-monitoring-dashboard.component.scss"],
  standalone: true,
  imports: [
    CommonModule,
    SharedModule,
    SegmentedControlComponent,
    DataTableComponent,
    TableLinksComponent,
    DataTableCellDirective,
    CopyBoxComponent,
    SidebarLayoutComponent,
    DashboardRootDirective,
    DashboardLoadingComponent,
    ToastsComponent,
    FeedbackDialogComponent,
    NavRailComponent,
    SearchBoxComponent,
    FilterSectionComponent,
    FilterSectionsComponent,
    FilterListComponent,
    EntityDetailPanelComponent,
    MetricChartCardComponent,
    LorawanSignalCardComponent,
    FigureCardComponent,
    DeviceSettingsCardComponent,
    StatusPillComponent,
    AlarmListComponent,
    AlarmPanelComponent,
    CardComponent,
    ConfirmDialogComponent,
    DateFieldComponent,
    DatePickerHostComponent,
    CountMarkComponent,
    BatteryMarkComponent,
    TimeMachineViewComponent,
    TimeMachineSwitchesComponent,
    TimeMachinePickerComponent,
    TimeframePickerComponent,
    CheckFilterComponent,
    QcLabReportsComponent,
    PlantUsersComponent,
    PlantUsersPanelsComponent,
    SkeletonCardComponent,
  ],
})
export class QcLabMonitoringDashboardComponent implements OnInit, AfterViewInit, OnDestroy, NestedDashboard {
  @Input() ctx: WidgetContext;
  /** Opened inside the Home dashboard (one of its apps): no rail of its own, Home's theme (nested-dashboard.ts). */
  @Input() host: DashboardHost | null = null;

  /** Two-channel temperature probes (device profile names). */
  private readonly probeTypes = ["Milesight-TS302", "Milesight-TS302-V2"];
  /** Ambience sensors — temperature + humidity (device profile names). */
  private readonly ambienceTypes = ["Milesight-AM102", "Milesight-EM320-TH"];
  /** Device types listed by this dashboard (== device profile names). */
  readonly deviceTypes = [...this.probeTypes, ...this.ambienceTypes];

  // -- views + sidebar filter --------------------------------------------------
  /** Nested in Home: its pages, QC Lab's menu in Home's rail (as Fuel's and Asphalt's). */
  static readonly nestedPages: NavRailItem[] = QC_PAGES;
  /** The rail's pages: the devices, then the Reports page — and the Users page, once the viewer is known to manage users at a QC plant. */
  pages: NavRailItem[] = railPagesFor(QC_PAGES, false);
  /** The Users page (a Manager's: the users of the QC plants they manage) — made in ngOnInit. */
  users!: PlantUsersStore;
  /** The page shown: the devices' tables, or the Reports page. */
  page: QcPage = "devices";
  /** The Devices page's list: Temperature | Ambience, the button group atop its sidebar (a phone: atop the page). */
  view: DeviceKind = "probe";
  readonly viewOptions: SegmentOption[] = [
    { id: "probe", label: "Temperature", icon: "device_thermostat", tooltip: "Temperature" },
    { id: "ambience", label: "Ambience", icon: "humidity_percentage", tooltip: "Ambience" },
  ];
  /** Whether the filter sidebar is shown (its edge tab). */
  sidebarOpen = true;
  /** The device table's search (the sidebar box): its chips and text, and both together for the table. */
  deviceSearchTerms: string[] = [];
  deviceSearchText = "";
  deviceSearch: string[] = [];

  // -- the Time Machine view (the shared tb-time-machine-view) ---------------------
  /**
   * Its "Time Machine" switch — the view (a card a device, the window's timeline beside them) in the table's place; never saved: off
   * on every load — "Large charts", "Alarms on top", the window (kept in the user's settings) and the picked time (every chart's
   * pointer: the cards', the device panel's). Made in ngOnInit.
   */
  tm!: TimeMachineState;
  /**
   * The devices shown: the active view's kind, the location filters and the search (the table's own search, done here for the
   * cards) — the Time Machine's cards, and whose events it shows. A field (see {@link tableRows}).
   */
  shownRows: DeviceRow[] = [];
  /** Their cards: each device with its charts (its kind's, with its own alarm thresholds) and what shows it reporting. */
  tmDevices: TimeMachineDevice[] = [];

  /** Rail foot: the alarms (badge = the active count) and the light/dark toggle (icon follows the theme). */
  get railBottomItems(): NavRailItem[] {
    return dashboardRailItems(this.darkMode, this.activeAlarmCount, { themeToggle: isTenantAdmin(this.ctx) });
  }

  onRailBottomClick(id: string): void {
    if (id === "alarms") {
      this.alarmDialogOpen = !this.alarmDialogOpen; // a second click closes it
    } else if (id === FEEDBACK_RAIL_ID) {
      feedbackOf(this.ctx).show("QC Lab");
    } else if (id === "theme") {
      this.toggleTheme();
    }
  }
  /** The Organization's sites by code — their labels for the devices' stored location (read once). */
  private siteByCode = new Map<string, NamedAsset>();
  /** The Site filter (site codes; none checked = all): the shared site tree — each market › its sites (`siteFilterTree`). */
  selectedSites: string[] = [];
  siteFilterOptions: FilterListOption[] = [];
  /** The Asset types filter, the Temperature list's (what the probes monitor — a kind's id, {@link MONITORED_ASSET_NONE} the devices without one; none checked = all). */
  selectedAssets: string[] = [];
  assetFilterOptions: FilterListOption[] = [];
  /** Devices (of both kinds) passing the location filters — what the alarms
   *  panel and header badge cover. */
  scopedRows: DeviceRow[] = [];
  /**
   * Rows the active view's table shows: its kind of device, location-filtered.
   * A field, not a getter: the table resets and re-measures on every new `rows`
   * reference, so a fresh array per change-detection pass loops forever.
   */
  tableRows: DeviceRow[] = [];

  /** The light / dark theme: the user's pick, or the system's (shared with the other dashboards). */
  theme!: DashboardTheme;
  get darkMode(): boolean {
    return !!this.theme?.dark;
  }
  // Each view's table: wide screens get one column per field (like the fuel
  // tables); narrow ones the condensed Device + Readings pair. The Device
  // column shows the device's profile icon before its name.
  readonly probeColumns: DataTableColumn[] = [
    { key: "name", header: "Device", iconOf: (r) => this.rowIcon(r as DeviceRow), iconAlways: true },
    { key: "imei", phone: "hide", header: "DevEUI", sortKey: "label" },
    { key: "site", phone: "sub", header: "Site", sortKey: "siteCode", tooltipKey: "siteLabel" },
    { key: "chn1", phone: "meta", header: "Channel 1", sortKey: "chn1Value" },
    { key: "chn2", phone: "meta", header: "Channel 2", sortKey: "chn2Value" },
    { key: "battery", phone: "meta", header: "Battery" },
    { key: "alarmCount", phone: "trail", header: "Alarms" },
  ];
  readonly ambienceColumns: DataTableColumn[] = [
    { key: "name", header: "Device", iconOf: (r) => this.rowIcon(r as DeviceRow), iconAlways: true },
    { key: "imei", phone: "hide", header: "DevEUI", sortKey: "label" },
    { key: "site", phone: "sub", header: "Site", sortKey: "siteCode", tooltipKey: "siteLabel" },
    { key: "temperature", phone: "meta", header: "Temperature", sortKey: "temperatureValue" },
    { key: "humidity", phone: "meta", header: "Humidity", sortKey: "humidityValue" },
    { key: "battery", phone: "meta", header: "Battery" },
    { key: "alarmCount", phone: "trail", header: "Alarms" },
  ];
  readonly compactColumns: DataTableColumn[] = [
    { key: "name", header: "Device", iconOf: (r) => this.rowIcon(r as DeviceRow), iconAlways: true },
    // Probe: both channel temperatures; ambience: temperature + humidity.
    { key: "readings", header: "Readings", align: "right", sortKey: "readingValue" },
  ];
  /** Content area narrower than {@link compactBreakpoint} — condensed table. */
  compact = false;
  /** Content width (px) below which the table switches to the condensed layout. */
  private readonly compactBreakpoint = 760;
  @ViewChild("content") private contentEl?: ElementRef<HTMLElement>;
  /** The root's phone layout (tbDashboardRoot): on a phone, the list alone (its search and filters in the sidebar's sheet) — no Time Machine. */
  @ViewChild(DashboardRootDirective, { static: true }) private root?: DashboardRootDirective;
  /** The dashboard's toasts (in its root): a request that fails says why there. */
  @ViewChild("toasts", { static: true }) private toasts?: ToastsComponent;
  private contentObserver?: ResizeObserver;

  get probeTableColumns(): DataTableColumn[] {
    return this.compact ? this.compactColumns : this.probeColumns;
  }

  get ambienceTableColumns(): DataTableColumn[] {
    return this.compact ? this.compactColumns : this.ambienceColumns;
  }
  devicesRows: DeviceRow[] = [];
  devicesLoading = false;
  /** The devices' first read is in: the Time Machine view's placeholder cards until then (not on every live reload after). */
  devicesLoaded = false;
  /** Currently selected device shown in the detail panel (null when closed). */
  selectedDevice: DeviceRow | null = null;
  /** Whether the right-side device detail panel is open. */
  detailOpen = false;
  // tb-metric-chart-card owning its own timeseries subscription/cache/spinner.
  /** Window shared by the Insights tab's chart cards (Metrics + Signal) — bound
   *  two-way on both, so picking a window on either mirrors to the other. */
  insightsTimeframe = "1D";
  metricsCharts: MetricChartSection[] = [
    {
      chartTitle: "Temperature",
      unit: "°C",
      // Baseline range; the axis grows past it when readings/thresholds fall outside.
      yMin: 18,
      yMax: 28,
      keys: [
        { name: "temperatureChn1", label: "Channel 1", color: "var(--c-chart-1)" },
        { name: "temperatureChn2", label: "Channel 2", color: "var(--c-chart-2)" },
      ],
    },
  ];
  /** Insights charts for an ambience sensor (its own telemetry keys). */
  ambienceCharts: MetricChartSection[] = [
    {
      chartTitle: "Temperature",
      unit: "°C",
      yMin: 18,
      yMax: 28,
      fill: true,
      keys: [{ name: "temperature", label: "Temperature", color: "var(--c-chart-1)" }],
    },
    {
      chartTitle: "Humidity",
      unit: "%",
      // 20–80 % while every reading and limit is in it, 0–100 % once one isn't.
      yRanges: [
        [20, 80],
        [0, 100],
      ],
      fill: true,
      keys: [{ name: "humidity", label: "Humidity", color: "var(--c-chart-2)" }],
    },
  ];
  /** Stable map of the selected device's channel attributes for the settings card. */
  sensorChannelValues: Record<string, string> = {};
  // Settings tab: device settings mapped to SHARED_SCOPE attributes.
  readonly deviceSettingControls: DeviceSettingControl[] = [
    {
      kind: "toggle",
      key: "historyEnable",
      label: "History",
      info: "Keeps readings on the device through outages, for history requests.",
    },
    {
      kind: "segmented",
      key: "temperatureUnitDisplay",
      label: "Temperature unit",
      options: [
        { value: "celsius", label: "°C" },
        { value: "fahrenheit", label: "°F" },
      ],
    },
    {
      kind: "segmented",
      key: "timeDisplay",
      label: "Time format",
      options: [
        { value: "12_hour", label: "12H" },
        { value: "24_hour", label: "24H" },
      ],
    },
    {
      kind: "slider",
      key: "reportInterval",
      label: "Report interval",
      min: 1,
      max: 1440,
      step: 1,
      unit: "min",
      info: "How often it sends data.",
    },
    {
      kind: "slider",
      key: "retransmitInterval",
      label: "Retransmission interval",
      min: 30,
      max: 1200,
      step: 10,
      unit: "s",
      info: "Time between resent packets.",
    },
    {
      kind: "buttons",
      key: "timeZone",
      label: "Time zone",
      options: [
        { value: "UTC-7", label: "UTC-7", tooltip: "Vancouver" },
        { value: "UTC-6", label: "UTC-6", tooltip: "Edmonton" },
      ],
    },
  ];
  /** Stable map of the selected device's SHARED_SCOPE settings for the settings card. */
  deviceSettingsValues: Record<string, string | number | boolean> = {};

  // Metric charts (Insights tab) — each card is a self-contained
  /** Stable map of the selected device's object-attribute values for the settings card. */
  objectValues: Record<string, unknown> = {};
  /** Whether the Devices table shows its multi-select checkbox column. */
  selectMode = false;
  /** Device IDs checked in the table's multi-select column. */
  selectedDeviceIds: string[] = [];
  /** Bulk editor content mounted — from open until its slide-out ends. */
  bulkPanelRendered = false;
  /** Bulk editor heading ("4 devices"), fixed at open so it doesn't read
   *  "0 devices" while sliding out after a save clears the selection. */
  bulkPanelName = "";
  /** Whether the bulk-settings panel (right sidebar) is open. */
  bulkEditOpen = false;
  /** The bulk panel reuses the entity detail panel with a single Settings tab. */
  readonly bulkTabs: SegmentOption[] = [
    SETTINGS_TAB,
    HISTORY_TAB,
  ];

  // Settings tab: SHARED_SCOPE JSON-object attributes (Calibration + Alarms).
  alarmsRows: DashboardAlarm[] = [];
  alarmsLoading = false;
  /** Whether the alarms side panel is open. */
  alarmDialogOpen = false;
  /** Alarms of the listed devices, named by device display name (alarms panel —
   *  the shared tb-alarm-list groups them per device and filters by severity). */
  panelAlarms: DashboardAlarm[] = [];
  /** The selected device's alarms (detail panel's Alarms tab). */
  detailAlarms: DashboardAlarm[] = [];
  /** Cards for the single-device panel — reporting variant per selected device.
   *  Assigned in the constructor: the card-definition fields live further down
   *  the class, so a field initializer here would read them as undefined. */
  detailObjectCards: DeviceSettingObjectCard[] = [];
  /** Active-alarm tally per device (resolved from the alarm subscription). */
  private deviceAlarmCount = new Map<string, number>();
  /** Per-device active "Channel N Threshold" alarm flags (colours the temp value). */
  private deviceChannelAlarms = new Map<string, { chn1: boolean; chn2: boolean }>();
  /** The device table, so its selection can be cleared when the panel closes. */
  @ViewChild("deviceTable") private deviceTable?: DataTableComponent;
  // Settings tab: sensor-channel dropdowns mapped to SERVER_SCOPE attributes.
  private readonly channelOptions = [
    { value: "temperatureProbe", label: "Temperature probe" },
    { value: "contactSwitch", label: "Contact switch" },
    { value: "none", label: "None" },
  ];
  readonly sensorChannelSelects: AttributeSelect[] = [
    { key: "sensorChannel1", label: "Channel 1", options: this.channelOptions },
    { key: "sensorChannel2", label: "Channel 2", options: this.channelOptions },
  ];
  // Temperature fields show °C/°F based on the Temperature unit button group.
  private readonly tempUnitFrom = { key: "temperatureUnitDisplay", map: { celsius: "°C", fahrenheit: "°F" } };
  // Calibration: temperatureChnNCalibrationSettings = {enable, calibrationValue}.
  private readonly calibrationFields: DeviceSettingControl[] = [
    { kind: "toggle", key: "enable", label: "Enable" },
    { kind: "slider", key: "calibrationValue", label: "Calibration value", min: -10, max: 10, step: 1, unitFrom: this.tempUnitFrom },
  ];
  // Threshold alarm: temperatureChnNAlarmConfig = {enable, alarmReleaseEnable,
  // condition, thresholdMin, thresholdMax, alarmReportingTimes, alarmReportingInterval}.
  // The per-channel card edits the threshold fields; the reporting fields live
  // Mutation alarm: temperatureChnNMutationAlarmConfig = {enable, mutation}.
  private readonly mutationFields: DeviceSettingControl[] = [
    { kind: "toggle", key: "enable", label: "Enable" },
    { kind: "slider", key: "mutation", label: "Mutation value", min: 0, max: 20, step: 1, unitFrom: this.tempUnitFrom },
  ];
  // Alarm reporting: the release/reporting sub-fields of temperatureChnNAlarmConfig,
  // in the shared "Alarm reporting" card below (written to both channels).
  // The shared threshold alarm's settings: its switch, Condition, and the limit(s) the condition reads.
  private readonly thresholdRange: ThresholdAlarmRange = { min: -40, max: 80, unitFrom: this.tempUnitFrom };
  // Two hardware versions store the alarm-reporting settings differently:
  //  - Milesight-TS302 (V1): inside each channel's temperatureChnNAlarmConfig
  //    ({alarmReleaseEnable, alarmReportingTimes, alarmReportingInterval}).
  //  - Milesight-TS302-V2: globally, as a flat alarmReleaseEnable attribute
  // edited once and applied to both channels' configs (values shown from channel 1).
  private readonly alarmReportingFields: DeviceSettingControl[] = [
    {
      kind: "toggle",
      key: "alarmReleaseEnable",
      label: "Alarm release",
      info: "Sends a clear message once the reading is back in range.",
    },
    {
      kind: "slider",
      key: "alarmReportingTimes",
      label: "Reporting times",
      min: 1,
      max: 5,
      step: 1,
      info: "Alarm messages sent per trigger.",
    },
    {
      kind: "slider",
      key: "alarmReportingInterval",
      label: "Reporting interval",
      min: 1,
      max: 10,
      step: 1,
      unit: "min",
      info: "Time between alarm reports while it lasts.",
    },
  ];
  //    plus alarmConfig = {alarmCounts, alarmInterval}.
  private readonly v2Type = "Milesight-TS302-V2";
  private readonly v1Type = "Milesight-TS302";
  /** V2 alarm reporting: same UI, bound to the global attributes natively. */
  private readonly alarmReportingFieldsV2: DeviceSettingControl[] = [
    { ...this.alarmReportingFields[0], flatKey: "alarmReleaseEnable" },
    { ...this.alarmReportingFields[1], key: "alarmCounts" },
    { ...this.alarmReportingFields[2], key: "alarmInterval" },
  ];
  /**
   * Bulk alarm reporting: one set of controls, routed per hardware version on
   * save — V1 devices get the values inside both channel configs, V2 devices
   * get the global alarmConfig (renamed fields) + flat alarmReleaseEnable.
   */
  private readonly bulkReportingCard: DeviceSettingObjectCard = {
    title: "Alarm reporting",
    flatFields: true,
    groups: [
      {
        objects: [
          {
            key: "temperatureChn1AlarmConfig",
            label: "",
            fields: this.alarmReportingFields,
            targets: [
              { key: "temperatureChn1AlarmConfig", deviceTypes: [this.v1Type] },
              { key: "temperatureChn2AlarmConfig", deviceTypes: [this.v1Type] },
              {
                key: "alarmConfig",
                deviceTypes: [this.v2Type],
                fieldMap: { alarmReportingTimes: "alarmCounts", alarmReportingInterval: "alarmInterval" },
                omitFields: ["alarmReleaseEnable"],
              },
              { key: "alarmReleaseEnable", flatField: "alarmReleaseEnable", deviceTypes: [this.v2Type] },
            ],
          },
        ],
      },
    ],
  };
  /** Cards for the bulk editor — reporting routed per device on save.
   *  Assigned in the constructor (see detailObjectCards). */
  bulkObjectCards: DeviceSettingObjectCard[] = [];
  private readonly calibrationCard: DeviceSettingObjectCard = {
    title: "Calibration",
    info: "A fixed offset added to each channel's reading.",
    flatFields: true,
    groups: [
      {
        objects: [{ key: "temperatureChn1CalibrationSettings", label: "Channel 1", gateKey: "enable", fields: this.calibrationFields }],
      },
      {
        objects: [{ key: "temperatureChn2CalibrationSettings", label: "Channel 2", gateKey: "enable", fields: this.calibrationFields }],
      },
    ],
  };
  private readonly thresholdCard: DeviceSettingObjectCard = {
    title: "Threshold alarm",
    info: "Alarms when the reading crosses its min or max.",
    flatFields: true,
    groups: [
      {
        objects: [thresholdAlarmObject("temperatureChn1AlarmConfig", "Channel 1", this.thresholdRange)],
      },
      {
        objects: [thresholdAlarmObject("temperatureChn2AlarmConfig", "Channel 2", this.thresholdRange)],
      },
    ],
  };
  private readonly mutationCard: DeviceSettingObjectCard = {
    title: "Mutation alarm",
    info: "Alarms when the reading jumps more than the set amount between samples.",
    flatFields: true,
    groups: [
      {
        objects: [{ key: "temperatureChn1MutationAlarmConfig", label: "Channel 1", gateKey: "enable", fields: this.mutationFields }],
      },
      {
        objects: [{ key: "temperatureChn2MutationAlarmConfig", label: "Channel 2", gateKey: "enable", fields: this.mutationFields }],
      },
    ],
  };
  private alarmService: AlarmService;
  private alarmsSubscription: any;
  private devicesSubscription: any;
  // without re-querying on every individual message.
  private devicesRefreshTimer?: any;
  /** 1s ticker (runs only while the panel is open) so "Updated Xs ago" counts up. */
  private clockTimer?: any;

  // -- History: historical-data request (device panel tab + bulk editor tab) --
  /** One draft per form — the device panel's History tab and the bulk editor's. */
  historyDrafts: Record<HistoryScope, HistoryDraft> = {
    device: { range: null, sending: false, sentAt: null },
    bulk: { range: null, sending: false, sentAt: null },
  };
  /** Confirm-dialog gate in front of sending a request. */
  historyConfirmOpen = false;
  historyConfirmScope: HistoryScope = "device";

  constructor(private cd: ChangeDetectorRef, private destroyRef: DestroyRef) {
    // Built here (not as field initializers) so they're independent of the
    // card-definition fields' declaration order — the constructor always runs
    // after every field initializer.
    this.detailObjectCards = this.cardsWithReporting(this.reportingCard("v1"));
    this.bulkObjectCards = this.cardsWithReporting(this.bulkReportingCard);
  }

  /** The device profiles' icons (shared, one per widget) — set in ngOnInit. */
  private icons!: ProfileIcons;

  /** A device's icon: its profile's (its `type` names it) — the devices' default until it's known. */
  deviceIcon(type: string | null | undefined): string {
    return this.icons.of("device", type);
  }

  /** A row's icon: what a temperature probe monitors (a freezer's snowflake, an oven's), else its profile's. */
  rowIcon(row: DeviceRow | null | undefined): string {
    const asset = row && this.isProbeType(row) ? monitoredAssetOf(row.monitoredAsset) : null;
    return asset?.icon ?? this.deviceIcon(row?.type);
  }

  /** A TS302 / TS302-V2 (its settings, channels, history replay and downlinks) — on the Ambience list too with a humidity probe. */
  isProbeType(row: DeviceRow | null | undefined): boolean {
    return !!row && this.probeTypes.includes(row.type);
  }

  /** The Settings tab's "Asset type" select (the identity card's; the bulk editor's own card): what the sensor monitors. */
  readonly monitoredAssetSelects: AttributeSelect[] = [{ key: MONITORED_ASSET_KEY, label: "Asset type", options: MONITORED_ASSET_OPTIONS }];
  /** A probe with a humidity probe (an ambience sensor): the ambience kinds (a room). */
  readonly ambienceAssetSelects: AttributeSelect[] = [
    { key: MONITORED_ASSET_KEY, label: "Asset type", options: AMBIENCE_MONITORED_ASSET_OPTIONS },
  ];

  /** A device's Asset type select: a temperature probe's kinds, or with a humidity probe on a channel the ambience kinds. */
  assetSelectsFor(row: DeviceRow | null | undefined): AttributeSelect[] {
    return row?.humidityChannel ? this.ambienceAssetSelects : this.monitoredAssetSelects;
  }
  /** No identity selects (the bulk editor on the Ambience list) — one array, never a fresh one a check. */
  readonly noSelects: AttributeSelect[] = [];

  /** Whether the selected device has a pending (queued) settings downlink. */
  get settingsQueued(): boolean {
    return this.selectedDevice?.syncState === false;
  }

  /** Tabs for the single-device detail panel — the Alarms (bell) tab carries a
   *  live count badge of the selected device's active alarms. */
  get detailTabs(): SegmentOption[] {
    if (!this.isProbeType(this.selectedDevice)) {
      // No channel settings or history replay on ambience sensors (a probe with a humidity probe keeps its own).
      return [
        INSIGHTS_TAB,
        alarmsTab(this.selectedDevice?.alarmCount ?? 0),
        SETTINGS_TAB,
      ];
    }
    return [
      INSIGHTS_TAB,
      alarmsTab(this.selectedDevice?.alarmCount ?? 0),
      HISTORY_TAB,
      SETTINGS_TAB,
    ];
  }


  /** Current downlinkQueue per device id (from the live table subscription), so the
   *  bulk form can increment each device's queue accurately. */
  get deviceQueues(): Record<string, number> {
    return this.devicesRows.reduce((acc, r) => {
      acc[r.deviceId] = r.downlinkQueue;
      return acc;
    }, {} as Record<string, number>);
  }

  /** Device type per id — the bulk editor routes alarm-reporting saves by it. */
  get deviceTypesById(): Record<string, string> {
    return this.devicesRows.reduce((acc, r) => {
      acc[r.deviceId] = r.type;
      return acc;
    }, {} as Record<string, string>);
  }

  /** Number of active alarms (drives the header badge) — every alarm of a device
   *  the Devices table shows, regardless of the severity filter. */
  get activeAlarmCount(): number {
    return this.scopedAlarms.length;
  }

  /** Alarms belonging to the location-filtered devices (both views). */
  private get scopedAlarms(): DashboardAlarm[] {
    const ids = new Set(this.scopedRows.map((r) => r.deviceId));
    return this.alarmsRows.filter((a) => ids.has(a.originatorId));
  }

  /** All SHARED_SCOPE object/flat attribute keys the settings cards can read
   *  (for prefetch), across both hardware versions — deduped. */
  private get objectAttributeKeys(): string[] {
    const cards = [...this.cardsWithReporting(this.reportingCard("v1")), this.reportingCard("v2"), ...this.cardsWithReporting(this.reportingCard("v2"), 1), ...this.cardsWithReporting(this.reportingCard("v2"), 2)];
    const keys = cards.flatMap((c) => c.groups.flatMap((g) => g.objects.flatMap((o) => [o.key, ...(o.fields.map((f) => f.flatKey).filter(Boolean) as string[])])));
    return [...new Set(keys)];
  }

  /** Entity filter selecting the configured device type(s). */
  private get deviceFilter(): EntityFilter {
    return {
      type: AliasFilterType.deviceType,
      deviceTypes: this.deviceTypes,
      deviceNameFilter: "",
    };
  }

  /** Open the detail panel for a clicked device row. */
  onDeviceRowClick(row: Record<string, any>): void {
    if (this.detailOpen && this.selectedDevice?.deviceId === (row as DeviceRow).deviceId) {
      this.closeDetail(); // the highlighted row again: close, like any click off the panel
      return;
    }
    this.selectedDevice = row as DeviceRow;
    this.detailOpen = true;
    this.resetHistoryRequest("device"); // the tab's draft belongs to one device
    this.syncSettingsInputs();
    this.applyDetailAlarms();
    this.startClock();
  }

  /**
   * The probes table's Manage (`tb-table-links`, the standard footer): "Manage" checks rows — "Edit (n)" opens the bulk editor
   * for the checked devices, "Select all (n)" covers the rows passing the search, "Done" ends it.
   */
  readonly manage = tableManageOf({
    managing: () => this.selectMode,
    selectedCount: () => this.selectedDeviceIds.length,
    allChecked: () => this.deviceTable?.allFilteredChecked ?? false,
    count: () => this.deviceTable?.checkableCount ?? this.tableRows.length,
    start: () => this.startManage(),
    end: () => this.endManage(),
    toggleAll: () => this.toggleSelectAll(),
  });

  /** Manage: the rows take checkboxes (the open device's panel closes, as every table's Manage). */
  private startManage(): void {
    this.selectMode = true;
    if (this.detailOpen) {
      this.closeDetail();
    }
  }

  /** Done: the checks go, the bulk panel closes. */
  private endManage(): void {
    this.selectMode = false;
    this.clearDeviceSelection();
    this.bulkEditOpen = false;
  }

  /** Track the checked device rows for bulk editing. */
  onDeviceSelectionChange(rows: Record<string, any>[]): void {
    this.selectedDeviceIds = rows.map((r) => r["deviceId"] as string);
  }

  /** "Select all (n)": every row passing the search checked — all checked already: none. */
  toggleSelectAll(): void {
    if (this.deviceTable?.allFilteredChecked) {
      this.deviceTable.clearChecked();
    } else {
      this.deviceTable?.checkAll(true);
    }
  }

  /** Open the bulk-settings panel for the checked devices. */
  openBulkEdit(): void {
    if (this.selectedDeviceIds.length) {
      this.resetHistoryRequest("bulk"); // a fresh draft per bulk session
      this.bulkPanelRendered = true;
      this.bulkPanelName = `${this.selectedDeviceIds.length} devices`;
      this.bulkEditOpen = true;
    }
  }

  /** Close the bulk-settings panel without clearing the selection. */
  closeBulkEdit(): void {
    this.bulkEditOpen = false;
  }

  /** After a bulk save: close the panel, exit select mode, refresh. */
  onBulkSaved(): void {
    this.bulkEditOpen = false;
    this.selectMode = false;
    this.clearDeviceSelection();
    this.loadDevices();
  }

  /** Clear the multi-select checkboxes (and the tracked ids). */
  clearDeviceSelection(): void {
    this.deviceTable?.clearChecked();
    this.selectedDeviceIds = [];
  }

  /** Close the detail panel and clear the row highlight (the chart cards tear
   *  down their own subscriptions when removed from the DOM). */
  closeDetail(): void {
    // Starts the slide-out; the device's data is cleared once the panel has
    // gone (onDetailAfterClosed), so its content doesn't blank mid-slide.
    this.detailOpen = false;
    this.stopClock();
    this.deviceTable?.clearSelection();
  }

  /** The device panel finished sliding out — drop the closed device's data
   *  (unless another device was opened meanwhile). */
  onDetailAfterClosed(): void {
    if (this.detailOpen) {
      return;
    }
    this.selectedDevice = null;
    this.detailAlarms = [];
    this.sensorChannelValues = {};
    this.deviceSettingsValues = {};
    this.objectValues = {};
    this.resetHistoryRequest("device");
  }

  /** The bulk editor finished sliding out — unmount its form (a fresh one on
   *  the next open), unless it was reopened meanwhile. */
  onBulkAfterClosed(): void {
    if (!this.bulkEditOpen) {
      this.bulkPanelRendered = false;
    }
  }

  // -- History: historical-data request ---------------------------------------

  /** Drop a form's in-progress state (device switched / its panel left). */
  private resetHistoryRequest(scope: HistoryScope): void {
    this.historyDrafts[scope] = { range: null, sending: false, sentAt: null };
    if (this.historyConfirmScope === scope) {
      this.historyConfirmOpen = false;
    }
  }

  /** A form's chosen range as text, e.g. "Sep 30 at 1:05 PM – Oct 2 at 9:00 AM" (the confirm's; "" none). */
  historyRangeLabel(scope: HistoryScope): string {
    const r = this.historyDrafts[scope].range;
    return r ? `${formatDateTime(r.start)} – ${formatDateTime(r.end)}` : "";
  }

  /** A form's "last queued" note, e.g. "Request queued Oct 8 at 2:14 PM". */
  historySentLabel(scope: HistoryScope): string {
    const at = this.historyDrafts[scope].sentAt;
    return at ? `Request queued ${formatDateTime(at)}` : "";
  }

  openHistoryConfirm(scope: HistoryScope): void {
    this.historyConfirmScope = scope;
    this.historyConfirmOpen = true;
  }

  get historyConfirmMessage(): string {
    const label = this.historyRangeLabel(this.historyConfirmScope);
    if (this.historyConfirmScope === "bulk") {
      const n = this.selectedDeviceIds.length;
      return `${n} selected device${n === 1 ? "" : "s"} will re-send the readings logged between ${label}. Each request is delivered on that device's next check-in.`;
    }
    const name = this.selectedDevice?.name ?? "The device";
    return `${name} will re-send the readings it logged between ${label}. The request is delivered on its next check-in.`;
  }

  /** The devices a form's request goes to. */
  private historyTargets(scope: HistoryScope): DeviceRow[] {
    if (scope === "bulk") {
      return this.devicesRows.filter((r) => this.selectedDeviceIds.includes(r.deviceId));
    }
    return this.selectedDevice ? [this.selectedDevice] : [];
  }

  /**
   * Write each target device's history-request SHARED_SCOPE attribute —
   * V1 (TS302): `fetchHistory`, V2: `retrievalHistoricalDataByTimeRange`, both
   * `{startTime, endTime}` in epoch seconds — with the same queue bookkeeping
   * as a settings save (the attribute triggers a config downlink): bump
   * `downlinkQueue` and flag `syncState` false; the rule chain clears them on
   * the ChirpStack txack.
   */
  onHistoryConfirmed(): void {
    const scope = this.historyConfirmScope;
    const draft = this.historyDrafts[scope];
    const targets = this.historyTargets(scope);
    const range = draft.range;
    this.historyConfirmOpen = false;
    if (!targets.length || !range || draft.sending) {
      return;
    }
    draft.sending = true;
    const value = { startTime: Math.floor(range.start / 1000), endTime: Math.floor(range.end / 1000) };
    const cfg = QUIET_REQUEST;
    const calls = targets.flatMap((device) => {
      const key = device.type === this.v2Type ? "retrievalHistoricalDataByTimeRange" : "fetchHistory";
      const entityId = { entityType: EntityType.DEVICE, id: device.deviceId };
      return [
        this.ctx.attributeService.saveEntityAttributes(entityId, AttributeScope.SHARED_SCOPE, [{ key, value }], cfg),
        this.ctx.attributeService.saveEntityAttributes(
          entityId,
          AttributeScope.SERVER_SCOPE,
          [
            { key: "downlinkQueue", value: (device.downlinkQueue || 0) + 1 },
            { key: "syncState", value: false },
          ],
          cfg,
        ),
      ];
    });
    forkJoin(calls)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          draft.sending = false;
          draft.sentAt = Date.now();
          this.loadDevices(); // refresh the Queued pills / queue counts
          this.cd.detectChanges();
        },
        error: (err) => {
          draft.sending = false;
          // Sent quietly (ThingsBoard shows nothing): its reason here — "You don't have permission…" for a user who may only look.
          this.toasts?.error(`Couldn't send the history request${apiMessage(err)}`);
          this.cd.detectChanges();
        },
      });
  }

  /**
   * Close the detail panel on a click outside it — anywhere but the panel
   * itself, a clickable device row (that switches the panel) or an overlay; see
   * {@link keepsSidePanelOpen}.
   */
  @HostListener("document:pointerdown", ["$event"])
  onDocumentPointerDown(event: Event): void {
    // (Nor a Time Machine card's name — it switches the panel, as a row — or the timeline: its marker moves the panel's charts' pointer.)
    if (!this.detailOpen || keepsSidePanelOpen(event.target)) {
      return;
    }
    this.closeDetail();
    this.cd.detectChanges();
  }

  /**
   * The loading page while the dashboard first loads (tb-dashboard-loading) — a later reload never brings it back. Opening on the
   * Users page, it also waits on whether the viewer manages users here and on the users (else the Devices page, once known).
   */
  private readonly firstLoad = new FirstLoad();
  get pageLoading(): boolean {
    return this.firstLoad.pending(this.devicesLoading, this.page === "users" && !this.users?.usersRead);
  }

  ngOnInit(): void {
    if (!this.host) {
      this.ctx.$scope.qcLabMonitoringDashboardComponent = this;
    }
    this.theme = this.host?.theme ?? new DashboardTheme(this.ctx, this.destroyRef, () => this.cd.detectChanges());
    // Load the Material Symbols Rounded variable font so all dashboard icons use
    // the rounded variant.
    loadIconFont();
    this.alarmService = this.ctx.$injector.get(this.ctx.servicesMap.get("alarmService")) as AlarmService;
    // The profiles' icons coming in: the tables' rows and the device panel's header show them.
    this.icons = profileIconsOf(this.ctx);
    this.icons.changes.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.cd.detectChanges());
    this.tm = new TimeMachineState(this.ctx, this.destroyRef, { settingsPrefix: TIME_MACHINE_SETTINGS, changed: () => this.cd.detectChanges() });
    this.users = new PlantUsersStore(this.ctx, this.destroyRef, QC_APPLICATION, () => this.cd.detectChanges());
    if (this.toasts) {
      this.users.notices = this.toasts;
    }
    // A Manager at a QC plant: the Users page joins the rail (nested, Home's rail does the same).
    plantManagementOf(this.ctx)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((pm) => {
        const manages = managesApp(pm, QC_APPLICATION);
        this.pages = railPagesFor(QC_PAGES, manages);
        // The URL named the Users page, and the viewer manages no one here: the Devices page.
        if (!manages && MANAGER_PAGES.includes(this.page)) {
          this.showPage("devices");
          this.writeUrlState(true);
        }
        this.cd.detectChanges();
      });
    this.loadUserPreferences();

    this.subscribeAlarms();
    this.loadNames(); // the location codes' labels
    this.loadDevices(); // initial render
    this.subscribeDevices(); // live updates when temperatures / attributes change
    // The URL's dashboard state: the page (and the Devices page's list) named there shows — a reload stays on it — and every change
    // to it (the browser's Back / Forward, a pasted link) is followed.
    watchDashboardUrlState(this.ctx, this.destroyRef, (state) => this.applyUrlState(state));
    this.applyUrlState();
    this.host?.attach(this);
  }

  ngOnDestroy(): void {
    this.host?.attach(null);
    removeSubscriptions(this.ctx, this.alarmsSubscription, this.devicesSubscription);
    clearTimeout(this.devicesRefreshTimer);
    this.contentObserver?.disconnect();
    this.stopClock();
  }
  // Debounce the table refresh: coalesce a burst of telemetry into a single
  // re-query shortly after the last change, so values update near-instantly

  ngAfterViewInit(): void {
    // Pick the table layout from the content area's width (not the window):
    // the widget may be any size, and the filter sidebar takes space too.
    const el = this.contentEl?.nativeElement;
    if (el && typeof ResizeObserver !== "undefined") {
      this.contentObserver = new ResizeObserver(([entry]) => {
        const compact = entry.contentRect.width < this.compactBreakpoint;
        if (compact !== this.compact) {
          this.compact = compact;
          this.cd.detectChanges();
        }
      });
      this.contentObserver.observe(el);
    }
    this.root?.changes.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.onPhoneChange());
    this.cd.detectChanges();
  }

  /**
   * Called by ThingsBoard whenever subscription data changes. This dashboard
   * sources its own data via custom subscriptions (devices + alarms), so there
   * is no widget datasource to react to — just keep the view in sync.
   */
  onDataUpdated(): void {
    this.ctx.detectChanges();
  }

  /** Called by ThingsBoard when the widget is resized. Nothing to re-measure here. */
  onResize(): void {
    this.cd.detectChanges();
  }


  // -- nested in the Home dashboard: its pages are QC Lab's menu in Home's rail (its lists the Devices page's button group) --

  get railActive(): string {
    return this.page;
  }

  /** Nested: its alarms page's list, for the host's alarms button. */
  get nestedAlarmCount(): number {
    return this.panelAlarms.length;
  }

  /** Nested: its alarms page, from the host's alarms button (a second tap closes it). */
  toggleAlarms(): void {
    this.onRailBottomClick("alarms");
    this.cd.detectChanges();
  }

  selectRailPage(id: string): void {
    this.selectPage(id);
    this.cd.detectChanges();
  }

  /** A rail page (or an older link's list id): a new entry in the URL. */
  selectPage(id: string): void {
    this.showPage(id);
    this.writeUrlState();
  }

  /** The Devices page's list (Temperature | Ambience), kept in the URL (rewriting the entry). */
  selectView(id: string): void {
    this.showView(id);
    this.writeUrlState(true);
  }

  /**
   * A page: the devices' tables (back on the list it last showed) or the Reports page (its window read once the devices are in). A
   * list's own id (an older link's "probe" / "ambience") opens the Devices page on it.
   */
  private showPage(id: string): void {
    if (id === "reports" || id === "users") {
      if (this.detailOpen) {
        this.closeDetail();
      }
      if (this.selectMode) {
        this.endManage();
      }
      if (id === "users") {
        this.page = "users";
        this.users.start();
        return;
      }
      this.users.closePanels();
      this.page = "reports";
      this.ensureReport();
      return;
    }
    this.users.closePanels();
    this.page = "devices";
    if (id === "probe" || id === "ambience") {
      this.showView(id);
    }
  }

  /** Switch the sidebar view (probes / ambience). Select mode and the open
   *  panel belong to the previous view's table, so both are closed. */
  private showView(id: string): void {
    if (id === this.view) {
      return;
    }
    this.view = id as DeviceKind;
    if (this.selectMode) {
      this.selectMode = false;
      this.bulkEditOpen = false;
      this.clearDeviceSelection();
    }
    if (this.detailOpen) {
      this.closeDetail();
    }
    this.applyDeviceFilters();
  }

  // -- the URL's dashboard state -----------------------------------------------------

  /**
   * Where the dashboard is, into the URL (`writeDashboardUrlState`; nested, with its app's id): the Reports page, or the Devices
   * page's list — nothing for its first, Temperature. `replace` rewrites the current history entry (a list) instead of adding one (a
   * page).
   */
  private writeUrlState(replace = false): void {
    const params = this.page !== "devices" ? { page: this.page } : this.view === "probe" ? {} : { page: "devices", view: this.view };
    writeDashboardUrlState(this.ctx, nestedUrlParams(this.host, params), replace);
  }

  /** Follow the URL's state (at start, and as it changes): its page and the Devices page's list show — none named, Temperature. */
  private applyUrlState(state?: string | null): void {
    const params = readDashboardUrlState(this.ctx, state);
    if (!ownsUrlState(this.host, params)) {
      return; // nested, and the URL is another app's (or Home's own page)
    }
    const page: QcPage = ["reports", "users"].includes(params["page"]) ? (params["page"] as QcPage) : "devices";
    const view: DeviceKind = params["view"] === "ambience" ? "ambience" : "probe";
    if (page === "devices" && view !== this.view) {
      this.showView(view);
    }
    if (page !== this.page) {
      this.showPage(page);
    }
    if (state !== undefined) {
      this.cd.detectChanges(); // a change after start (at start, the first render follows)
    }
  }

  onSitesChange(ids: string[]): void {
    this.selectedSites = ids;
    this.applyDeviceFilters();
  }

  onAssetsChange(ids: string[]): void {
    this.selectedAssets = ids;
    this.applyDeviceFilters();
  }

  /** The sidebar's search: the table's (it searches itself), the Time Machine's cards' here. */
  onSearchChange(terms: string[]): void {
    this.deviceSearch = terms;
    this.applyShownRows();
  }

  // -- the Time Machine view ---------------------------------------------------------

  /** The "Time Machine" switch on: its cards in the table's place — the table's Manage ends (the cards have none). */
  onTimeMachineSwitched(on: boolean): void {
    if (on && this.selectMode) {
      this.endManage();
    }
  }

  /** Laid out for a phone (the root's `tb-phone`): the list alone. */
  get phone(): boolean {
    return !!this.root?.phone;
  }

  /** The Time Machine view in the list's place: its switch on — never on a phone, too narrow for a timeline beside cards (its switch
   *  not shown there; the view's reads stop with it). */
  get timeMachineShown(): boolean {
    return this.tm.on && !this.phone;
  }

  /** A phone or not: on a phone the list alone (the search and the filters kept: the sidebar's sheet has them); back on a wider
   *  screen, the switch's view again. */
  private onPhoneChange(): void {
    this.cd.detectChanges();
  }

  /** A card's site: its label, the code in brackets ("Richmond Lab (4R20)") — the code alone without a label. */
  siteText(row: DeviceRow): string {
    return row.siteLabel ? `${row.siteLabel} (${row.siteCode})` : row.siteCode || "—";
  }

  /**
   * The shown devices (the view's, located, searched — as the table's search: every term in the name, the DevEUI or the site), and
   * the Time Machine's cards for them.
   */
  private applyShownRows(): void {
    const terms = this.deviceSearch.map((t) => t.trim().toLowerCase()).filter(Boolean);
    this.shownRows = terms.length
      ? this.tableRows.filter((r) => {
          const text = `${r.name} ${r.label} ${r.site}`.toLowerCase();
          return terms.every((t) => text.includes(t));
        })
      : this.tableRows;
    this.tmDevices = this.shownRows.map((row) => this.timeMachineDevice(row));
  }

  /**
   * A device's Time Machine card: its name, its DevEUI and its site; its kind's charts with its own alarm thresholds (the view keeps
   * them while they hold); reporting while its readings or every uplink's `rssi` come in (a probe with no channel set still reports),
   * every `reportInterval` minutes.
   */
  private timeMachineDevice(row: DeviceRow): TimeMachineDevice {
    const ambience = row.kind === "ambience";
    const keys = row.ambienceKeys;
    const sections = ambience ? this.ambienceSections(keys) : this.metricsCharts;
    const thresholds = ambience
      ? [keys.temperatureConfig, keys.humidityConfig].map((key, i) =>
          key ? this.buildThresholds(row.objectValues, [key], sections[i]?.unit ?? "") : [],
        )
      : [this.buildThresholds(row.objectValues, ["temperatureChn1AlarmConfig", "temperatureChn2AlarmConfig"], this.tempUnit(row.deviceSettings))];
    const minutes = parseNumber(row.deviceSettings["reportInterval"]);
    return {
      id: row.deviceId,
      name: row.name,
      detail: row.label,
      site: row.siteCode ? this.siteText(row) : "",
      charts: sections.map((section, i) => ({ ...section, thresholds: thresholds[i] ?? [] })),
      readingKeys: [...(ambience ? [keys.temperature, keys.humidity] : ["temperatureChn1", "temperatureChn2"]), "battery", "rssi"],
      reportInterval: minutes ? minutes * MINUTE : undefined,
    };
  }

  /** A card's name: its device's panel, as a table row's click. */
  openTimeMachineDevice(device: TimeMachineDevice): void {
    const row = this.shownRows.find((r) => r.deviceId === device.id);
    if (row) {
      this.onDeviceRowClick(row);
    }
  }

  /** The search or a location filter narrows the table ("Clear filters" enables). */
  get hasFilters(): boolean {
    const assets = this.view === "probe" && this.selectedAssets.length;
    return !!(this.deviceSearchTerms.length || this.deviceSearchText || this.selectedSites.length || assets);
  }

  /** "Clear filters": the search and the location filters. */
  clearFilters(): void {
    this.deviceSearchTerms = [];
    this.deviceSearchText = "";
    this.deviceSearch = [];
    this.selectedSites = [];
    this.selectedAssets = [];
    this.applyDeviceFilters();
  }

  /** The Site filter on a device: at a site picked (none: any). */
  private locationPasses(r: DeviceRow): boolean {
    return !this.selectedSites.length || this.selectedSites.includes(r.siteId);
  }

  /** The Asset types filter on a device: a temperature probe monitoring a kind picked (none: any) — the ambience sensors have none. */
  private assetPasses(r: DeviceRow): boolean {
    return r.kind !== "probe" || !this.selectedAssets.length || this.selectedAssets.includes(r.monitoredAsset);
  }

  /**
   * Rebuild the Site filter and the filtered rows from the loaded devices:
   * the shared site tree (`siteFilterTree` — "All sites" › each market › its
   * sites, the Gateways page's) of the sites the dashboard's devices are at,
   * each under the market its devices name (their stored codes — no relation
   * walk), a site by its label and code; each counted by the active view's
   * kind of device at it, a market by its sites'.
   */
  private applyDeviceFilters(): void {
    const kindRows = this.devicesRows.filter((d) => d.kind === this.view);
    const siteMarket = new Map<string, string>();
    for (const r of this.devicesRows) {
      if (r.siteId && !siteMarket.get(r.siteId)) {
        siteMarket.set(r.siteId, r.marketId);
      }
    }
    const sites = [...siteMarket].map(([code, marketId]) => ({ id: code, name: code, label: this.siteByCode.get(code)?.name ?? code, marketId }));
    const markets = [...new Set([...siteMarket.values()].filter(Boolean))].map((code) => ({ id: code, name: code }));
    // Each filter's options counted under the other's picks.
    const atSite = new Map<string, number>();
    kindRows
      .filter((r) => this.assetPasses(r))
      .forEach((r) => r.siteId && atSite.set(r.siteId, (atSite.get(r.siteId) ?? 0) + 1));
    this.siteFilterOptions = siteFilterTree(sites, markets, (code) => atSite.get(code) ?? 0);
    // A pick of a site no longer listed drops out (the same array while none does).
    const listed = siteTreeIds(this.siteFilterOptions);
    if (!this.devicesLoading && this.selectedSites.some((id) => !listed.has(id))) {
      this.selectedSites = this.selectedSites.filter((id) => listed.has(id));
    }
    // Asset types: every kind, then "None" — each counted by the view's devices at the sites picked.
    const monitoring = new Map<string, number>();
    kindRows
      .filter((r) => this.locationPasses(r))
      .forEach((r) => monitoring.set(r.monitoredAsset, (monitoring.get(r.monitoredAsset) ?? 0) + 1));
    this.assetFilterOptions = [
      ...PROBE_MONITORED_ASSETS.map((a) => ({ id: a.id, label: a.label, count: monitoring.get(a.id) ?? 0 })),
      { id: MONITORED_ASSET_NONE, label: "None", count: monitoring.get(MONITORED_ASSET_NONE) ?? 0 },
    ];
    this.scopedRows = this.devicesRows.filter((r) => this.locationPasses(r) && this.assetPasses(r));
    this.tableRows = this.scopedRows.filter((r) => r.kind === this.view);
    // Keep the bulk selection to what's still listed.
    const shown = new Set(this.tableRows.map((r) => r.deviceId));
    this.selectedDeviceIds = this.selectedDeviceIds.filter((id) => shown.has(id));
    // The open panel's device was filtered out — close it.
    if (this.detailOpen && this.selectedDevice && !shown.has(this.selectedDevice.deviceId)) {
      this.closeDetail();
    }
    this.applyAlarmFilter();
    this.applyShownRows();
  }

  /** A device's location, from its stored `site` / `market` attributes (codes): the site by its code, its label for the bubble. */
  private locate(siteCode: string, marketCode: string): Pick<DeviceRow, "siteId" | "site" | "siteCode" | "siteLabel" | "marketId"> {
    const site = siteCode ? this.siteByCode.get(siteCode) : undefined;
    const name = site?.name ?? siteCode;
    return { siteId: siteCode, site: name, siteCode, siteLabel: name !== siteCode ? name : "", marketId: marketCode };
  }

  /** The Organization's markets and sites, once — the rows' location codes then show by their labels. */
  private loadNames(): void {
    loadOrganizationNames(this.ctx)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((names) => {
        this.siteByCode = new Map(names.sites.map((x) => [x.code, x]));
        this.devicesRows = this.devicesRows.map((r) => ({ ...r, ...this.locate(r.siteCode, r.marketId) }));
        this.applyDeviceFilters();
        this.cd.detectChanges();
      });
  }

  toggleTheme(): void {
    this.theme.toggle();
  }

  // -- reports ------------------------------------------------------------------------

  /** The Reports page's window (its sidebar picker: 1D … 1M, or a range from its calendar). */
  reportTimeframe = "1W";
  reportRange: TbDateRange | null = null;
  readonly reportTimeframeOptions = TB_WINDOW_TIMEFRAME_OPTIONS;
  /** The Reports page's own Types and Sites filters (none checked = all): the report again from what's read. */
  reportKinds: DeviceKind[] = [];
  reportKindOptions: FilterListOption[] = [];
  reportSites: string[] = [];
  reportSiteOptions: FilterListOption[] = [];
  /** The report — built from {@link reportReadings} for the devices in its filters. */
  report: QcReport = buildQcReport({ start: Date.now(), end: Date.now(), toNow: true, days: 7, channels: [], loading: true });
  /** The window's readings are being read: the page's wireframes. */
  reportLoading = true;
  /** The window before's readings are being read (after the window's): the figures strip's and This period vs last's wireframes. */
  reportPreviousLoading = true;
  /** The reads under way (a new window cancels them). */
  private reportReads?: Subscription;
  /** Each piece read lately, by device, piece and keys ({@link REPORT_PIECE_CACHE_MS}). */
  private readonly reportPieces = new Map<string, { at: number; data: Record<string, TrendPoint[]> }>();
  /** The window read last (its start, days and end): a change reads again. */
  private reportKey = "";
  /** Each device's raw readings over the window and the window before, by key (a window from before the stored history). */
  private reportReadings = new Map<string, { cur: Record<string, TrendPoint[]>; prev: Record<string, TrendPoint[]> }>();
  /** What each device's QC compliance fields store over the window and the one before, by key; null: the raw readings above. */
  private reportStored: Map<string, Record<string, StoredChannel>> | null = null;
  /** Each device's stored read lately, by device and window ({@link REPORT_PIECE_CACHE_MS}). */
  private readonly reportStoredReads = new Map<string, { at: number; data: Record<string, StoredChannel> }>();
  private reportReadAt: number | undefined;

  /** The Reports page's window, in days (a calendar range's span, else the picker's). */
  get reportDays(): number {
    if (this.reportTimeframe === TB_CUSTOM_TIMEFRAME && this.reportRange) {
      return Math.max(1, Math.round((this.reportRange.end - this.reportRange.start) / (24 * 3600 * 1000)));
    }
    const tf = TB_WINDOW_TIMEFRAMES.find((t) => t.id === this.reportTimeframe) ?? TB_WINDOW_TIMEFRAMES[2];
    return Math.round(tf.ms / (24 * 3600 * 1000));
  }

  /** The window: its first day's local midnight, how many days (a preset's — today and the days before it — or a range's), its end. */
  private get reportWindow(): { start: number; end: number; days: number } {
    const days = this.reportDays;
    const custom = this.reportTimeframe === TB_CUSTOM_TIMEFRAME ? this.reportRange : null;
    const first = new Date(custom ? custom.start : Date.now());
    first.setHours(0, 0, 0, 0);
    if (!custom) {
      first.setDate(first.getDate() - (days - 1));
    }
    return { start: first.getTime(), end: custom ? custom.end : Date.now(), days };
  }

  private get reportWindowKey(): string {
    const w = this.reportWindow;
    return `${w.start}|${w.days}|${this.reportTimeframe === TB_CUSTOM_TIMEFRAME ? w.end : "now"}`;
  }

  onReportTimeframe(id: string): void {
    this.reportTimeframe = id;
    this.reportRange = null;
    this.loadReport();
  }

  /** The picker's calendar: the dashboard's (`tb-date-picker-host`) under it — its click again closes it. */
  openReportRange(anchor: HTMLElement): void {
    findDatePickerHost(anchor)?.toggle(this, {
      anchor,
      mode: "range",
      range: this.reportRange,
      future: false,
      min: null,
      applied: (range) => {
        this.reportTimeframe = TB_CUSTOM_TIMEFRAME;
        this.reportRange = range;
        this.loadReport();
        this.cd.detectChanges();
      },
    });
  }

  onReportKindsChange(ids: string[]): void {
    this.reportKinds = ids as DeviceKind[];
    this.buildReport();
  }

  onReportSitesChange(ids: string[]): void {
    this.reportSites = ids;
    this.buildReport();
  }

  /** The Reports page shown: its window read, unless it's the one read already (and once the devices are in). */
  private ensureReport(): void {
    if (this.page === "reports" && this.devicesLoaded && this.reportWindowKey !== this.reportKey) {
      this.loadReport();
    }
  }

  /**
   * Read the Reports page's window. From what the QC compliance fields store (the window and the one before both from
   * {@link QC_STORED_SINCE} on): each device's states and kept readings over both, its hours over the window — the page shown once
   * they're in. Else each device's raw readings — a probe's two channels, an ambience sensor's temperature and humidity — over it,
   * the page shown as soon as they're in; then over the window before (the same days, to the same time), which only the figures
   * strip and This period vs last wait on. A new window cancels the reads under way.
   */
  private loadReport(): void {
    if (!this.devicesLoaded) {
      return; // read once the devices are in (ensureReport)
    }
    const w = this.reportWindow;
    const key = this.reportWindowKey;
    this.reportKey = key;
    this.reportLoading = true;
    this.reportPreviousLoading = true;
    this.reportReadings = new Map();
    this.reportStored = null;
    this.buildReport();
    const back = (ts: number) => {
      const d = new Date(ts);
      d.setDate(d.getDate() - Math.max(1, w.days));
      return d.getTime();
    };
    const end = Math.min(w.end, Date.now());
    const now = Date.now();
    this.reportPieces.forEach((piece, id) => now - piece.at >= REPORT_PIECE_CACHE_MS && this.reportPieces.delete(id));
    this.reportStoredReads.forEach((read, id) => now - read.at >= REPORT_PIECE_CACHE_MS && this.reportStoredReads.delete(id));
    this.reportReads?.unsubscribe();
    if (back(w.start) >= QC_STORED_SINCE) {
      // A past window's end: each channel's reading then read too (the Out of range at the end card's).
      const past = this.reportTimeframe === TB_CUSTOM_TIMEFRAME && end < now - 60 * 1000;
      this.reportReads = this.readStoredWindow(back(w.start), w.start, end, past)
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe((stored) => {
          if (this.reportKey !== key) {
            return; // another window was asked for meanwhile
          }
          this.reportStored = stored;
          this.reportReadAt = Date.now();
          this.reportLoading = false;
          this.reportPreviousLoading = false;
          this.buildReport();
          this.cd.detectChanges();
        });
      return;
    }
    this.reportReads = this.readReportWindow(w.start, end)
      .pipe(
        tap((cur) => {
          this.reportReadings = new Map([...cur].map(([id, readings]) => [id, { cur: readings, prev: {} }]));
          this.reportReadAt = Date.now();
          this.reportLoading = false;
          this.buildReport();
          this.cd.detectChanges();
        }),
        switchMap(() => this.readReportWindow(back(w.start), back(end))),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((prev) => {
        if (this.reportKey !== key) {
          return; // another window was asked for meanwhile
        }
        prev.forEach((readings, id) => {
          const had = this.reportReadings.get(id);
          if (had) {
            had.prev = readings;
          }
        });
        this.reportPreviousLoading = false;
        this.buildReport();
        this.cd.detectChanges();
      });
  }

  /** A device's channels' keys: a probe's two, an ambience sensor's temperature and humidity. */
  private reportKeysOf(r: DeviceRow): string[] {
    return r.kind === "ambience" ? [r.ambienceKeys.temperature, r.ambienceKeys.humidity] : ["temperatureChn1", "temperatureChn2"];
  }

  /**
   * What every device's QC compliance fields store, by device and key: its states and kept readings over [prevStart, end] with the
   * last few states before it (the state the window before starts in), its hours over [start, end] — and, `past`, each channel's
   * reading at `end`. {@link REPORT_STORED_READS_AT_ONCE} devices at a time.
   */
  private readStoredWindow(prevStart: number, start: number, end: number, past: boolean): Observable<Map<string, Record<string, StoredChannel>>> {
    return from(this.devicesRows).pipe(
      mergeMap((r) => this.readStored(r, prevStart, start, end, past).pipe(map((data) => ({ id: r.deviceId, data }))), REPORT_STORED_READS_AT_ONCE),
      toArray(),
      map((read) => new Map(read.map(({ id, data }) => [id, data])))
    );
  }

  /** One device's stored figures ({@link readStoredWindow}): read lately ({@link REPORT_PIECE_CACHE_MS}), that read again. */
  private readStored(r: DeviceRow, prevStart: number, start: number, end: number, past: boolean): Observable<Record<string, StoredChannel>> {
    const keys = this.reportKeysOf(r);
    const id = `${r.deviceId}|${prevStart}|${start}|${end}|${past}`;
    const kept = this.reportStoredReads.get(id);
    if (kept && Date.now() - kept.at < REPORT_PIECE_CACHE_MS) {
      return of(kept.data).pipe(observeOn(asapScheduler)); // never at once: the page's change detection isn't re-entered
    }
    const entity = { entityType: EntityType.DEVICE, id: r.deviceId };
    const read = (ks: string[], from: number, to: number, limit: number, order: DataSortOrder) =>
      this.ctx.attributeService.getEntityTimeseries(entity, ks, from, to, limit, AggregationType.NONE, undefined, order, undefined, QUIET_REQUEST).pipe(
        retry({ count: 1, delay: 1000 }),
        map((data: any) => data ?? {}),
        catchError(() => of(null))
      );
    const states = keys.map((k) => `qcState_${k}`);
    const outs = keys.map((k) => `qcOut_${k}`);
    return forkJoin({
      streams: read([...states, ...outs], prevStart, end, 50000, DataSortOrder.ASC),
      before: read(states, 0, prevStart - 1, 3, DataSortOrder.DESC),
      hours: read(keys.map((k) => `qcHour_${k}`), start, end, 50000, DataSortOrder.ASC),
      last: past ? read(keys, end - MAX_HOLD_MS, end, 1, DataSortOrder.DESC) : of(null),
    }).pipe(
      map(({ streams, before, hours, last }) => {
        const points = (data: any, k: string) =>
          ((data?.[k] ?? []) as { ts: number; value: unknown }[])
            .map((pt) => ({ ts: Number(pt.ts), value: pt.value }))
            .filter((pt) => Number.isFinite(pt.ts))
            .sort((a, b) => a.ts - b.ts);
        const data = Object.fromEntries(
          keys.map((k): [string, StoredChannel] => {
            const latestTs = r.readingTs[k] ?? null;
            const lastPoint = points(last, k).pop();
            return [
              k,
              {
                states: [...points(before, `qcState_${k}`), ...points(streams, `qcState_${k}`)].map((p) => ({ ts: p.ts, value: String(p.value) })),
                outs: points(streams, `qcOut_${k}`)
                  .map((p) => ({ ts: p.ts, value: Number(p.value) }))
                  .filter((p) => Number.isFinite(p.value)),
                hours: parseHourStats(points(hours, `qcHour_${k}`)),
                latestTs,
                lastValue: past ? (lastPoint ? parseNumber(lastPoint.value) : null) : this.latestReadingOf(r, k),
              },
            ];
          })
        );
        if (streams && before && hours && (!past || last)) {
          this.reportStoredReads.set(id, { at: Date.now(), data }); // kept only when every read came in
        }
        return data;
      })
    );
  }

  /** A device's latest reading of `key` (the Devices table's). */
  private latestReadingOf(r: DeviceRow, key: string): number | null {
    return key === "temperatureChn1" ? r.chn1Value : key === "temperatureChn2" ? r.chn2Value : key === "temperature" ? r.temperatureValue : r.humidityValue;
  }

  /**
   * Every device's raw readings over [start, end], by device and key, oldest first: read in pieces of at most
   * {@link REPORT_PIECE_DAYS} days, {@link REPORT_READS_AT_ONCE} at a time, each device's pieces joined in order.
   */
  private readReportWindow(start: number, end: number): Observable<Map<string, Record<string, TrendPoint[]>>> {
    const step = REPORT_PIECE_DAYS * 24 * 3600 * 1000;
    const pieces: [number, number][] = [];
    for (let at = start; at < end; at += step) {
      pieces.push([at, Math.min(end, at + step)]);
    }
    const jobs = this.devicesRows.flatMap((r) =>
      pieces.map(([pieceStart, pieceEnd]) => ({
        id: r.deviceId,
        keys: this.reportKeysOf(r),
        pieceStart,
        pieceEnd,
      }))
    );
    return from(jobs).pipe(
      mergeMap((j) => this.readPiece(j.id, j.keys, j.pieceStart, j.pieceEnd).pipe(map((data) => ({ id: j.id, pieceStart: j.pieceStart, data }))), REPORT_READS_AT_ONCE),
      toArray(),
      map((read) => {
        const byDevice = new Map<string, Record<string, TrendPoint[]>>();
        read
          .sort((a, b) => a.pieceStart - b.pieceStart)
          .forEach(({ id, data }) => {
            const into = byDevice.get(id) ?? byDevice.set(id, {}).get(id)!;
            Object.entries(data).forEach(([k, points]) => (into[k] = into[k] ? into[k].concat(points) : points));
          });
        // A reading on a piece's edge comes in both: once.
        byDevice.forEach((byKey) => Object.keys(byKey).forEach((k) => (byKey[k] = byKey[k].filter((p, i, all) => !i || p.ts !== all[i - 1].ts))));
        return byDevice;
      })
    );
  }

  /** One piece of a device's readings: read lately ({@link REPORT_PIECE_CACHE_MS}), that read again — kept only when it didn't fail. */
  private readPiece(deviceId: string, keys: string[], start: number, end: number): Observable<Record<string, TrendPoint[]>> {
    const id = `${deviceId}|${keys.join(",")}|${start}|${end}`;
    const kept = this.reportPieces.get(id);
    if (kept && Date.now() - kept.at < REPORT_PIECE_CACHE_MS) {
      return of(kept.data).pipe(observeOn(asapScheduler)); // never at once: the page's change detection isn't re-entered
    }
    return this.readRaw(deviceId, keys, start, end).pipe(
      map((data) => {
        if (data) {
          this.reportPieces.set(id, { at: Date.now(), data });
        }
        return data ?? Object.fromEntries(keys.map((k) => [k, [] as TrendPoint[]]));
      })
    );
  }

  /** A device's raw readings of `keys` over [start, end], by key, oldest first — tried twice; null when it still fails. */
  private readRaw(deviceId: string, keys: string[], start: number, end: number): Observable<Record<string, TrendPoint[]> | null> {
    const id = { entityType: EntityType.DEVICE, id: deviceId };
    return this.ctx.attributeService.getEntityTimeseries(id, keys, start, end, 20000, AggregationType.NONE, undefined, undefined, undefined, QUIET_REQUEST).pipe(
      retry({ count: 1, delay: 1000 }),
      map((data: any) =>
        Object.fromEntries(
          keys.map((k) => [
            k,
            ((data?.[k] ?? []) as { ts: number; value: unknown }[])
              .map((pt) => ({ ts: Number(pt.ts), value: Number(pt.value) }))
              .filter((pt) => Number.isFinite(pt.ts) && Number.isFinite(pt.value) && pt.value === pt.value)
              .sort((a, b) => a.ts - b.ts),
          ])
        )
      ),
      catchError(() => of(null))
    );
  }

  /** The report from what's read for the window, for the devices in its Types and Sites filters (none checked: every device). */
  private buildReport(): void {
    const kinds = new Set(this.reportKinds);
    const sites = new Set(this.reportSites);
    const byKind = (r: DeviceRow) => !kinds.size || kinds.has(r.kind);
    const bySite = (r: DeviceRow) => !sites.size || sites.has(r.siteId);
    // The Types filter, each counted under the Sites filter; the Sites tree, each site counted under the Types filter.
    const forKinds = this.devicesRows.filter(bySite);
    this.reportKindOptions = [
      { id: "probe", label: "Temperature probes", count: forKinds.filter((r) => r.kind === "probe").length },
      { id: "ambience", label: "Ambience sensors", count: forKinds.filter((r) => r.kind === "ambience").length },
    ];
    const siteMarket = new Map<string, string>();
    for (const r of this.devicesRows) {
      if (r.siteId && !siteMarket.get(r.siteId)) {
        siteMarket.set(r.siteId, r.marketId);
      }
    }
    const treeSites = [...siteMarket].map(([code, marketId]) => ({ id: code, name: code, label: this.siteByCode.get(code)?.name ?? code, marketId }));
    const markets = [...new Set([...siteMarket.values()].filter(Boolean))].map((code) => ({ id: code, name: code }));
    const atSite = new Map<string, number>();
    this.devicesRows.filter(byKind).forEach((r) => r.siteId && atSite.set(r.siteId, (atSite.get(r.siteId) ?? 0) + 1));
    this.reportSiteOptions = siteFilterTree(treeSites, markets, (code) => atSite.get(code) ?? 0);
    const listed = siteTreeIds(this.reportSiteOptions);
    if (this.devicesLoaded && this.reportSites.some((id) => !listed.has(id))) {
      this.reportSites = this.reportSites.filter((id) => listed.has(id));
    }
    const w = this.reportWindow;
    const reported = this.devicesRows.filter((r) => byKind(r) && bySite(r));
    const names = this.reportNames(reported);
    const labels = this.reportCardLabels(reported);
    this.report = buildQcReport({
      start: w.start,
      end: w.end,
      toNow: this.reportTimeframe !== TB_CUSTOM_TIMEFRAME,
      days: w.days,
      channels: reported.flatMap((r) => this.reportChannelsOf(r, names.get(r.deviceId) ?? r.name, labels.get(r.deviceId) ?? r.name)),
      loading: this.reportLoading,
      readAt: this.reportReadAt,
    });
  }

  /**
   * A device's channels in the report: a probe's two (but a contact switch's, and one set to "None" that sent no readings — a row
   * without the attribute says "None"), each its threshold alarm's range; an ambience sensor's temperature and humidity, each its
   * own alarm's. A device showing °F has its thresholds in °F. `name`: what the report calls it ({@link reportNames}).
   */
  private reportChannelsOf(r: DeviceRow, name: string, cardLabel: string): ReportChannel[] {
    const read = this.reportReadings.get(r.deviceId);
    const stored = this.reportStored?.get(r.deviceId);
    const fahrenheit = String(r.deviceSettings[this.tempUnitFrom.key] ?? "").toLowerCase() === "fahrenheit";
    const site = r.siteCode ? (r.siteLabel ? `${r.siteLabel} (${r.siteCode})` : r.siteCode) : "";
    const channel = (key: string, label: string, quantity: "temperature" | "humidity", configKey: string): ReportChannel => ({
      id: `${r.deviceId}|${key}`,
      deviceId: r.deviceId,
      device: name,
      label: cardLabel,
      channel: label,
      site,
      siteName: r.siteLabel || r.siteCode,
      siteId: r.siteId,
      ambience: r.kind === "ambience",
      quantity,
      unit: quantity === "humidity" ? "%" : "°C",
      range: channelRange(r.objectValues[configKey], quantity === "temperature" && fahrenheit),
      stored: this.reportStored ? (stored?.[key] ?? { states: [], outs: [], hours: [], latestTs: null, lastValue: null }) : null,
      points: read?.cur[key] ?? [],
      previousPoints: read?.prev[key] ?? [],
    });
    if (r.kind === "ambience") {
      const k = r.ambienceKeys;
      return [channel(k.temperature, "Temperature", "temperature", k.temperatureConfig), channel(k.humidity, "Humidity", "humidity", k.humidityConfig)];
    }
    return ([1, 2] as const)
      .filter((n) => {
        const set = String(n === 1 ? r.sensorChannel1 : r.sensorChannel2);
        return set !== "contactSwitch" && (set !== "none" || !!read?.cur[`temperatureChn${n}`]?.length || !!stored?.[`temperatureChn${n}`]?.hours.length);
      })
      .map((n) => channel(`temperatureChn${n}`, `Channel ${n}`, "temperature", `temperatureChn${n}AlarmConfig`));
  }

  /**
   * What the report calls each device: its label — one shared with another device in the report (two "Shrinkage Room"s), its site's
   * code after it ("Shrinkage Room · 4R20"), or its own name when they share the site too — so its rows, cards and counts never mix.
   */
  private reportNames(rows: DeviceRow[]): Map<string, string> {
    const tally = (key: (r: DeviceRow) => string) => {
      const n = new Map<string, number>();
      rows.forEach((r) => n.set(key(r), (n.get(key(r)) ?? 0) + 1));
      return n;
    };
    const byName = tally((r) => r.name);
    const bySite = tally((r) => `${r.name}|${r.siteCode}`);
    return new Map(
      rows.map((r) => {
        if ((byName.get(r.name) ?? 0) < 2) {
          return [r.deviceId, r.name];
        }
        const apart = r.siteCode && (bySite.get(`${r.name}|${r.siteCode}`) ?? 0) < 2 ? r.siteCode : r.label;
        return [r.deviceId, apart && apart !== r.name ? `${r.name} · ${apart}` : r.name];
      })
    );
  }

  /**
   * What the report's summary cards call each device, its site beside it (`SummaryRow.sub`): its label — its own name after it when
   * another device in the report at its site shares the label ("Tank 01 · 24e1245080689015").
   */
  private reportCardLabels(rows: DeviceRow[]): Map<string, string> {
    const bySite = new Map<string, number>();
    rows.forEach((r) => bySite.set(`${r.name}|${r.siteCode}`, (bySite.get(`${r.name}|${r.siteCode}`) ?? 0) + 1));
    return new Map(
      rows.map((r) => [r.deviceId, (bySite.get(`${r.name}|${r.siteCode}`) ?? 0) > 1 && r.label && r.label !== r.name ? `${r.name} · ${r.label}` : r.name])
    );
  }

  /** Clear an alarm from either alarm list (the shared tb-alarm-list emits it). */
  clearAlarm(alarm: { id: string; cleared: boolean }): void {
    clearDashboardAlarm(this.alarmService, this.destroyRef, alarm);
  }

  /** Load every device of type Milesight-TS302 into the Devices table. */
  /** Reload the Devices table (also called after a device's settings are saved). */
  loadDevices(): void {
    this.devicesLoading = true;
    const deviceQuery: EntityDataQuery = {
      entityFilter: this.deviceFilter,
      pageLink: byNamePageLink(),
      entityFields: [
        { type: EntityKeyType.ENTITY_FIELD, key: "name" },
        { type: EntityKeyType.ENTITY_FIELD, key: "label" },
        // Device type/profile — picks the hardware version's settings wiring.
        { type: EntityKeyType.ENTITY_FIELD, key: "type" },
        // additionalInfo (JSON) carries the device description (Settings → Note).
        { type: EntityKeyType.ENTITY_FIELD, key: "additionalInfo" },
      ],
      latestValues: [
        // Latest channel temperatures shown in the table.
        { type: EntityKeyType.TIME_SERIES, key: "temperatureChn1" },
        // A channel's probe gone or failing (the "Probe disconnected / status channel N" calculated fields).
        ...PROBE_TROUBLE_KEYS.map((key) => ({ type: EntityKeyType.TIME_SERIES, key })),
        { type: EntityKeyType.TIME_SERIES, key: "temperatureChn2" },
        // Ambience sensors' readings.
        { type: EntityKeyType.TIME_SERIES, key: "temperature" },
        { type: EntityKeyType.TIME_SERIES, key: "humidity" },
        // A probe's temperature-and-humidity probe: its humidity, and which probe is on each channel (a Room's readings).
        { type: EntityKeyType.TIME_SERIES, key: "humidityChn1" },
        { type: EntityKeyType.TIME_SERIES, key: "humidityChn2" },
        { type: EntityKeyType.TIME_SERIES, key: "sensorChn1Type" },
        { type: EntityKeyType.TIME_SERIES, key: "sensorChn2Type" },
        // Ambience alarm flags (calculated fields on the ambience profiles).
        { type: EntityKeyType.TIME_SERIES, key: "temperatureAlarm" },
        { type: EntityKeyType.TIME_SERIES, key: "humidityAlarm" },
        // A humidity probe's alarm flags (a calculated field a channel on the TS302-V2 profile).
        { type: EntityKeyType.TIME_SERIES, key: "humidityChn1Alarm" },
        { type: EntityKeyType.TIME_SERIES, key: "humidityChn2Alarm" },
        // Latest battery level shown in the detail panel.
        { type: EntityKeyType.TIME_SERIES, key: "battery" },
        // Settings → Sensor channels (server attributes), pre-fetched here.
        { type: EntityKeyType.SERVER_ATTRIBUTE, key: "sensorChannel1" },
        { type: EntityKeyType.SERVER_ATTRIBUTE, key: "sensorChannel2" },
        // Settings → Asset type: what it monitors (its icon over the profile's, the Asset types filter).
        { type: EntityKeyType.SERVER_ATTRIBUTE, key: MONITORED_ASSET_KEY },
        // Settings sync state (server attr derived by the calculated field).
        { type: EntityKeyType.SERVER_ATTRIBUTE, key: "syncState" },
        { type: EntityKeyType.SERVER_ATTRIBUTE, key: "downlinkQueue" },
        // Ambience sensors' alarm configs (SERVER_SCOPE JSON objects).
        ...this.ambienceAlarmKeys.map((key) => ({ type: EntityKeyType.SERVER_ATTRIBUTE, key })),
        // Where it is: the codes the backend keeps (site-locations.ts) — no relation walk here.
        { type: EntityKeyType.SERVER_ATTRIBUTE, key: LOCATION_KEYS.site },
        { type: EntityKeyType.SERVER_ATTRIBUTE, key: LOCATION_KEYS.market },
        // Settings → Device settings + object attributes (shared), pre-fetched here.
        ...this.deviceSettingControls.map((c) => ({ type: EntityKeyType.SHARED_ATTRIBUTE, key: c.key })),
        ...this.objectAttributeKeys.map((key) => ({ type: EntityKeyType.SHARED_ATTRIBUTE, key })),
      ],
    };

    const cfg = QUIET_REQUEST;
    this.ctx.entityService
      .findEntityDataByQuery(deviceQuery, cfg)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (devicesPage) => {
          this.devicesRows = devicesPage.data
            .map((d) => {
              const fields = d.latest?.[EntityKeyType.ENTITY_FIELD] ?? {};
              const ts = d.latest?.[EntityKeyType.TIME_SERIES] ?? {};
              const attrs = d.latest?.[EntityKeyType.SERVER_ATTRIBUTE] ?? {};
              const shared = d.latest?.[EntityKeyType.SHARED_ATTRIBUTE] ?? {};
              const deviceId = d.entityId.id;
              const name = fields["name"]?.value ?? "";
              const label = fields["label"]?.value ?? "";
              const batt = ts["battery"];
              const type = fields["type"]?.value ?? "";
              const monitoredAsset = monitoredAssetOf(attrs[MONITORED_ASSET_KEY]?.value)?.id ?? MONITORED_ASSET_NONE;
              // A probe's humidity channel: the one its sensor reports a temperature-and-humidity probe on, channel 1 first.
              const humidityChannel = ([1, 2] as const).find((n) => ts[`sensorChn${n}Type`]?.value === HUMIDITY_PROBE_TYPE) ?? null;
              // A probe with a humidity probe on a channel is an ambience sensor: that channel's readings.
              const room = this.probeTypes.includes(type) && humidityChannel !== null;
              const ambienceKeys = room && humidityChannel ? humidityProbeKeys(humidityChannel) : AMBIENCE_SENSOR_KEYS;
              const ambience = room || this.ambienceTypes.includes(type);
              const channelAlarms = this.deviceChannelAlarms.get(deviceId);
              const roomAlarm = room && (humidityChannel === 2 ? channelAlarms?.chn2 : channelAlarms?.chn1);
              return {
                deviceId,
                name: label || name || "Unknown device",
                label: name,
                type,
                kind: (ambience ? "ambience" : "probe") as DeviceKind,
                monitoredAsset,
                humidityChannel,
                ambienceKeys,
                ...this.locate(String(attrs[LOCATION_KEYS.site]?.value ?? ""), String(attrs[LOCATION_KEYS.market]?.value ?? "")),
                temperature: this.formatTemp(ts[ambienceKeys.temperature]?.value),
                humidity: this.formatHumidity(ts[ambienceKeys.humidity]?.value),
                // Booleans arrive stringified ("true" / "false"); a humidity probe's temperature alarm its channel's.
                temperatureAlarm: room ? !!roomAlarm : String(ts["temperatureAlarm"]?.value) === "true",
                humidityAlarm: String(ts[room ? `humidityChn${humidityChannel}Alarm` : "humidityAlarm"]?.value) === "true",
                chn1Value: parseNumber(ts["temperatureChn1"]?.value),
                chn2Value: parseNumber(ts["temperatureChn2"]?.value),
                temperatureValue: parseNumber(ts[ambienceKeys.temperature]?.value),
                humidityValue: parseNumber(ts[ambienceKeys.humidity]?.value),
                readingValue: parseNumber(ambience ? ts[ambienceKeys.temperature]?.value : ts["temperatureChn1"]?.value),
                readingTs: Object.fromEntries(
                  ["temperatureChn1", "temperatureChn2", "temperature", "humidity", "humidityChn1", "humidityChn2"]
                    .filter((k) => Number(ts[k]?.ts) > 0 && ts[k]?.value !== undefined && ts[k]?.value !== "")
                    .map((k) => [k, Number(ts[k].ts)]),
                ),
                alarmCount: this.deviceAlarmCount.get(deviceId) ?? 0,
                chn1Alarm: this.deviceChannelAlarms.get(deviceId)?.chn1 ?? false,
                chn2Alarm: this.deviceChannelAlarms.get(deviceId)?.chn2 ?? false,
                tempChn1: this.formatTemp(ts["temperatureChn1"]?.value),
                tempChn2: this.formatTemp(ts["temperatureChn2"]?.value),
                chn1Probe: probeTrouble(ts, 1),
                chn2Probe: probeTrouble(ts, 2),
                battery: this.parseBattery(batt?.value),
                batteryTs: batt?.ts ?? null,
                deviceName: name,
                deviceLabel: label,
                description: parseDescription(fields["additionalInfo"]?.value),
                sensorChannel1: attrs["sensorChannel1"]?.value ?? "none",
                sensorChannel2: attrs["sensorChannel2"]?.value ?? "none",
                // Absent syncState = nothing ever queued -> treat as synced (true).
                // Value arrives stringified ("false"/"true"); only "false" = queued.
                syncState: String(attrs["syncState"]?.value ?? "true") !== "false",
                downlinkQueue: Number(attrs["downlinkQueue"]?.value ?? 0),
                deviceSettings: this.deviceSettingControls.reduce((acc, c) => {
                  acc[c.key] = shared[c.key]?.value ?? "";
                  return acc;
                }, {} as Record<string, string>),
                objectValues: {
                  ...this.objectAttributeKeys.reduce((acc, key) => {
                    acc[key] = shared[key]?.value ?? null;
                    return acc;
                  }, {} as Record<string, unknown>),
                  // Ambience alarm configs live in SERVER_SCOPE.
                  ...this.ambienceAlarmKeys.reduce((acc, key) => {
                    acc[key] = attrs[key]?.value ?? null;
                    return acc;
                  }, {} as Record<string, unknown>),
                },
              };
            })
            .sort((a, b) => a.name.localeCompare(b.name));
          this.devicesLoading = false;
          this.devicesLoaded = true;
          this.refreshSelectedDevice();
          // Rebuild the filters + visible rows; that also re-scopes the alarm panel
          // (devices may arrive after the alarms).
          this.applyDeviceFilters();
          this.ensureReport(); // the Reports page shown first: its window read once the devices are in
          this.cd.detectChanges();
        },
        error: () => {
          this.devicesLoading = false;
          this.cd.detectChanges();
        },
      });
  }

  // -- alarm popup ------------------------------------------------------------

  /** The battery card's colour: the Low Battery alarm's band, as the table's mark. */
  readonly batteryTone = batteryTone;

  /** Live "x ago" string for a past timestamp (ms): seconds → minutes → hours →
   *  days. Re-evaluated every second by the panel clock while open. */
  /** "5m ago" — the shared wording (the battery card's "Updated …" line). */
  readonly relativeTime = relativeTime;

  // Ambience sensors' threshold alarms: SERVER_SCOPE JSON objects
  // `temperatureAlarmConfig` / `humidityAlarmConfig` = {enable, condition,
  // thresholdMin, thresholdMax}, evaluated in ThingsBoard (no downlink).
  /** The ambience alarm-config attribute keys (SERVER_SCOPE). */
  private readonly ambienceAlarmKeys = ["temperatureAlarmConfig", "humidityAlarmConfig"];
  /** Settings-tab cards for an ambience sensor. */
  get ambienceObjectCards(): DeviceSettingObjectCard[] {
    return this.ambienceCards;
  }
  private readonly ambienceCards: DeviceSettingObjectCard[] = [
    {
      title: "Threshold alarm",
      info: "Alarms when the reading crosses its min or max.",
      flatFields: true,
      groups: [
        {
          objects: [thresholdAlarmObject("temperatureAlarmConfig", "Temperature", { min: -40, max: 80, unit: "°C" }, "server")],
        },
        {
          objects: [thresholdAlarmObject("humidityAlarmConfig", "Humidity", { min: 0, max: 100, unit: "%" }, "server")],
        },
      ],
    },
  ];

  /** Alarm reporting card per hardware version (single-device panel). */
  private reportingCard(version: "v1" | "v2"): DeviceSettingObjectCard {
    const object: DeviceSettingObject =
      version === "v2"
        ? { key: "alarmConfig", label: "", fields: this.alarmReportingFieldsV2 }
        : {
            key: "temperatureChn1AlarmConfig",
            label: "",
            mirrorKeys: ["temperatureChn2AlarmConfig"],
            fields: this.alarmReportingFields,
          };
    return { title: "Alarm reporting", flatFields: true, groups: [{ objects: [object] }] };
  }

  private cardsWithReporting(reporting: DeviceSettingObjectCard, humidityChannel: 1 | 2 | null = null): DeviceSettingObjectCard[] {
    const cards = humidityChannel ? this.humidityCards[humidityChannel] : this.temperatureCards;
    return [cards.calibration, reporting, cards.threshold, cards.mutation];
  }

  /** A probe's Calibration, Threshold alarm and Mutation alarm cards: its two channels'. */
  private get temperatureCards(): { calibration: DeviceSettingObjectCard; threshold: DeviceSettingObjectCard; mutation: DeviceSettingObjectCard } {
    return { calibration: this.calibrationCard, threshold: this.thresholdCard, mutation: this.mutationCard };
  }

  /**
   * The same for a probe with a temperature-and-humidity probe: its channels', then that channel's humidity — the TS302-V2 codec's
   * own keys (`humidityChnNCalibrationSettings`, `humidityChnNAlarmConfig`, `humidityChnNMutationAlarmConfig`), shared: sent down.
   */
  private readonly humidityCards = { 1: this.cardsWithHumidity(1), 2: this.cardsWithHumidity(2) };

  private cardsWithHumidity(channel: 1 | 2): { calibration: DeviceSettingObjectCard; threshold: DeviceSettingObjectCard; mutation: DeviceSettingObjectCard } {
    const label = `Channel ${channel} humidity`;
    const unit = { unit: "%", unitFrom: undefined };
    const withGroup = (card: DeviceSettingObjectCard, object: DeviceSettingObject): DeviceSettingObjectCard => ({
      ...card,
      groups: [...card.groups, { objects: [object] }],
    });
    return {
      calibration: withGroup(this.calibrationCard, {
        key: `humidityChn${channel}CalibrationSettings`,
        label,
        gateKey: "enable",
        fields: this.calibrationFields.map((f) => (f.kind === "slider" ? { ...f, ...unit } : f)),
      }),
      threshold: withGroup(this.thresholdCard, thresholdAlarmObject(`humidityChn${channel}AlarmConfig`, label, { min: 0, max: 100, unit: "%" })),
      mutation: withGroup(this.mutationCard, {
        key: `humidityChn${channel}MutationAlarmConfig`,
        label,
        gateKey: "enable",
        fields: this.mutationFields.map((f) => (f.kind === "slider" ? { ...f, ...unit } : f)),
      }),
    };
  }

  // -- data -------------------------------------------------------------------

  /** Keep the settings card's attribute-values maps in sync with the selection. */
  private syncSettingsInputs(): void {
    const d = this.selectedDevice;
    this.sensorChannelValues = d
      ? { sensorChannel1: d.sensorChannel1, sensorChannel2: d.sensorChannel2, [MONITORED_ASSET_KEY]: d.monitoredAsset }
      : {};
    this.deviceSettingsValues = d ? { ...d.deviceSettings } : {};
    this.objectValues = d ? { ...d.objectValues } : {};
    // Swap the Alarm reporting card to match the selected device's hardware
    // version (only rebuild on an actual change, to avoid form re-populates).
    const version = d?.type === this.v2Type ? "v2" : "v1";
    const wanted = this.cardsWithReporting(this.reportingCard(version), d?.humidityChannel ?? null);
    if (
      this.detailObjectCards[1]?.groups[0]?.objects[0]?.key !== wanted[1].groups[0].objects[0].key ||
      wanted.some((card, i) => i !== 1 && this.detailObjectCards[i] !== card)
    ) {
      this.detailObjectCards = wanted;
    }
    this.syncChartThresholds();
  }

  /**
   * Redraw the temperature chart's threshold lines from the selected device's
   * "Threshold alarm" configs. Only rebuilds the section when the lines actually
   * change, so live attribute updates don't force a chart re-render.
   */
  /** The Insights charts of the selected device: a probe's, an ambience sensor's, a humidity probe's (its channel's keys). */
  panelCharts: MetricChartSection[] = [];
  /** The ambience charts over a humidity probe's keys (cached a channel). */
  private roomCharts = new Map<string, MetricChartSection[]>();

  /** The ambience charts over a device's keys: the ambience sensors' own, or a humidity probe's channel's. */
  private ambienceSections(keys: AmbienceKeys): MetricChartSection[] {
    if (keys === AMBIENCE_SENSOR_KEYS) {
      return this.ambienceCharts;
    }
    let charts = this.roomCharts.get(keys.temperature);
    if (!charts) {
      const names = [keys.temperature, keys.humidity];
      charts = this.ambienceCharts.map((section, i) => ({
        ...section,
        thresholds: [],
        keys: section.keys.map((k) => ({ ...k, name: names[i] })),
      }));
      this.roomCharts.set(keys.temperature, charts);
    }
    return charts;
  }

  private syncChartThresholds(): void {
    this.syncChartThresholdsFor();
    const d = this.selectedDevice;
    const next = d?.kind === "ambience" ? (d.ambienceKeys === AMBIENCE_SENSOR_KEYS ? this.ambienceCharts : this.roomPanelCharts) : this.metricsCharts;
    if (next !== this.panelCharts) {
      this.panelCharts = next;
    }
  }

  /** A humidity probe's panel charts with its channel's threshold lines (kept while they hold). */
  private roomPanelCharts: MetricChartSection[] = [];

  private syncChartThresholdsFor(): void {
    const room = this.selectedDevice?.kind === "ambience" && this.selectedDevice.ambienceKeys !== AMBIENCE_SENSOR_KEYS ? this.selectedDevice : null;
    if (room) {
      const keys = room.ambienceKeys;
      const base = this.ambienceSections(keys);
      const thresholds = this.buildThresholds(this.objectValues, [keys.temperatureConfig], this.tempUnit());
      const humidity = this.buildThresholds(this.objectValues, [keys.humidityConfig], base[1].unit ?? "");
      const current = this.roomPanelCharts;
      const same =
        current[0]?.keys[0]?.name === keys.temperature &&
        JSON.stringify(current[0]?.thresholds ?? []) === JSON.stringify(thresholds) &&
        JSON.stringify(current[1]?.thresholds ?? []) === JSON.stringify(humidity);
      if (!same) {
        this.roomPanelCharts = [{ ...base[0], thresholds }, { ...base[1], thresholds: humidity }];
      }
      return;
    }
    if (this.selectedDevice?.kind === "ambience") {
      // Temperature chart ← temperatureAlarmConfig, humidity chart ← humidityAlarmConfig.
      const next = this.ambienceCharts.map((section, i) => {
        const thresholds = this.buildThresholds(this.objectValues, [this.ambienceAlarmKeys[i]], section.unit ?? "");
        return JSON.stringify(section.thresholds ?? []) === JSON.stringify(thresholds) ? section : { ...section, thresholds };
      });
      if (next.some((section, i) => section !== this.ambienceCharts[i])) {
        this.ambienceCharts = next;
      }
      return;
    }
    const thresholds = this.buildThresholds(this.objectValues, ["temperatureChn1AlarmConfig", "temperatureChn2AlarmConfig"], this.tempUnit());
    const section = this.metricsCharts[0];
    if (JSON.stringify(section.thresholds ?? []) === JSON.stringify(thresholds)) {
      return;
    }
    this.metricsCharts = [{ ...section, thresholds }, ...this.metricsCharts.slice(1)];
  }

  /** A chart's threshold lines: the shared threshold alarm's, from each of `keys`' configs (of a device's `attrs`). */
  private buildThresholds(attrs: Record<string, unknown>, keys: string[], unit: string): LineChartThreshold[] {
    return thresholdAlarmLines(keys.map((key) => attrs[key]), unit);
  }

  /** Display unit (°C/°F) from a device's `temperatureUnitDisplay` — the selected device's unless given. */
  private tempUnit(settings: Record<string, unknown> = this.deviceSettingsValues): string {
    const raw = String(settings[this.tempUnitFrom.key] ?? "").toLowerCase();
    return (this.tempUnitFrom.map as Record<string, string>)[raw] ?? "";
  }

  /** Tick once a second so the "Updated Xs ago" label counts up live. */
  private startClock(): void {
    if (this.clockTimer) {
      return;
    }
    this.clockTimer = setInterval(() => this.cd.detectChanges(), 1000);
  }

  private stopClock(): void {
    clearInterval(this.clockTimer);
    this.clockTimer = undefined;
  }

  /** Rebuild the Alarms-tab list: the selected device's alarms (the list filters by severity itself). */
  private applyDetailAlarms(): void {
    const id = this.selectedDevice?.deviceId;
    this.detailAlarms = id ? this.alarmsRows.filter((a) => a.originatorId === id) : [];
  }

  private loadUserPreferences(): void {
    readUserSettings(this.ctx, this.destroyRef, (settings) => {
      this.theme.restore(settings);
      // The Time Machine's "Large charts", "Alarms on top" and window as the user left them (unless picked meanwhile) — its switch
      // is never saved: off on every load.
      this.tm.restore(settings);
      this.cd.detectChanges();
    });
  }

  /**
   * The alarms panel's list: every alarm of a device the Devices table lists,
   * titled with the device's display name (label || name) over its site —
   * tb-alarm-list groups them per device and handles the severity filter.
   */
  private applyAlarmFilter(): void {
    const devices = new Map(this.devicesRows.map((d) => [d.deviceId, d]));
    this.panelAlarms = this.scopedAlarms.map((a) => {
      const d = devices.get(a.originatorId);
      return { ...a, originatorName: d?.name || a.originatorName || "Unknown device" };
    });
    this.host?.alarmsChanged(); // nested: the host's alarms button counts these
  }

  /**
   * Live "latest" subscription over the device set's channel temperatures and
   * attributes. Whenever a value changes, reload the table so it always
   * reflects the latest values without a page refresh. The initial emission is
   * skipped — the explicit loadDevices() in ngOnInit covers the first render.
   */
  private subscribeDevices(): void {
    subscribeLatestChanges(
      this.ctx,
      this.destroyRef,
      {
        entityFilter: this.deviceFilter,
        timeseries: [
          "temperatureChn1",
          "temperatureChn2",
          "temperature",
          "humidity",
          "humidityChn1",
          "humidityChn2",
          "sensorChn1Type",
          "sensorChn2Type",
          "temperatureAlarm",
          "humidityAlarm",
          "humidityChn1Alarm",
          "humidityChn2Alarm",
          ...PROBE_TROUBLE_KEYS,
          "battery",
        ],
        attributes: [
          "sensorChannel1",
          "sensorChannel2",
          MONITORED_ASSET_KEY,
          "syncState",
          "downlinkQueue",
          // A device moved (its stored location) — the filters and the Site column follow.
          LOCATION_KEYS.site,
          LOCATION_KEYS.market,
          ...this.ambienceAlarmKeys,
          // SHARED_SCOPE device settings + object attributes — refresh on change.
          ...this.deviceSettingControls.map((c) => c.key),
          ...this.objectAttributeKeys,
        ],
      },
      () => {
        // Debounce: reload shortly after the last change so a burst of telemetry
        // coalesces into one re-query, but values still update near-instantly.
        clearTimeout(this.devicesRefreshTimer);
        this.devicesRefreshTimer = setTimeout(() => this.loadDevices(), 300);
      },
      (subscription) => (this.devicesSubscription = subscription)
    );
  }

  /**
   * Live alarm subscription over the device set. Alarm subscriptions do not
   * auto-start, so subscribeForAlarms() must be called explicitly.
   */
  private subscribeAlarms(): void {
    this.alarmsLoading = true;
    subscribeActiveAlarms(this.ctx, this.destroyRef, {
      entityFilter: this.deviceFilter,
      onSubscribed: (subscription) => (this.alarmsSubscription = subscription),
      onUpdated: (alarms) => this.onAlarmsSubscriptionUpdated(alarms),
    });
  }

  private onAlarmsSubscriptionUpdated(alarms: DashboardAlarm[]): void {
    this.alarmsRows = alarms;
    this.alarmsLoading = false;
    this.applyAlarmCounts(); // refresh the per-device active-alarm tallies
    this.applyAlarmFilter(); // refresh the alarms panel's list
    this.applyDetailAlarms(); // refresh the detail panel's Alarms-tab list
    this.cd.detectChanges();
  }

  /** Recompute the active-alarm count per device and inject it into the device rows. */
  private applyAlarmCounts(): void {
    const counts = new Map<string, number>();
    const chan = new Map<string, { chn1: boolean; chn2: boolean }>();
    for (const a of this.alarmsRows) {
      if (!a.originatorId) {
        continue;
      }
      counts.set(a.originatorId, (counts.get(a.originatorId) ?? 0) + 1);
      // "Channel 1/2 Temperature[ Alarm]" → flag that channel for this device.
      if (a.type.includes("Temperature")) {
        const flags = chan.get(a.originatorId) ?? { chn1: false, chn2: false };
        if (a.type.includes("Channel 1")) {
          flags.chn1 = true;
        }
        if (a.type.includes("Channel 2")) {
          flags.chn2 = true;
        }
        chan.set(a.originatorId, flags);
      }
    }
    this.deviceAlarmCount = counts;
    this.deviceChannelAlarms = chan;
    this.devicesRows = this.devicesRows.map((r) => ({
      ...r,
      alarmCount: counts.get(r.deviceId) ?? 0,
      chn1Alarm: chan.get(r.deviceId)?.chn1 ?? false,
      chn2Alarm: chan.get(r.deviceId)?.chn2 ?? false,
    }));
    // Re-point the filtered lists at the refreshed rows (same membership).
    const fresh = new Map(this.devicesRows.map((r) => [r.deviceId, r]));
    this.scopedRows = this.scopedRows.map((v) => fresh.get(v.deviceId) ?? v);
    this.tableRows = this.tableRows.map((v) => fresh.get(v.deviceId) ?? v);
    this.applyShownRows();
    this.refreshSelectedDevice();
  }

  /** Re-point the detail panel at the refreshed row object so it shows live values. */
  private refreshSelectedDevice(): void {
    if (this.selectedDevice) {
      const updated = this.devicesRows.find((r) => r.deviceId === this.selectedDevice!.deviceId);
      if (updated) {
        this.selectedDevice = updated;
        this.syncSettingsInputs();
      }
    }
  }

  // -- severity helpers (shared with the alarm cell template) -----------------

  /** Format a raw temperature value to one decimal with the °C unit; "—" when not numeric. */
  private formatTemp(raw: any): string {
    if (raw === "" || raw == null) {
      return "—";
    }
    const n = Number(raw);
    return isFinite(n) ? `${n.toFixed(1)} °C` : "—";
  }

  /** Format a raw humidity value to a whole percent ("54 %"); "—" when not numeric. */
  private formatHumidity(raw: any): string {
    if (raw === "" || raw == null) {
      return "—";
    }
    const n = Number(raw);
    return isFinite(n) ? `${Math.round(n)} %` : "—";
  }

  /** Parse a raw battery value to a rounded percentage (0–100), or null. */
  private parseBattery(raw: any): number | null {
    if (raw === "" || raw == null) {
      return null;
    }
    const n = Number(raw);
    if (!isFinite(n)) {
      return null;
    }
    return Math.max(0, Math.min(100, Math.round(n)));
  }
}
