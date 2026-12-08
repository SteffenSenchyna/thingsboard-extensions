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
import { Observable, forkJoin, from, of } from "rxjs";
import { catchError, concatMap, map, switchMap, tap, toArray } from "rxjs/operators";
import { defaultHttpOptionsFromConfig } from "@core/public-api";
import { WidgetContext } from "@home/models/widget-component.models";
import { QUIET_REQUEST } from "../value-utils";
import type { OrganizationStore } from "../organization/organization-store";
import { AssetRow, subProductLines } from "../organization/organization.models";
import { AccessLevel, AccessScope, ROLE_PLURALS } from "./access.models";
import { ORG_CUSTOMER_KEY } from "./org-placement";

/**
 * The customer hierarchy: Tenant → WCAN (the access owner) → a customer a market → a customer a site. Who sees what
 * comes from the customer a user belongs to and the generic "Scope" role of their role group — nothing to sync. A
 * product line (and a pick of plants across markets) is a group with group-role grants on each of its sites' "All"
 * device and asset groups.
 */

/** The generic role of a role group, by its level (the three roles to start). */
export const ORG_SCOPE_ROLES: Record<string, string> = {
  viewer: "Scope · Viewer",
  operator: "Scope · Operator",
  manager: "Scope · Manager",
};
/** A grant-only group's own generic role (white-labeling, alarms, profiles): its entities come from its grants. */
export const ORG_GRANT_BASE_ROLE = "Scope · Grant base";
/** The group role a grant-only group holds on each of its sites' "All" groups, by level. */
export const ORG_GRANT_ROLES: Record<string, string> = {
  viewer: "Access · Viewer",
  operator: "Access · Operator",
  manager: "Access · Operator",
};
export const ORG_USER_MANAGER_ROLE = "Access · User manager";
/** The tenant's dashboard group of every app, and the access owner's of Home: every role group may open both. */
export const ORG_APPS_GROUP = "Apps";
export const ORG_HOME_GROUP = "Access · Home";
/** The access owner's asset group of the Application assets: every role group reads them (the profile icons' mirror). */
export const ORG_APPLICATIONS_GROUP = "Applications";
/** The access owner's own name, in its role groups' names ("Western Canada · Viewers"). */
export const ORG_REGION_LABEL = "Western Canada";

export type OrgCustomerKind = "region" | "market" | "site" | "other";
export type OrgGroupKind = "region" | "market" | "site" | "line" | "custom";

export interface OrgCustomer {
  id: string;
  title: string;
  kind: OrgCustomerKind;
  /** Its Market or Site asset (none: the access owner, or a customer of no place). */
  assetId: string | null;
  code: string;
  label: string;
  /** A site's market code. */
  marketCode: string | null;
}

export interface OrgGroup {
  id: string;
  name: string;
  /** The customer that owns it. */
  ownerId: string;
  kind: OrgGroupKind;
  level: AccessLevel;
  scope: AccessScope;
  members: string[];
  /** A grant-only group's grants: the entity groups it holds a role on (ids). */
  grants: { roleId: string; entityGroupId: string; entityGroupType: string; id: string }[];
}

/** Where a pick of plants puts a user: the customer, the group's name and kind, and the sites a grant-only group reaches. */
export interface OrgTarget {
  kind: OrgGroupKind;
  ownerId: string;
  name: string;
  level: AccessLevel;
  scope: AccessScope;
  siteIds: string[];
}

export interface OrgCheck {
  id: string;
  label: string;
  severity: "error" | "warning" | "info";
  items: { id: string; name: string; details?: string[]; group?: string }[];
  fix?: () => Observable<number>;
  fixLabel?: string;
}

export class OrgStore {
  customers: OrgCustomer[] = [];
  groups: OrgGroup[] = [];
  /** Role ids by name (the Scope roles, the grant roles). */
  roleIds: Record<string, string> = {};
  appsGroupId: string | null = null;
  homeGroupId: string | null = null;
  applicationsGroupId: string | null = null;
  loaded = false;
  loading = false;
  error: string | null = null;
  /** Entities at a site not owned by their site's customer (Health), as last read. */
  misplaced: { id: string; type: "DEVICE" | "ASSET"; name: string; site: string; owner: string; target: string }[] = [];
  private ownerId = "";

  constructor(
    private ctx: WidgetContext,
    private destroyRef: DestroyRef,
    private changed: () => void,
    readonly org: OrganizationStore
  ) {}

  // -- loading ---------------------------------------------------------------------------------------

