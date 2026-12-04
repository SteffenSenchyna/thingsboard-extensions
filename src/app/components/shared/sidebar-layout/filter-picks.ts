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

import { Injectable, signal } from "@angular/core";

/** The class a filter with picks carries on its host (`tb-check-filter`, `tb-filter-list`): what a phone's "n Selected" keeps. */
export const FILTER_PICKED_CLASS = "tb-filter-picked";

/**
 * The picks of the filters in a `tb-sidebar-layout` (it provides one; the `tb-check-filter`s and `tb-filter-list`s inside report to
 * it): how many options are picked in all — a phone's drawer floats "n Selected" and "Clear Filters" over its foot while there are
 * any, as UniFi's — and how to clear each filter.
 */
@Injectable()
export class FilterPicks {
  private readonly filters = new Map<unknown, { count: number; clear: () => void }>();
  /** Options picked across the filters. */
  readonly total = signal(0);

  set(filter: unknown, count: number, clear: () => void): void {
    this.filters.set(filter, { count, clear });
    this.recount();
  }

  forget(filter: unknown): void {
    if (this.filters.delete(filter)) {
      this.recount();
    }
  }

  /** Every filter's picks cleared (where the page has no "Clear filters" of its own). */
  clearAll(): void {
    for (const f of [...this.filters.values()]) {
      if (f.count) {
        f.clear();
      }
    }
  }

  private recount(): void {
    let n = 0;
    this.filters.forEach((f) => (n += f.count));
    this.total.set(n);
  }
}
