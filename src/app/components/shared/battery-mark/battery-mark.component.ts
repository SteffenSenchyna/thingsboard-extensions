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

import { NgIf } from "@angular/common";
import { ChangeDetectionStrategy, Component, HostBinding, Input } from "@angular/core";

/**
 * The "Low Battery" alarm's bands on ThingsBoard (an ALARM calculated field on each battery-powered LoRaWAN device profile):
 * at or under each level the alarm is raised at its severity — Minor 30%, Major 20%, Critical 10% — and it clears above 30%.
 * Keep these in step with the alarm rules.
 */
export const BATTERY_ALARM_BANDS: ReadonlyArray<{ atOrBelow: number; tone: BatteryTone }> = [
  { atOrBelow: 10, tone: "error" },
  { atOrBelow: 20, tone: "major" },
  { atOrBelow: 30, tone: "minor" },
];

/** A battery level's colour: green, or its alarm band's severity colour (`alarmSeverityTone`'s). */
export type BatteryTone = "success" | "minor" | "major" | "error";

/** The colour of a battery level (0–100): the "Low Battery" alarm band it falls in, else green. */
export function batteryTone(level: number): BatteryTone {
  return BATTERY_ALARM_BANDS.find((b) => level <= b.atOrBelow)?.tone ?? "success";
}

/**
 * A battery level as the tables show it: a small battery drawn filled to the level, then the percentage. Its colour is the
 * "Low Battery" alarm's for the band the level is in (amber Minor, orange Major, red Critical — {@link BATTERY_ALARM_BANDS}),
 * the percentage in it too; green and plain text above the bands. No reading (null) is a muted dash.
 */
@Component({
  selector: "tb-battery-mark",
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *ngIf="level !== null; else none">
      <span class="bm-cell" aria-hidden="true"><span class="bm-fill" [style.width.%]="level"></span></span>
      <span class="bm-text">{{ level }} %</span>
    </ng-container>
    <ng-template #none><span class="bm-none">—</span></ng-template>
  `,
  imports: [NgIf],
  styleUrls: ["./battery-mark.component.scss"],
})
export class BatteryMarkComponent {
  /** The level, 0–100 (rounded, clamped); null or anything else not a number: no reading. */
  @Input() set value(v: number | string | null | undefined) {
    const n = typeof v === "number" ? v : v == null || v === "" ? NaN : Number(v);
    this.level = Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : null;
  }

  level: number | null = null;

  @HostBinding("attr.data-tone")
  get tone(): BatteryTone | null {
    return this.level === null ? null : batteryTone(this.level);
  }
}