  /** Every customer, the role groups and their grants (a tenant administrator's view). */
  load(ownerId: string): Observable<void> {
    this.ownerId = ownerId;
    this.loading = true;
    const customers$ = this.find({
      entityFilter: { type: "entityType", entityType: "CUSTOMER" },
      entityFields: [
        { type: "ENTITY_FIELD", key: "title" },
        { type: "ENTITY_FIELD", key: "additionalInfo" },
      ],
      pageLink: { page: 0, pageSize: 2000 },
    });
    const groups$ = this.find({
      entityFilter: { type: "entityGroupName", groupType: "USER", entityGroupNameFilter: "" },
      entityFields: [
        { type: "ENTITY_FIELD", key: "name" },
        { type: "ENTITY_FIELD", key: "additionalInfo" },
      ],
      pageLink: { page: 0, pageSize: 5000 },
    });
    const roles$ = this.pages<{ id: { id: string }; name: string }>("/api/roles");
    const dashGroups$ = this.get<{ id: { id: string }; name: string }[]>("/api/entityGroups/DASHBOARD").pipe(catchError(() => of([])));
    const homeGroups$ = this.get<{ id: { id: string }; name: string }[]>(`/api/entityGroups/CUSTOMER/${ownerId}/DASHBOARD`).pipe(catchError(() => of([])));
    const assetGroups$ = this.get<{ id: { id: string }; name: string }[]>(`/api/entityGroups/CUSTOMER/${ownerId}/ASSET`).pipe(catchError(() => of([])));
    return forkJoin([customers$, groups$, roles$, dashGroups$, homeGroups$, assetGroups$]).pipe(
      switchMap(([customers, groups, roles, dashGroups, homeGroups, assetGroups]) => {
        this.roleIds = Object.fromEntries(roles.map((r) => [r.name, r.id.id]));
        this.appsGroupId = dashGroups.find((g) => g.name === ORG_APPS_GROUP)?.id.id ?? null;
        this.homeGroupId = homeGroups.find((g) => g.name === ORG_HOME_GROUP)?.id.id ?? null;
        this.applicationsGroupId = assetGroups.find((g) => g.name === ORG_APPLICATIONS_GROUP)?.id.id ?? null;
        this.customers = customers.map((row) => toCustomer(row, ownerId));
        const orgGroups = groups
          .map((row) => toGroup(row))
          .filter((g): g is OrgGroup => !!g);
        return orgGroups.length
          ? forkJoin(orgGroups.map((g) => this.readGroup(g))).pipe(map((list) => list))
          : of([] as OrgGroup[]);
      }),
      map((list) => {
        this.groups = list;
        this.loaded = true;
        this.loading = false;
        this.error = null;
        this.changed();
      }),
      catchError(() => {
        this.loading = false;
        this.error = "Couldn't read the customer hierarchy";
        this.changed();
        return of(undefined);
      })
    );
  }

  /** A role group's members and grants. */
  private readGroup(g: OrgGroup): Observable<OrgGroup> {
    return forkJoin([
      this.pages<{ id: { id: string } }>(`/api/entityGroup/${g.id}/users`).pipe(catchError(() => of([]))),
      this.get<any[]>(`/api/userGroup/${g.id}/groupPermissions`).pipe(catchError(() => of([]))),
    ]).pipe(
      map(([users, perms]) => ({
        ...g,
        members: users.map((u) => u.id.id),
        grants: (perms ?? [])
          .filter((p) => p?.entityGroupId?.id)
          .map((p) => ({ id: p.id.id, roleId: p.roleId.id, entityGroupId: p.entityGroupId.id, entityGroupType: p.entityGroupType })),
      }))
    );
  }

  // -- the customers ---------------------------------------------------------------------------------

  /** A Market's or Site's customer (by the asset's id). */
  customerOfAsset(assetId: string | null | undefined): OrgCustomer | undefined {
    return assetId ? this.customers.find((c) => c.assetId === assetId) : undefined;
  }

  get region(): OrgCustomer | undefined {
    return this.customers.find((c) => c.id === this.ownerId);
  }

  // -- placing a user --------------------------------------------------------------------------------

