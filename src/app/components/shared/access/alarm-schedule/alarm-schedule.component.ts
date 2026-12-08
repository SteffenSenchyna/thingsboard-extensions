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

import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, HostListener, Input, NgZone, OnDestroy, ViewChild, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { SharedModule } from "@shared/public-api";
import { SelectComponent } from "../../select/select.component";
import { SkeletonCardComponent } from "../../skeleton-card/skeleton-card.component";
import { TipDirective } from "../../tip/tip.directive";
import { findAlarmDetails } from "../../alarm-details/alarm-details-dialog.component";
import { isPhoneLayout } from "../../dashboard/dashboard-root.directive";
import { AlarmScheduleStore, ScheduleAlarm, ScheduleDay, ScheduleWeek, ShiftBar } from "../alarm-schedule";

/** A thin chip's height and the gap under it; "+N more"'s line; a day's number row, its padding (px). */
const CHIP = 22 + 2;
const MORE = 20;
const NUMBER_ROW = 32;
const DAY_PADDING = 12;
/** A shift bar's row (its 22px and the space around it). */
const BAR_ROW = 26;
/** The day's list ("+N more"): its width, the most of its height. */
const POPOVER_WIDTH = 280;
const POPOVER_MAX = 360;

/**
 * An app's Schedule page (`AlarmScheduleStore`): one site's month as a calendar card — its head (a table card's compact title:
 * "Alarm schedule" over the site), the month's controls (first / previous, year and month selects, next / last, Today; the month's
 * count of the alarms shown; an editor's "Add schedule"), a row a week: its on-call shifts as bars across their days (an alarm chip's
 * row filled brand blue: person icon, name; an editor's opens the shift's panel, `tb-alarm-schedule-panel` in the dashboard root), each day its alarms as chips
 * (severity edge and tint, start time and type on one line; a cleared one muted), three then "+N more" opening the
 * day's list, the device under each. A chip opens the alarm's details (the dashboard's `tb-alarm-details-dialog`). An editor's click on a day opens its
 * shift, else a new one from that day. A phone: the weeks stacked, each its shifts then its days with alarms. Its site picker and
 * severity boxes (`setSeverities`) are the dashboard's sidebar's.
 */
@Component({
  selector: "tb-ext-alarm-schedule",
  templateUrl: "./alarm-schedule.component.html",
  styleUrls: ["./alarm-schedule.component.scss"],
  standalone: true,
  imports: [CommonModule, FormsModule, SharedModule, SelectComponent, SkeletonCardComponent, TipDirective],
})
export class AlarmScheduleComponent implements AfterViewInit, OnDestroy {
  @Input({ required: true }) store!: AlarmScheduleStore;

  readonly weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  /** The day whose "+N more" list is open (its key; "" none), and where it floats (on the window, under or over its link). */
  openDay = "";
  popTop: number | null = null;
  popBottom: number | null = null;
  popLeft = 0;
  /** A week's row's height, as laid out (the weeks share the card's; 0 before it's measured). */
  private weekHeight = 0;
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly cd = inject(ChangeDetectorRef);
  private readonly zone = inject(NgZone);
  private resize?: ResizeObserver;
  @ViewChild("calendar") private calendar?: ElementRef<HTMLElement>;
  private readonly onScroll = (e: Event) => {
    if (this.openDay && !(e.target instanceof Element && e.target.closest(".sch-popover"))) {
      this.zone.run(() => {
        this.openDay = "";
        this.cd.detectChanges();
      });
    }
  };

  ngAfterViewInit(): void {
    // The weeks' height, as the card's changes (the window, the sidebar): how many chips a day shows. Outside Angular's zone.
    this.zone.runOutsideAngular(() => {
      this.resize = new ResizeObserver(() => this.measure());
      this.resize.observe(this.host.nativeElement);
      document.addEventListener("scroll", this.onScroll, true);
      window.addEventListener("resize", this.onScroll);
    });
  }

  ngOnDestroy(): void {
    this.resize?.disconnect();
    document.removeEventListener("scroll", this.onScroll, true);
    window.removeEventListener("resize", this.onScroll);
  }

  private measure(): void {
    const week = this.calendar?.nativeElement.querySelector<HTMLElement>(".sch-week");
    const h = week ? Math.round(week.getBoundingClientRect().height) : 0;
    if (h !== this.weekHeight) {
      this.weekHeight = h;
      this.zone.run(() => this.cd.detectChanges());
    }
  }

