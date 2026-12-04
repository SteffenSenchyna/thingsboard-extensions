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

import { ChangeDetectorRef, Component, ElementRef, Input, NgZone, OnChanges, OnDestroy, forwardRef, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { ControlValueAccessor, FormsModule, NG_VALUE_ACCESSOR } from "@angular/forms";
import { SharedModule } from "@shared/public-api";
import { NumberBoxComponent } from "../number-box/number-box.component";
import { isPhoneLayout } from "../dashboard/dashboard-root.directive";

/** How far (px) a finger moves before the track knows a drag from a scroll. */
const DRAG_SLOP = 6;

/**
 * Themed numeric slider + stepper box (matches the dashboard `--c-*` tokens):
 * a range track with a filled brand-blue portion on the left of the thumb, plus
 * the shared number box (`tb-number-box`) on the right showing the value, an
 * optional unit, and up/down stepper buttons. Implements ControlValueAccessor so it works with
 * `formControlName` / `[(ngModel)]`.
 *
 * On a phone (the dashboard root's `tb-phone`) it's UniFi's (iOS's) slider: a white capsule knob that turns clear glass while
 * it's dragged, and the track takes the finger itself — only a sideways drag moves the knob (by as far as the finger goes, from
 * wherever it started), so a scroll that starts on it scrolls the page, and a tap changes nothing.
 */
@Component({
  selector: "tb-slider-stepper",
  templateUrl: "./slider-stepper.component.html",
  styleUrls: ["./slider-stepper.component.scss"],
  standalone: true,
  imports: [CommonModule, SharedModule, FormsModule, NumberBoxComponent],
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => SliderStepperComponent), multi: true }],
})
export class SliderStepperComponent implements ControlValueAccessor, OnChanges, OnDestroy {
  @Input() min = 0;
  @Input() max = 100;
  @Input() step = 1;
  @Input() unit = "";
  /**
   * The values it may take, as ranges in order, when there are gaps ([[0, 0], [576, 1500]]: an MTU's 0, then 576 to 1500): the
   * slider snaps a value in a gap to the nearer edge, the box's steppers skip the gap (`tb-number-box [ranges]`); a typed value is
   * left as typed (the form's check judges it).
   */
  @Input() ranges: readonly (readonly [number, number])[] | null = null;

  /** Clamped value shown in the slider/box. */
  value = 0;
  disabled = false;

  // Last requested value, kept unclamped so it can be re-clamped correctly once
  // the min/max inputs are applied (writeValue can run before they are set).
  private raw = 0;

  private onChange: (value: number) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  /** A phone's knob is being dragged (it turns clear). */
  dragging = false;
  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly zone = inject(NgZone);
  private readonly cd = inject(ChangeDetectorRef);
  /** The finger on the track: where it went down, the value then, and whether it's dragging yet. */
  private touch: { id: number; x: number; y: number; from: number; width: number; drag: boolean; lastX: number; lastT: number } | null = null;
  /** The pressed track and its knob (a phone's): the knob pops on a press and stretches with the finger's speed. */
  private pressedTrack: HTMLElement | null = null;
  private pressedKnob: HTMLElement | null = null;
  private settleTimer?: ReturnType<typeof setTimeout>;

  /** Where the value sits between min and max, 0 to 1 (a phone's knob and fill). */
  get fraction(): number {
    const range = this.max - this.min || 1;
    return Math.min(1, Math.max(0, (this.value - this.min) / range));
  }

  ngOnDestroy(): void {
    this.endTouch();
  }

  /** A phone: the finger down on the track — nothing moves until it goes sideways (up or down, the page scrolls). */
  onTrackDown(event: PointerEvent): void {
    if (this.disabled || this.touch || !isPhoneLayout(this.host)) {
      return;
    }
    const track = event.currentTarget as HTMLElement;
    const knob = track.querySelector<HTMLElement>(".ss-knob");
    this.touch = {
      id: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      from: this.value,
      width: Math.max(1, track.clientWidth - (knob?.offsetWidth ?? 0)),
      drag: false,
      lastX: event.clientX,
      lastT: event.timeStamp,
    };
    // UniFi's press: the knob swells into a clear lens with a spring (CSS), before the finger has moved.
    this.pressedTrack = track;
    this.pressedKnob = knob;
    track.classList.add("ss-pressed");
    this.zone.runOutsideAngular(() => {
      window.addEventListener("pointermove", this.onTouchMove, { passive: false });
      window.addEventListener("pointerup", this.onTouchEnd);
      window.addEventListener("pointercancel", this.onTouchEnd);
    });
  }