  /**
   * Where a pick of plants and a role puts a user: every plant — the access owner's group; all of one market's plants
   * — the market customer's; one plant — the site customer's; anything else — a grant-only group (in the market's
   * customer when the plants share one, else the access owner's) with grants on each plant's "All" groups.
   */
  targetFor(plantIds: string[], level: AccessLevel): OrgTarget | null {
    const sites = this.org.sites.rows;
    const picked = sites.filter((s) => plantIds.includes(s.id));
    if (!picked.length) {
      return null;
    }
    const plural = ROLE_PLURALS[level] ?? `${level}s`;
    const scope = (marketId: string | null, siteIds: string[], productLineId: string | null = null): AccessScope => ({ productLineId, marketId, siteIds });
    if (picked.length === sites.length) {
      return { kind: "region", ownerId: this.ownerId, name: `${ORG_REGION_LABEL} · ${plural}`, level, scope: scope(null, []), siteIds: [] };
    }
    const markets = [...new Set(picked.map((s) => s.marketId ?? ""))];
    if (markets.length === 1 && markets[0]) {
      const market = this.org.markets.rows.find((m) => m.id === markets[0]);
      const marketCustomer = this.customerOfAsset(markets[0]);
      const own = sites.filter((s) => s.marketId === markets[0]);
      if (market && marketCustomer && own.length === picked.length) {
        return { kind: "market", ownerId: marketCustomer.id, name: `${market.label || market.name} · ${plural}`, level, scope: scope(market.id, []), siteIds: [] };
      }
      if (picked.length === 1) {
        const site = picked[0];
        const siteCustomer = this.customerOfAsset(site.id);
        if (!siteCustomer) {
          return null;
        }
        return {
          kind: "site",
          ownerId: siteCustomer.id,
          name: `${site.label || site.name} · ${plural}`,
          level,
          scope: scope(site.marketId ?? null, [site.id], site.productLineId ?? null),
          siteIds: [site.id],
        };
      }
      if (marketCustomer) {
        return this.customTarget(marketCustomer.id, picked, level);
      }
    }
    return this.customTarget(this.ownerId, picked, level);
  }

  private customTarget(ownerId: string, picked: AssetRow[], level: AccessLevel): OrgTarget {
    const codes = picked.map((s) => s.name).sort();
    const shown = codes.length > 4 ? `${codes.slice(0, 4).join(" + ")} + ${codes.length - 4}` : codes.join(" + ");
    return {
      kind: "custom",
      ownerId,
      name: `${shown} · ${ROLE_PLURALS[level] ?? level}`,
      level,
      scope: { productLineId: null, marketId: null, siteIds: picked.map((s) => s.id) },
      siteIds: picked.map((s) => s.id),
    };
  }

  /** A product line's group: the line's sites and its sub lines' (grants on each), in the access owner. */
  lineTarget(productLineId: string, level: AccessLevel): OrgTarget | null {
    const line = this.org.productLines.rows.find((l) => l.id === productLineId);
    if (!line) {
      return null;
    }
    return {
      kind: "line",
      ownerId: this.ownerId,
      name: `${line.name} · ${ROLE_PLURALS[level] ?? level}`,
      level,
      scope: { productLineId, marketId: null, siteIds: [] },
      siteIds: this.lineSites(productLineId).map((s) => s.id),
    };
  }

  /** A product line's sites, its sub lines' too. */
  lineSites(productLineId: string): AssetRow[] {
    const lines = new Set([productLineId, ...subProductLines(productLineId, this.org.productLines.rows)]);
    return this.org.sites.rows.filter((s) => !!s.productLineId && lines.has(s.productLineId));
  }

  /** A site's role group of a role: in the site's customer, "<site> · <plural>" (as `targetFor` names one plant's). */
  siteTarget(site: AssetRow, level: AccessLevel): OrgTarget | null {
    const customer = this.customerOfAsset(site.id);
    if (!customer) {
      return null;
    }
    return {
      kind: "site",
      ownerId: customer.id,
      name: `${site.label || site.name} · ${ROLE_PLURALS[level] ?? `${level}s`}`,
      level,
      scope: { productLineId: site.productLineId ?? null, marketId: site.marketId ?? null, siteIds: [site.id] },
      siteIds: [site.id],
    };
  }

  /** The role groups the sites' customers lack, one a role (levels: the roles' ids); a site without its customer is skipped. */
  missingSiteGroups(levels: string[], sites: AssetRow[] = this.org.sites.rows): OrgTarget[] {
    return sites.flatMap((site) =>
      levels
        .map((level) => this.siteTarget(site, level))
        .filter(
          (t): t is OrgTarget =>
            !!t && !this.groups.some((g) => g.ownerId === t.ownerId && (g.name === t.name || (g.kind === "site" && g.level === t.level)))
        )
    );
  }

  /** Each site's missing role groups made (`ensureGroup`, one after another); how many. */
  ensureSiteGroups(levels: string[], sites?: AssetRow[]): Observable<number> {
    const missing = this.missingSiteGroups(levels, sites);
    return missing.length ? this.run(missing.map((t) => this.ensureGroup(t))) : of(0);
  }

