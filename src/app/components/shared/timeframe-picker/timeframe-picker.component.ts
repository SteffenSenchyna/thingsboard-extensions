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
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  HostBinding,
  Input,
  NgZone,
  OnDestroy,
  Output,
  inject,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { DashboardRootDirective } from "../dashboard/dashboard-root.directive";
import { PHONE_TITLE_ACTIONS, PhoneTitleAction } from "../dashboard/phone-title-actions";
import { SegmentedControlComponent, SegmentOption } from "../segmented-control/segmented-control.component";

/** The id the picker reports while a custom date range (from the calendar) is in use. */
export const TB_CUSTOM_TIMEFRAME = "custom";

/**
 * A page's sidebar window (the fuel Activity and Reports pages', QC Lab's cards): 1D | 3D | 1W | 2W | 1M, each its length — and a
 * custom range from the picker's calendar (`customRange`, the dashboard's `tb-date-range-picker` or `tb-date-picker-host`).
 */
export const TB_WINDOW_TIMEFRAMES: { id: string; ms: number }[] = [
  { id: "1D", ms: 24 * 3600 * 1000 },
  { id: "3D", ms: 3 * 24 * 3600 * 1000 },
  { id: "1W", ms: 7 * 24 * 3600 * 1000 },
  { id: "2W", ms: 14 * 24 * 3600 * 1000 },
  { id: "1M", ms: 30 * 24 * 3600 * 1000 },
];
export const TB_WINDOW_TIMEFRAME_OPTIONS: SegmentOption[] = TB_WINDOW_TIMEFRAMES.map((t) => ({ id: t.id, label: t.id }));

/** The standard windows: last day / week / month. */
export const TB_TIMEFRAME_OPTIONS: SegmentOption[] = [
  { id: "1D", label: "1D" },
  { id: "1W", label: "1W" },
  { id: "1M", label: "1M" },
];

/**
 * Compact time-window picker ("1D | 1W | 1M"): an outlined box with thin
 * dividers, the selected window's label in brand blue. The one timeframe
 * picker for charts and tables in every dashboard (metrics chart card,
 * activity tables, …).
 *
 * ```html
 * <tb-timeframe-picker [selected]="tf" (selectedChange)="tf = $event"></tb-timeframe-picker>
 * ```
 *
 * `customRange` adds a calendar button as the last segment: clicking it emits
 * {@link customClick} with that button (the anchor for a `tb-date-range-picker`,
 * which opens with its left edge at the icon); set `selected` to {@link TB_CUSTOM_TIMEFRAME} once a
 * range is applied. `fullWidth` stretches the segments across the container.
 *
 * In a phone's filters page (a `tb-sidebar-layout`'s sheet) one with `customRange` isn't in the filters: it's a calendar button
 * of its own in the title bar, next to the filters', which opens the Time Range card (its {@link customClick}, as the calendar
 * segment's) — the card's presets standing in for the segments.
 */
@Component({
  selector: "tb-timeframe-picker",
  templateUrl: "./timeframe-picker.component.html",
  styleUrls: ["./timeframe-picker.component.scss"],
  standalone: true,
  imports: [SegmentedControlComponent],
})
export class TimeframePickerComponent implements AfterViewInit, OnDestroy {
  @Input() options: SegmentOption[] = TB_TIMEFRAME_OPTIONS;
  @Input() selected = "1D";
  /** Add the calendar (custom range) segment. */
  @Input() customRange = false;
  @Input() @HostBinding("class.tbtf-full") fullWidth = false;
  @Output() selectedChange = new EventEmitter<string>();
  /** The calendar segment was clicked — emits that button: open a date-range picker at it. */
  @Output() customClick = new EventEmitter<HTMLElement>();

  private titleAction: PhoneTitleAction | null = null;
  private removeTitleAction: (() => void) | null = null;

  constructor(
    private host: ElementRef<HTMLElement>,
    private zone: NgZone,
  ) {}

  private readonly root = inject(DashboardRootDirective, { optional: true });
  private readonly destroyRef = inject(DestroyRef);

  ngAfterViewInit(): void {
    // Projected into the filters page once laid out (and moved out of it, and back, as the dashboard goes wide and narrow).
    const sync = () => requestAnimationFrame(() => this.syncLifted());
    sync();
    this.root?.changes.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(sync);
  }

  /** In a phone's filters page: out of it, its calendar the title bar's button; elsewhere, itself (see the class docs). */
  private syncLifted(): void {
    const el = this.host.nativeElement;
    const lift = this.customRange && !!el.closest(".sl-sheet");
    // Set on the element, inline: it lands at once (not with a change detection), over a layout's own `display` for it.
    el.classList.toggle("tbtf-lifted", lift);
    el.style.display = lift ? "none" : "";
    if (lift && !this.titleAction) {
      this.titleAction = {
        id: "timeframe",
        icon: "calendar_month",
        outline: true,
        // Grey, as an icon button, not the accent; first, before the filters' button.
        active: false,
        order: -1,
        label: "Time range",
        // The Time Range card, up from the foot: no page slides in.
        card: true,
        el,
        run: () => this.zone.run(() => this.customClick.emit(el)),
      };
      this.removeTitleAction = PHONE_TITLE_ACTIONS.add(this.titleAction);
    } else if (!lift && this.titleAction) {
      this.removeTitleAction?.();
      this.removeTitleAction = null;
      this.titleAction = null;
    }
  }

  ngOnDestroy(): void {
    this.removeTitleAction?.();
  }

  get segments(): SegmentOption[] {
    return this.customRange
      ? [...this.options, { id: TB_CUSTOM_TIMEFRAME, label: "Custom range", icon: "calendar_month" }]
      : this.options;
  }

  onSelect(id: string): void {
    if (id !== TB_CUSTOM_TIMEFRAME) {
      this.selectedChange.emit(id);
    }
  }

  onClick(id: string): void {
    if (id === TB_CUSTOM_TIMEFRAME) {
      // The calendar button itself (the last segment) is the anchor, so the panel
      // opens at the icon rather than at the bar's left edge.
      const buttons = this.host.nativeElement.querySelectorAll<HTMLElement>("button");
      this.customClick.emit(buttons[buttons.length - 1] ?? this.host.nativeElement);
    }
  }
}
