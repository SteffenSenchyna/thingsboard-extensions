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

import { ChangeDetectorRef, Component, DestroyRef, ElementRef, EventEmitter, Input, OnChanges, Output, ViewChild, inject } from "@angular/core";
import { NgIf, NgTemplateOutlet } from "@angular/common";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { WidgetContext } from "@home/models/widget-component.models";
import { AlarmListComponent, AlarmListItem, AlarmNotices } from "../alarm-list/alarm-list.component";
import { AlarmSites } from "./alarm-sites";
import { EntityDetailPanelComponent } from "../entity-detail-panel/entity-detail-panel.component";
import { SegmentOption } from "../segmented-control/segmented-control.component";
import { BottomSheetComponent } from "../bottom-sheet/bottom-sheet.component";
import { DashboardRootDirective } from "../dashboard/dashboard-root.directive";
import { inMobileShell } from "../dashboard/mobile-app";
import { AlarmDetailsDialogComponent, registerAlarmDetails } from "../alarm-details/alarm-details-dialog.component";

/**
 * The alarms side panel every dashboard opens from its bell: the shared side
 * panel, titled "Alarms", holding the shared alarm list with one card per
 * originator — under its name, its site by its label and code ("Richmond Lab
 * (4R20)", as the filters name a site): the `site` server attribute the
 * backend keeps on every device (site-locations.ts), read once per originator,
 * named from the Site assets (read once, with the first originators' — a site
 * the viewer can't read shows by its code) (`ctx`). Placed in the dashboard
 * root, like the other side panels. On a phone (the dashboard root's `tb-phone`) it's a page pushed over the dashboard
 * (`tb-bottom-sheet [page]`), as UniFi's System Logs: the whole screen, its own title bar — a back button and "Alarms" — and
 * swiped right, it closes. Its list has a search on top, with a filter button over the severities as pills (the list's `searchBar`:
 * the app picker's, UniFi's). Each dashboard hands it its own alarms (an app's, Home's every one). Home's title is a link,
 * "Alarms ›" (`[pageLink]`), to its Alarms page: every alarm in a full-page table, its filters beside it.
 *
 * It holds the dashboard's alarm details dialog too (`tb-alarm-details-dialog`, in the root as the panel is): every alarm list in
 * the root — its own, a device panel's Alarms tab — opens it from a row (`findAlarmDetails`), its toasts the dashboard's
 * (`[notices]`).
 */
@Component({
  selector: "tb-alarm-panel",
  standalone: true,
  imports: [NgIf, NgTemplateOutlet, EntityDetailPanelComponent, AlarmListComponent, BottomSheetComponent, AlarmDetailsDialogComponent],
  template: `
    <!-- A phone: a page pushed over the dashboard, its own title bar (a back button, "Alarms"), swiped right to close. -->
    <tb-bottom-sheet *ngIf="phone; else side" from="right" [page]="true" [tab]="tab" [open]="open" icon="notifications" title="Alarms"
                     [subtitle]="subtitle" (closed)="closed.emit()">
      <ng-container *ngTemplateOutlet="list"></ng-container>
    </tb-bottom-sheet>
    <ng-template #side>
      <tb-entity-detail-panel
        [open]="open"
        icon="notifications"
        name="Alarms"
        [nameLink]="pageLink"
        (nameClick)="pageOpen.emit()"
        [subtitle]="subtitle"
        [tabs]="tabs"
        [dismissible]="true"
        [flushBody]="true"
        (closed)="closed.emit()"
      >
        <div alarms><ng-container *ngTemplateOutlet="list"></ng-container></div>
      </tb-entity-detail-panel>
    </ng-template>
    <ng-template #list>
      <tb-alarm-list [alarms]="shown" [grouped]="true" [loading]="loading" [searchBar]="phone && !tab" [titleSearch]="tab && open"
                     [ctx]="ctx" [notices]="notices" (clear)="clear.emit($event)">
      </tb-alarm-list>
    </ng-template>
    <!-- An alarm's details, opened from any alarm list in the dashboard root. -->
    <tb-alarm-details-dialog [ctx]="ctx" [notices]="notices"></tb-alarm-details-dialog>
  `,
  // No box of its own: the side panel positions itself against the dashboard root.
  styles: [":host { display: contents; }"],
})
export class AlarmPanelComponent implements OnChanges {
  /** The dashboard's widget context: each originator's site is read through it (none: the alarms as given). */
  @Input() ctx: WidgetContext | null = null;
  @Input() open = false;
  /** The alarms in scope, each named as the dashboard shows its originator (`originatorName` / `originatorSub`). */
  @Input() alarms: AlarmListItem[] = [];
  @Input() loading = false;
  /** "Alarms ›": its title a link to the dashboard's Alarms page (Home's — a full-page table with filters), {@link pageOpen}. */
  @Input() pageLink = false;
  /** Muted line under the panel's title. */
  @Input() subtitle = "";
  /** The dashboard's toasts: what acknowledging, assigning or commenting an alarm says (a failure, ThingsBoard's reason). */
  @Input() notices: AlarmNotices | null = null;
  /** The panel was dismissed (its close button, or Escape). */
  @Output() closed = new EventEmitter<void>();
  /** Its title was clicked ({@link pageLink}): the dashboard shows its Alarms page. */
  @Output() pageOpen = new EventEmitter<void>();
  /** The alarm whose Clear button was pressed. */
  @Output() clear = new EventEmitter<AlarmListItem>();

  readonly tabs: SegmentOption[] = [{ id: "alarms", label: "Alarms", icon: "notifications", tooltip: "Alarms" }];

  /** The alarms as listed: each under its originator's site (once read; "" for none). */
  shown: AlarmListItem[] = [];
  /** Each originator's site as it's shown ("Richmond Lab (4R20)") — read once (live alarm updates don't read it again). */
  private sites: AlarmSites | null = null;
  private readonly cd = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  /** The dashboard's root: on a phone, the panel from the right edge (`tb-bottom-sheet from="right"`). */
  private readonly root = inject(DashboardRootDirective, { optional: true });

  @ViewChild(AlarmDetailsDialogComponent) private details?: AlarmDetailsDialogComponent;

  constructor() {
    registerAlarmDetails(inject(ElementRef<HTMLElement>).nativeElement as HTMLElement, () => this.details);
    this.root?.changes.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.cd.detectChanges());
  }

  /** Laid out for a phone: `tb-bottom-sheet from="right"`, not the side panel. */
  get phone(): boolean {
    return !!this.root?.phone;
  }

  /** In the IoTA app on a phone: the app's Alarms tab's page (shown in place, the app's bars staying), not a pushed page. */
  get tab(): boolean {
    return this.phone && inMobileShell();
  }

  ngOnChanges(): void {
    if (this.ctx) {
      this.sites ??= new AlarmSites(this.ctx, this.destroyRef, () => {
        this.relabel();
        this.cd.detectChanges();
      });
      this.sites.read(this.alarms);
    }
    this.relabel();
  }

  private relabel(): void {
    const sites = this.sites;
    this.shown = sites ? this.alarms.map((a) => ({ ...a, originatorSub: sites.of(a.originatorId) ?? "" })) : this.alarms;
  }
}