  /** The target's group, found or made (made: its additional info, its generic role or its grants, Apps, Home and Applications). */
  ensureGroup(t: OrgTarget): Observable<OrgGroup> {
    const found = this.groups.find((g) => g.ownerId === t.ownerId && g.name === t.name);
    if (found) {
      return of(found);
    }
    const info: Record<string, any> = {
      description: `${t.name} (${t.kind} role group)`,
      org: { v: 1, kind: t.kind, level: t.level, scope: t.scope, ownerId: t.ownerId },
    };
    if (t.kind === "site") {
      // The site's managers: what Critical Alarm Email reads (a Manager group with the site in its scope).
      info["access"] = { v: 1, scope: t.scope, level: t.level, org: true };
    }
    const body = { name: t.name, type: "USER", ownerId: { entityType: "CUSTOMER", id: t.ownerId }, additionalInfo: info };
    return this.post<{ id: { id: string } }>("/api/entityGroup", body).pipe(
      map((g) => ({ id: g.id.id, name: t.name, ownerId: t.ownerId, kind: t.kind, level: t.level, scope: t.scope, members: [], grants: [] }) as OrgGroup),
      switchMap((g) => this.grantFor(g, t).pipe(map(() => g))),
      tap((g) => (this.groups = [...this.groups, g]))
    );
  }

  /** A new role group's permissions: its generic role (or the grant base and its sites' grants), Apps, Home and Applications. */
  private grantFor(g: OrgGroup, t: OrgTarget): Observable<number> {
    const calls: Observable<unknown>[] = [];
    const generic = (role: string) => {
      const id = this.roleIds[role];
      if (id) {
        calls.push(this.post("/api/groupPermission", { userGroupId: { entityType: "ENTITY_GROUP", id: g.id }, roleId: { entityType: "ROLE", id } }));
      }
    };
    const onGroup = (role: string, entityGroupId: string | null, type: string) => {
      const id = this.roleIds[role];
      if (id && entityGroupId) {
        calls.push(
          this.post("/api/groupPermission", {
            userGroupId: { entityType: "ENTITY_GROUP", id: g.id },
            roleId: { entityType: "ROLE", id },
            entityGroupId: { entityType: "ENTITY_GROUP", id: entityGroupId },
            entityGroupType: type,
          })
        );
      }
    };
    const grantOnly = t.kind === "line" || t.kind === "custom";
    generic(grantOnly ? ORG_GRANT_BASE_ROLE : ORG_SCOPE_ROLES[t.level] ?? ORG_SCOPE_ROLES["viewer"]);
    onGroup("Access · Viewer", this.appsGroupId, "DASHBOARD");
    onGroup("Access · Viewer", this.homeGroupId, "DASHBOARD");
    onGroup("Access · Viewer", this.applicationsGroupId, "ASSET");
    const sites$ = grantOnly ? this.siteGrantCalls(g.id, t.siteIds, t.level) : of([] as Observable<unknown>[]);
    return sites$.pipe(
      switchMap((more) => from([...calls, ...more]).pipe(concatMap((c) => c), toArray())),
      map((done) => done.length)
    );
  }

  /** The grants a grant-only group needs on each site's "All" device and asset groups. */
  private siteGrantCalls(groupId: string, siteIds: string[], level: AccessLevel): Observable<Observable<unknown>[]> {
    const role = this.roleIds[ORG_GRANT_ROLES[level] ?? ORG_GRANT_ROLES["viewer"]];
    if (!role || !siteIds.length) {
      return of([]);
    }
    return this.allGroupsOf(siteIds).pipe(
      map((all) =>
        all.map((a) =>
          this.post("/api/groupPermission", {
            userGroupId: { entityType: "ENTITY_GROUP", id: groupId },
            roleId: { entityType: "ROLE", id: role },
            entityGroupId: { entityType: "ENTITY_GROUP", id: a.id },
            entityGroupType: a.type,
          })
        )
      )
    );
  }

  /** Each site customer's "All" DEVICE and ASSET group. */
  allGroupsOf(siteIds: string[]): Observable<{ siteId: string; id: string; type: string }[]> {
    const customers = siteIds.map((id) => ({ siteId: id, customer: this.customerOfAsset(id) })).filter((x) => !!x.customer);
    if (!customers.length) {
      return of([]);
    }
    return forkJoin(
      customers.flatMap((x) =>
        ["DEVICE", "ASSET"].map((type) =>
          this.get<{ id: { id: string } }>(`/api/entityGroup/all/CUSTOMER/${x.customer!.id}/${type}`).pipe(
            map((g) => ({ siteId: x.siteId, id: g.id.id, type })),
            catchError(() => of(null))
          )
        )
      )
    ).pipe(map((list) => list.filter((x): x is { siteId: string; id: string; type: string } => !!x)));
  }

