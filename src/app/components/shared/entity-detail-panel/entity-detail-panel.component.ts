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

import { Component, EventEmitter, Input, OnChanges, Output, SimpleChanges } from "@angular/core";
import { CommonModule } from "@angular/common";
import { SharedModule } from "@shared/public-api";
import { DetailPanelComponent } from "../detail-panel/detail-panel.component";
import { IconBadgeComponent } from "../icon-badge/icon-badge.component";
import { SegmentOption, SegmentedControlComponent } from "../segmented-control/segmented-control.component";
import { alarmsTab } from "../dashboard/dashboard-alarms";
import { TB_TIMEFRAME_OPTIONS, TimeframePickerComponent } from "../timeframe-picker/timeframe-picker.component";

/**
 * A detail panel's tabs, icons only, in this order: Insights, Alarms (`alarmsTab(alarms)`: the bell, its badge), History (where the
 * device replays its log), Settings — every panel's, never written out again (CLAUDE.md, "A detail panel's tabs").
 */
export const INSIGHTS_TAB: SegmentOption = { id: "insights", label: "Insights", icon: "bar_chart", tooltip: "Insights" };
export const HISTORY_TAB: SegmentOption = { id: "history", label: "History", icon: "history", tooltip: "History" };
export const SETTINGS_TAB: SegmentOption = { id: "settings", label: "Settings", icon: "settings", tooltip: "Settings" };
/** A panel of a form alone (a new tank, a new station, an import): its one tab, the form. */
export const DETAILS_TAB: SegmentOption = { id: "details", label: "Details", icon: "info", tooltip: "Details" };

/** Default tab set: Insights / Alarms / Settings (icon pills with tooltips). */
const DEFAULT_TABS: SegmentOption[] = [
  INSIGHTS_TAB,
  alarmsTab(0), // a panel's own tabs pass the entity's alarms (`alarmsTab`) for its badge
  SETTINGS_TAB,
];

/** Tab ids with a built-in view slot; any other id renders the `[tab-content]` slot. */
const BUILT_IN_TAB_IDS = ["insights", "alarms", "settings"];

/**
 * Reusable right-side entity detail panel: a {@link DetailPanelComponent} with a
 * summary header (icon badge + name + subtitle) and an icon pill group that
 * switches between Insights / Alarms / Settings views.
 *
 * Consumers project per-tab content into the named slots; Alarms and Settings
 * fall back to a built-in "coming soon" placeholder when nothing is projected.
 * Tabs with any other id share the `[tab-content]` slot — the consumer switches
 * on {@link activeTabChange} (e.g. `*ngIf="tab === 'codes'"`).
 *
 * ```html
 * <tb-entity-detail-panel [open]="open" [name]="device.name" [subtitle]="device.id"
 *                         (closed)="open = false">
 *   <div insights>…dashboard-specific content…</div>
 * </tb-entity-detail-panel>
 * ```
 */
@Component({
  selector: "tb-entity-detail-panel",
  templateUrl: "./entity-detail-panel.component.html",
  styleUrls: ["./entity-detail-panel.component.scss"],
  standalone: true,
  imports: [CommonModule, SharedModule, DetailPanelComponent, SegmentedControlComponent, IconBadgeComponent, TimeframePickerComponent],
})
export class EntityDetailPanelComponent implements OnChanges {
  /** Whether the panel is open (slid in). */
  @Input() open = false;
  /** Icon shown in the header summary badge. */
  @Input() icon = "sensors";
  /** Primary header line (e.g. the entity's display name). */
  @Input() name = "";
  /** The name leads somewhere: a link with a chevron after it (no tooltip — the user's pick, 7 December 2026); a click — {@link nameClick}. */
  @Input() nameLink = false;
  /** Secondary header line under the name (e.g. the entity's id / MAC). */
  @Input() subtitle = "";
  /** Tab options; defaults to Insights / Alarms / Settings. */
  @Input() tabs: SegmentOption[] = DEFAULT_TABS;
  /** Show a click-to-dismiss backdrop (closes the panel on click-off). */
  @Input() dismissible = false;
  /** Drop the body's top padding so content starts flush under the header. */
  @Input() flushBody = false;
  /** Tab selected each time the panel opens (defaults to the first tab). */
  @Input() initialTab?: string;

  /**
   * The Insights tab's window ("1D"), two-way bindable as `[(timeframe)]`: set, the tab's one timeframe picker sits under the
   * tabs, outside the scroll, and every chart card on the tab follows it (their own pickers off, `[showTimeframePicker]="false"`).
   */
  @Input() timeframe: string | null = null;
  /** The Insights picker's windows (1D | 1W | 1M unless given). */
  @Input() timeframeOptions: SegmentOption[] = TB_TIMEFRAME_OPTIONS;
  /** The Insights picker's window was changed. */
  @Output() timeframeChange = new EventEmitter<string>();

  /** Emitted when the panel is closed. */
  @Output() closed = new EventEmitter<void>();
  /** The name was clicked (a {@link nameLink}). */
  @Output() nameClick = new EventEmitter<void>();
  /** Emitted once a close has finished sliding out — clear the content's data here. */
  @Output() afterClosed = new EventEmitter<void>();
  /** Emits the selected tab id whenever it changes (including the reset on open). */
  @Output() activeTabChange = new EventEmitter<string>();

  /** Currently selected tab id. */
  activeTab = DEFAULT_TABS[0].id;

  /** Whether the active tab is a consumer-defined one (rendered via `[tab-content]`). */
  get customTab(): boolean {
    return !BUILT_IN_TAB_IDS.includes(this.activeTab);
  }

  ngOnChanges(changes: SimpleChanges): void {
    // Reset to the initial (else first) tab each time the panel is opened.
    if (changes["open"]?.currentValue) {
      const initial = this.initialTab && this.tabs.some((t) => t.id === this.initialTab) ? this.initialTab : undefined;
      this.selectTab(initial ?? this.tabs[0]?.id ?? "insights");
    } else if (changes["initialTab"] && this.open && this.initialTab && this.tabs.some((t) => t.id === this.initialTab)) {
      // Opened again on another tab while open (another row's count): that tab.
      this.selectTab(this.initialTab);
    } else if (changes["tabs"] && this.tabs.length && !this.tabs.some((t) => t.id === this.activeTab)) {
      // The tab set changed under an open panel (e.g. switched to an entity
      // without that tab) — fall back to the first tab rather than a blank view.
      this.selectTab(this.tabs[0].id);
    }
  }

  selectTab(id: string): void {
    this.activeTab = id;
    this.activeTabChange.emit(id);
  }

  onTimeframe(id: string): void {
    if (id !== this.timeframe) {
      this.timeframe = id;
      this.timeframeChange.emit(id);
    }
  }
}
