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
import { TbDateRange } from "../date-range-picker/date-range-picker.component";
import { MOBILE_PAGES } from "../dashboard/mobile-app";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

interface SheetPreset {
  label: string;
  ms: number;
}

/** "YYYY-MM-DD" (a native date input's value) for a time, the viewer's day. */
function dayValue(ts: number): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "HH:MM" (a native time input's value) for a time. */
function clockValue(ts: number): string {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** A native date input's day and a time input's clock as one time (ms), or null when either doesn't parse. */
function join(day: string, clock: string): number | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(day);
  const c = /^(\d{2}):(\d{2})/.exec(clock || "00:00");
  return d && c ? new Date(Number(d[1]), Number(d[2]) - 1, Number(d[3]), Number(c[1]), Number(c[2])).getTime() : null;
}

/**
 * A phone's time range (or day) picker: UniFi's Time Range card — a card floating up from the screen's foot over a dimmed page,
 * its title, the quick ranges as a row of chips (the one in use outlined), an inner card of "Starts at" / "Ends at" rows, each a
 * date pill and a time pill (the phone's own pickers: iOS's calendar popover, its time wheel), then a filled "Apply" capsule and
 * a "Cancel" text button. `mode="day"`: one "Date" row, no chips, no time. The dashboard's `tb-date-picker-host` opens it in
 * place of `tb-date-range-picker` on a phone. In the IoTA app it's a sheet ({@link MOBILE_PAGES}): the tab bar steps aside, the
 * title bar stays (the page doesn't leave under it), the app's back cancels it.
 */
@Component({
  selector: "tb-date-range-sheet",
  templateUrl: "./date-range-sheet.component.html",
  styleUrls: ["./date-range-sheet.component.scss"],
  standalone: true,
  imports: [CommonModule],
})
export class DateRangeSheetComponent implements OnChanges {
  @Input() open = false;
  /** The range in use (the sheet starts on it); null → the last day (a day: today, or `min`). */
  @Input() range: TbDateRange | null = null;
  @Input() mode: "range" | "day" = "range";
  /** Days after today can be picked. */
  @Input() future = false;
  /** Days before this one (ms) can't be picked. */
  @Input() min: number | null = null;
  @Output() applied = new EventEmitter<TbDateRange>();
  @Output() cancelled = new EventEmitter<void>();

  readonly presets: SheetPreset[] = [
    { label: "1 Hour", ms: HOUR },
    { label: "6 Hours", ms: 6 * HOUR },
    { label: "1 Day", ms: DAY },
    { label: "1 Week", ms: 7 * DAY },
    { label: "1 Month", ms: 30 * DAY },
  ];

  /** Rendered (stays while it slides out), and up (slid in). */
  rendered = false;
  shown = false;
  startDay = "";
  startClock = "";
  endDay = "";
  endClock = "";
  /** The quick range in use (its chip outlined); null — Custom. */
  preset: SheetPreset | null = null;

  private unpush: (() => void) | null = null;
  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly zone = inject(NgZone);
  private readonly cd = inject(ChangeDetectorRef);

  constructor() {
    const onKey = (e: KeyboardEvent) => {
      if (!this.open || e.key !== "Escape" || e.defaultPrevented) {
        return;
      }
      // Escape is the sheet's alone while it's up (the page under it — a detail page — keeps its own open).
      e.preventDefault();
      e.stopImmediatePropagation();
      // A pill in use (the phone's own picker open over it — iOS sends an Escape as it does): its picker's, not the sheet's.
      const focused = document.activeElement;
      if (focused instanceof HTMLInputElement && this.host.contains(focused)) {
        return;
      }
      this.cancelled.emit();
    };
    document.addEventListener("keydown", onKey, true);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener("keydown", onKey, true);
      this.unpush?.();
    });
  }

  get day(): boolean {
    return this.mode === "day";
  }

  get title(): string {
    return this.day ? "Date" : "Time Range";
  }

  /** The earliest day a date pill takes ("" none). */
  get minDay(): string {
    return this.min !== null ? dayValue(this.min) : "";
  }

  /** The latest day a date pill takes: today, unless the future is allowed ("" none). */
  get maxDay(): string {
    return this.future ? "" : dayValue(Date.now());
  }

  /** The start and end as times, or null when either is unset. */
  private get picked(): TbDateRange | null {
    if (this.day) {
      const d = join(this.startDay, "00:00");
      return d === null ? null : { start: d, end: d };
    }
    const start = join(this.startDay, this.startClock);
    const end = join(this.endDay, this.endClock);
    return start === null || end === null ? null : { start, end };
  }

  /** Something to apply: both ends set, the start not after the end. */
  get valid(): boolean {
    const r = this.picked;
    return !!r && r.start <= r.end;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (!changes["open"]) {
      return;
    }
    if (this.open) {
      this.load();
      this.rendered = true;
      this.shown = false;
      this.unpush ??= MOBILE_PAGES.push({ kind: "sheet", title: this.title, el: this.host, close: () => this.zone.run(() => this.cancelled.emit()) });
      // Laid out first, then slid in (two frames: the first lays it out off screen).
      requestAnimationFrame(() => requestAnimationFrame(() => {
        this.shown = true;
        this.cd.detectChanges();
      }));
    } else {
      this.shown = false;
      this.unpush?.();
      this.unpush = null;
    }
  }

  /** A swipe down the card under way: where it started, how far down it's been pulled, and how fast (px/ms) it last moved. */
  private drag: { x: number; y: number; dy: number; lastY: number; lastT: number; v: number; pulling: boolean } | null = null;

  dragStart(e: TouchEvent, card: HTMLElement): void {
    // Not on a pill (its own picker), not while the card is scrolled down (the swipe scrolls it back up first).
    if (!this.shown || e.touches.length !== 1 || card.scrollTop > 0 || (e.target as HTMLElement).closest("input")) {
      this.drag = null;
      return;
    }
    const t = e.touches[0];
    this.drag = { x: t.clientX, y: t.clientY, dy: 0, lastY: t.clientY, lastT: e.timeStamp, v: 0, pulling: false };
  }

  dragMove(e: TouchEvent, card: HTMLElement): void {
    const d = this.drag;
    if (!d) {
      return;
    }
    const t = e.touches[0];
    const dy = t.clientY - d.y;
    if (!d.pulling) {
      // Sideways (the chips) or up (the card's own scroll): not a swipe down.
      if (Math.abs(t.clientX - d.x) > Math.abs(dy) || dy < 0) {
        this.drag = Math.abs(dy) < 4 && Math.abs(t.clientX - d.x) < 4 ? d : null;
        return;
      }
      d.pulling = true;
      card.style.transition = "none";
    }
    if (e.cancelable) {
      e.preventDefault();
    }
    d.v = (t.clientY - d.lastY) / Math.max(1, e.timeStamp - d.lastT);
    d.lastY = t.clientY;
    d.lastT = e.timeStamp;
    d.dy = Math.max(0, dy);
    card.style.transform = `translateY(${d.dy}px)`;
  }

  /** Let go: far (a third of the card) or fast enough, it slides on out and the sheet's cancelled; else it springs back. */
  dragEnd(card: HTMLElement): void {
    const d = this.drag;
    this.drag = null;
    if (!d?.pulling) {
      return;
    }
    card.style.transition = "";
    card.style.transform = "";
    if (d.dy > Math.min(120, card.offsetHeight / 3) || (d.v > 0.5 && d.dy > 20)) {
      this.cancelled.emit();
    }
  }

  /** Slid out: gone. */
  onTransitionEnd(e: TransitionEvent): void {
    if (e.target === e.currentTarget && !this.shown) {
      this.rendered = false;
    }
  }

  pickPreset(p: SheetPreset): void {
    const end = Date.now();
    this.set({ start: end - p.ms, end });
    this.preset = p;
  }

  /** A pill changed: the range is Custom now. */
  edit(field: "startDay" | "startClock" | "endDay" | "endClock", value: string): void {
    this[field] = value;
    this.preset = null;
  }

  apply(): void {
    const r = this.picked;
    if (r && this.valid) {
      this.applied.emit(r);
    }
  }

  private load(): void {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const firstDay = this.min !== null ? Math.max(today.getTime(), new Date(this.min).setHours(0, 0, 0, 0)) : today.getTime();
    const r = this.range ?? (this.day ? { start: firstDay, end: firstDay } : { start: Date.now() - DAY, end: Date.now() });
    this.set(r);
    // The chip of a range ending about now that spans a quick range's length.
    const now = Date.now();
    this.preset = this.day ? null : this.presets.find((p) => Math.abs(r.end - now) < 2 * MINUTE && Math.abs(r.end - r.start - p.ms) < 2 * MINUTE) ?? null;
  }

  private set(r: TbDateRange): void {
    this.startDay = dayValue(r.start);
    this.startClock = clockValue(r.start);
    this.endDay = dayValue(r.end);
    this.endClock = clockValue(r.end);
  }
}