  /**
   * A user moved into a role group: their owner changed to the group's customer where it differs (ThingsBoard empties
   * their groups with it), then the group joined, and the role groups of that customer they're no longer picked for
   * left.
   */
  placeUser(userId: string, currentOwnerId: string | null, group: OrgGroup): Observable<unknown> {
    const move$ =
      currentOwnerId === group.ownerId ? of(null) : this.post(`/api/owner/CUSTOMER/${group.ownerId}/USER/${userId}`, []);
    const stale = currentOwnerId === group.ownerId ? this.groups.filter((g) => g.ownerId === group.ownerId && g.id !== group.id && g.members.includes(userId)) : [];
    return move$.pipe(
      switchMap(() => this.post(`/api/entityGroup/${group.id}/addEntities`, [userId])),
      switchMap(() => (stale.length ? forkJoin(stale.map((g) => this.post(`/api/entityGroup/${g.id}/deleteEntities`, [userId]))) : of([]))),
      tap(() => {
        this.groups = this.groups.map((g) =>
          g.id === group.id
            ? { ...g, members: [...new Set([...g.members, userId])] }
            : g.members.includes(userId)
              ? { ...g, members: g.members.filter((m) => m !== userId) }
              : g
        );
      })
    );
  }

  /** The role group a user is in now (the first), if any. */
  groupOfUser(userId: string): OrgGroup | undefined {
    return this.groups.find((g) => g.members.includes(userId));
  }

  // -- health ----------------------------------------------------------------------------------------

  /** Re-read the entities at a site that aren't owned by their site's customer. */
  loadMisplaced(): Observable<void> {
    const sites = this.org.sites.rows;
    if (!sites.length) {
      this.misplaced = [];
      return of(undefined);
    }
    const codes = new Map(sites.map((s) => [s.name.toUpperCase(), s]));
    const query = (entityType: string) =>
      this.find({
        entityFilter: { type: "entityType", entityType },
        entityFields: [
          { type: "ENTITY_FIELD", key: "name" },
          { type: "ENTITY_FIELD", key: "ownerName" },
          { type: "ENTITY_FIELD", key: "ownerType" },
        ],
        latestValues: [{ type: "SERVER_ATTRIBUTE", key: "site" }],
        keyFilters: [
          {
            key: { type: "SERVER_ATTRIBUTE", key: "site" },
            valueType: "STRING",
            predicate: { type: "STRING", operation: "IN", value: { defaultValue: [...codes.keys()].join(",") }, ignoreCase: true },
          },
        ],
        pageLink: { page: 0, pageSize: 5000 },
      }).pipe(catchError(() => of([] as any[])));
    return forkJoin([query("DEVICE"), query("ASSET")]).pipe(
      map(([devices, assets]) => {
        const out: OrgStore["misplaced"] = [];
        const take = (rows: any[], type: "DEVICE" | "ASSET") => {
          for (const r of rows) {
            const code = String(r.latest?.SERVER_ATTRIBUTE?.site?.value ?? "").toUpperCase();
            const site = codes.get(code);
            const target = site ? this.customerOfAsset(site.id) : undefined;
            const owner = String(r.latest?.ENTITY_FIELD?.ownerName?.value ?? "");
            if (site && target && owner !== target.title && r.entityId.id !== site.id) {
              out.push({ id: r.entityId.id, type, name: String(r.latest?.ENTITY_FIELD?.name?.value ?? ""), site: site.label || site.name, owner, target: target.id });
            }
          }
        };
        take(devices, "DEVICE");
        take(assets, "ASSET");
        this.misplaced = out;
      })
    );
  }

