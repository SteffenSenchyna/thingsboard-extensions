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
import { SearchBoxComponent } from "../search-box/search-box.component";
import { AppCardComponent } from "../app-card/app-card.component";
import { AppCardApp, filterApps } from "../app-card/app-card.models";

/**
 * A phone's Home: the apps as a two-column grid of their cards, UniFi's Sites list — a search over them (a filled capsule), then
 * each app's card ({@link AppCardComponent}); a card tapped is `open` (its app's id).
 */
@Component({
  selector: "tb-app-grid",
  standalone: true,
  imports: [CommonModule, SearchBoxComponent, AppCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<tb-search-box class="ag-search" [capsule]="true" [(terms)]="terms" [(text)]="text" (searchChange)="search = $event"></tb-search-box>
    <div *ngIf="shown.length; else none" class="ag-grid">
      <tb-app-card *ngFor="let app of shown; trackBy: trackById" [app]="app" (pick)="open.emit($event)"></tb-app-card>
    </div>
    <ng-template #none><p class="ag-none">No results found</p></ng-template>`,
  styleUrls: ["./app-grid.component.scss"],
})
export class AppGridComponent {
  /** Never let the browser's native tooltip show on the host. */
  @HostBinding("attr.title") readonly hostTitle: string | null = null;

  @Input() apps: AppCardApp[] = [];
  @Output() open = new EventEmitter<string>();

  terms: string[] = [];
  text = "";
  search: string[] = [];

  get shown(): AppCardApp[] {
    return filterApps(this.apps, this.search);
  }

  trackById(_: number, app: AppCardApp): string {
    return app.id;
  }
}
