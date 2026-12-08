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
import { Observable, asapScheduler, forkJoin, from, of } from "rxjs";
import { catchError, concatMap, map, mergeMap, observeOn, shareReplay, switchMap, toArray } from "rxjs/operators";
import { defaultHttpOptionsFromConfig } from "@core/public-api";
import { AttributeScope, EntityType } from "@shared/public-api";
import { WidgetContext } from "@home/models/widget-component.models";
import { QUIET_REQUEST, apiMessage, quietWriteOptions } from "../value-utils";
import { byNamePageLink } from "../dashboard/dashboard-subscriptions";
import { DEFAULT_LOCATION_SETTINGS, NamedAsset, loadNamedAssets } from "../organization/site-locations";
import { AssetRow, codedAssets, countSiteTreeOnce, siteFilterTree, siteTreeIds } from "../organization/organization.models";
import type { FilterListOption } from "../filter-list/filter-list.component";
import type { DataTableColumn } from "../data-table/data-table.component";
import { SavedTableSort } from "../dashboard/table-columns";
import { formatDateTime } from "../time-format";
import {
  AccessGroup,
  AccessLevel,
  AccessRole,
  EVERYTHING,
  accessScopeType,
  broadestLevel,
  completeScope,
  parseAccess,
  parseRoles,
  plantsScope,
  rolePlural,
  scopeAttributes,
  scopeFromAttributes,
} from "./access.models";
import { ActivationLink, activateAccount, readActivationLink, resendActivationMail } from "./account-activation";
import type { AccessUserFormValue } from "./access-user-form/access-user-form.component";

// An app's Users page — its Managers' (a role that manages members, at a plant running the app): the users of the plants they
// manage, made, edited and taken off there. A plant's role groups belong to the site's customer, as its Managers do (a new user
// is made there); the Scope roles grant a Manager its users. A Manager sees nothing beyond them: not a user's other plants, nor a
// user only elsewhere. A Manager may also make another Manager.

/** A plant a Manager manages users at: its Site (code and label), its market and product line (ids, from its groups' scope) and the apps running there. */
export interface ManagedPlant {
  id: string;
  /** Its code (the Site asset's name, "4R20"). */
  code: string;
  /** Its name ("Richmond Lab"; its code when it has none). */
  label: string;
  marketId: string | null;
  productLineId: string | null;
  /** The apps running there (its `applications`, the Applications' names). */
  applications: string[];
}

/** What the viewer manages: the plants, those plants' role groups, and the roles. */
export interface PlantManagement {
  /** The access owner (the viewer's customer: "WCAN") — a new user's. */
  ownerId: string;
  roles: AccessRole[];
  plants: ManagedPlant[];
  /** Each plant's role groups (a plant's own scope, never a market's or the region's). */
  groups: AccessGroup[];
  /** The markets and product lines the viewer may read (the plant tree's markets; the scope attributes' names). */
  markets: NamedAsset[];
  productLines: NamedAsset[];
}

export const NO_PLANT_MANAGEMENT: PlantManagement = { ownerId: "", roles: [], plants: [], groups: [], markets: [], productLines: [] };

/** A Site's server attribute naming the apps running there (a JSON list of their Applications' names) — the "Application Sites" chain's. */
const SITE_APPLICATIONS_KEY = "applications";
/** A user's scope attributes (`AccessStore.saveUserScope`'s keys) and their role. */
const USER_SCOPE_KEYS = [...Object.keys(scopeAttributes(EVERYTHING, () => "")), "level"];

const PLANT_MANAGEMENT = new WeakMap<WidgetContext, Observable<PlantManagement>>();

/**
 * What the viewer manages, read once a widget (a nested app shares Home's):
 * none for a tenant administrator (Settings › Access is theirs) or a user in
 * no role group whose role manages members. A Manager's: the site role groups
 * they may read (those with an `access` definition, `OrgStore.ensureGroup`'s) —
 * their plants (each Site's code, label and apps), the roles (the access
 * owner's `accessRoles` when readable, else the three to start).
 */
export function plantManagementOf(ctx: WidgetContext): Observable<PlantManagement> {
  let pm = PLANT_MANAGEMENT.get(ctx);
  if (!pm) {
    pm = loadPlantManagement(ctx).pipe(
      catchError(() => of(NO_PLANT_MANAGEMENT)),
      shareReplay(1)
    );
    PLANT_MANAGEMENT.set(ctx, pm);
  }
  // Never at once, even once read: a dashboard starting (its ngOnInit) re-renders from it.
  return pm.pipe(observeOn(asapScheduler));
}

/** The plants of `pm` running an app (its Application's name, any case); no app (""): every plant. */
export function appPlants(pm: PlantManagement, application: string): ManagedPlant[] {
  if (!application) {
    return pm.plants;
  }
  const app = application.toLowerCase();
  return pm.plants.filter((p) => p.applications.some((a) => a.toLowerCase() === app));
}

/** The viewer manages users at a plant running the app: its Users page shows. */
export function managesApp(pm: PlantManagement, application: string): boolean {
  return appPlants(pm, application).length > 0;
}

function quiet(params?: Record<string, string>): { headers: any; params: any } {
  return defaultHttpOptionsFromConfig({ ...QUIET_REQUEST, queryParams: params });
}

