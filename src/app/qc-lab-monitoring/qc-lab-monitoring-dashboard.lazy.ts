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

import { Component, Type } from "@angular/core";
import { CommonModule } from "@angular/common";
import { DashboardLoadingComponent } from "../components/shared/dashboard-loading/dashboard-loading.component";
import { LazyDashboard } from "../components/shared/dashboard/lazy-dashboard";

/**
 * The QC Lab dashboard's stand-in (`<tb-qc-lab-monitoring-dashboard>`, its widget's and Home's): loads the dashboard's chunk the first time it's opened and puts the
 * dashboard in its place (`lazy-dashboard.ts`).
 */
@Component({
  selector: "tb-qc-lab-monitoring-dashboard",
  // The dashboard's place, and — standalone — the loading page until the dashboard is in it.
  template: `<ng-container #outlet></ng-container>
    <tb-dashboard-loading *ngIf="!loaded && !host" [loading]="true"></tb-dashboard-loading>`,
  // No box of its own: the dashboard lays out as if it were the stand-in.
  styles: [":host { display: contents; }"],
  standalone: true,
  imports: [CommonModule, DashboardLoadingComponent],
})
export class QcLabMonitoringDashboardLazyComponent extends LazyDashboard {
  protected load(): Promise<Type<unknown>> {
    return import("./states/qc-lab-monitoring-dashboard/qc-lab-monitoring-dashboard.component").then((m) => m.QcLabMonitoringDashboardComponent);
  }
}