  /** The customer hierarchy's checks (Access › Health), with what fixes each. */
  checks(levels: string[] = Object.keys(ORG_SCOPE_ROLES)): OrgCheck[] {
    if (!this.loaded) {
      return [];
    }
    const checks: OrgCheck[] = [];
    const org = this.org;
    // Every market and site asset names its customer (customerId), and that customer is its own.
    const unlinked = [...org.markets.rows.map((a) => ({ a, kind: "Market" })), ...org.sites.rows.map((a) => ({ a, kind: "Site" }))].filter(
      ({ a }) => !this.customerOfAsset(a.id)
    );
    checks.push({
      id: "orgUnlinked",
      label: "Markets and sites without their customer",
      severity: "error",
      items: unlinked.map(({ a, kind }) => ({ id: a.id, name: `${a.label || a.name} (${a.name})`, group: kind })),
      fixLabel: "Make their customers",
      fix: unlinked.length ? () => this.makeCustomers(unlinked.map((x) => x.a)) : undefined,
    });
    // A site customer sits under its site's market's customer.
    const wrong = org.sites.rows
      .map((s) => ({ s, c: this.customerOfAsset(s.id), m: this.customerOfAsset(s.marketId ?? null) }))
      .filter((x) => x.c && x.m && x.c.marketCode && org.markets.rows.find((m) => m.id === x.s.marketId)?.name !== x.c.marketCode);
    checks.push({
      id: "orgWrongMarket",
      label: "Site customers under the wrong market",
      severity: "warning",
      items: wrong.map((x) => ({ id: x.s.id, name: x.c!.title, details: [`under ${x.c!.marketCode}`] })),
      fixLabel: "Move them",
      fix: wrong.length
        ? () => this.run(wrong.map((x) => this.post(`/api/owner/CUSTOMER/${x.m!.id}/CUSTOMER/${x.c!.id}`, [])))
        : undefined,
    });
    // Entities at a site owned by their site's customer.
    checks.push({
      id: "orgMisplaced",
      label: "Devices and assets not owned by their site's customer",
      severity: "error",
      items: this.misplaced.map((e) => ({ id: e.id, name: e.name, details: [`owned by ${e.owner || "the tenant"}`], group: e.site })),
      fixLabel: "Move to site customer",
      fix: this.misplaced.length ? () => this.run(this.misplaced.map((e) => this.post(`/api/owner/CUSTOMER/${e.target}/${e.type}/${e.id}`, []))) : undefined,
    });
    // Every site's customer has a role group of each role (an app's Users page offers only those).
    const missing = this.missingSiteGroups(levels);
    const bySite = new Map<string, OrgTarget[]>();
    missing.forEach((t) => bySite.set(t.siteIds[0], [...(bySite.get(t.siteIds[0]) ?? []), t]));
    checks.push({
      id: "orgSiteGroups",
      label: "Sites missing role groups",
      severity: "warning",
      items: [...bySite.entries()].map(([siteId, ts]) => {
        const site = org.sites.rows.find((s) => s.id === siteId);
        return { id: siteId, name: site ? `${site.label || site.name} (${site.name})` : siteId, details: ts.map((t) => t.name) };
      }),
      fixLabel: "Create their role groups",
      fix: missing.length ? () => this.ensureSiteGroups(levels) : undefined,
    });
    // A grant-only group holds its role on exactly its sites' "All" groups.
    checks.push(this.grantCheck());
    return checks;
  }

  /** Product-line and cross-market groups: their grants against their sites (computed on demand, so a placeholder until read). */
  private grantCheck(): OrgCheck {
    const items: OrgCheck["items"] = [];
    const lineGroups = this.groups.filter((g) => g.kind === "line" || g.kind === "custom");
    for (const g of lineGroups) {
      const sites = g.kind === "line" && g.scope.productLineId ? this.lineSites(g.scope.productLineId).map((s) => s.id) : g.scope.siteIds;
      const expected = new Set(sites.map((id) => this.customerOfAsset(id)?.id).filter(Boolean) as string[]);
      const have = g.grants.filter((x) => (x.entityGroupType === "DEVICE" || x.entityGroupType === "ASSET") && x.entityGroupId !== this.applicationsGroupId).length / 2;
      if (expected.size !== have) {
        items.push({ id: g.id, name: g.name, details: [`${have} of ${expected.size} sites granted`] });
      }
    }
    return {
      id: "orgGrants",
      label: "Product-line groups missing or carrying extra grants",
      severity: "warning",
      items,
      fixLabel: "Rewrite their grants",
      fix: items.length ? () => this.run(lineGroups.filter((g) => items.some((i) => i.id === g.id)).map((g) => this.rewriteGrants(g))) : undefined,
    };
  }