function loadPlantManagement(ctx: WidgetContext): Observable<PlantManagement> {
  const me = ctx.currentUser;
  if (!me || me.authority !== "CUSTOMER_USER" || !me.customerId || !me.userId) {
    return of(NO_PLANT_MANAGEMENT);
  }
  const http = ctx.http;
  return forkJoin({
    // The groups the viewer is in (ids — anyone may list their own) and those they may read (their definitions).
    mine: http.get<{ id: string }[]>(`/api/entityGroups/USER/${me.userId}`, quiet()).pipe(catchError(() => of([] as { id: string }[]))),
    readable: http.get<{ id: { id: string }; name: string; additionalInfo?: any }[]>("/api/entityGroups/USER", quiet()).pipe(catchError(() => of([]))),
    roles: http
      .get<{ key: string; value: unknown }[]>(`/api/plugins/telemetry/CUSTOMER/${me.customerId}/values/attributes/SERVER_SCOPE`, quiet({ keys: "accessRoles" }))
      .pipe(
        map((attrs) => parseRoles(attrs?.find((a) => a.key === "accessRoles")?.value)),
        catchError(() => of(parseRoles(null)))
      ),
  }).pipe(
    switchMap(({ mine, readable, roles }) => {
      const own = new Set((mine ?? []).map((g) => g.id));
      const role = (level: AccessLevel) => roles.find((r) => r.id === level);
      const manages = (level: AccessLevel) => !!role(level)?.actions.includes("members.edit");
      const groups = (readable ?? [])
        .map((g): AccessGroup | null => {
          const def = parseAccess(g.additionalInfo);
          return def && isOrgGroup(g.additionalInfo) ? { id: g.id.id, name: g.name, ...def, members: [], createdTime: null } : null;
        })
        .filter((g): g is AccessGroup => !!g);
      // A Manager: in a role group of a role that manages members.
      if (!groups.some((g) => own.has(g.id) && manages(g.level))) {
        return of(NO_PLANT_MANAGEMENT);
      }
      // Their plants' role groups.
      const managed = groups.filter((g) => accessScopeType(g.scope) === "site" && g.scope.siteIds.length === 1);
      const siteIds = [...new Set(managed.map((g) => g.scope.siteIds[0]))];
      if (!siteIds.length) {
        return of(NO_PLANT_MANAGEMENT);
      }
      return forkJoin({
        sites: readSites(ctx, siteIds),
        markets: loadNamedAssets(ctx, DEFAULT_LOCATION_SETTINGS.marketAssetType),
        productLines: loadNamedAssets(ctx, DEFAULT_LOCATION_SETTINGS.productLineAssetType),
      }).pipe(
        map(({ sites, markets, productLines }): PlantManagement => {
          const plants = siteIds
            .map((id): ManagedPlant => {
              const scope = managed.find((g) => g.scope.siteIds[0] === id)!.scope;
              const site = sites.get(id);
              // A Site it can't read: named from its group ("Richmond Lab · Viewers").
              const fromGroup = managed.find((g) => g.scope.siteIds[0] === id)!.name.split(" · ")[0];
              return {
                id,
                code: site?.code ?? "",
                label: site?.label || fromGroup,
                marketId: scope.marketId,
                productLineId: scope.productLineId,
                applications: site?.applications ?? [],
              };
            })
            .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
          return { ownerId: me.customerId, roles, plants, groups: managed, markets, productLines };
        })
      );
    })
  );
}

// -- an app's Schedule page: who sees which plants, who edits --------------------------------------------------------------

/** A Schedule page's plants: {@link PlantManagement}'s, and whether the viewer picks the week's users (else reads them). */
export interface ScheduleManagement extends PlantManagement {
  editor: boolean;
}

const NO_SCHEDULE: ScheduleManagement = { ...NO_PLANT_MANAGEMENT, editor: false };
const SCHEDULE_MANAGEMENT = new WeakMap<WidgetContext, Observable<ScheduleManagement>>();

/**
 * The Schedule page's plants, read once a widget (a nested app shares Home's). An editor — a tenant administrator (every Site),
 * or a user in a role group, of a role that manages members, of the region (every Site), a market (its Sites) or a site (that
 * Site): those Sites, with their site role groups (the week's users are picked from them). Anyone else reads: the Sites they
 * can read, no groups (the week's users named from the Site's `alarmOnCallNames`). The Users page's {@link plantManagementOf}
 * is untouched by it.
 */
export function scheduleManagementOf(ctx: WidgetContext): Observable<ScheduleManagement> {
  let sm = SCHEDULE_MANAGEMENT.get(ctx);
  if (!sm) {
    sm = loadScheduleManagement(ctx).pipe(
      catchError(() => of(NO_SCHEDULE)),
      shareReplay(1)
    );
    SCHEDULE_MANAGEMENT.set(ctx, sm);
  }
  return sm.pipe(observeOn(asapScheduler));
}

/** A role group of the customer hierarchy as its `additionalInfo.org` says (`OrgStore`'s): its kind, role and scope. */
interface OrgRoleGroup {
  id: string;
  name: string;
  kind: string;
  level: AccessLevel;
  ownerId: string;
  marketId: string | null;
  siteIds: string[];
  /** A site role group as the access definition says (`access`, `org: true`): the plants' groups. */
  access: AccessGroup | null;
}

