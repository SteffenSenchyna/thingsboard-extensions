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

import { DestroyRef } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { Observable, forkJoin, of } from "rxjs";
import { catchError, map, shareReplay } from "rxjs/operators";
import { AliasFilterType, EntityDataQuery, EntityFilter, EntityKeyType, EntityType } from "@shared/public-api";
import { WidgetContext } from "@home/models/widget-component.models";
import { DEFAULT_LOCATION_SETTINGS, LOCATION_KEYS, loadNamedAssets, siteLocationLabel } from "../organization/site-locations";
import { QUIET_REQUEST } from "../value-utils";

/**
 * Each alarm originator's site as the dashboards show it ("Richmond Lab (4R20)", as the filters name a site): the `site` server
 * attribute the backend keeps on every device and asset (site-locations.ts), read once per originator, named from the Site assets
 * (read once, with the first originators' — a site the viewer can't read shows by its code). The alarm panel's cards and the
 * Alarms page's Site column.
 *
 * ```ts
 * private readonly sites = new AlarmSites(ctx, destroyRef, () => this.relabel());
 * this.sites.read(alarms); // later: this.sites.of(alarm.originatorId)
 * ```
 */
export class AlarmSites {
  /** Each originator's site: its code ("4R20") and its label with the code ("Richmond Lab (4R20)"; no Site asset: the code). */
  private readonly sites = new Map<string, { code: string; label: string; name: string }>();
  private readonly asked = new Set<string>();
  private names$: Observable<Map<string, { label: string; name: string }>> | null = null;

  /** `read`: called once a batch of sites is in. */
  constructor(
    private readonly ctx: WidgetContext,
    private readonly destroyRef: DestroyRef,
    private readonly onRead: () => void
  ) {}

  /** An originator's site by its label and code, "Richmond Lab (4R20)" ("" for none; undefined while it's not read yet). */
  of(originatorId: string): string | undefined {
    return this.sites.get(originatorId)?.label;
  }

  /** An originator's site code, "4R20" — a table's Site cell ("" for none; undefined while it's not read yet). */
  codeOf(originatorId: string): string | undefined {
    return this.sites.get(originatorId)?.code;
  }

  /** An originator's site label alone, "Richmond Lab" — a Site cell's bubble ("" when it's the code, or none). */
  nameOf(originatorId: string): string {
    const site = this.sites.get(originatorId);
    return site && site.name !== site.code ? site.name : "";
  }

  /** Reads the sites of the originators not read yet: one entity query a type (devices, assets). */
  read(alarms: ReadonlyArray<{ originatorId: string }>): void {
    const ctx = this.ctx;
    const ids = [...new Set(alarms.map((a) => a.originatorId).filter((id) => !!id && !this.asked.has(id)))];
    if (!ids.length) {
      return;
    }
    ids.forEach((id) => this.asked.add(id));
    const query = (entityType: EntityType): EntityDataQuery => ({
      entityFilter: { type: AliasFilterType.entityList, entityType, entityList: ids } as EntityFilter,
      entityFields: [],
      latestValues: [{ type: EntityKeyType.SERVER_ATTRIBUTE, key: LOCATION_KEYS.site }],
      keyFilters: [],
      pageLink: { page: 0, pageSize: ids.length },
    });
    this.names$ ??= loadNamedAssets(ctx, DEFAULT_LOCATION_SETTINGS.siteAssetType).pipe(
      map((sites) => new Map(sites.map((s) => [s.code, { label: siteLocationLabel(s), name: s.name }]))),
      shareReplay(1)
    );
    const pages$ = [EntityType.DEVICE, EntityType.ASSET].map((t) =>
      ctx.entityService.findEntityDataByQuery(query(t), QUIET_REQUEST).pipe(catchError(() => of({ data: [] as any[] })))
    );
    // The sites and their names together, so a site shows once, named (never its code, then its name).
    forkJoin({ names: this.names$, pages: forkJoin(pages$) })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ names, pages }) => {
        for (const page of pages) {
          for (const d of page.data as any[]) {
            const code = String(d.latest?.[EntityKeyType.SERVER_ATTRIBUTE]?.[LOCATION_KEYS.site]?.value ?? "");
            const named = code ? names.get(code) : undefined;
            this.sites.set(d.entityId.id, { code, label: named?.label || code, name: named?.name || code });
          }
        }
        this.onRead();
      });
  }
}
