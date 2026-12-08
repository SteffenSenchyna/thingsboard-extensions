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
import { SearchBoxComponent } from "../../search-box/search-box.component";
import { FilterSectionComponent } from "../../filter-section/filter-section.component";
import { FilterSectionsComponent } from "../../filter-sections/filter-sections.component";
import { FilterListComponent } from "../../filter-list/filter-list.component";
import { CheckFilterComponent } from "../../check-filter/check-filter.component";
import { SkeletonCardComponent } from "../../skeleton-card/skeleton-card.component";
import { PlantUsersStore } from "../plant-users";

/**
 * An app's Users page's filters (a Manager's — `PlantUsersStore`), for the
 * dashboard's sidebar: the table's search, then Roles and Sites (the plants
 * managed), "Clear filters" at its foot; until the users are first read, the
 * filters' wireframe.
 */
@Component({
  selector: "tb-plant-users-filters",
  templateUrl: "./plant-users-filters.component.html",
  styleUrls: ["./plant-users-filters.component.scss"],
  standalone: true,
  imports: [
    CommonModule,
    SearchBoxComponent,
    FilterSectionComponent,
    FilterSectionsComponent,
    FilterListComponent,
    CheckFilterComponent,
    SkeletonCardComponent,
  ],
})
export class PlantUsersFiltersComponent {
  @Input({ required: true }) store!: PlantUsersStore;
}