function loadScheduleManagement(ctx: WidgetContext): Observable<ScheduleManagement> {
  const me = ctx.currentUser;
  if (!me?.userId) {
    return of(NO_SCHEDULE);
  }
  const admin = me.authority === "TENANT_ADMIN";
  const http = ctx.http;
  return forkJoin({
    // The role groups the viewer may read, across the hierarchy (a Manager's role reaches their customer's sub-customers).
    groups: http
      .post<{ data: any[] }>(
        "/api/entitiesQuery/find",
        {
          entityFilter: { type: "entityGroupName", groupType: "USER", entityGroupNameFilter: "" },
          entityFields: [
            { type: "ENTITY_FIELD", key: "name" },
            { type: "ENTITY_FIELD", key: "additionalInfo" },
          ],
          pageLink: { page: 0, pageSize: 5000 },
        },
        quiet()
      )
      .pipe(
        map((page) => (page?.data ?? []).map(toOrgRoleGroup).filter((g): g is OrgRoleGroup => !!g)),
        catchError(() => of([] as OrgRoleGroup[]))
      ),
    // The groups the viewer is in (a tenant administrator: none).
    mine: admin ? of([] as { id: string }[]) : http.get<{ id: string }[]>(`/api/entityGroups/USER/${me.userId}`, quiet()).pipe(catchError(() => of([] as { id: string }[]))),
    // The Sites the viewer can read (code, label, apps).
    sites: readAllSites(ctx),
  }).pipe(
    switchMap(({ groups, mine, sites }) => {
      // The roles: the access owner's (the region group's owner), else the viewer's customer's, else the three to start.
      const ownerId = groups.find((g) => g.kind === "region")?.ownerId || (me.customerId ?? "");
      const roles$ = ownerId
        ? http.get<{ key: string; value: unknown }[]>(`/api/plugins/telemetry/CUSTOMER/${ownerId}/values/attributes/SERVER_SCOPE`, quiet({ keys: "accessRoles" })).pipe(
            map((attrs) => parseRoles(attrs?.find((a) => a.key === "accessRoles")?.value)),
            catchError(() => of(parseRoles(null)))
          )
        : of(parseRoles(null));
      return roles$.pipe(
        map((roles): ScheduleManagement => {
          const siteGroups = groups.filter((g) => !!g.access && g.kind === "site" && g.siteIds.length === 1);
          const marketOf = new Map(siteGroups.map((g) => [g.siteIds[0], g.marketId]));
          const manages = (level: AccessLevel) => !!roles.find((r) => r.id === level)?.actions.includes("members.edit");
          const own = new Set(mine.map((g) => g.id));
          const editing = groups.filter((g) => own.has(g.id) && manages(g.level));
          const everySite = admin || editing.some((g) => g.kind === "region");
          const marketIds = new Set(editing.filter((g) => g.kind === "market" && g.marketId).map((g) => g.marketId));
          const siteIds = new Set(editing.filter((g) => g.kind === "site").flatMap((g) => g.siteIds));
          const reaches = (id: string) => everySite || siteIds.has(id) || marketIds.has(marketOf.get(id) ?? null);
          const editor = everySite || marketIds.size > 0 || siteIds.size > 0;
          const plants = [...sites.entries()]
            .filter(([id]) => !editor || reaches(id))
            .map(
              ([id, s]): ManagedPlant => ({
                id,
                code: s.code,
                label: s.label,
                marketId: marketOf.get(id) ?? null,
                productLineId: siteGroups.find((g) => g.siteIds[0] === id)?.access?.scope.productLineId ?? null,
                applications: s.applications,
              })
            )
            .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
          const plantIds = new Set(plants.map((p) => p.id));
          return {
            ownerId,
            roles,
            plants,
            groups: editor ? siteGroups.filter((g) => plantIds.has(g.siteIds[0])).map((g) => g.access!) : [],
            markets: [],
            productLines: [],
            editor,
          };
        })
      );
    })
  );
}

function toOrgRoleGroup(row: any): OrgRoleGroup | null {
  const f = row?.latest?.["ENTITY_FIELD"] ?? {};
  let info = f["additionalInfo"]?.value;
  if (typeof info === "string") {
    try {
      info = JSON.parse(info);
    } catch {
      return null;
    }
  }
  const org = info && typeof info === "object" ? (info as Record<string, any>)["org"] : null;
  if (!org || typeof org !== "object" || !org.kind) {
    return null;
  }
  const id = String(row.entityId.id);
  const name = String(f["name"]?.value ?? "");
  const def = parseAccess(info);
  return {
    id,
    name,
    kind: String(org.kind),
    level: String(org.level ?? "viewer"),
    ownerId: String(org.ownerId ?? ""),
    marketId: org.scope?.marketId ?? null,
    siteIds: Array.isArray(org.scope?.siteIds) ? org.scope.siteIds.map(String) : [],
    access: def && isOrgGroup(info) ? { id, name, ...def, members: [], createdTime: null } : null,
  };
}

/** Every Site asset the viewer can read: its code, label and apps (one entity query). */
function readAllSites(ctx: WidgetContext): Observable<Map<string, { code: string; label: string; applications: string[] }>> {
  return ctx.http
    .post<{ data: any[] }>(
      "/api/entitiesQuery/find",
      {
        entityFilter: { type: "assetType", assetTypes: [DEFAULT_LOCATION_SETTINGS.siteAssetType] },
        entityFields: [
          { type: "ENTITY_FIELD", key: "name" },
          { type: "ENTITY_FIELD", key: "label" },
        ],
        latestValues: [{ type: "SERVER_ATTRIBUTE", key: SITE_APPLICATIONS_KEY }],
        pageLink: { page: 0, pageSize: 2000 },
      },
      quiet()
    )
    .pipe(
      map(
        (page) =>
          new Map(
            (page?.data ?? []).map((row) => {
              const f = row.latest?.["ENTITY_FIELD"] ?? {};
              const code = String(f["name"]?.value ?? "");
              return [
                row.entityId.id as string,
                { code, label: String(f["label"]?.value || code), applications: stringList(row.latest?.["SERVER_ATTRIBUTE"]?.[SITE_APPLICATIONS_KEY]?.value) },
              ];
            })
          )
      ),
      catchError(() => of(new Map()))
    );
}

/** A role group of the customer hierarchy ("Richmond Lab · Viewers" in the site's customer). */
function isOrgGroup(info: unknown): boolean {
  const a = info && typeof info === "object" ? (info as Record<string, any>)["access"] : null;
  return !!a && a.org === true;
}

