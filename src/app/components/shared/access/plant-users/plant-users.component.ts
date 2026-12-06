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


import { Component, Input } from "@angular/core";
import { CommonModule } from "@angular/common";
import { SharedModule } from "@shared/public-api";
import { DataTableCellDirective, DataTableComponent } from "../../data-table/data-table.component";
import { TableLinksComponent } from "../../table-links/table-links.component";
import { StatusPillComponent } from "../../status-pill/status-pill.component";
import { PLANT_USER_COLUMNS, PlantUsersStore } from "../plant-users";

/**
 * An app's Users page (a Manager's — `PlantUsersStore`): the users of the
 * plants they manage, as Access › Users lists them — name, email, status,
 * their plants there, their role, last login — "Create new" at its foot, a
 * row opening their panel (`tb-plant-users-panels`, in the dashboard root).
 * Its filters are the dashboard's sidebar's (the store's search, Roles,
 * Sites).
 */
@Component({
  selector: "tb-plant-users",
  templateUrl: "./plant-users.component.html",
  styleUrls: ["./plant-users.component.scss"],
  standalone: true,
  imports: [CommonModule, SharedModule, DataTableComponent, DataTableCellDirective, TableLinksComponent, StatusPillComponent],
})
export class PlantUsersComponent {
  @Input({ required: true }) store!: PlantUsersStore;

  readonly columns = PLANT_USER_COLUMNS;

  onRow(row: Record<string, any>): void {
    this.store.openUser(row["user"]);
  }

  get emptyText(): string {
    return this.store.users.length ? "No users match the filters" : "No users yet";
  }
}
