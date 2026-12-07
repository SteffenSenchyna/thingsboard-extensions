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

import { HttpClient } from "@angular/common/http";
import { Observable, forkJoin, of } from "rxjs";
import { catchError, map } from "rxjs/operators";
import { defaultHttpOptionsFromConfig } from "@core/public-api";
import { QUIET_REQUEST } from "../value-utils";

/**
 * The customer hierarchy (Tenant → WCAN → market customers → site customers): each Market and Site asset names its
 * customer in the server attribute `customerId`, and its asset is owned by that customer; a site's devices and assets
 * belong to the site's customer too (the "Place owner" step of the Device Site Attributes rule chain keeps them there).
 */
export const ORG_CUSTOMER_KEY = "customerId";

/**
 * The customer an entity made at a site belongs to: the site's own customer (the one it names and is owned by), else
 * null — a site without its customer yet (Access › Health lists it): the caller's fallback, the market's owner. Read
 * from the site asset itself, so any user who can read the site can tell.
 */
export function siteCustomerTarget(http: HttpClient, siteId: string | null | undefined): Observable<string | null> {
  if (!siteId) {
    return of(null);
  }
  const opts = defaultHttpOptionsFromConfig(QUIET_REQUEST);
  return forkJoin([
    http.get<any>(`/api/asset/${siteId}`, opts).pipe(catchError(() => of(null))),
    http
      .get<{ key: string; value: unknown }[]>(`/api/plugins/telemetry/ASSET/${siteId}/values/attributes/SERVER_SCOPE?keys=${ORG_CUSTOMER_KEY}`, opts)
      .pipe(catchError(() => of([] as { key: string; value: unknown }[]))),
  ]).pipe(
    map(([asset, attrs]) => {
      const linked = String(attrs.find((a) => a.key === ORG_CUSTOMER_KEY)?.value ?? "");
      const owner = asset?.ownerId?.entityType === "CUSTOMER" ? String(asset.ownerId.id) : "";
      return linked && owner === linked ? linked : null;
    })
  );
}