/** The Sites by id: their code, label and apps (one entity query). */
function readSites(ctx: WidgetContext, ids: string[]): Observable<Map<string, { code: string; label: string; applications: string[] }>> {
  return ctx.http
    .post<{ data: any[] }>(
      "/api/entitiesQuery/find",
      {
        entityFilter: { type: "entityList", entityType: "ASSET", entityList: ids },
        entityFields: [
          { type: "ENTITY_FIELD", key: "name" },
          { type: "ENTITY_FIELD", key: "label" },
        ],
        latestValues: [{ type: "SERVER_ATTRIBUTE", key: SITE_APPLICATIONS_KEY }],
        pageLink: byNamePageLink(ids.length),
      },
      quiet()
    )
    .pipe(
      map(
        (page) =>
          new Map(
            (page?.data ?? []).map((row) => {
              const f = row.latest?.["ENTITY_FIELD"] ?? {};
              const code = String(f["name"]?.value ?? "");
              return [
                row.entityId.id as string,
                { code, label: String(f["label"]?.value || code), applications: stringList(row.latest?.["SERVER_ATTRIBUTE"]?.[SITE_APPLICATIONS_KEY]?.value) },
              ];
            })
          )
      ),
      catchError(() => of(new Map()))
    );
}

/** A JSON list of strings (or one already parsed); anything else: none. */
function stringList(value: unknown): string[] {
  let list = value;
  if (typeof value === "string") {
    try {
      list = JSON.parse(value);
    } catch {
      return [];
    }
  }
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : [];
}

// -- the page ----------------------------------------------------------------------------------------

/** The viewer's own home dashboard's id (their record's), "" for none. */
function ownHome(ctx: WidgetContext): Observable<string> {
  return ctx.http.get<{ additionalInfo?: { homeDashboardId?: string | { id?: string } } }>("/api/auth/user", quiet()).pipe(
    map((u) => {
      const home = u?.additionalInfo?.homeDashboardId;
      return String((typeof home === "object" ? home?.id : home) ?? "");
    }),
    catchError(() => of(""))
  );
}

/** A new user's additional info opening on `home` as the access writes it (`homeInfo`): full screen, its toolbar shown; none: {}. */
function homeAdditionalInfo(home: string): Record<string, unknown> {
  return home ? { homeDashboardId: home, homeDashboardHideToolbar: false, defaultDashboardId: home, defaultDashboardFullscreen: true } : {};
}

/** A user of the plants managed, as the page shows them. */
export interface PlantUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  /** "First Last", "" for none. */
  name: string;
  /** The managed role groups they're in (ids). */
  groupIds: string[];
  /** Their plants among those managed (ids, in the plants' order). */
  plantIds: string[];
  /** Their role at those plants (their groups' broadest). */
  level: AccessLevel;
  lastLoginTs: number | null;
  createdTime: number | null;
  activated: boolean;
  enabled: boolean;
}

/** The Users table's columns (an app's Users page). */
export const PLANT_USER_COLUMNS: DataTableColumn[] = [
  { key: "name", phone: "title", header: "Name", emphasis: "strong", nowrap: true },
  { key: "email", phone: "hide", header: "Email", copyable: true },
  { key: "status", phone: "trail", header: "Status", sortValue: (row) => row["status"]?.label ?? "" },
  // Their plants by code, the labels in the bubble ("4B01, 4B02, 4B04 +7" past three — `codedAssets`).
  { key: "plants", phone: "sub", header: "Plants", tooltipKey: "plantsLabel" },
  { key: "level", phone: "sub", header: "Role" },
  { key: "lastLogin", phone: "hide", header: "Last login", emphasis: "muted", nowrap: true, sortValue: (row) => row["lastLoginTs"] ?? 0 },
];

/** A user's account status: not activated first (ThingsBoard keeps a new account's sign-in off until it's activated), then disabled. */
export function plantUserStatus(u: { activated: boolean; enabled: boolean }): { label: string; icon: string; tone: "neutral" | "warning" | "success" } {
  return !u.activated
    ? { label: "Not activated", icon: "schedule", tone: "warning" }
    : !u.enabled
      ? { label: "Disabled", icon: "block", tone: "neutral" }
      : { label: "Activated", icon: "check_circle", tone: "success" };
}

/** Where the store says what it did (a dashboard's toasts). */
export interface PlantUsersNotices {
  success(message: string): void;
  error(message: string): void;
}

/**
 * An app's Users page (a Manager's): the users of the plants they manage that
 * run the app, its filters (search, Roles, Sites), the user's panel and a new
 * user's — `tb-plant-users` (the table), `tb-plant-users-panels` (the
 * dashboard root); the dashboard's sidebar binds the filters. A new user is made
 * in the picked plants' role groups of their role (one request, PE's
 * `entityGroupIds`), activated for Google sign-in or sent the activation;
 * an edit moves them among those groups; "Remove access" takes them out of
 * every one the viewer manages — the account stays, never deleted, and so do
 * their other plants. Their scope attributes are written while all their
 * access is at the plants managed.
 */
export class PlantUsersStore {
  management: PlantManagement = NO_PLANT_MANAGEMENT;
  /** The plants managed that run the app. */
  plants: ManagedPlant[] = [];
  /** The plants as the user form and the Sites filter want them. */
  siteRows: AssetRow[] = [];
  marketRows: AssetRow[] = [];
  productLineRows: AssetRow[] = [];
  /** The roles a Manager gives: those with a role group at the plants. */
  roles: AccessRole[] = [];
  loaded = false;
  users: PlantUser[] = [];
  usersLoading = true;
  /** The users have been read once (the page's first view is in: its filters show, a launch on it comes out from under the logo). */
  usersRead = false;

  // The filters (the sidebar's).
  searchTerms: string[] = [];
  searchText = "";
  roleFilter: string[] = [];
  siteFilter: string[] = [];
  roleOptions: FilterListOption[] = [];
  siteOptions: FilterListOption[] = [];
  /** The users the filters let through, as the table's rows. */
  rows: Record<string, any>[] = [];

