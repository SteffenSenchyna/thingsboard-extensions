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

import { Observable, catchError, map, of, shareReplay, take } from "rxjs";
import { UserSettingsService } from "@core/public-api";

/** A saved sort: the column and direction, or null (the user cleared it: the rows' own order). */
export interface SavedSortValue {
  key: string;
  direction: "asc" | "desc";
}

/** The user-settings key every `tb-data-table`'s own saved sort is kept under: a map of table key → sort. */
export const TABLE_SORTS_SETTING = "tableSorts";

/** The sorts as known on this page: the saved ones, read once, with every pick since on top. */
let sorts: Record<string, SavedSortValue | null> = {};
let loaded$: Observable<Record<string, SavedSortValue | null>> | null = null;

/**
 * The user's saved table sorts ({@link TABLE_SORTS_SETTING}), read once a page
 * load and shared by every table — a pick made before they came in stays on top.
 */
export function savedTableSorts(service: UserSettingsService): Observable<Record<string, SavedSortValue | null>> {
  if (!loaded$) {
    loaded$ = service.loadUserSettings().pipe(
      map((settings: any) => {
        const saved = settings?.[TABLE_SORTS_SETTING];
        sorts = { ...(saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {}), ...sorts };
        return sorts;
      }),
      catchError(() => of(sorts)),
      shareReplay(1)
    );
  }
  // The sorts as they are now: the replayed read holds the map as it came in, not the picks made since.
  return loaded$.pipe(
    take(1),
    map(() => sorts)
  );
}

/** Keeps a table's sort (a header click) in the user's settings — once the saved ones are in, so none is lost. */
export function saveTableSort(service: UserSettingsService, key: string, sort: SavedSortValue | null): void {
  sorts = { ...sorts, [key]: sort ? { key: sort.key, direction: sort.direction } : null };
  savedTableSorts(service).subscribe(() => {
    service.putUserSettings({ [TABLE_SORTS_SETTING]: sorts } as any).subscribe({ error: () => undefined });
  });
}
