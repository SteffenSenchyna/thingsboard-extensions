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

import { AfterViewInit, Component, ElementRef, EventEmitter, HostBinding, Input, NgZone, OnChanges, OnDestroy, Output, SimpleChanges, ViewChild, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { SharedModule } from "@shared/public-api";
import { TipDirective } from "../tip/tip.directive";
import { MOBILE_VIEWS, inMobileShell } from "../dashboard/mobile-app";

/** An option in the {@link SegmentedControlComponent}. */
export interface SegmentOption {
  id: string;
  /** Text label (also used as the accessible label when an icon is shown). */
  label: string;
  /** Optional Material icon name; when set, the icon is shown instead of the label. */
  icon?: string;
  /** Optional hover tooltip (themed pill that opens above the button). */
  tooltip?: string;
  /** Optional count badge shown on the option (e.g. active alarms on a bell icon). */
  badge?: number;
}

/**
 * TTS-style segmented control: a row of pill options where the selected one is
 * filled. Reflects {@link selected} and emits {@link selectedChange}.
 */
@Component({
  selector: "tb-segmented-control",
  templateUrl: "./segmented-control.component.html",
  styleUrls: ["./segmented-control.component.scss"],
  standalone: true,
  imports: [CommonModule, SharedModule, TipDirective],
})
export class SegmentedControlComponent implements OnChanges, AfterViewInit, OnDestroy {
  @ViewChild("group", { static: true }) private groupRef!: ElementRef<HTMLElement>;
  @ViewChild("thumb", { static: true }) private thumbRef!: ElementRef<HTMLElement>;
  private readonly zone = inject(NgZone);
  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  /** Takes it out of the app's pills again ({@link MOBILE_VIEWS}). */
  private leaveApp?: () => void;

  /** A phone's page tabs ({@link pinned}) in the IoTA app: the app shows them as pills beside the page's, and this one hides. */
  @HostBinding("class.seg-in-app") get inApp(): boolean {
    return !!this.leaveApp;
  }
  private resize?: ResizeObserver;
  private frame = 0;

  @Input() options: SegmentOption[] = [];
  @Input() selected = "";
  /**
   * Icon options: also show the label beside the icon on the selected option,
   * which grows to fill the spare width while the others stay icon-only (a
   * view switcher, e.g. Pumps / Access codes / Activity). With exactly two
   * options there's room for both: they split the width equally, each showing
   * icon + label, and need no tooltips (see {@link splitLabels}).
   */
  @Input() showActiveLabel = false;
  /** The side option tooltips prefer: below the control at the top of a widget, else above (the other side without room). */
  @Input() tooltipPosition: "above" | "below" = "above";
  /** Stretch the group to its container's width. */
  @Input() @HostBinding("class.seg-full") fullWidth = false;
  /**
   * A phone's page tabs atop a list (UniFi's segmented control under its header): part of the page's header — pinned at the
   * column's top (`--tb-phone-sticky-top`) on the page's background, the list scrolling on under it. Its consumers set it on a
   * phone only.
   */
  @Input() @HostBinding("class.seg-pinned") pinned = false;
  /** Handed to the IoTA app's pills as a pinned one is, with none of its band (a phone's detail page's tabs). */
  @Input() appPills = false;
  @Output() selectedChange = new EventEmitter<string>();
  /** Every option click, including on the already-selected one (e.g. to reopen something). */
  @Output() optionClick = new EventEmitter<string>();

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["selected"] || changes["options"]) {
      this.placeThumb();
      MOBILE_VIEWS.changed();
    }
    if (changes["pinned"] || changes["appPills"]) {
      this.followApp();
    }
  }

  /** Pinned on a phone in the app: handed to the app's pills (once); else its own again. */
  private followApp(): void {
    const inApp = (this.pinned || this.appPills) && inMobileShell();
    if (inApp && !this.leaveApp) {
      this.leaveApp = MOBILE_VIEWS.push({
        el: this.host,
        options: () =>
          this.options.map(({ id, label, icon, badge }) => ({ id, label, ...(icon ? { icon } : {}), ...(badge ? { badge } : {}) })),
        selected: () => this.selected,
        select: (id) => this.select(id),
      });
    } else if (!inApp && this.leaveApp) {
      this.leaveApp();
      this.leaveApp = undefined;
    }
  }

  ngAfterViewInit(): void {
    // Laid out again (shown after being hidden, the window resized, a badge's count): the box follows, with no slide.
    this.zone.runOutsideAngular(() => {
      this.resize = new ResizeObserver(() => this.placeThumb(false));
      this.resize.observe(this.groupRef.nativeElement);
    });
    this.placeThumb(false);
  }

  ngOnDestroy(): void {
    this.leaveApp?.();
    this.resize?.disconnect();
    cancelAnimationFrame(this.frame);
  }

  /**
   * The box over the selected option, a frame on (the options laid out for the new pick — a view switcher's widens): sliding there
   * (`slide`), or put there at once (first shown, laid out again). Nothing selected, or the group not laid out (hidden): no box.
   */
  private placeThumb(slide = true): void {
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => {
      const group = this.groupRef?.nativeElement;
      const thumb = this.thumbRef?.nativeElement;
      if (!group || !thumb) {
        return;
      }
      const index = this.options.findIndex((o) => o.id === this.selected);
      const button = index >= 0 ? group.querySelectorAll<HTMLElement>(".seg-btn")[index] : undefined;
      if (!button || !button.offsetWidth) {
        group.classList.remove("seg-slides");
        return;
      }
      // Sliding only once it's been placed: its first place is where it starts.
      const placed = group.classList.contains("seg-slides");
      thumb.classList.toggle("seg-thumb-still", !slide || !placed);
      thumb.style.width = `${button.offsetWidth}px`;
      thumb.style.height = `${button.offsetHeight}px`;
      thumb.style.transform = `translate(${button.offsetLeft}px, ${button.offsetTop}px)`;
      group.classList.add("seg-slides");
    });
  }

  /** View-switcher with two options: both labelled, equal halves, no tooltips. */
  get splitLabels(): boolean {
    return this.showActiveLabel && this.options.length === 2;
  }

  /**
   * An option's tooltip ("" none): a labelled option needs none — the selected one in view-switcher mode, or every option when
   * two split the width.
   */
  tipOf(opt: SegmentOption): string {
    return opt.tooltip && !this.splitLabels && !(this.showActiveLabel && this.selected === opt.id) ? opt.tooltip : "";
  }

  select(id: string): void {
    this.optionClick.emit(id);
    if (id !== this.selected) {
      this.selectedChange.emit(id);
    }
  }

  /** Reuse option buttons across renders (the tabs array may be rebuilt each CD,
   *  e.g. for a live badge count) so hover state isn't dropped. */
  trackById(_: number, opt: SegmentOption): string {
    return opt.id;
  }
}