  /** A grant-only group's grants made what its sites need: the missing added, the extra removed. */
  rewriteGrants(g: OrgGroup): Observable<unknown> {
    const sites = g.kind === "line" && g.scope.productLineId ? this.lineSites(g.scope.productLineId).map((s) => s.id) : g.scope.siteIds;
    const role = this.roleIds[ORG_GRANT_ROLES[g.level] ?? ORG_GRANT_ROLES["viewer"]];
    const managed = new Set(
      [ORG_GRANT_ROLES["viewer"], ORG_GRANT_ROLES["operator"]].map((n) => this.roleIds[n]).filter(Boolean)
    );
    return this.allGroupsOf(sites).pipe(
      switchMap((all) => {
        const want = new Set(all.map((a) => a.id));
        const add = all.filter((a) => !g.grants.some((x) => x.entityGroupId === a.id && x.roleId === role));
        const drop = g.grants.filter((x) => managed.has(x.roleId) && (x.entityGroupType === "DEVICE" || x.entityGroupType === "ASSET") && x.entityGroupId !== this.applicationsGroupId && !want.has(x.entityGroupId));
        const calls = [
          ...add.map((a) =>
            this.post("/api/groupPermission", {
              userGroupId: { entityType: "ENTITY_GROUP", id: g.id },
              roleId: { entityType: "ROLE", id: role },
              entityGroupId: { entityType: "ENTITY_GROUP", id: a.id },
              entityGroupType: a.type,
            })
          ),
          ...drop.map((x) => this.ctx.http.delete(`/api/groupPermission/${x.id}`, this.options())),
        ];
        return calls.length ? forkJoin(calls) : of([]);
      })
    );
  }

  /** A customer for each market or site asset without one (as the Organization Lifecycle chain makes them), its id on the asset. */
  makeCustomers(assets: AssetRow[]): Observable<number> {
    const markets = assets.filter((a) => this.org.markets.rows.some((m) => m.id === a.id));
    const sites = assets.filter((a) => this.org.sites.rows.some((s) => s.id === a.id));
    const make = (a: AssetRow, parentId: string, org: Record<string, unknown>) =>
      this.post<{ id: { id: string }; title: string }>("/api/customer", {
        title: `${a.label || a.name} (${a.name})`,
        ownerId: { entityType: "CUSTOMER", id: parentId },
        parentCustomerId: { entityType: "CUSTOMER", id: parentId },
        additionalInfo: { description: a.label || a.name, homeDashboardId: this.region ? undefined : undefined, org },
      }).pipe(
        switchMap((c) =>
          this.post(`/api/plugins/telemetry/ASSET/${a.id}/attributes/SERVER_SCOPE`, { [ORG_CUSTOMER_KEY]: c.id.id }).pipe(
            map(() => c)
          )
        ),
        tap((c) =>
          this.customers.push({
            id: c.id.id,
            title: c.title,
            kind: (org["kind"] as OrgCustomerKind) ?? "other",
            assetId: a.id,
            code: a.name,
            label: a.label || a.name,
            marketCode: (org["marketCode"] as string) ?? null,
          })
        )
      );
    const homeInfo$ = this.get<any>(`/api/customer/${this.ownerId}`).pipe(catchError(() => of(null)));
    return homeInfo$.pipe(
      switchMap((owner) => {
        const home = owner?.additionalInfo?.homeDashboardId;
        const withHome = (c: { id: { id: string } }) =>
          home
            ? this.get<any>(`/api/customer/${c.id.id}`).pipe(
                switchMap((full) => this.post("/api/customer", { ...full, additionalInfo: { ...(full.additionalInfo ?? {}), homeDashboardId: home, homeDashboardHideToolbar: false } }))
              )
            : of(null);
        const marketCalls = markets.map((m) => () => make(m, this.ownerId, { kind: "market", assetId: m.id, code: m.name, label: m.label || m.name }).pipe(switchMap(withHome)));
        const siteCalls = sites.map((s) => () => {
          const market = this.org.markets.rows.find((m) => m.id === s.marketId);
          const parent = this.customerOfAsset(s.marketId ?? null)?.id ?? this.ownerId;
          return make(s, parent, { kind: "site", assetId: s.id, code: s.name, label: s.label || s.name, marketCode: market?.name ?? null }).pipe(switchMap(withHome));
        });
        return from([...marketCalls, ...siteCalls]).pipe(
          concatMap((call) => call()),
          toArray(),
          map((done) => done.length)
        );
      })
    );
  }

  /** Run calls one after another; how many went through. */
  private run(calls: Observable<unknown>[]): Observable<number> {
    return from(calls).pipe(
      concatMap((c) => c.pipe(map(() => 1), catchError(() => of(0)))),
      toArray(),
      map((ok) => ok.reduce((n, x) => n + x, 0))
    );
  }

  // -- the tree --------------------------------------------------------------------------------------