  // The panels.
  editingUser: PlantUser | null = null;
  addOpen = false;
  saving = false;
  resetKey = 0;
  addResetKey = 0;
  removeConfirm: PlantUser | null = null;
  activationDialog: ActivationLink | null = null;
  activatingUserId = "";

  readonly sort: SavedTableSort;
  notices: PlantUsersNotices = { success: () => undefined, error: () => undefined };
  private started = false;

  constructor(
    private readonly ctx: WidgetContext,
    private readonly destroyRef: DestroyRef,
    /** The app's Application (its name): its plants alone. */
    private readonly application: string,
    /** Re-render the dashboard. */
    private readonly changed: () => void,
    /** Where its plants and groups come from: the Users page's {@link plantManagementOf} (a Schedule page's {@link scheduleManagementOf}). */
    private readonly source: (ctx: WidgetContext) => Observable<PlantManagement> = plantManagementOf,
    /**
     * A Schedule's: no users read at start — a plant's alone as it's shown ({@link usersAt}: its role groups' members, without each
     * one's own record). The Users page reads every managed group's at once.
     */
    private readonly lazyUsers = false
  ) {
    this.sort = new SavedTableSort("plantUsersSort", () => PLANT_USER_COLUMNS.map((c) => c.key), ctx, destroyRef, changed, { key: "name", direction: "asc" });
  }

  /** Read what the viewer manages and the users, once (the page first shows). */
  start(): void {
    if (this.started) {
      return;
    }
    this.started = true;
    this.sort.load();
    this.source(this.ctx)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((pm) => {
        this.management = pm;
        this.plants = appPlants(pm, this.application);
        const plantIds = new Set(this.plants.map((p) => p.id));
        const marketIds = new Set(this.plants.map((p) => p.marketId).filter(Boolean));
        const lineIds = new Set(this.plants.map((p) => p.productLineId).filter(Boolean));
        const row = (a: { id: string; name: string; label: string }, extra: Partial<AssetRow> = {}): AssetRow => ({ ...a, owner: "", createdTime: null, ...extra });
        this.siteRows = this.plants.map((p) => row({ id: p.id, name: p.code || p.label, label: p.label }, { marketId: p.marketId, productLineId: p.productLineId }));
        this.marketRows = pm.markets.filter((m) => marketIds.has(m.id)).map((m) => row({ id: m.id, name: m.code, label: m.name }));
        this.productLineRows = pm.productLines.filter((l) => lineIds.has(l.id)).map((l) => row({ id: l.id, name: l.code, label: l.name }));
        const levels = new Set(pm.groups.filter((g) => plantIds.has(g.scope.siteIds[0])).map((g) => g.level));
        this.roles = pm.roles.filter((r) => levels.has(r.id));
        this.loaded = true;
        if (this.lazyUsers) {
          this.usersLoading = false;
          this.changed();
        } else {
          this.loadUsers();
        }
      });
  }

  /** The plants whose members {@link usersAt} has read (or is reading), and the memberships gathered, by user. */
  private readonly plantsRead = new Set<string>();
  private readonly members = new Map<string, { u: any; groups: AccessGroup[] }>();

