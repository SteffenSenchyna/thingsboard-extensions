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

import { Component, HostBinding, Input } from "@angular/core";
import { CommonModule } from "@angular/common";
import { SharedModule } from "@shared/public-api";
import type { StatusPillTone } from "../status-pill/status-pill.component";

/** One step of a {@link TimelineComponent}. */
export interface TimelineItem {
  id: string;
  /** A Material Symbols icon on the step's round mark. */
  icon: string;
  /** The tile's tint and icon colour: the status pills' tones (`brand` the brand blue, `neutral` grey). */
  tone: StatusPillTone;
  /** When, as shown ("Today 10:14 PM") — first on the muted line. */
  time: string;
  /** What happened. */
  title: string;
  /** Who did it — after the time, a rule between. */
  sub?: string;
  /** What's still going on (an alarm still active): a grey tile, the line into it dotted. */
  pending?: boolean;
}

/**
 * A vertical timeline in the dashboards' look: each step's icon on a rounded tile (`tb-icon-badge`'s "sm" tile, tinted in its tone as
 * the status pills are), a thin line down to the next, beside what happened over a muted line of its time and who (the event rows'
 * meta line, a rule between), in the order given. A `pending` step — what's still going on — is a grey tile, the line between it and
 * its neighbour dashed (first, newest first; last, oldest first). An alarm's activity (`tb-alarm-details-dialog`): raised, assigned, acknowledged, commented,
 * "Active for 3d 5h".
 *
 * ```html
 * <tb-timeline [items]="steps"></tb-timeline>
 * ```
 */
@Component({
  selector: "tb-timeline",
  standalone: true,
  imports: [CommonModule, SharedModule],
  template: `
    <ol class="tl-list">
      <li *ngFor="let item of items; let last = last; let i = index; trackBy: trackById" class="tl-step" [ngClass]="'tl-' + item.tone"
          [class.tl-pending]="item.pending" [class.tl-next-pending]="items[i + 1]?.pending">
        <span class="tl-rail">
          <span class="tl-mark"><mat-icon>{{ item.icon }}</mat-icon></span>
          <span *ngIf="!last" class="tl-line"></span>
        </span>
        <span class="tl-body">
          <span class="tl-title">{{ item.title }}</span>
          <span class="tl-meta">
            <span class="tl-time">{{ item.time }}</span>
            <ng-container *ngIf="item.sub">
              <span class="tl-divider"></span>
              <span class="tl-sub">{{ item.sub }}</span>
            </ng-container>
          </span>
        </span>
      </li>
    </ol>
  `,
  styleUrls: ["./timeline.component.scss"],
})
export class TimelineComponent {
  /** No native tooltip. */
  @HostBinding("attr.title") readonly hostTitle: string | null = null;
  @Input() items: TimelineItem[] = [];

  trackById(_: number, item: TimelineItem): string {
    return item.id;
  }
}