  /** The customer tree's rows: the access owner, each market, its sites — each with its role groups and their members. */
  treeRows(): Record<string, any>[] {
    const rows: Record<string, any>[] = [];
    const groupsOf = (id: string) => this.groups.filter((g) => g.ownerId === id && g.kind !== "line" && g.kind !== "custom");
    const row = (c: OrgCustomer | undefined, depth: number, fallback: string, kind: string) => {
      const groups = c ? groupsOf(c.id) : [];
      rows.push({
        id: c?.id ?? `none-${fallback}`,
        name: c?.title ?? fallback,
        depth,
        kind,
        linked: !!c,
        groups: groups.map((g) => `${g.name} (${g.members.length})`).join(", "),
        members: groups.reduce((n, g) => n + g.members.length, 0),
      });
    };
    row(this.region, 0, "WCAN", "Region");
    const byName = (a: AssetRow, b: AssetRow) => (a.label || a.name).localeCompare(b.label || b.name, undefined, { numeric: true });
    for (const m of [...this.org.markets.rows].sort(byName)) {
      row(this.customerOfAsset(m.id), 1, `${m.label || m.name} (${m.name})`, "Market");
      for (const s of this.org.sites.rows.filter((x) => x.marketId === m.id).sort(byName)) {
        row(this.customerOfAsset(s.id), 2, `${s.label || s.name} (${s.name})`, "Site");
      }
    }
    return rows;
  }

  /** The product-line (and cross-market) groups: each one's sites and grants. */
  lineRows(): Record<string, any>[] {
    return this.groups
      .filter((g) => g.kind === "line" || g.kind === "custom")
      .map((g) => {
        const sites = g.kind === "line" && g.scope.productLineId ? this.lineSites(g.scope.productLineId) : this.org.sites.rows.filter((s) => g.scope.siteIds.includes(s.id));
        return {
          id: g.id,
          name: g.name,
          kind: g.kind === "line" ? "Product line" : "Cross-market",
          sites: sites.map((s) => s.name).join(", "),
          grants: g.grants.length,
          members: g.members.length,
        };
      });
  }

  // -- http ------------------------------------------------------------------------------------------

  private find(query: unknown): Observable<any[]> {
    return this.post<{ data: any[] }>("/api/entitiesQuery/find", query).pipe(map((r) => r?.data ?? []));
  }

  private options(params?: Record<string, string>): { headers: any; params: any } {
    return defaultHttpOptionsFromConfig({ ...QUIET_REQUEST, queryParams: params });
  }

  private get<T>(url: string, params?: Record<string, string>): Observable<T> {
    return this.ctx.http.get<T>(url, this.options(params));
  }

  private post<T = unknown>(url: string, body: unknown, params?: Record<string, string>): Observable<T> {
    return this.ctx.http.post<T>(url, body, this.options(params));
  }

  private pages<T>(url: string, params: Record<string, string> = {}): Observable<T[]> {
    const page = (n: number): Observable<T[]> =>
      this.get<{ data: T[]; hasNext: boolean }>(url, { pageSize: "500", page: String(n), ...params }).pipe(
        switchMap((p) => (p?.hasNext ? page(n + 1).pipe(map((rest) => [...(p.data ?? []), ...rest])) : of(p?.data ?? [])))
      );
    return page(0);
  }
}

function safeJson(text: string): any {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function infoOf(row: any): any {
  const raw = row?.latest?.ENTITY_FIELD?.additionalInfo?.value;
  if (!raw) {
    return null;
  }
  return typeof raw === "string" ? safeJson(raw) : raw;
}

function toCustomer(row: any, ownerId: string): OrgCustomer {
  const org = infoOf(row)?.org ?? {};
  const id = String(row.entityId.id);
  const kind: OrgCustomerKind = id === ownerId ? "region" : org.kind === "market" || org.kind === "site" ? org.kind : "other";
  return {
    id,
    title: String(row.latest?.ENTITY_FIELD?.title?.value ?? ""),
    kind,
    assetId: org.assetId ?? null,
    code: org.code ?? "",
    label: org.label ?? "",
    marketCode: org.marketCode ?? null,
  };
}

function toGroup(row: any): OrgGroup | null {
  const org = infoOf(row)?.org;
  if (!org || typeof org !== "object" || !org.kind || !org.ownerId) {
    return null;
  }
  return {
    id: String(row.entityId.id),
    name: String(row.latest?.ENTITY_FIELD?.name?.value ?? ""),
    ownerId: String(org.ownerId),
    kind: org.kind,
    level: String(org.level ?? "viewer"),
    scope: { productLineId: org.scope?.productLineId ?? null, marketId: org.scope?.marketId ?? null, siteIds: org.scope?.siteIds ?? [] },
    members: [],
    grants: [],
  };
}