  /**
   * A lazy store's (a Schedule's): the plant's users — its role groups' members, 4 at a time — once, merged into `users`
   * (each plant read again only after a failure).
   */
  usersAt(plantId: string): void {
    if (!this.lazyUsers || !this.loaded || !plantId || this.plantsRead.has(plantId)) {
      return;
    }
    this.plantsRead.add(plantId);
    const groups = this.groups.filter((g) => g.scope.siteIds[0] === plantId);
    if (!groups.length) {
      return;
    }
    from(groups)
      .pipe(
        mergeMap((g) => this.pages<any>(`/api/entityGroup/${g.id}/users`).pipe(map((users) => ({ g, users }))), 4),
        toArray(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (lists) => {
          for (const { g, users } of lists) {
            for (const u of users) {
              const id = u.id?.id as string;
              const seen = this.members.get(id) ?? { u, groups: [] };
              if (!seen.groups.some((x) => x.id === g.id)) {
                seen.groups.push(g);
              }
              this.members.set(id, seen);
            }
          }
          this.users = [...this.members.entries()]
            .map(([id, { u, groups }]) => this.toPlantUser(id, u, groups, u.additionalInfo ?? {}))
            .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));
          this.changed();
        },
        error: (err) => {
          this.plantsRead.delete(plantId);
          this.notices.error(`Couldn't load the users${apiMessage(err)}`);
          this.changed();
        },
      });
  }

  /** A user as the page shows them: from a group listing (`u`), the managed groups they're in and their record's `additionalInfo`. */
  private toPlantUser(id: string, u: any, groups: AccessGroup[], info: any): PlantUser {
    const order = new Map(this.plants.map((p, i) => [p.id, i]));
    const plantIds = [...new Set(groups.map((g) => g.scope.siteIds[0]))].sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0));
    return {
      id,
      email: u.email ?? "",
      firstName: u.firstName ?? "",
      lastName: u.lastName ?? "",
      name: [u.firstName, u.lastName].filter(Boolean).join(" "),
      groupIds: groups.map((g) => g.id),
      plantIds,
      level:
        broadestLevel(
          groups.map((g) => g.level),
          this.management.roles
        ) ?? groups[0].level,
      lastLoginTs: Number(info.lastLoginTs) || null,
      createdTime: Number(u.createdTime) || null,
      activated: info.userActivated !== false,
      enabled: info.userCredentialsEnabled !== false,
    };
  }

  /** The managed role groups at the app's plants. */
  private get groups(): AccessGroup[] {
    const plantIds = new Set(this.plants.map((p) => p.id));
    return this.management.groups.filter((g) => plantIds.has(g.scope.siteIds[0]));
  }

  /** The plant's role group of a role (none: undefined). */
  private groupAt(plantId: string, level: AccessLevel): AccessGroup | undefined {
    return this.groups.find((g) => g.scope.siteIds[0] === plantId && g.level === level);
  }

  roleOf(level: AccessLevel): AccessRole | undefined {
    return this.management.roles.find((r) => r.id === level);
  }

  /** Every managed group's users, gathered by user. */
  loadUsers(): void {
    const groups = this.groups;
    this.usersLoading = true;
    this.changed();
    if (!groups.length) {
      this.users = [];
      this.usersLoading = false;
      this.usersRead = true;
      this.applyFilters();
      return;
    }
    from(groups)
      .pipe(
        mergeMap((g) => this.pages<any>(`/api/entityGroup/${g.id}/users`).pipe(map((users) => ({ g, users }))), 4),
        toArray(),
        // Each user's own record: a listing can carry older last logins and activation (an account activated still listed not).
        switchMap((lists) => {
          const ids = [...new Set(lists.flatMap(({ users }) => users.map((u: any) => u.id?.id as string)))];
          return from(ids).pipe(
            mergeMap(
              (id) =>
                this.ctx.http.get<{ additionalInfo?: any }>(`/api/user/${id}`, quiet()).pipe(
                  map((u) => [id, u?.additionalInfo ?? {}] as [string, any]),
                  catchError(() => of(null))
                ),
              8
            ),
            toArray(),
            map((own) => ({ lists, own: new Map(own.filter((o): o is [string, any] => !!o)) }))
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: ({ lists, own }) => {
          const byId = new Map<string, { u: any; groups: AccessGroup[] }>();
          for (const { g, users } of lists) {
            for (const u of users) {
              const id = u.id?.id as string;
              const seen = byId.get(id) ?? { u, groups: [] };
              seen.groups.push(g);
              byId.set(id, seen);
            }
          }
          this.users = [...byId.entries()]
            .map(([id, { u, groups }]) => this.toPlantUser(id, u, groups, own.get(id) ?? u.additionalInfo ?? {}))
            .sort((a, b) => (a.name || a.email).localeCompare(b.name || b.email));
          if (this.editingUser) {
            this.editingUser = this.users.find((u) => u.id === this.editingUser!.id) ?? null;
            this.resetKey++;
          }
          this.usersLoading = false;
          this.usersRead = true;
          this.applyFilters();
        },
        error: (err) => {
          this.usersLoading = false;
          this.usersRead = true;
          this.notices.error(`Couldn't load the users${apiMessage(err)}`);
          this.applyFilters();
        },
      });
  }

  // -- the filters ---------------------------------------------------------------------------------

  setSearch(terms: string[]): void {
    this.searchTerms = terms;
    this.applyFilters();
  }

  setRoleFilter(ids: string[]): void {
    this.roleFilter = ids;
    this.applyFilters();
  }

  setSiteFilter(ids: string[]): void {
    this.siteFilter = ids;
    this.applyFilters();
  }

  get hasFilters(): boolean {
    return !!this.searchTerms.length || !!this.roleFilter.length || !!this.siteFilter.length;
  }

  clearFilters(): void {
    this.searchTerms = [];
    this.searchText = "";
    this.roleFilter = [];
    this.siteFilter = [];
    this.applyFilters();
  }

  private byRole(u: PlantUser): boolean {
    return !this.roleFilter.length || this.roleFilter.includes(u.level);
  }

  private bySite(u: PlantUser): boolean {
    return !this.siteFilter.length || u.plantIds.some((id) => this.siteFilter.includes(id));
  }

  /** The filters' options (each counted under the others) and the table's rows. */
  applyFilters(): void {
    const forRoles = this.users.filter((u) => this.bySite(u));
    this.roleOptions = this.roles.map((r) => ({ id: r.id, label: rolePlural(r), count: forRoles.filter((u) => u.level === r.id).length }));
    const forSites = this.users.filter((u) => this.byRole(u));
    const markets = this.marketRows.map((m) => ({ id: m.id, name: m.name }));
    // A user at several plants counts once a branch (a market, the root).
    this.siteOptions = countSiteTreeOnce(
      siteFilterTree(this.siteRows, markets, () => 0),
      forSites.map((u) => u.plantIds)
    );
    const listed = siteTreeIds(this.siteOptions);
    if (this.siteFilter.some((id) => !listed.has(id))) {
      this.siteFilter = this.siteFilter.filter((id) => listed.has(id));
    }
    this.rows = this.users
      .filter((u) => this.byRole(u) && this.bySite(u))
      .map((u) => {
        const role = this.roleOf(u.level);
        const plants = codedAssets(this.siteRows, u.plantIds);
        return {
          id: u.id,
          user: u,
          name: u.name || "—",
          email: u.email,
          status: plantUserStatus(u),
          plants: plants.text,
          plantsLabel: plants.label,
          level: role?.label ?? u.level,
          levelIcon: role?.icon ?? "person",
          lastLogin: u.lastLoginTs ? formatDateTime(u.lastLoginTs) : "Never",
          lastLoginTs: u.lastLoginTs,
        };
      });
    this.changed();
  }

  // -- the panels ------------------------------------------------------------------------------------

  get userPanelOpen(): boolean {
    return !!this.editingUser;
  }

  openUser(u: PlantUser): void {
    this.addOpen = false;
    this.editingUser = u;
    this.resetKey++;
    this.changed();
  }

  openAdd(): void {
    this.editingUser = null;
    this.addOpen = true;
    this.addResetKey++;
    this.changed();
  }

  closePanels(): void {
    if (!this.editingUser && !this.addOpen) {
      return;
    }
    this.editingUser = null;
    this.addOpen = false;
    this.changed();
  }

  /** The user's form value (edit): their plants managed and their role there. */
  formValue(u: PlantUser): AccessUserFormValue {
    return {
      email: u.email,
      firstName: u.firstName,
      lastName: u.lastName,
      groupIds: [],
      sendActivationMail: false,
      plantIds: [...u.plantIds],
      level: u.level,
    };
  }

  /** The role groups the plants and role picked become (a plant without one of the role: none). */
  private groupsFor(plantIds: string[], level: AccessLevel): { groups: AccessGroup[]; missing: string[] } {
    const groups: AccessGroup[] = [];
    const missing: string[] = [];
    for (const id of plantIds) {
      const g = this.groupAt(id, level);
      if (g) {
        groups.push(g);
      } else {
        missing.push(this.plants.find((p) => p.id === id)?.label ?? id);
      }
    }
    return { groups, missing };
  }

  /**
   * A new user of the viewer's customer, in the picked plants' role groups of
   * their role (made in all at once); their scope and role saved; then —
   * Google — activated at once, else the activation email (or its link).
   */
  addUser(v: AccessUserFormValue): void {
    if (this.saving) {
      return;
    }
    const { groups, missing } = this.groupsFor(v.plantIds, v.level);
    if (missing.length || !groups.length) {
      this.notices.error(missing.length ? `Couldn't create the user: no ${this.roleOf(v.level)?.label ?? v.level} group at ${missing.join(", ")}.` : "Pick the plants the user has access to.");
      return;
    }
    const me = this.ctx.currentUser;
    this.saving = true;
    this.changed();
    const body = {
      email: v.email,
      firstName: v.firstName || undefined,
      lastName: v.lastName || undefined,
      authority: "CUSTOMER_USER",
      tenantId: { entityType: "TENANT", id: me?.tenantId },
      customerId: { entityType: "CUSTOMER", id: this.management.ownerId },
    };
    const params = {
      sendActivationMail: v.signIn !== "google" && v.sendActivationMail ? "true" : "false",
      entityGroupIds: groups.map((g) => g.id).join(","),
    };
    // They land where the Manager does (Home, as the access writes every user's): their home, full screen, its toolbar shown.
    ownHome(this.ctx)
      .pipe(
        switchMap((home) =>
          this.ctx.http.post<{ id: { id: string }; email: string }>("/api/user", { ...body, additionalInfo: homeAdditionalInfo(home) }, quiet(params))
        ),
        switchMap((user) => this.saveScope(user.id.id, v.plantIds, v.level).pipe(map(() => user))),
        switchMap((user) => {
          if (v.signIn === "google") {
            return activateAccount(this.ctx.http, user.id.id).pipe(
              map(() => ({ dialog: null as ActivationLink | null, activateError: null as unknown })),
              catchError((err) => of({ dialog: null, activateError: err ?? new Error("") }))
            );
          }
          return v.sendActivationMail
            ? of({ dialog: null, activateError: null })
            : readActivationLink(this.ctx.http, user.id.id).pipe(
                map((dialog) => ({ dialog: dialog as ActivationLink | null, activateError: null as unknown })),
                catchError(() => of({ dialog: null, activateError: null }))
              );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: ({ dialog, activateError }) => {
          this.saving = false;
          if (activateError) {
            const why = apiMessage(activateError);
            this.notices.error(`User created, but couldn't be activated${why}${/[.!?]$/.test(why) ? "" : "."} Use Activate on their panel.`);
          } else {
            this.notices.success("User created");
          }
          this.addOpen = false;
          this.activationDialog = dialog;
          this.loadUsers();
        },
        error: (err) => this.failed(err, "Couldn't create the user"),
      });
  }

  /**
   * An edit applied: the name and email (read just before), their groups at
   * the plants managed — joined first, then left, so they're never in none
   * on the way — and their scope.
   */
  submitUser(u: PlantUser, v: AccessUserFormValue): void {
    if (this.saving) {
      return;
    }
    const steps: Observable<unknown>[] = [];
    if (v.email !== u.email || v.firstName !== u.firstName || v.lastName !== u.lastName) {
      steps.push(
        this.ctx.http
          .get<any>(`/api/user/${u.id}`, quiet())
          .pipe(
            switchMap((full) => this.ctx.http.post("/api/user", { ...full, email: v.email, firstName: v.firstName || null, lastName: v.lastName || null }, quietWriteOptions()))
          )
      );
    }
    let add: string[] = [];
    let remove: string[] = [];
    if (v.accessChanged) {
      const { groups, missing } = this.groupsFor(v.plantIds, v.level);
      if (missing.length) {
        this.notices.error(`Couldn't apply the changes: no ${this.roleOf(v.level)?.label ?? v.level} group at ${missing.join(", ")}.`);
        return;
      }
      const want = groups.map((g) => g.id);
      add = want.filter((id) => !u.groupIds.includes(id));
      remove = u.groupIds.filter((id) => !want.includes(id));
    }
    const moves = [
      ...add.map((gid) => this.ctx.http.post(`/api/entityGroup/${gid}/addEntities`, [u.id], quiet())),
      ...remove.map((gid) => this.ctx.http.post(`/api/entityGroup/${gid}/deleteEntities`, [u.id], quiet())),
    ];
    if (!steps.length && !moves.length) {
      this.resetKey++;
      this.changed();
      return;
    }
    this.saving = true;
    this.changed();
    const details: Observable<unknown> = steps.length ? forkJoin(steps) : of([]);
    details
      .pipe(
        // One at a time, the joins first.
        switchMap(() => (moves.length ? from(moves).pipe(concatMap((m) => m), toArray()) : of([]))),
        switchMap(() => (v.accessChanged ? this.saveScope(u.id, v.plantIds, v.level) : of(null))),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.saving = false;
          this.notices.success("Changes applied");
          this.loadUsers();
        },
        error: (err) => this.failed(err, "Couldn't apply the changes"),
      });
  }

  askRemove(u: PlantUser): void {
    this.removeConfirm = u;
    this.changed();
  }

  get removeMessage(): string {
    const u = this.removeConfirm;
    if (!u) {
      return "";
    }
    const plants = this.plants.filter((p) => u.plantIds.includes(p.id)).map((p) => p.label);
    return `${u.name || u.email} loses access to ${plants.join(", ") || "these plants"}. Their account and any access at other plants stay.`;
  }

  /** "Remove access": the user out of every role group managed they're in; their scope cleared when it was all there. */
  confirmRemove(): void {
    const u = this.removeConfirm;
    this.removeConfirm = null;
    if (!u || this.saving) {
      this.changed();
      return;
    }
    this.saving = true;
    this.changed();
    // Their scope first: once out of the groups, the viewer can no longer reach their attributes.
    this.saveScope(u.id, [], u.level)
      .pipe(
        switchMap(() => from(u.groupIds)),
        concatMap((gid) => this.ctx.http.post(`/api/entityGroup/${gid}/deleteEntities`, [u.id], quiet())),
        toArray(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.saving = false;
          this.editingUser = null;
          this.notices.success("Access removed");
          this.loadUsers();
        },
        error: (err) => this.failed(err, "Couldn't remove the access"),
      });
  }

  // -- the account -----------------------------------------------------------------------------------

  /** Never activated: turned on now for Google sign-in. */
  activateUser(u: PlantUser): void {
    this.activatingUserId = u.id;
    this.changed();
    activateAccount(this.ctx.http, u.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.activatingUserId = "";
          this.notices.success("Account activated");
          this.loadUsers();
        },
        error: (err) => {
          this.activatingUserId = "";
          this.notices.error(`Couldn't activate the account${apiMessage(err)}`);
          this.changed();
        },
      });
  }

  resendActivation(u: PlantUser): void {
    this.saving = true;
    this.changed();
    resendActivationMail(this.ctx.http, u.email)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving = false;
          this.notices.success("Activation email sent");
          this.changed();
        },
        error: (err) => this.failed(err, "Couldn't send the activation email"),
      });
  }

  showActivationLink(u: PlantUser): void {
    this.saving = true;
    this.changed();
    readActivationLink(this.ctx.http, u.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (dialog) => {
          this.saving = false;
          this.activationDialog = dialog;
          this.changed();
        },
        error: (err) => this.failed(err, "Couldn't read the activation link"),
      });
  }

  // -- helpers ---------------------------------------------------------------------------------------

  /**
   * The user's scope attributes and role (`AccessStore.saveUserScope`'s
   * keys): a plant scope of the plants picked — written only while all their
   * access is at the app's plants managed (their attributes name no other
   * plant); none left, removed. Else left as they are: the page doesn't touch
   * the rest. Never fails: a write refused is left as it is (the console says so).
   */
  private saveScope(userId: string, plantIds: string[], level: AccessLevel): Observable<unknown> {
    const managed = new Set(this.plants.map((p) => p.id));
    return this.ctx.http
      .get<{ key: string; value: unknown }[]>(`/api/plugins/telemetry/USER/${userId}/values/attributes/SERVER_SCOPE`, quiet({ keys: USER_SCOPE_KEYS.join(",") }))
      .pipe(
        switchMap((attrs) => {
          const stored = scopeFromAttributes(Object.fromEntries((attrs ?? []).map((a) => [a.key, a.value])));
          // Somewhere else too (a broader scope, or a plant not managed here): left as it is.
          const elsewhere = !!stored && (accessScopeType(stored) !== "site" || stored.siteIds.some((id) => !managed.has(id)));
          if (elsewhere) {
            return of(null);
          }
          if (!plantIds.length) {
            return this.ctx.attributeService.deleteEntityAttributes(
              { entityType: EntityType.USER, id: userId },
              AttributeScope.SERVER_SCOPE,
              USER_SCOPE_KEYS.map((key) => ({ key, value: null })),
              QUIET_REQUEST
            );
          }
          const scope = completeScope(plantsScope(plantIds, this.siteRows), this.siteRows, this.productLineRows);
          const attributes = { ...scopeAttributes(scope, this.nameOf()), level };
          return this.ctx.attributeService.saveEntityAttributes(
            { entityType: EntityType.USER, id: userId },
            AttributeScope.SERVER_SCOPE,
            Object.entries(attributes).map(([key, value]) => ({ key, value })),
            QUIET_REQUEST
          );
        }),
        catchError((err) => {
          console.warn(`[access] a user's scope attributes not saved${apiMessage(err)}`);
          return of(null);
        })
      );
  }

  /** The plants', markets' and product lines' names by id ("" for one the viewer may not read). */
  private nameOf(): (id: string | null) => string {
    const names = new Map<string, string>();
    [...this.siteRows, ...this.marketRows, ...this.productLineRows].forEach((a) => names.set(a.id, a.label || a.name));
    return (id) => (id ? (names.get(id) ?? "") : "");
  }

  private failed(err: unknown, title: string): void {
    this.saving = false;
    this.notices.error(`${title}${apiMessage(err)}`);
    this.changed();
  }

  /** Every page of a paged list. */
  private pages<T>(url: string): Observable<T[]> {
    const page = (n: number): Observable<T[]> =>
      this.ctx.http
        .get<{ data: T[]; hasNext: boolean }>(url, quiet({ pageSize: "500", page: String(n) }))
        .pipe(switchMap((p) => (p?.hasNext ? page(n + 1).pipe(map((rest) => [...(p.data ?? []), ...rest])) : of(p?.data ?? []))));
    return page(0);
  }
}