  /** How many chips a day of this week has room for (its row's height less its number and its bars), at least one. */
  slots(w: ScheduleWeek): number {
    if (!this.weekHeight) {
      return 3;
    }
    const room = this.weekHeight - NUMBER_ROW - DAY_PADDING - (w.bars.length ? BAR_ROW : 0);
    return Math.max(1, Math.floor(room / CHIP));
  }

  /** A day's chips: all that fit; more than fit, as many as fit above "+N more" (a phone's: all). */
  shown(d: ScheduleDay, w?: ScheduleWeek): ScheduleAlarm[] {
    if (!w || d.alarms.length <= this.slots(w)) {
      return d.alarms;
    }
    const room = this.weekHeight ? this.weekHeight - NUMBER_ROW - DAY_PADDING - (w.bars.length ? BAR_ROW : 0) - MORE : 2 * CHIP;
    return d.alarms.slice(0, Math.max(0, Math.floor(room / CHIP)));
  }

  /** A phone's layout (the root's `tb-phone`): the weeks stacked, not the grid — only one of the two is built. */
  get phone(): boolean {
    return isPhoneLayout(this.host.nativeElement);
  }

  get summary(): string {
    const n = this.store.monthAlarms;
    return `${n} alarm${n === 1 ? "" : "s"} · ${this.store.monthActive} active`;
  }

  /** A shift's bar's tooltip: who, which days. */
  barTip(b: ShiftBar): string {
    return `${this.store.nameOf(b.shift.userId)} · ${this.store.shiftDays(b.shift)}`;
  }

  /** The device an alarm is for: its label, else its name. */
  device(a: ScheduleAlarm): string {
    return a.originatorName || "Unknown device";
  }

  /** A phone's week heading ("Dec 7 – Dec 13"). */
  weekLabel(w: ScheduleWeek): string {
    return this.store.shiftDays({ id: "", userId: "", start: w.days[0].key, end: w.days[6].key });
  }

  /** An editor's click on a day (its cell, number or alarms' space — not a chip, a bar, "+N more"): the shift there, else a new one. */
  @HostListener("click", ["$event"])
  onDayClick(event: Event): void {
    const target = event.target as Element | null;
    if (!this.store.editor || this.phone || !target?.closest || target.closest("button, .sch-more-wrap, .sch-bar")) {
      return;
    }
    const day = target.closest("[data-day]")?.getAttribute("data-day");
    if (!day) {
      return;
    }
    const shift = this.store.shifts.find((x) => x.start <= day && day <= x.end);
    if (shift) {
      this.store.editShift(shift);
    } else {
      this.store.addShift(day);
    }
  }

  /** A day's "+N more": its list, floating on the window under the link (over it with no room below), within the window. */
  toggleMore(key: string, event: Event): void {
    event.stopPropagation();
    if (this.openDay === key) {
      this.openDay = "";
      return;
    }
    const box = (event.currentTarget as HTMLElement).getBoundingClientRect();
    const below = window.innerHeight - box.bottom;
    const up = below < Math.min(POPOVER_MAX, 200) && box.top > below;
    this.popTop = up ? null : box.bottom + 4;
    this.popBottom = up ? window.innerHeight - box.top + 4 : null;
    this.popLeft = Math.max(8, Math.min(box.left, window.innerWidth - POPOVER_WIDTH - 8));
    this.openDay = key;
  }

  /** A click outside a day's list closes it. */
  @HostListener("document:click", ["$event"])
  closeMore(event: Event): void {
    if (this.openDay && !(event.target as Element | null)?.closest?.(".sch-popover")) {
      this.openDay = "";
    }
  }

  /** An alarm's details, in the dashboard root's dialog; what's done there marks its chip at once. */
  openAlarm(a: ScheduleAlarm, event: Event): void {
    event.stopPropagation();
    this.openDay = "";
    const dialog = findAlarmDetails(this.host.nativeElement);
    dialog?.show(a, {
      clear: (x) => this.store.clearAlarm(x.id),
      changed: (x, change) => this.store.markAlarm(x.id, change),
    });
  }

  byMonday(_: number, w: ScheduleWeek): string {
    return w.monday;
  }

  byKey(_: number, d: ScheduleDay): string {
    return d.key;
  }

  byShift(_: number, b: ShiftBar): string {
    return b.shift.id;
  }

  byId(_: number, a: ScheduleAlarm): string {
    return a.id;
  }
}
