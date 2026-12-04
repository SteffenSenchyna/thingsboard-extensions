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

import { ChangeDetectionStrategy, Component, EventEmitter, HostBinding, Input, Output } from "@angular/core";
import { CommonModule } from "@angular/common";
import { SharedModule } from "@shared/public-api";
import { sectionNavLogoUrl } from "../section-nav/section-nav.component";
import { AppCardApp } from "./app-card.models";

/**
 * An app's card, on a phone's Home (`tb-app-grid`) and in the app picker (`tb-app-picker`), as UniFi's site card is on its Sites
 * list and in its site selector: its mark and name (a warning sign while any of its gateways or devices is in alarm), its sites,
 * gateways and devices ("–" until counted), and their active alarms on a dot — green with none. The app shown (`selected`) is on
 * the brand tint; `inPanel`, on a popover's glass, its fill a control's.
 */
@Component({
  selector: "tb-app-card",
  standalone: true,
  imports: [CommonModule, SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<button type="button" class="ac" [class.ac-selected]="selected" [attr.aria-current]="selected ? 'true' : null"
            [attr.aria-label]="ariaLabel" (click)="pick.emit(app.id)">
    <span class="ac-head">
      <mat-icon class="ac-mark">{{ app.logo ? "" : app.icon }}<span *ngIf="app.logo" class="ac-logo" [style.--ac-logo]="logoUrl"></span></mat-icon>
      <span class="ac-name">{{ app.label }}</span>
      <mat-icon *ngIf="alarms > 0" class="ac-warn" aria-hidden="true">warning</mat-icon>
    </span>
    <span class="ac-counts" aria-hidden="true">
      <span class="ac-count"><mat-icon>factory</mat-icon>{{ n(app.stats?.sites) }}</span>
      <span class="ac-count"><mat-icon>router</mat-icon>{{ n(app.stats?.gateways) }}</span>
      <span class="ac-count"><mat-icon>sensors</mat-icon>{{ n(app.stats?.devices) }}</span>
    </span>
    <span *ngIf="app.stats?.alarms != null" class="ac-alarms" aria-hidden="true">
      <span class="ac-dot" [class.ac-dot-on]="alarms > 0"></span>{{ alarmsText }}
    </span>
  </button>`,
  styleUrls: ["./app-card.component.scss"],
})
export class AppCardComponent {
  /** Never let the browser's native tooltip show on the host. */
  @HostBinding("attr.title") readonly hostTitle: string | null = null;

  @Input({ required: true }) app!: AppCardApp;
  @Input() selected = false;
  @Input() @HostBinding("class.ac-in-panel") inPanel = false;
  /** The card tapped: its app's id. */
  @Output() pick = new EventEmitter<string>();

  get alarms(): number {
    return this.app.stats?.alarms ?? 0;
  }

  get alarmsText(): string {
    const n = this.alarms;
    return n === 0 ? "No active alarms" : n === 1 ? "1 active alarm" : `${n} active alarms`;
  }

  get ariaLabel(): string {
    const s = this.app.stats;
    const parts = [this.app.label, `${this.n(s?.sites)} sites, ${this.n(s?.gateways)} gateways, ${this.n(s?.devices)} devices`];
    if (s?.alarms != null) {
      parts.push(this.alarmsText);
    }
    return parts.join(", ");
  }

  get logoUrl(): string | null {
    return this.app.logo ? sectionNavLogoUrl(this.app.logo) : null;
  }

  n(count: number | null | undefined): string {
    return count == null ? "–" : String(count);
  }
}