  private readonly onTouchMove = (event: PointerEvent): void => {
    const t = this.touch;
    if (!t || event.pointerId !== t.id) {
      return;
    }
    const dx = event.clientX - t.x;
    const dy = event.clientY - t.y;
    if (!t.drag) {
      if (Math.abs(dy) > DRAG_SLOP && Math.abs(dy) >= Math.abs(dx)) {
        // Up or down: a scroll — the track lets it go.
        this.endTouch();
        return;
      }
      if (Math.abs(dx) <= DRAG_SLOP) {
        return;
      }
      t.drag = true;
      this.zone.run(() => {
        this.dragging = true;
        this.cd.detectChanges();
      });
    }
    event.preventDefault();
    this.stretch(event, t);
    const raw = t.from + (dx / t.width) * (this.max - this.min);
    const stepped = this.min + Math.round((raw - this.min) / (this.step || 1)) * (this.step || 1);
    const next = this.nearestAllowed(Math.min(this.max, Math.max(this.min, stepped)));
    if (next !== this.value) {
      this.zone.run(() => {
        this.setValue(next);
        this.cd.detectChanges();
      });
    }
  };

  private readonly onTouchEnd = (event: PointerEvent): void => {
    if (this.touch && event.pointerId === this.touch.id) {
      this.endTouch();
    }
  };

  /**
   * The knob's jelly: stretched along the drag (and thinned across it) by the finger's speed, springing back once the finger slows
   * or stops (the CSS spring on its transform).
   */
  private stretch(event: PointerEvent, t: { lastX: number; lastT: number }): void {
    const knob = this.pressedKnob;
    const dt = Math.max(1, event.timeStamp - t.lastT);
    const speed = Math.abs(event.clientX - t.lastX) / dt; // px per ms
    t.lastX = event.clientX;
    t.lastT = event.timeStamp;
    if (!knob) {
      return;
    }
    const pull = Math.min(0.28, speed * 0.18);
    knob.style.setProperty("--ss-sx", String(1 + pull));
    knob.style.setProperty("--ss-sy", String(1 - pull * 0.55));
    clearTimeout(this.settleTimer);
    this.settleTimer = setTimeout(() => this.settle(), 70);
  }

  /** The knob's stretch let go: it springs back to its shape. */
  private settle(): void {
    this.pressedKnob?.style.removeProperty("--ss-sx");
    this.pressedKnob?.style.removeProperty("--ss-sy");
  }

  private endTouch(): void {
    clearTimeout(this.settleTimer);
    this.settle();
    this.pressedTrack?.classList.remove("ss-pressed");
    this.pressedTrack = null;
    this.pressedKnob = null;
    this.touch = null;
    window.removeEventListener("pointermove", this.onTouchMove);
    window.removeEventListener("pointerup", this.onTouchEnd);
    window.removeEventListener("pointercancel", this.onTouchEnd);
    if (this.dragging) {
      this.zone.run(() => {
        this.dragging = false;
        this.cd.detectChanges();
      });
    }
  }

  /** Width of the filled (brand) portion of the track, as a CSS percentage. */
  get fillPercent(): string {
    const range = this.max - this.min || 1;
    return `${((this.value - this.min) / range) * 100}%`;
  }

  /** Re-derive the clamped value (e.g. after min/max change). */
  ngOnChanges(): void {
    this.value = this.clampRaw();
  }

  private clampRaw(): number {
    const c = Math.min(this.max, Math.max(this.min, this.raw));
    return Math.round(c * 1e6) / 1e6; // strip float noise from stepping
  }

  /** Set the value (clamped to [min, max]); emits unless `emit` is false. */
  setValue(input: number, emit = true): void {
    const n = Number(input);
    this.raw = isFinite(n) ? n : this.min;
    this.value = this.clampRaw();
    if (emit) {
      this.onChange(this.value);
      this.onTouched();
    }
  }

  onSlider(event: Event): void {
    this.setValue(this.nearestAllowed(Number((event.target as HTMLInputElement).value)));
  }

  /** A slider's value kept to the {@link ranges}: in one, as it is; in a gap, the nearer edge of the ranges on either side. */
  private nearestAllowed(value: number): number {
    const ranges = this.ranges ?? [];
    if (!ranges.length || ranges.some(([lo, hi]) => value >= lo && value <= hi)) {
      return value;
    }
    const below = [...ranges].reverse().find(([, hi]) => hi < value);
    const above = ranges.find(([lo]) => lo > value);
    if (!below || !above) {
      return below ? below[1] : above ? above[0] : value;
    }
    return value - below[1] <= above[0] - value ? below[1] : above[0];
  }

  stepBy(dir: number): void {
    if (!this.disabled) {
      this.setValue(this.value + dir * this.step);
    }
  }

  // -- ControlValueAccessor ---------------------------------------------------
  writeValue(value: number): void {
    this.setValue(value == null ? this.min : Number(value), false);
  }
  registerOnChange(fn: (value: number) => void): void {
    this.onChange = fn;
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(isDisabled: boolean): void {
    this.disabled = isDisabled;
  }
}
