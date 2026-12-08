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
import { Observable, forkJoin, from, of, throwError, timer } from "rxjs";
import { catchError, concatMap, finalize, map, mergeMap, shareReplay, switchMap, tap, toArray } from "rxjs/operators";
import { defaultHttpOptionsFromConfig } from "@core/public-api";
import {
  AliasFilterType,
  AttributeScope,
  EntityDataQuery,
  EntityFilter,
  EntityKeyType,
  EntitySearchDirection,
  EntityType,
} from "@shared/public-api";
import { WidgetContext } from "@home/models/widget-component.models";
import { QUIET_REQUEST, apiMessage, quietWriteOptions } from "../value-utils";
import { ActivationLink, activateAccount, readActivationLink } from "./account-activation";
import { OrgGroup, OrgStore, OrgTarget } from "./org-store";
import { siteLocationLabel } from "../organization/site-locations";
import { OWNER_ENTITY_FIELDS, ownerCustomer, ownerIsTenant } from "../entity-owner";
import { DEVICE_PLACE_KEYS, DevicePlace, SITE_DEVICE_RELATION, devicePlaceOf, isTestName, loadMobileProfiles, placeDevice, relinkGateway } from "../organization/device-places";
import { SegmentOption } from "../segmented-control/segmented-control.component";
import { TbSelectOption } from "../select/select.component";
import type { OrganizationStore } from "../organization/organization-store";
import type { ApplicationStore } from "../applications/application-store";
import { AssetKind, AssetRow, countSiteTreeOnce, orgFilterOptions, siteFilterTree } from "../organization/organization.models";
import type { FilterListOption } from "../filter-list/filter-list.component";
import { SavedColumnChoice, SavedTableSort } from "../dashboard/table-columns";
import type { DataTableSort } from "../data-table/data-table.component";
import { PanelStop, PanelTrail } from "../panel-trail/panel-trail";
import {
  ACCESS_CUSTOMER_COLUMNS,
  ACCESS_ACTION_ROWS,
  ACCESS_ROLE_COLUMNS,
  ACCESS_ROLE_FACETS,
  ACCESS_SCOPE_TYPES,
  TENANT_ROLE_GROUP_NAMES,
  TENANT_SCOPE_TYPE,
  tenantRoleIcon,
  ACCESS_USER_COLUMNS,
  ACCESS_USER_FACETS,
  AccessFacet,
  AccessFilter,
  AccessHealthCheck,
  AccessHealthItem,
  AccessLevel,
  AccessPage,
  AccessRole,
  AccessRoleDraft,
  BUILT_IN_ROLES,
  parseRoles,
  plantsScope,
  AccessScope,
  AccessSettings,
  AccessUser,
  EVERYTHING,
  ALL_FACET_VALUES,
  NO_ACCESS_FILTER,
  NO_SCOPE,
  accessScopeType,
  accessUserName,
  completeScope,
  levelFromAttribute,
  scopeAttributes,
  scopeFromAttributes,
  scopeSites,
  OLD_HOME_KEYS,
} from "./access.models";

/** Where the store reports what it did (a dashboard's toasts). */
export interface AccessNotices {
  success(message: string): void;
  error(message: string): void;
}

interface TbId {
  id: string;
  entityType?: string;
}

/** How long the "Organization Lifecycle" rule chain gets to act on an Organization edit before the customers are read again. */
const RULE_CHAIN_SETTLE_MS = 3000;

// The panels' tabs: icons, their names in the tooltips (as every tab group).
const USER_TABS: SegmentOption[] = [{ id: "details", label: "Details", icon: "person", tooltip: "Details" }];
const ADD_USER_TABS: SegmentOption[] = [{ id: "details", label: "User", icon: "person_add", tooltip: "User" }];
const ROLE_TABS: SegmentOption[] = [{ id: "role", label: "Role", icon: "badge", tooltip: "Role" }];
/** An existing role's: its role groups and their members too, a compact list each. */
const ROLE_TABS_WITH_LISTS: SegmentOption[] = [
  ...ROLE_TABS,
  { id: "groups", label: "Groups", icon: "groups", tooltip: "Groups" },
  { id: "users", label: "Users", icon: "person", tooltip: "Users" },
];
/** The access owner's server attribute holding the roles (Access › Roles). */
const ROLES_KEY = "accessRoles";

/**
 * A dashboard's access: the access owner's users and the customer hierarchy
 * they live in, their editing (the user and add-user panels, the roles, the
 * confirmations) and Access › Health. A dashboard makes one (with its
 * Organization and Applications) and shows it with `tb-access-settings` (the
 * Settings page's Users / Groups / Roles / Health) and `tb-access-panels` (the
 * panels and dialogs, in the dashboard root).
 *
 * Who sees what comes from the customer hierarchy ({@link OrgStore}): WCAN, a
 * customer a market, a customer a site. A user belongs to one customer and
 * sits in its role group of their role ("Richmond Lab · Viewers"), which holds
 * the generic `Scope · <Role>` role (or `Scope · Grant base` and grants of its
 * own on its sites' "All" groups) — nothing to sync. Every user lands on the
 * default home (Home, {@link applyHomes}). The roles (Access › Roles) are the
 * access owner's `accessRoles`.
 */
export class AccessStore {
  /** The access owner (the customer), once resolved. */
  ownerId = "";
  ownerTitle = "";
  ownerError = "";

  /** The access owner's users (its sub-customers' too), then — a tenant administrator viewing — the tenant-level ones (the Tenant scope). */
  users: AccessUser[] = [];
  /**
   * The tenant's user groups ("All" left out; the default ones first, administrators first): the two default ones a Tenant scope
   * user's role (`TENANT_ROLE_GROUP_NAMES`), the others their access groups. A tenant administrator's view only.
   */
  tenantGroups: { id: string; name: string; role: boolean }[] = [];
  private tenantRoleCache?: { groups: { id: string; name: string }[]; roles: TbSelectOption[]; others: { id: string; label: string }[] };
  /** The users are being read (the Groups list waits for them too: its customers' members). */
  groupsLoading = false;
  /** The users are loading — the first time, until each one's last login is in too (no "Never" that turns into a date). */
  usersLoading = false;
  /**
   * Each user's last login, activation and sign-in as their own record has them (read after the list — the listing's
   * can be stale: an account activated still listed "not activated"): kept, so a later read of the list shows them at once.
   */
  private readonly ownRecords = new Map<string, OwnRecord>();
  private lastLoginsRead = false;
  /** The roles (Access › Roles): the access owner's `accessRoles` — the three to start until any is saved. */
  roles: AccessRole[] = BUILT_IN_ROLES;
  rolesLoading = false;

  // -- the role panel
  rolePanelOpen = false;
  /** The tab the role panel opens on (a row: Role; back along the panels' trail: the one it was left on). */
  rolePanelTab = "role";
  /** The role being edited (null: a new one). */
  editingRole: AccessRole | null = null;
  roleResetKey = 0;
  deleteRoleConfirm: AccessRole | null = null;
  /** The role panel's tabs: the role — an existing one's groups and users too. */
  get roleTabs(): SegmentOption[] {
    return this.editingRole ? ROLE_TABS_WITH_LISTS : ROLE_TABS;
  }

  // -- the user panels
  userPanelOpen = false;
  editingUser: AccessUser | null = null;
  userResetKey = 0;
  addUserOpen = false;
  addUserResetKey = 0;
  deleteUserConfirm: AccessUser | null = null;
  /** The activation link to pass on (a new user without an email, or "Show activation link"). */
  activationDialog: { link: string; ttl: string } | null = null;
  /** The Groups list's filters (`tb-access-filters` in the Settings sidebar): its search. */
  groupFilter: AccessFilter = NO_ACCESS_FILTER;
  /** The Users list's filters: its search and facets. */
  userFilter: AccessFilter = NO_ACCESS_FILTER;
  /** The Roles page's (its search). */
  roleFilter: AccessFilter = NO_ACCESS_FILTER;
  /** The Groups, Users and Roles tables' "Customize columns": each table's pick, kept in the user's settings. */
  readonly groupColumns: SavedColumnChoice;
  readonly userColumns: SavedColumnChoice;
  readonly roleColumns: SavedColumnChoice;
  /** "Customize columns" (at the foot of `tb-access-filters`): the picker open beside the filters — the dashboard widens its sidebar for it (`settingsSidebarWidth`). */
  columnPickerOpen = false;
  /**
   * The side panels' trail (`tb-panel-trail`, in `tb-access-panels`): these
   * panels, the Organization's and the applications' lead to each other — a
   * plant's users, a role's groups, a check's items — so they share one, each
   * open panel a stop on it.
   */
  readonly trail = new PanelTrail();
  /** The customer hierarchy (org-store.ts): the customers, their role groups and members — the Groups list, and where a user is placed. */
  readonly hierarchy: OrgStore;
  /** The Access table whose help is open (its "?" beside the title — Groups, Users, Roles), null: none — `tb-organization-help`, in `tb-access-panels`. */
  help: "accessGroup" | "user" | "role" | null = null;
  /** The tables' sorts (a header click), kept in the user's settings — read as their page first shows. */
  readonly groupSort: SavedTableSort;
  readonly userSort: SavedTableSort;
  readonly roleSort: SavedTableSort;

  saving = false;

  /**
   * The viewer's own permissions (ThingsBoard PE's allowed permissions: generic
   * by resource, and by entity group), read once as Access opens — what "Log in
   * as user" needs (`IMPERSONATE` on users); null until in, or unreadable.
   */
  private viewerPermissions: { generic: Record<string, string[]>; groups: Record<string, { operations?: string[] }> } | null = null;
  private viewerPermissionsAsked = false;
  /** The default home dashboard (see {@link defaultHome}), looked up once. */
  private homeLoad?: Observable<string>;
  /** The users have loaded once (the Settings page's Access was shown). */
  loaded = false;
  /** The roles' select options (the forms' "Role"), rebuilt when the roles change. */
  private roleOptionsCache?: { roles: AccessRole[]; options: TbSelectOption[] };

  constructor(
    private ctx: WidgetContext,
    private destroyRef: DestroyRef,
    readonly settings: AccessSettings,
    private notices: AccessNotices,
    /** Re-render the dashboard (its change detection) after an async change. */
    private changed: () => void,
    /** The scopes' hierarchy and the apps — the same stores the Settings page edits. */
    readonly org: OrganizationStore,
    readonly apps: ApplicationStore
  ) {
    this.groupColumns = new SavedColumnChoice(ACCESS_CUSTOMER_COLUMNS, "accessCustomerColumns", ctx, destroyRef, changed);
    this.userColumns = new SavedColumnChoice(ACCESS_USER_COLUMNS, "accessUserColumns", ctx, destroyRef, changed);
    this.roleColumns = new SavedColumnChoice(ACCESS_ROLE_COLUMNS, "accessRoleColumns", ctx, destroyRef, changed);
    this.groupSort = new SavedTableSort("accessCustomerSort", () => ACCESS_CUSTOMER_COLUMNS.map((c) => c.key), ctx, destroyRef, changed);
    this.userSort = new SavedTableSort("accessUserSort", () => ACCESS_USER_COLUMNS.map((c) => c.key), ctx, destroyRef, changed);
    this.roleSort = new SavedTableSort("accessRoleSort", () => ACCESS_ROLE_COLUMNS.map((c) => c.key), ctx, destroyRef, changed);
    this.hierarchy = new OrgStore(ctx, destroyRef, changed, org);
    // One trail for the panels that lead to each other.
    this.trail.join(this, () => this.closePanels());
    org.trail = this.trail;
    apps.trail = this.trail;
    // An Organization item's panel lists its users (and their roles).
    org.access = this;
    // A new or changed market or site: the Organization Lifecycle chain makes or moves its customer — read again once it has.
    org.follow({
      saved: (e) => this.afterItemChange(e.kind, !e.before, e.kind === "site" && !e.before ? e.asset : null),
      deleted: (e) => this.afterItemChange(e.kind, false),
    });
  }

  // -- loading ---------------------------------------------------------------------------------------

  /** The owner, then its users and the customer hierarchy (and, once, the viewer's own permissions). */
  load(): void {
    this.loadViewerPermissions();
    if (this.ownerId) {
      this.loadGroups();
      this.loadHierarchy();
      return;
    }
    this.groupsLoading = this.usersLoading = true;
    this.resolveOwner()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (owner) => {
          this.ownerId = owner.id;
          this.ownerTitle = owner.title;
          this.loadGroups();
          this.loadHierarchy();
        },
        error: () => {
          this.groupsLoading = this.usersLoading = false;
          this.ownerError = `No customer named "${this.settings.ownerTitle}" — the access owner.`;
          this.changed();
        },
      });
  }

  /** The customer hierarchy (a tenant administrator's: they read every customer), then the entities misplaced in it. */
  loadHierarchy(newSite: AssetRow | null = null): void {
    if (this.ctx.currentUser?.authority !== "TENANT_ADMIN" || !this.ownerId) {
      return;
    }
    this.hierarchy
      .load(this.ownerId)
      .pipe(
        // A new site: its customer's role groups, one a role (an app's Users page offers only those that exist).
        switchMap(() =>
          newSite ? this.hierarchy.ensureSiteGroups(this.roles.map((r) => r.id), [newSite]).pipe(catchError(() => of(0))) : of(0)
        ),
        switchMap(() => this.hierarchy.loadMisplaced()),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => this.changed());
  }

  /** A customer user's own customer; for a tenant administrator, the customer the settings name. */
  private resolveOwner(): Observable<{ id: string; title: string }> {
    const me = this.ctx.currentUser;
    if (me?.authority === "CUSTOMER_USER" && me.customerId) {
      return of({ id: me.customerId, title: this.settings.ownerTitle });
    }
    return this.get<{ id: TbId; title: string }>("/api/tenant/customers", { customerTitle: this.settings.ownerTitle }).pipe(
      map((c) => {
        if (!c?.id?.id) {
          throw new Error("no owner");
        }
        return { id: c.id.id, title: c.title };
      })
    );
  }

  /**
   * The owner's users (its sub-customers' too: the customer hierarchy's), their
   * scope attributes and — a tenant administrator viewing — the tenant-level
   * users and the tenant's user groups, side by side: the user list
   * (`userInfos`) carries each user's account and group memberships.
   */
  loadGroups(): void {
    this.groupsLoading = this.usersLoading = true;
    this.loadRoles();
    // The Tenant scope (a tenant administrator's view): the tenant-level users and the tenant's user groups, their roles.
    const tenantId = this.ctx.currentUser?.tenantId ?? "";
    const withTenant = this.manageTenant && !!tenantId;
    forkJoin({
      // (Its sub-customers' users too: those living in the customer hierarchy.)
      users: this.pages<any>(`/api/customer/${this.ownerId}/userInfos`, { includeCustomers: "true", sortProperty: "email", sortOrder: "ASC" }),
      scopes: this.userScopes(),
      tenantUsers: withTenant
        ? this.pages<any>("/api/userInfos/all", { includeCustomers: "false", sortProperty: "email", sortOrder: "ASC" }).pipe(catchError(() => of([] as any[])))
        : of([] as any[]),
      tenantGroups: withTenant
        ? this.get<{ id: TbId; name: string }[]>(`/api/entityGroups/TENANT/${tenantId}/USER`).pipe(catchError(() => of([] as { id: TbId; name: string }[])))
        : of([] as { id: TbId; name: string }[]),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ users, scopes, tenantUsers, tenantGroups }) => {
          const roleRank = (name: string) => {
            const i = TENANT_ROLE_GROUP_NAMES.indexOf(name);
            return i < 0 ? TENANT_ROLE_GROUP_NAMES.length : i;
          };
          this.tenantGroups = (tenantGroups ?? [])
            .filter((g) => g.name !== "All")
            .map((g) => ({ id: g.id.id, name: g.name, role: TENANT_ROLE_GROUP_NAMES.includes(g.name) }))
            .sort((a, b) => roleRank(a.name) - roleRank(b.name) || a.name.localeCompare(b.name));
          this.loaded = true;
          this.users = [...users.map((u) => this.toUser(u, scopes)), ...(tenantUsers ?? []).map((u) => this.toTenantUser(u))]
            // What's already read from the users' own records (the list's can be older).
            .map((u) => {
              const own = this.ownRecords.get(u.id);
              return own ? { ...u, ...own } : u;
            })
            .sort((a, b) => accessUserName(a).localeCompare(accessUserName(b)));
          // The users' own last logins: the first time, the Users page stays behind its loader until they're in; after, they follow.
          this.groupsLoading = false;
          this.usersLoading = !this.lastLoginsRead;
          this.refreshOwnRecords(
            this.users.map((u) => u.id),
            () => {
              this.lastLoginsRead = true;
              this.usersLoading = false;
            }
          );
          if (this.editingUser) {
            this.editingUser = this.users.find((u) => u.id === this.editingUser!.id) ?? null;
            this.userResetKey++;
          }
          this.changed();
        },
        error: () => {
          this.groupsLoading = this.usersLoading = false;
          this.changed();
        },
      });
  }

  /** The roles: the access owner's `accessRoles` (none stored: the three to start). */
  private loadRoles(): void {
    this.rolesLoading = true;
    this.get<{ key: string; value: unknown }[]>(`/api/plugins/telemetry/CUSTOMER/${this.ownerId}/values/attributes/SERVER_SCOPE`, { keys: ROLES_KEY })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (attrs) => {
          this.roles = parseRoles((attrs ?? []).find((a) => a.key === ROLES_KEY)?.value);
          this.rolesLoading = false;
          this.changed();
        },
        error: () => {
          this.rolesLoading = false;
          this.changed();
        },
      });
  }

  /** The users afresh (an account changed), and the role groups' members with them. */
  loadUsers(): void {
    this.loadGroups();
    this.loadHierarchy();
  }

  /** Every user's scope and level, from their server attributes (one entity query); none set: null. */
  private userScopes(): Observable<Map<string, { scope: AccessScope | null; level: AccessLevel | null }>> {
    const keys = ["scopeType", "productLineId", "marketId", "plantIds", "level"];
    const query: EntityDataQuery = {
      entityFilter: { type: AliasFilterType.entityType, entityType: EntityType.USER } as EntityFilter,
      entityFields: [{ type: EntityKeyType.ENTITY_FIELD, key: "name" }],
      latestValues: keys.map((key) => ({ type: EntityKeyType.SERVER_ATTRIBUTE, key })),
      keyFilters: [],
      pageLink: { page: 0, pageSize: 2000 },
    };
    return this.ctx.entityService.findEntityDataByQuery(query, QUIET_REQUEST).pipe(
      map(
        (page) =>
          new Map(
            page.data.map((d: any): [string, { scope: AccessScope | null; level: AccessLevel | null }] => {
              const a = d.latest?.[EntityKeyType.SERVER_ATTRIBUTE] ?? {};
              const attrs = Object.fromEntries(keys.map((k) => [k, a[k]?.value ?? ""]));
              return [d.entityId.id, { scope: scopeFromAttributes(attrs), level: levelFromAttribute(attrs["level"]) }];
            })
          )
      ),
      catchError(() => of(new Map<string, { scope: AccessScope | null; level: AccessLevel | null }>()))
    );
  }

  /**
   * A user's scope and level as server attributes (`scopeType`, `scope`,
   * `productLine`, `market`, `plants`, …, and `level`) — a plant scope with its
   * plant's product line and market: their role group's place, or the plants
   * picked for a group of several ({@link userScopeOf}).
   */
  private saveUserScope(userId: string, scope: AccessScope, level: AccessLevel | null): Observable<unknown> {
    const attributes = { ...scopeAttributes(completeScope(scope, this.org.sites.rows, this.org.productLines.rows), this.nameOf()), level: level ?? "" };
    return this.ctx.attributeService.saveEntityAttributes(
      { entityType: EntityType.USER, id: userId },
      AttributeScope.SERVER_SCOPE,
      Object.entries(attributes).map(([key, value]) => ({ key, value })),
      QUIET_REQUEST
    );
  }

  /** The scope a user's attributes keep for a role group: its own, or — a group of several plants — the plants picked. */
  private userScopeOf(target: OrgTarget, plantIds: string[]): AccessScope {
    return target.kind === "custom" ? plantsScope(plantIds, this.org.sites.rows) : target.scope;
  }

  /** A user's role: their role group's, else their own (an attribute), else the first role — what their form starts on. */
  userLevel(u: AccessUser): AccessLevel {
    return this.hierarchy.groupOfUser(u.id)?.level ?? u.level ?? this.roles[0]?.id ?? "viewer";
  }

  /**
   * The plants a user has access to — their role group's place (its sites; a market's, the region's every plant; a product
   * line's, its sites), else their scope attribute's: what their form's tree ticks.
   */
  userPlants(u: AccessUser): string[] {
    const placed = this.hierarchy.groupOfUser(u.id);
    if (placed) {
      const sites = this.org.sites.rows;
      if (placed.kind === "region") {
        return sites.map((x) => x.id);
      }
      if (placed.kind === "market") {
        return sites.filter((x) => x.marketId === placed.scope.marketId).map((x) => x.id);
      }
      if (placed.kind === "line" && placed.scope.productLineId) {
        return this.hierarchy.lineSites(placed.scope.productLineId).map((x) => x.id);
      }
      return placed.scope.siteIds;
    }
    return u.scope ? scopeSites(u.scope, this.org.sites.rows, this.org.productLines.rows).map((x) => x.id) : [];
  }

  // -- the roles -----------------------------------------------------------------------------------

  /** A role by its id (a group's or a user's level). */
  roleOf(level: AccessLevel): AccessRole | undefined {
    return this.roles.find((r) => r.id === level);
  }

  /** A role's name ("Viewer"); a removed one's id. */
  levelLabel(level: AccessLevel): string {
    return this.roleOf(level)?.label ?? level;
  }

  /** A role's icon. */
  levelIcon(level: AccessLevel): string {
    return this.roleOf(level)?.icon ?? "person";
  }

  /** The roles as a select's options ("Role" in the forms), rebuilt only when the roles change. */
  get roleOptions(): TbSelectOption[] {
    if (this.roleOptionsCache?.roles !== this.roles) {
      this.roleOptionsCache = { roles: this.roles, options: this.roles.map((r) => ({ value: r.id, label: r.label })) };
    }
    return this.roleOptionsCache.options;
  }


  /** The Organization's and the applications' names, by id ("" for none / unknown) — `extra`: rows not in the lists yet (one just made). */
  private nameOf(extra: AssetRow[] = []): (id: string | null) => string {
    const names = new Map<string, string>();
    [...this.org.productLines.rows, ...this.org.markets.rows, ...this.org.sites.rows, ...extra].forEach((a) => names.set(a.id, a.label || a.name));
    this.apps.applications.forEach((a) => names.set(a.id, a.label || a.name));
    return (id) => (id ? (names.get(id) ?? "") : "");
  }

  private toUser(u: any, scopes: Map<string, { scope: AccessScope | null; level: AccessLevel | null }>): AccessUser {
    const info = u.additionalInfo ?? {};
    const id = u.id.id as string;
    const home = info.homeDashboardId;
    return {
      id,
      email: u.email ?? "",
      firstName: u.firstName ?? "",
      lastName: u.lastName ?? "",
      name: [u.firstName, u.lastName].filter(Boolean).join(" "),
      phone: u.phone ?? "",
      groupIds: ((u.groups ?? []) as { id: TbId }[]).map((g) => g.id.id),
      lastLoginTs: Number(info.lastLoginTs) || null,
      createdTime: Number(u.createdTime) || null,
      activated: info.userActivated !== false,
      enabled: info.userCredentialsEnabled !== false,
      homeDashboardId: (typeof home === "object" ? home?.id : home) || "",
      homeOutdated: homeOutdated(info),
      scope: scopes.get(id)?.scope ?? null,
      level: scopes.get(id)?.level ?? null,
      tenant: false,
      tenantGroupIds: [],
      customerId: u.customerId?.id ?? null,
    };
  }

  /** A tenant-level user (the Tenant scope): their account as a user's, their tenant user groups their role — no scope, level or access groups. */
  private toTenantUser(u: any): AccessUser {
    const known = new Set(this.tenantGroups.map((g) => g.id));
    return {
      ...this.toUser(u, new Map()),
      groupIds: [],
      tenant: true,
      tenantGroupIds: ((u.groups ?? []) as { id: TbId }[]).map((g) => g.id.id).filter((id) => known.has(id)),
    };
  }

  /**
   * Each user's last login, activation and sign-in from their own record (`/api/user/{id}`): ThingsBoard's user listings
   * and entity queries can carry older ones (a tenant user's most of all; an account activated still listed "not
   * activated"). After the list is in, a few at a time; the rows follow once all are in, then `done`.
   */
  private refreshOwnRecords(ids: string[], done: () => void): void {
    from(ids)
      .pipe(
        mergeMap(
          (id) =>
            this.get<{ additionalInfo?: any }>(`/api/user/${id}`).pipe(
              map((u): OwnRecord & { id: string } => ({
                id,
                lastLoginTs: Number(u?.additionalInfo?.lastLoginTs) || null,
                activated: u?.additionalInfo?.userActivated !== false,
                enabled: u?.additionalInfo?.userCredentialsEnabled !== false,
              })),
              catchError(() => of(null))
            ),
          8
        ),
        toArray(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((found) => {
        let changed = false;
        for (const f of found) {
          if (!f) {
            continue;
          }
          const { id, ...own } = f;
          this.ownRecords.set(id, own);
          const u = this.users.find((x) => x.id === id);
          if (u && (own.lastLoginTs !== u.lastLoginTs || own.activated !== u.activated || own.enabled !== u.enabled)) {
            Object.assign(u, own);
            changed = true;
          }
        }
        if (changed) {
          this.users = [...this.users]; // the table's rows follow
        }
        done();
        this.changed();
      });
  }

  /** The viewer manages the Tenant scope's users: a tenant administrator. */
  get manageTenant(): boolean {
    return this.ctx.currentUser?.authority === "TENANT_ADMIN";
  }

  private get tenantChoices(): { roles: TbSelectOption[]; others: { id: string; label: string }[] } {
    if (this.tenantRoleCache?.groups !== this.tenantGroups) {
      this.tenantRoleCache = {
        groups: this.tenantGroups,
        roles: this.tenantGroups.filter((g) => g.role).map((g) => ({ value: g.id, label: g.name })),
        others: this.tenantGroups.filter((g) => !g.role).map((g) => ({ id: g.id, label: g.name })),
      };
    }
    return this.tenantRoleCache;
  }

  /** The Tenant scope's "Role" choices: the two default tenant user groups. */
  get tenantRoleOptions(): TbSelectOption[] {
    return this.tenantChoices.roles;
  }

  /** A Tenant scope user's access groups to pick from: the tenant's other user groups. */
  get tenantGroupOptions(): { id: string; label: string }[] {
    return this.tenantChoices.others;
  }

  /** A Tenant scope user's role: their default tenant user group (administrators first); "" for none. */
  tenantRoleOf(u: AccessUser): string {
    return this.tenantGroups.find((g) => g.role && u.tenantGroupIds.includes(g.id))?.id ?? "";
  }

  /** A Tenant scope user's access groups: their other tenant user groups (ids). */
  tenantAccessGroupsOf(u: AccessUser): string[] {
    const others = new Set(this.tenantGroups.filter((g) => !g.role).map((g) => g.id));
    return u.tenantGroupIds.filter((id) => others.has(id));
  }

  /** A user's role in words — their level's, or a Tenant scope user's tenant group's. */
  userRoleLabel(u: AccessUser): string {
    if (u.tenant) {
      return this.tenantGroups.find((g) => g.id === this.tenantRoleOf(u))?.name ?? "—";
    }
    return this.levelLabel(this.userLevel(u));
  }

  /** A user's role as its icon. */
  userRoleIcon(u: AccessUser): string {
    if (u.tenant) {
      const g = this.tenantGroups.find((x) => x.id === this.tenantRoleOf(u));
      return g ? tenantRoleIcon(g.name) : "";
    }
    return this.levelIcon(this.userLevel(u));
  }

  /**
   * The Organization's lists are in — the sites with their market and product
   * line (their links) — and the applications with their sites: a user's plants
   * and Health's checks can be worked out.
   */
  get ready(): boolean {
    const o = this.org;
    return (
      !o.sites.loading &&
      !o.markets.loading &&
      !o.productLines.loading &&
      !this.apps.loading &&
      this.apps.loaded &&
      o.sites.rows.length > 0 &&
      o.sites.rows.some((s) => s.links !== undefined)
    );
  }

  // -- the Groups and Users pages' filters ------------------------------------------------------

  /** A page's filters (`tb-access-filters`). */
  filterOf(page: AccessPage): AccessFilter {
    return page === "groups" ? this.groupFilter : page === "users" ? this.userFilter : this.roleFilter;
  }

  /** A page's table's "Customize columns" choice. */
  columnsOf(page: AccessPage): SavedColumnChoice {
    return page === "groups" ? this.groupColumns : page === "users" ? this.userColumns : this.roleColumns;
  }

  /** A page's table's sort (the picker marks its column). */
  sortOf(page: AccessPage): DataTableSort | null {
    return this.savedSortOf(page).sort;
  }

  /** A page's table's saved sort. */
  savedSortOf(page: AccessPage): SavedTableSort {
    return page === "groups" ? this.groupSort : page === "users" ? this.userSort : this.roleSort;
  }

  setFilter(page: AccessPage, patch: Partial<AccessFilter>): void {
    if (page === "groups") {
      this.groupFilter = { ...this.groupFilter, ...patch };
    } else if (page === "users") {
      this.userFilter = { ...this.userFilter, ...patch };
    } else {
      this.roleFilter = { ...this.roleFilter, ...patch };
    }
  }

  /** "Clear filters": the search and the facets. */
  clearFilter(page: AccessPage): void {
    this.setFilter(page, NO_ACCESS_FILTER);
  }

  hasFilter(page: AccessPage): boolean {
    const f = this.filterOf(page);
    const facets = page === "roles" ? ACCESS_ROLE_FACETS : page === "users" ? ACCESS_USER_FACETS : [];
    return !!f.search.length || facets.some((k) => f[k].length > 0);
  }

  /** A user's facets: their scope ("none" without one) and their level (their role group's, else their own). */
  userFacets(u: AccessUser): Record<AccessFacet, string[]> {
    if (u.tenant) {
      // The Tenant scope: over every product line and market; their role their tenant user group.
      return {
        scopes: [TENANT_SCOPE_TYPE.id],
        productLines: [ALL_FACET_VALUES],
        markets: [ALL_FACET_VALUES],
        sites: [ALL_FACET_VALUES],
        levels: u.tenantGroupIds.filter((id) => id === this.tenantRoleOf(u)).map((id) => `${TENANT_ROLE_FACET}${id}`),
        actions: [],
      };
    }
    const scope = u.scope ? this.scopeFacets(u.scope) : { scopes: [NO_SCOPE], productLines: [], markets: [], sites: [] };
    return { ...scope, levels: [this.userLevel(u)], actions: [] };
  }

  /** A role's facets: the actions grid's rows it has an action in. */
  roleFacets(r: AccessRole): Record<AccessFacet, string[]> {
    const actions = ACCESS_ACTION_ROWS.filter((row) => [row.view, row.edit, row.control].some((a) => !!a && r.actions.includes(a))).map((row) => row.key);
    return { scopes: [], productLines: [], markets: [], sites: [], levels: [], actions };
  }

  /** A role passes the filters: each facet's picks (none: any) — `skip` one to count its options under the others. */
  rolePasses(r: AccessRole, filter = this.roleFilter, skip?: AccessFacet): boolean {
    return facetsPass(this.roleFacets(r), filter, ACCESS_ROLE_FACETS, skip);
  }

  /** A user passes the filters: each facet's picks (none: any) — `skip` one to count its options under the others. */
  userPasses(u: AccessUser, filter = this.userFilter, skip?: AccessFacet): boolean {
    return facetsPass(this.userFacets(u), filter, ACCESS_USER_FACETS, skip);
  }

  /**
   * The filter boxes' options for a page's items under a filter — Level,
   * Scope (users: "No scope" too), Product line (its tree: a parent picks
   * itself with every line under it), Market (by its name: "GVA") and, for
   * the roles, Permissions — each counted under the other filters: those with the value
   * and those covering every value (a regional user passes any pick). No
   * "All …" option: "Select all" is it. The filters column
   * (`tb-access-filters`) shows them (the Groups list has none: its search alone).
   */
  facetOptions(page: AccessPage, filter: AccessFilter): AccessFacetOptions {
    const items: { facets: Record<AccessFacet, string[]>; passes: (skip?: AccessFacet) => boolean }[] =
      page === "roles"
        ? this.roles.map((r) => ({ facets: this.roleFacets(r), passes: (skip?: AccessFacet) => this.rolePasses(r, filter, skip) }))
        : page === "users"
          ? this.users.map((u) => ({ facets: this.userFacets(u), passes: (skip?: AccessFacet) => this.userPasses(u, filter, skip) }))
          : [];
    /** How many items the other filters let through picking this value would show (`also`: any of these values too — a parent line's subtree). */
    const counter = (facet: AccessFacet) => {
      const passing = items.filter((it) => it.passes(facet));
      return (value: string, also: string[] = []) =>
        passing.filter((it) => it.facets[facet].some((v) => v === value || v === ALL_FACET_VALUES || also.includes(v))).length;
    };
    const options = (facet: AccessFacet, values: { id: string; label: string }[]): FilterListOption[] => {
      const count = counter(facet);
      return values.map((v) => ({ id: v.id, label: v.label, count: count(v.id) }));
    };
    // The Users page: the Tenant scope (a tenant administrator's view) — the scope, and the tenant's user groups as roles.
    const tenant = page === "users" && this.tenantGroups.length > 0;
    // The product lines and markets: every filter column's (`tb-org-filters`).
    const org = orgFilterOptions(this.org.productLines.rows, this.org.markets.rows, counter("productLines"), counter("markets"));
    return {
      sites: page === "users" ? this.siteTree(items) : [],
      levels: options("levels", [...this.roles, ...(tenant ? this.tenantGroups.filter((g) => g.role).map((g) => ({ id: `${TENANT_ROLE_FACET}${g.id}`, label: g.name })) : [])]),
      scopes: options("scopes", [...(tenant ? [TENANT_SCOPE_TYPE] : []), ...ACCESS_SCOPE_TYPES, ...(page === "users" ? [{ id: NO_SCOPE, label: "No scope" }] : [])]),
      productLines: org.productLines,
      markets: org.markets,
      actions: options("actions", ACCESS_ACTION_ROWS.map((row) => ({ id: row.key, label: row.label }))),
    };
  }

  /**
   * The Users list's Sites tree (`siteFilterTree`: "All sites" › each market by its name › its plants), each option
   * counting the users the other filters let through at any of its sites — an item once a branch, however many of
   * its plants its scope covers; a regional (or tenant) one everywhere. Empty until the sites' links and the markets are in (never
   * every plant under "No market").
   */
  private siteTree(items: { facets: Record<AccessFacet, string[]>; passes: (skip?: AccessFacet) => boolean }[]): FilterListOption[] {
    const o = this.org;
    if (o.sites.loading || o.markets.loading) {
      return [];
    }
    const tree = siteFilterTree(o.sites.rows, o.markets.rows.map((m) => ({ id: m.id, name: m.name })), () => 0);
    const at = items.filter((it) => it.passes("sites")).map((it) => (it.facets["sites"].includes(ALL_FACET_VALUES) ? null : it.facets["sites"]));
    return countSiteTreeOnce(tree, at);
  }

  /** A scope's facets: its type, its product lines and markets, and its sites (the plants it covers; regional: every one). */
  private scopeFacets(raw: AccessScope): Pick<Record<AccessFacet, string[]>, "scopes" | "productLines" | "markets" | "sites"> {
    const scope = completeScope(raw, this.org.sites.rows, this.org.productLines.rows);
    if (scope.siteIds.length > 1) {
      // Several plants (a user's): their product lines and markets.
      const plants = this.org.sites.rows.filter((s) => scope.siteIds.includes(s.id));
      const values = (of: (s: AssetRow) => string | null | undefined) => {
        const ids = [...new Set(plants.map(of).filter((id): id is string => !!id))];
        return ids.length ? ids : [ALL_FACET_VALUES];
      };
      return { scopes: ["site"], productLines: values((s) => s.productLineId), markets: values((s) => s.marketId), sites: [...scope.siteIds] };
    }
    const type = accessScopeType(scope);
    const sites = type === "all" ? [ALL_FACET_VALUES] : scopeSites(scope, this.org.sites.rows, this.org.productLines.rows).map((s) => s.id);
    return { scopes: [type], productLines: [scope.productLineId ?? ALL_FACET_VALUES], markets: [scope.marketId ?? ALL_FACET_VALUES], sites };
  }

  // -- the Organization's edits ----------------------------------------------------------------------

  /** Edits in a row gather here: the customers are read again once, after the last. */
  private settling?: { unsubscribe(): void };

  /**
   * A market or site created, edited or deleted: the "Organization Lifecycle" rule chain makes, renames or moves its
   * customer (a deleted place's stays, with an alarm) — once it has had a moment, the customer hierarchy is read again.
   */
  private afterItemChange(kind: AssetKind, created: boolean, newSite: AssetRow | null = null): void {
    if (kind === "productLine" && !created) {
      return;
    }
    this.settling?.unsubscribe();
    this.settling = timer(RULE_CHAIN_SETTLE_MS)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => {
        if (created) {
          this.org.load(kind);
        }
        if (this.hierarchy.loaded || newSite) {
          this.loadHierarchy(newSite);
        }
      });
  }

  // -- the default home ------------------------------------------------------------------------------

  /**
   * The default home dashboard — where every user of the access owner lands
   * ({@link applyHomes}): the owner's ("WCAN": its customer home dashboard),
   * else the tenant's. "" when neither is set (or they can't be read). Looked
   * up once.
   */
  private defaultHome(): Observable<string> {
    this.homeLoad ??= this.get<{ additionalInfo?: { homeDashboardId?: string } }>(`/api/customer/${this.ownerId}`).pipe(
      map((c) => String(c?.additionalInfo?.homeDashboardId ?? "")),
      catchError(() => of("")),
      switchMap((id) =>
        id
          ? of(id)
          : this.get<{ dashboardId?: { id?: string } }>("/api/tenant/dashboard/home/info").pipe(
              map((h) => h?.dashboardId?.id ?? ""),
              catchError(() => of(""))
            )
      ),
      shareReplay(1)
    );
    return this.homeLoad;
  }

  /**
   * Users' homes: every user of the access owner lands on the default home
   * ({@link defaultHome}: Home) — written where it differs (or their record
   * still carries an older "Opens on", {@link OLD_HOME_KEYS}, dropped, or hides
   * the home's toolbar): opening on it, full screen, its toolbar shown — each
   * one's record read first (as it now is: nothing written when it already
   * opens there).
   */
  applyHomes(userIds: string[]): Observable<number> {
    const ids = [...new Set(userIds)];
    if (!ids.length) {
      return of(0);
    }
    return this.defaultHome().pipe(
      switchMap((home) => {
        const steps: Observable<unknown>[] = [];
        for (const id of ids) {
          const user = this.users.find((u) => u.id === id);
          if (!home || (user && user.homeDashboardId === home && !user.homeOutdated)) {
            continue;
          }
          steps.push(
            this.get<any>(`/api/user/${id}`).pipe(
              switchMap((u) => {
                const info = u?.additionalInfo ?? {};
                const current = typeof info.homeDashboardId === "object" ? info.homeDashboardId?.id : info.homeDashboardId;
                const same = current === home && !homeOutdated(info);
                return same ? of(null) : this.postUser({ ...u, additionalInfo: homeInfo(info, home) });
              }),
              tap(() => {
                if (user) {
                  user.homeDashboardId = home;
                  user.homeOutdated = false;
                }
              })
            )
          );
        }
        return runSteps(steps);
      })
    );
  }

  // -- an Organization item's panel: its users (OrganizationAccess) ----------------------------------

  /** Read the users, if they weren't yet. */
  loadAccess(): void {
    if (!this.loaded && !this.groupsLoading) {
      this.load();
    }
  }

  openUserOf(id: string): void {
    const u = this.users.find((x) => x.id === id);
    if (u) {
      this.openUser(u);
    }
  }

  get usersVersion(): unknown {
    return this.users;
  }

  /** A user's role in words and its place among the roles (a Tenant scope user's: after them) — by their id; null: not among the users. */
  userRoleOf(id: string): { name: string; order: number } | null {
    const u = this.users.find((x) => x.id === id);
    return u ? this.userRole(u) : null;
  }

  /** A user's role in words and its place among the roles (a Tenant scope user's: after them) — the lists grouping users by role. */
  userRole(u: AccessUser): { name: string; order: number } {
    const at = u.tenant ? -1 : this.roles.findIndex((r) => r.id === this.userLevel(u));
    return { name: this.userRoleLabel(u), order: at < 0 ? this.roles.length : at };
  }

  // -- the panels' trail -----------------------------------------------------------------------------

  /** Every panel of these closed: another opens — here or, by the trail, in another store. */
  private closePanels(): void {
    this.rolePanelOpen = false;
    this.userPanelOpen = false;
    this.addUserOpen = false;
    this.healthOpenId = null;
  }

  /**
   * A panel of these opens: on an entity, a stop on the trail (after the one
   * now open, if any); a blank form or a bulk edit (null) ends the trail.
   * First thing — the trail reads what's open — then the others close.
   */
  private enter(stop: PanelStop | null): void {
    if (stop) {
      this.trail.visit(this, stop);
    } else {
      this.trail.reset(this);
    }
    this.closePanels();
  }

  /** The role panel shows this tab: where its stop on the trail opens again. */
  noteTab(panel: "role", tab: string): void {
    if (this.rolePanelOpen) {
      // The tab it opens on follows the tab shown: opening it on another is then a change the panel sees.
      this.rolePanelTab = tab;
    }
    const id = this.selectedRoleId;
    if (id) {
      this.trail.noteTab(`${panel}:${id}`, tab);
    }
  }

  private userStop(id: string): PanelStop {
    const find = () => this.users.find((u) => u.id === id);
    return {
      key: `user:${id}`,
      icon: "person",
      kind: "User",
      label: () => {
        const u = find();
        return u ? accessUserName(u) : null;
      },
      isOpen: () => this.userPanelOpen && this.editingUser?.id === id,
      open: () => {
        const u = find();
        if (u) {
          this.openUser(u);
        }
      },
      close: () => this.closeUserPanels(),
    };
  }

  private roleStop(id: string): PanelStop {
    const find = () => this.roles.find((r) => r.id === id);
    return {
      key: `role:${id}`,
      icon: find()?.icon || "badge",
      kind: "Role",
      label: () => find()?.label ?? null,
      isOpen: () => this.rolePanelOpen && this.editingRole?.id === id,
      open: (tab) => {
        const r = find();
        if (r) {
          this.openRole(r, tab);
        }
      },
      close: () => this.closeRolePanel(),
    };
  }

  private healthStop(id: string): PanelStop {
    const find = () => this.health.find((c) => c.id === id);
    return {
      key: `health:${id}`,
      icon: "monitor_heart",
      kind: "Health",
      label: () => find()?.label ?? null,
      isOpen: () => this.healthOpenId === id,
      open: () => {
        const check = find();
        if (check) {
          this.openHealth(check);
        }
      },
      close: () => this.closeHealth(),
    };
  }

  // -- Access › Health: what should hold, and where it doesn't ---------------------------------------

  /**
   * The devices, for the checks on their names and gateways (null until read
   * — as Access › Health shows): where each is and what its name says, as
   * the backend keeps them ({@link DevicePlace}: `site` / `market`, `nameSite`
   * / `nameAsset` / `nameLine` — the "Device Naming" rule chain's — whether a
   * gateway created it and which, the gateway it's connected through now),
   * its profile, whether it's a vehicle (a device of the tenant's mobile
   * profiles, `mobileProfiles`) and whether a Site holds it itself (Site
   * —Contains→ device: one query over every Site, never a walk a device).
   */
  healthDevices: (DevicePlace & { id: string; name: string; profile: string; owner: string; tenantOwned: boolean; vehicle: boolean; inSite: boolean })[] | null = null;
  private healthDevicesAsked = false;
  /** The Sites' ids, read with the devices (a fix's moves only touch a Site's relations). */
  private healthSiteIds = new Set<string>();

  /** The devices' names, places and gateways, read once (Access › Health) — again after a fix. */
  loadHealthDevices(again = false): void {
    if (this.healthDevicesAsked && !again) {
      return;
    }
    this.healthDevicesAsked = true;
    // Every page of a query's rows.
    const all = (query: Omit<EntityDataQuery, "pageLink">, n = 0): Observable<any[]> =>
      this.ctx.entityService
        .findEntityDataByQuery({ ...query, pageLink: { page: n, pageSize: 1000 } } as EntityDataQuery, QUIET_REQUEST)
        .pipe(switchMap((r) => (r.hasNext ? all(query, n + 1).pipe(map((rest) => [...r.data, ...rest])) : of(r.data as any[]))));
    const devices$ = all({
      entityFilter: { type: AliasFilterType.entityType, entityType: EntityType.DEVICE } as EntityFilter,
      entityFields: [
        { type: EntityKeyType.ENTITY_FIELD, key: "name" },
        { type: EntityKeyType.ENTITY_FIELD, key: "type" },
        { type: EntityKeyType.ENTITY_FIELD, key: "additionalInfo" },
        ...OWNER_ENTITY_FIELDS,
      ],
      latestValues: DEVICE_PLACE_KEYS.map((key) => ({ type: EntityKeyType.SERVER_ATTRIBUTE, key })),
      keyFilters: [],
    });
    // The Sites, then the devices one of them holds itself — one query from all of them.
    const siteHeld$ = all({
      entityFilter: { type: AliasFilterType.assetType, assetTypes: [this.org.settings.siteAssetType] } as EntityFilter,
      entityFields: [{ type: EntityKeyType.ENTITY_FIELD, key: "name" }],
      keyFilters: [],
    }).pipe(
      switchMap((sites) => {
        const siteIds = sites.map((r) => String(r.entityId.id));
        if (!siteIds.length) {
          return of({ siteIds, held: [] as any[] });
        }
        const held$ = all({
          entityFilter: {
            type: AliasFilterType.relationsQuery,
            rootEntity: { entityType: EntityType.ASSET, id: siteIds[0] },
            multiRoot: true,
            multiRootEntitiesType: EntityType.ASSET,
            multiRootEntityIds: siteIds,
            direction: EntitySearchDirection.FROM,
            maxLevel: 1,
            fetchLastLevelOnly: false,
            filters: [{ relationType: SITE_DEVICE_RELATION, entityTypes: [EntityType.DEVICE] }],
          } as EntityFilter,
          entityFields: [{ type: EntityKeyType.ENTITY_FIELD, key: "name" }],
          keyFilters: [],
        });
        return held$.pipe(map((held) => ({ siteIds, held })));
      })
    );
    forkJoin({ rows: devices$, mobile: loadMobileProfiles(this.ctx), sites: siteHeld$ })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ rows, mobile, sites }) => {
          const vehicleProfiles = new Set(mobile);
          const held = new Set(sites.held.map((r) => String(r.entityId.id)));
          this.healthSiteIds = new Set(sites.siteIds);
          this.healthDevices = rows.map((d) => {
            const a = d.latest?.[EntityKeyType.SERVER_ATTRIBUTE] ?? {};
            const f = d.latest?.[EntityKeyType.ENTITY_FIELD] ?? {};
            const attrs = Object.fromEntries(DEVICE_PLACE_KEYS.map((k) => [k, a[k]?.value ?? ""]));
            const profile = String(f["type"]?.value ?? "");
            return {
              ...devicePlaceOf(attrs, f["additionalInfo"]?.value),
              id: d.entityId.id,
              name: String(f["name"]?.value ?? ""),
              profile,
              owner: ownerCustomer(f),
              tenantOwned: ownerIsTenant(f),
              vehicle: vehicleProfiles.has(profile),
              inSite: held.has(String(d.entityId.id)),
            };
          });
          this.changed();
        },
        error: () => {
          // Unreadable (a user without the devices): the device checks stay out.
          this.healthDevicesAsked = false;
        },
      });
  }

  /**
   * A Health fix that changes relations, asked: its confirmation (heading, message, button) and what it runs once confirmed — the
   * devices to change, each one's step (a few at a time, one failing leaving the rest), and its toast's words; null: not asked.
   */
  healthFixConfirm: {
    heading: string;
    message: string;
    confirmLabel: string;
    items: { id: string; name: string }[];
    step: (item: { id: string; name: string }) => Observable<unknown>;
    /** What's now true of each changed one ("follows the gateway serving it"): the toast's words. */
    done: string;
  } | null = null;

  /** The asked fix, confirmed: its step for each device (one at a time), then the devices read again — the checks follow. */
  confirmHealthFix(): void {
    const fix = this.healthFixConfirm;
    this.healthFixConfirm = null;
    if (!fix || !fix.items.length) {
      return;
    }
    this.saving = true;
    let failed = 0;
    from(fix.items)
      .pipe(
        concatMap((i) =>
          fix.step(i).pipe(
            catchError(() => {
              failed++;
              return of(null);
            })
          )
        ),
        toArray(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(() => {
        this.saving = false;
        const done = fix.items.length - failed;
        const noun = (n: number) => `${n} ${n === 1 ? "device" : "devices"}`;
        if (failed) {
          this.notices.error(`${noun(done)} of ${fix.items.length} changed; ${failed} couldn't be.`);
        } else {
          this.notices.success(`${noun(done)}: ${fix.done}`);
        }
        this.loadHealthDevices(true);
        this.changed();
      });
  }


  /** The customer hierarchy's checks (org-store.ts), as Access › Health shows checks — each fix confirmed first, as the others are. */
  private hierarchyChecks(): AccessHealthCheck[] {
    return this.hierarchy.checks(this.roles.map((r) => r.id)).map((c) => ({
      id: c.id,
      label: c.label,
      severity: c.severity,
      itemsTitle: c.id === "orgMisplaced" ? "Devices and assets" : c.id === "orgGrants" ? "Groups" : c.id === "orgSiteGroups" ? "Sites" : "Customers",
      itemsIcon: c.id === "orgMisplaced" ? "sensors" : c.id === "orgGrants" ? "groups" : c.id === "orgSiteGroups" ? "factory" : "corporate_fare",
      items: c.items.map((i) => ({ id: i.id, name: i.name, details: i.details, group: i.group })),
      ...(c.fix && c.items.length
        ? {
            fix: {
              label: c.fixLabel ?? "Fix",
              run: () => {
                this.saving = true;
                this.changed();
                c.fix!()
                  .pipe(takeUntilDestroyed(this.destroyRef))
                  .subscribe({
                    next: (n) => {
                      this.saving = false;
                      this.notices.success(`${c.fixLabel}: ${n} done`);
                      this.loadHierarchy();
                    },
                    error: (err) => this.failed(err, `Couldn't ${(c.fixLabel ?? "fix").toLowerCase()}`),
                  });
              },
            },
          }
        : {}),
    }));
  }

  /** The check whose items show in the panel (its id; null: closed). */
  healthOpenId: string | null = null;
  private healthCache?: { key: unknown[]; checks: AccessHealthCheck[] };

  /** The open check, as it now is (null: closed, or gone). */
  get healthOpen(): AccessHealthCheck | null {
    return this.healthOpenId ? (this.health.find((c) => c.id === this.healthOpenId) ?? null) : null;
  }

  openHealth(check: AccessHealthCheck): void {
    this.enter(this.healthStop(check.id));
    this.healthOpenId = check.id;
  }

  closeHealth(): void {
    this.healthOpenId = null;
  }

  /** An item of the open check: the check's panel closes, the item's opens. */
  openHealthItem(item: AccessHealthItem): void {
    if (item.open) {
      // The item's panel takes the check's place (the check stays on the panels' trail).
      item.open();
    }
  }

  /**
   * The checks (Access › Health), each with the items failing it — worked
   * out from what's loaded (the users, roles, customer hierarchy, Organization
   * and applications), again only when one of them changes; none until they're in.
   */
  get health(): AccessHealthCheck[] {
    if (!this.loaded || !this.ready) {
      // One array, the same every read: a fresh [] would be "new checks" on every pass, the Health table re-rendering — and
      // re-measuring — without end, freezing the page before the data that ends it can arrive.
      return NO_HEALTH_CHECKS;
    }
    const o = this.org;
    const h = this.hierarchy;
    const key = [this.users, this.roles, o.productLines.rows, o.markets.rows, o.sites.rows, this.apps.applications, this.apps.sites, this.healthDevices, h.customers, h.groups, h.misplaced, h.loaded];
    if (this.healthCache && key.every((k, i) => k === this.healthCache!.key[i])) {
      return this.healthCache.checks;
    }
    const sites = o.sites.rows;
    const user = (u: AccessUser, details?: string[]): AccessHealthItem => ({ id: u.id, name: accessUserName(u), details, open: () => this.openUser(u) });
    const site = (a: AssetRow): AccessHealthItem => ({ id: a.id, name: a.label || a.name, open: () => o.openEdit("site", a) });
    const customerTitle = (id: string) => h.customers.find((c) => c.id === id)?.title ?? "another customer";
    // The role groups each user is in (the customer hierarchy's: a tenant administrator's view).
    const roleGroupsOf = (u: AccessUser) => h.groups.filter((g) => g.members.includes(u.id));
    const owners = this.users.filter((u) => !u.tenant);
    const siteRelation = !!this.apps.settings.siteRelation;
    const checks: AccessHealthCheck[] = [
      { id: "noScope", itemsTitle: "Users", itemsIcon: "person", label: "Users without a scope", severity: "warning", items: owners.filter((u) => !u.scope).map((u) => user(u)) },
      ...(h.loaded
        ? [
            {
              id: "roleGroupRemovedRole",
              itemsTitle: "Groups",
              itemsIcon: "groups",
              label: "Role groups of a removed role",
              severity: "error" as const,
              items: h.groups.filter((g) => !this.roleOf(g.level)).map((g): AccessHealthItem => ({ id: g.id, name: g.name, group: customerTitle(g.ownerId) })),
            },
            {
              // A user sits in one role group: their customer's, of their role.
              id: "noRoleGroup",
              itemsTitle: "Users",
              itemsIcon: "person",
              label: "Users in no role group",
              severity: "warning" as const,
              items: owners.filter((u) => !roleGroupsOf(u).length).map((u) => user(u)),
            },
            {
              id: "severalRoleGroups",
              itemsTitle: "Users",
              itemsIcon: "person",
              label: "Users in more than one role group",
              severity: "warning" as const,
              items: owners.filter((u) => roleGroupsOf(u).length > 1).map((u) => user(u, roleGroupsOf(u).map((g) => g.name))),
            },
            {
              // ThingsBoard gives a user one owner: their role group's customer (editing their access moves them there).
              id: "userOtherCustomer",
              itemsTitle: "Users",
              itemsIcon: "person",
              label: "Users outside their role group's customer",
              severity: "warning" as const,
              items: owners
                .filter((u) => {
                  const g = roleGroupsOf(u)[0];
                  return !!g && !!u.customerId && u.customerId !== g.ownerId;
                })
                .map((u) => user(u, [`in ${roleGroupsOf(u)[0].name}`])),
            },
          ]
        : []),
      {
        id: "siteLinks",
        itemsTitle: "Sites",
        itemsIcon: "factory",
        label: "Sites without a market or product line",
        severity: "warning",
        items: sites.filter((s) => s.links !== undefined && (!s.marketId || !s.productLineId)).map(site),
      },
      ...(siteRelation
        ? [
            {
              id: "appsNowhere",
              itemsTitle: "Applications",
              itemsIcon: "apps",
              label: "Applications that run nowhere",
              severity: "info" as const,
              items: this.apps.applications
                .filter((a) => !(this.apps.sites.get(a.id) ?? []).length)
                .map((a): AccessHealthItem => ({ id: a.id, name: a.label || a.name, open: () => this.apps.openEdit(a) })),
            },
          ]
        : []),
    ];
    // The devices' names against where they are, and their gateways (once the devices are read).
    const devices = this.healthDevices;
    if (devices) {
      // The sites by code (a Site's name is its code): a code read as the site's label with it ("STAR (3D21)"), else as it is.
      const siteByCode = new Map(sites.map((x) => [x.name.toLowerCase(), x]));
      const siteText = (code: string) => {
        const s = siteByCode.get(code.toLowerCase());
        return s ? siteLocationLabel({ id: s.id, name: s.label || s.name, code: s.name }) : code;
      };
      const byId = new Map(devices.map((d) => [d.id, d]));
      const byName = new Map(devices.map((d) => [d.name.toLowerCase(), d]));
      const nameOf = (id: string) => byId.get(id)?.name ?? "a gateway";
      // Held to their names: a device a gateway created is named by the gateway's config and goes where the gateway is (the gateway's
      // what to fix); a test device's name names no site of the Organization.
      const named = devices.filter((d) => !d.created && !isTestName(d));
      // A device item: its own detail (short — the panel is narrow), and what it shares with others of the check (the list groups by it).
      const item = (d: (typeof devices)[number], details: string[], group = ""): AccessHealthItem => ({
        id: d.id,
        name: d.name,
        details,
        group,
        device: { id: d.id, name: d.name, profile: d.profile, site: d.site, owner: d.owner },
      });
      // A created device connected through another gateway than the one that created it (a replacement: ThingsBoard doesn't remake the
      // Created relation) — it still goes where its old one is.
      const otherGateway = devices.filter((d) => d.created && !!d.gateway && !!d.lastGatewayId && d.lastGatewayId !== d.id && byId.has(d.lastGatewayId) && nameOf(d.lastGatewayId).toLowerCase() !== d.gateway.toLowerCase());
      // A device a gateway created that a Site links to as well (linked before the chain left created devices to their gateway).
      const placedTwice = devices.filter((d) => d.created && d.inSite);
      // A device at a site that the tenant owns (provisioned, made on ThingsBoard's own pages, or created by such a gateway): no
      // customer holds it, so the site's people can't see it. The Organization Lifecycle chain's "Place owner" moves one as its
      // location is saved; this is one placed before that, or one it missed. Its fix moves each to its site's customer.
      const tenantOwned = devices.filter((d) => d.tenantOwned && !!d.site && siteByCode.has(d.site.toLowerCase()));
      const siteCustomerOf = (d: (typeof devices)[number]) => this.hierarchy.customerOfAsset(siteByCode.get(d.site.toLowerCase())?.id);
      const movable = tenantOwned.filter((d) => !!siteCustomerOf(d));
      // A gateway named for a vehicle that another gateway serves, or that serves (created) another vehicle.
      const vehiclesOf = (gateway: string) => devices.filter((v) => v.vehicle && v.gateway.toLowerCase() === gateway.toLowerCase());
      const misnamedGateways = named.flatMap((d) => {
        if (!d.nameAsset) {
          return [];
        }
        const serves = vehiclesOf(d.name).find((v) => v.name.toLowerCase() !== d.nameAsset.toLowerCase());
        if (serves) {
          return [item(d, [`named ${d.nameAsset}`], `serves ${serves.name}`)];
        }
        const vehicle = byName.get(d.nameAsset.toLowerCase());
        return vehicle && vehicle.lastGatewayId && vehicle.lastGatewayId !== d.id ? [item(d, [`named ${d.nameAsset}`], `served by ${nameOf(vehicle.lastGatewayId)}`)] : [];
      });
      checks.push(
        {
          id: "deviceTenantOwned",
          itemsTitle: "Devices",
          itemsIcon: "sensors",
          label: "Devices at a site, owned by the tenant",
          severity: "warning",
          items: tenantOwned.map((d) => item(d, [], `at ${siteText(d.site)}`)),
          ...(movable.length
            ? {
                fix: {
                  label: "Move to site customer",
                  run: () => {
                    const n = movable.length;
                    this.healthFixConfirm = {
                      heading: "Move to their site's customer?",
                      message: `${n === 1 ? "The device moves" : `${n} devices move`} to ${n === 1 ? "its" : "their"} site's customer, so the site's people see ${
                        n === 1 ? "it" : "them"
                      }.`,
                      confirmLabel: "Move",
                      items: movable.map((d) => ({ id: d.id, name: d.name })),
                      step: (i) => {
                        const customer = siteCustomerOf(byId.get(i.id)!);
                        return customer ? this.post(`/api/owner/CUSTOMER/${customer.id}/DEVICE/${i.id}`, []) : throwError(() => new Error("no site customer"));
                      },
                      done: "they're their site's customer's",
                    };
                  },
                },
              }
            : {}),
        },
        {
          // Only a name whose code is a site's: one that isn't a site's is the next check's.
          id: "deviceOtherSite",
          itemsTitle: "Devices",
          itemsIcon: "sensors",
          label: "Devices at another site than their name says",
          severity: "warning",
          items: named
            .filter((d) => !!d.nameSite && siteByCode.has(d.nameSite.toLowerCase()) && !!d.site && d.site.toLowerCase() !== d.nameSite.toLowerCase())
            .map((d) => item(d, [`named ${d.nameSite}`], `at ${siteText(d.site)}`)),
        },
        {
          // A code that's neither a Site's nor a vehicle's (the chain keeps a vehicle's as nameAsset) — a vehicle not made yet too.
          id: "deviceUnknownSite",
          itemsTitle: "Devices",
          itemsIcon: "sensors",
          label: "Devices named for a place that isn't one",
          severity: "warning",
          items: named
            .filter((d) => !!d.nameSite && !siteByCode.has(d.nameSite.toLowerCase()))
            .map((d) => item(d, [`named ${d.nameSite}`], d.site ? `at ${siteText(d.site)}` : "No site")),
        },
        {
          id: "gatewayOtherVehicle",
          itemsTitle: "Gateways",
          itemsIcon: "router",
          label: "Gateways named for a vehicle they don't serve",
          severity: "warning",
          items: misnamedGateways,
        },
        {
          id: "deviceOtherGateway",
          itemsTitle: "Devices",
          itemsIcon: "sensors",
          label: "Devices following another gateway than the one serving them",
          severity: "warning",
          items: otherGateway.map((d) => item(d, [`follows ${d.gateway}`], `served by ${nameOf(d.lastGatewayId)}`)),
          ...(otherGateway.length
            ? {
                fix: {
                  label: "Link to their gateway",
                  run: () => {
                    const n = otherGateway.length;
                    this.healthFixConfirm = {
                      heading: "Link to their gateway?",
                      message: `${n === 1 ? "The device follows" : `${n} devices follow`} the gateway serving ${n === 1 ? "it" : "them"} from now on — ${
                        n === 1 ? "its" : "their"
                      } site with it.`,
                      confirmLabel: "Link",
                      items: otherGateway.map((d) => ({ id: d.id, name: d.name })),
                      step: (i) => {
                        const d = byId.get(i.id)!;
                        return relinkGateway(this.ctx, d.id, byName.get(d.gateway.toLowerCase())?.id ?? null, d.lastGatewayId);
                      },
                      done: "they follow the gateway serving them",
                    };
                  },
                },
              }
            : {}),
        },
        {
          // A device its gateway created that a Site also links to itself: it gets its site from both — they agree only until the
          // gateway moves, then the device is at two sites.
          id: "devicePlacedTwice",
          itemsTitle: "Devices",
          itemsIcon: "sensors",
          label: "Devices linked to both a site and a gateway",
          severity: "warning",
          items: placedTwice.map((d) => item(d, [], [d.gateway || "Its gateway", d.site ? siteText(d.site) : ""].filter(Boolean).join(" · "))),
          ...(placedTwice.length
            ? {
                fix: {
                  label: "Unlink from their site",
                  run: () => {
                    const n = placedTwice.length;
                    this.healthFixConfirm = {
                      heading: "Unlink from their site?",
                      message: `${n === 1 ? "The device leaves" : `${n} devices leave`} the site that holds ${n === 1 ? "it" : "them"} and ${
                        n === 1 ? "goes" : "go"
                      } where ${n === 1 ? "its" : "their"} gateway is from now on.`,
                      confirmLabel: "Unlink",
                      items: placedTwice.map((d) => ({ id: d.id, name: d.name })),
                      step: (i) => placeDevice(this.ctx, i.id, null, this.healthSiteIds),
                      done: "they go where their gateway is",
                    };
                  },
                },
              }
            : {}),
        },
        {
          // A vehicle no gateway of its own created (served by a shared one, or not at all): it doesn't follow a gateway's site.
          id: "vehicleNoGateway",
          itemsTitle: "Vehicles",
          itemsIcon: "local_shipping",
          label: "Vehicles without their own gateway",
          severity: "info",
          items: devices
            .filter((d) => d.vehicle && !d.created)
            .map((d) => item(d, [], d.lastGatewayId && d.lastGatewayId !== d.id ? `served by ${nameOf(d.lastGatewayId)}` : "No gateway")),
        },
        {
          // Neither its name nor its deviceName read as <line>-<place>-<type>-<number> (a vehicle and a created device: their gateway's names).
          id: "deviceOffConvention",
          itemsTitle: "Devices",
          itemsIcon: "sensors",
          label: "Devices named off the convention",
          severity: "info",
          items: devices.filter((d) => !d.created && !d.vehicle && !d.nameLine).map((d) => item(d, [], d.profile)),
        },
        {
          id: "deviceNoPlace",
          itemsTitle: "Devices",
          itemsIcon: "sensors",
          label: "Devices with no site or market",
          severity: "warning",
          items: devices.filter((d) => !d.site && !d.market).map((d) => item(d, [], d.profile)),
        }
      );
    }
    checks.push(...this.hierarchyChecks());
    this.healthCache = { key, checks };
    return checks;
  }

  // -- the role panel (Access › Roles) -------------------------------------------------------------

  get selectedRoleId(): string | null {
    return this.rolePanelOpen && this.editingRole ? this.editingRole.id : null;
  }

  openAddRole(): void {
    this.openRole(null);
  }

  openEditRole(r: AccessRole): void {
    this.openRole(r);
  }

  closeRolePanel(): void {
    this.rolePanelOpen = false;
  }

  private openRole(r: AccessRole | null, tab = "role"): void {
    this.enter(r ? this.roleStop(r.id) : null);
    this.rolePanelTab = tab;
    this.editingRole = r;
    this.roleResetKey++;
    this.rolePanelOpen = true;
  }

  /** The other roles' names (each is unique). */
  get otherRoleNames(): string[] {
    return this.roles.filter((r) => r.id !== this.editingRole?.id).map((r) => r.label);
  }

  /** A role's role groups (the customer hierarchy's). */
  roleGroups(role: AccessRole): OrgGroup[] {
    return this.hierarchy.groups.filter((g) => g.level === role.id);
  }

  /**
   * What keeps a role from being deleted: a role group of it with members, a
   * user with it as their own — "" when none does, or it's the last role.
   */
  roleInUse(role: AccessRole): string {
    if (this.roles.length <= 1) {
      return "The last role can't be deleted.";
    }
    const groups = this.roleGroups(role).filter((g) => g.members.length > 0).length;
    const users = this.users.filter((u) => u.level === role.id).length;
    const parts = [groups ? `${groups} ${groups === 1 ? "group" : "groups"}` : "", users ? `${users} ${users === 1 ? "user" : "users"}` : ""].filter(Boolean);
    return parts.length ? `In use by ${parts.join(" and ")} — move them to another role first.` : "";
  }

  /** The role form's Save: the roles saved on the access owner (`accessRoles`), this one made or changed. */
  submitRole(draft: AccessRoleDraft): void {
    if (this.editingRole?.default) {
      this.notices.error("A default role can't be changed.");
      return;
    }
    if (!this.loaded) {
      this.notices.error("Access is still loading — save once it's in.");
      return;
    }
    const before = this.editingRole;
    const role: AccessRole = before ? { ...before, ...draft } : { ...draft, id: newRoleId(draft.label, this.roles), default: false, createdTime: Date.now() };
    const roles = before ? this.roles.map((r) => (r.id === before.id ? role : r)) : [...this.roles, role];
    this.saving = true;
    this.changed();
    this.saveRoles(roles)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving = false;
          this.roles = roles;
          this.editingRole = role;
          this.roleResetKey++;
          this.notices.success(`Role ${role.label} ${before ? "saved" : "created"}`);
          this.changed();
        },
        error: (err) => this.failed(err, "Couldn't save the role"),
      });
  }

  /** The roles saved on the access owner (`accessRoles`). */
  private saveRoles(roles: AccessRole[]): Observable<unknown> {
    return this.post(`/api/plugins/telemetry/CUSTOMER/${this.ownerId}/attributes/SERVER_SCOPE`, { [ROLES_KEY]: roles });
  }

  /** "Delete role": confirmed first — only one nothing uses ({@link roleInUse}). */
  askDeleteRole(role: AccessRole): void {
    const blocked = role.default ? "A default role can't be deleted." : this.roleInUse(role);
    if (blocked) {
      this.notices.error(blocked);
      return;
    }
    this.deleteRoleConfirm = role;
  }

  get deleteRoleMessage(): string {
    const r = this.deleteRoleConfirm;
    return r ? `Role ${r.label} will be deleted.` : "";
  }

  /** The role taken off the list. */
  confirmDeleteRole(): void {
    const role = this.deleteRoleConfirm;
    this.deleteRoleConfirm = null;
    if (!role || role.default || this.roleInUse(role)) {
      return;
    }
    const roles = this.roles.filter((r) => r.id !== role.id);
    this.saving = true;
    this.changed();
    this.saveRoles(roles)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.saving = false;
          this.roles = roles;
          this.rolePanelOpen = false;
          this.notices.success(`Role ${role.label} deleted`);
          this.changed();
        },
        error: (err) => this.failed(err, "Couldn't delete the role"),
      });
  }

  // -- the user panels ---------------------------------------------------------------------------

  get userTabs(): SegmentOption[] {
    return USER_TABS;
  }

  get addUserTabs(): SegmentOption[] {
    return ADD_USER_TABS;
  }

  get selectedUserId(): string | null {
    return this.userPanelOpen && this.editingUser ? this.editingUser.id : null;
  }

  openUser(u: AccessUser): void {
    this.enter(this.userStop(u.id));
    this.editingUser = u;
    this.userResetKey++;
    this.userPanelOpen = true;
  }

  openAddUser(): void {
    this.enter(null);
    this.addUserResetKey++;
    this.addUserOpen = true;
  }

  closeUserPanels(): void {
    this.userPanelOpen = false;
    this.addUserOpen = false;
  }

  /**
   * A user's details applied: the name and email (read-modify-write); their home the default home ({@link applyHomes}).
   * Other plants or another role: the role group they become ({@link applyUserInHierarchy}).
   */
  submitUser(
    user: AccessUser,
    v: {
      email: string;
      firstName: string;
      lastName: string;
      /** A Tenant scope user's access groups picked (the tenant's other user groups). */
      groupIds: string[];
      /** The plants they have access to. */
      plantIds: string[];
      level: AccessLevel;
      accessChanged?: boolean;
      /** The Tenant scope picked: a tenant-level user (one of the owner's picking it — or a Tenant scope user leaving it — moves). */
      tenant?: boolean;
      /** A Tenant scope user's role: the tenant user group picked. */
      tenantRole?: string;
    }
  ): void {
    if (!!v.tenant !== user.tenant) {
      this.moveUser(user, v);
      return;
    }
    if (user.tenant) {
      this.applyTenantUser(user, v);
      return;
    }
    if (!v.accessChanged) {
      this.applyDetails(user, v);
      return;
    }
    const problem = this.placementProblem(v.plantIds);
    if (problem) {
      this.notices.error(problem);
      return;
    }
    this.applyUserInHierarchy(user, v);
  }

  /** Why a user can't be placed for these plants yet ("" none): the Organization or the customers still loading, no plants picked. */
  private placementProblem(plantIds: string[]): string {
    if (!this.ready) {
      return "The Organization is still loading — try again once it's in.";
    }
    if (!this.hierarchy.loaded) {
      return "The customers are still loading — try again once they're in.";
    }
    return plantIds.length ? "" : "Pick the plants the user has access to.";
  }

  /**
   * A new user in the customer hierarchy: made in the customer their plants and role put them in, in its role group
   * (made on first use, {@link OrgStore.ensureGroup}), opening on the default home; their scope and level saved; then
   * signed in as {@link addUser} does.
   */
  private addUserInHierarchy(v: { email: string; firstName: string; lastName: string; signIn?: "google" | "password"; sendActivationMail: boolean; plantIds: string[]; level: AccessLevel }): void {
    const target = this.hierarchy.targetFor(v.plantIds, v.level);
    if (!target) {
      this.notices.error("Those plants have no customer yet — see Access › Health.");
      return;
    }
    this.saving = true;
    this.changed();
    const scope = this.userScopeOf(target, v.plantIds);
    this.hierarchy
      .ensureGroup(target)
      .pipe(
        switchMap((group) => this.defaultHome().pipe(map((home) => ({ group, home })))),
        switchMap(({ group, home }) => {
          const body = {
            email: v.email,
            firstName: v.firstName || undefined,
            lastName: v.lastName || undefined,
            authority: "CUSTOMER_USER",
            tenantId: { entityType: "TENANT", id: this.ctx.currentUser?.tenantId },
            customerId: { entityType: "CUSTOMER", id: group.ownerId },
            additionalInfo: home ? homeInfo(null, home) : {},
          };
          const params: Record<string, string> = {
            sendActivationMail: v.signIn !== "google" && v.sendActivationMail ? "true" : "false",
            entityGroupIds: group.id,
          };
          return this.post<{ id: TbId; email: string }>("/api/user", body, params).pipe(
            tap((user) => (group.members = [...group.members, user.id.id]))
          );
        }),
        switchMap((user) => this.saveUserScope(user.id.id, scope, v.level).pipe(map(() => user))),
        switchMap((user) => this.afterCreate(user, v)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (made) => this.created(made),
        error: (err) => this.failed(err, "Couldn't add the user"),
      });
  }

  /**
   * A user's access applied in the customer hierarchy: their details, then their owner changed to the place's customer
   * where it differs (ThingsBoard empties their groups with it) and its role group joined, their other role groups of
   * that customer left; their scope and level saved, their home written.
   */
  private applyUserInHierarchy(user: AccessUser, v: { email: string; firstName: string; lastName: string; plantIds: string[]; level: AccessLevel }): void {
    const target = this.hierarchy.targetFor(v.plantIds, v.level);
    if (!target) {
      this.notices.error("Those plants have no customer yet — see Access › Health.");
      return;
    }
    const scope = this.userScopeOf(target, v.plantIds);
    this.saving = true;
    this.changed();
    this.details$(user, v)
      .pipe(
        switchMap(() => this.hierarchy.ensureGroup(target)),
        switchMap((group) => this.hierarchy.placeUser(user.id, user.customerId ?? this.ownerId, group)),
        switchMap(() => this.saveUserScope(user.id, scope, v.level)),
        switchMap(() => this.applyHomes([user.id])),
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

  /** A user's name and email saved where they changed (their record read first); nothing to save: done at once. */
  private details$(user: AccessUser, v: { email: string; firstName: string; lastName: string }): Observable<unknown> {
    const changed = v.email !== user.email || v.firstName !== user.firstName || v.lastName !== user.lastName;
    return changed
      ? this.get<any>(`/api/user/${user.id}`).pipe(
          switchMap((full) => this.postUser({ ...full, email: v.email, firstName: v.firstName || null, lastName: v.lastName || null }))
        )
      : of(null);
  }

  /** A user's details alone (their access as it is): their name and email, then their home (the default home, if it isn't yet). */
  private applyDetails(user: AccessUser, v: { email: string; firstName: string; lastName: string }): void {
    const changed = v.email !== user.email || v.firstName !== user.firstName || v.lastName !== user.lastName;
    if (!changed) {
      this.userResetKey++;
      this.changed();
      return;
    }
    this.saving = true;
    this.details$(user, v)
      .pipe(
        switchMap(() => this.applyHomes([user.id])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.saving = false;
          this.notices.success("Changes applied");
          this.loadGroups();
        },
        error: (err) => this.failed(err, "Couldn't apply the changes"),
      });
  }

  /**
   * A new user: a Tenant scope one, or one of the customer hierarchy — made in the customer their plants and role put
   * them in, in its role group ({@link addUserInHierarchy}), opening on the default home (Home, full screen); their scope
   * and level saved; then — signing in with Google — the account activated at once ({@link activateAccount}), else the
   * activation link, unless it was emailed.
   */
  addUser(v: {
    email: string;
    firstName: string;
    lastName: string;
    signIn?: "google" | "password";
    sendActivationMail: boolean;
    /** The plants they have access to. */
    plantIds: string[];
    level: AccessLevel;
    tenant?: boolean;
    tenantRole?: string;
  }): void {
    if (v.tenant) {
      this.addTenantUser(v);
      return;
    }
    if (this.saving || !this.ownerId) {
      return;
    }
    const problem = this.placementProblem(v.plantIds);
    if (problem) {
      this.notices.error(problem);
      return;
    }
    this.addUserInHierarchy(v);
  }

  /**
   * A new user made: signing in with Google, the account activated now
   * ({@link activateAccount}: a failure is said, the user kept); else the
   * activation link to pass on, unless it was emailed.
   */
  private afterCreate(
    user: { id: TbId; email: string },
    v: { signIn?: "google" | "password"; sendActivationMail: boolean }
  ): Observable<{ user: { id: TbId; email: string }; dialog: { link: string; ttl: string } | null; activateError: unknown }> {
    if (v.signIn === "google") {
      return this.activateAccount(user.id.id).pipe(
        map(() => ({ user, dialog: null, activateError: null as unknown })),
        catchError((err) => of({ user, dialog: null, activateError: err ?? new Error("") }))
      );
    }
    return v.sendActivationMail
      ? of({ user, dialog: null, activateError: null })
      : this.activationLink(user.id.id).pipe(
          map((dialog) => ({ user, dialog, activateError: null as unknown })),
          catchError(() => of({ user, dialog: null, activateError: null }))
        );
  }

  /** A new user made ({@link afterCreate}): its toast ("User added"), the panel closed, the lists read again. */
  private created(made: { dialog: { link: string; ttl: string } | null; activateError: unknown }): void {
    this.saving = false;
    const { dialog, activateError } = made;
    if (activateError) {
      const why = apiMessage(activateError);
      this.notices.error(`User added, but couldn't be activated: ${/[.!?]$/.test(why) ? why : `${why}.`} Use Activate on their panel.`);
    } else {
      this.notices.success("User added");
    }
    this.addUserOpen = false;
    this.activationDialog = dialog;
    this.loadGroups();
  }

  /**
   * A Tenant scope user's details applied: the name and email (read-modify-write), their role — moved from their old
   * default tenant user group to the one picked — and their access groups (the tenant's other user groups) joined / left.
   */
  private applyTenantUser(user: AccessUser, v: { email: string; firstName: string; lastName: string; tenantRole?: string; groupIds: string[] }): void {
    const detailsChanged = v.email !== user.email || v.firstName !== user.firstName || v.lastName !== user.lastName;
    const was = this.tenantRoleOf(user);
    const role = v.tenantRole ?? was;
    const steps: Observable<unknown>[] = [];
    if (detailsChanged) {
      steps.push(
        this.get<any>(`/api/user/${user.id}`).pipe(
          switchMap((full) => this.postUser({ ...full, email: v.email, firstName: v.firstName || null, lastName: v.lastName || null }))
        )
      );
    }
    if (role && role !== was) {
      // Into the new group first, so they're never in none.
      steps.push(
        this.post(`/api/entityGroup/${role}/addEntities`, [user.id]).pipe(
          switchMap(() => (was ? this.post(`/api/entityGroup/${was}/deleteEntities`, [user.id]) : of(null)))
        )
      );
    }
    const others = new Set(this.tenantGroupOptions.map((o) => o.id));
    const had = this.tenantAccessGroupsOf(user);
    const picked = v.groupIds.filter((id) => others.has(id));
    steps.push(...picked.filter((id) => !had.includes(id)).map((id) => this.post(`/api/entityGroup/${id}/addEntities`, [user.id])));
    steps.push(...had.filter((id) => !picked.includes(id)).map((id) => this.post(`/api/entityGroup/${id}/deleteEntities`, [user.id])));
    if (!steps.length) {
      this.userResetKey++;
      this.changed();
      return;
    }
    this.userAction(forkJoin(steps), "Changes applied", "Couldn't apply the changes", true);
  }

  /** A user the viewer may move between the owner and the tenant (their scope to or from Tenant): a tenant administrator's view, never their own. */
  canMoveUser(user: AccessUser | null): boolean {
    return !!user && this.manageTenant && !this.isSelf(user);
  }

  /**
   * A user moved between the customer hierarchy and the tenant (their scope to or from Tenant) — ThingsBoard's change of
   * owner, which takes them out of the old owner's groups: to the tenant, their tenant user group (their role) and the
   * tenant groups picked, their scope and level removed; to the hierarchy, the customer their plants and role put them
   * in and its role group ({@link OrgStore.placeUser}), their scope and level saved, then their home — the default home
   * ({@link applyHomes}). ThingsBoard sets the new side's authority itself; their record then takes their details.
   */
  private moveUser(
    user: AccessUser,
    v: {
      email: string;
      firstName: string;
      lastName: string;
      groupIds: string[];
      plantIds: string[];
      level: AccessLevel;
      tenant?: boolean;
      tenantRole?: string;
    }
  ): void {
    const tenantId = this.ctx.currentUser?.tenantId ?? "";
    const toTenant = !!v.tenant;
    if (this.saving) {
      return;
    }
    if (!this.canMoveUser(user) || !tenantId || !this.ownerId) {
      this.notices.error(this.isSelf(user) ? "You can't move your own account." : "Only a tenant administrator can move a user to or from the tenant.");
      return;
    }
    const role = toTenant ? this.tenantGroups.find((g) => g.role && g.id === v.tenantRole) : undefined;
    if (toTenant && !role) {
      this.notices.error("Pick the user's role.");
      return;
    }
    const problem = toTenant ? "" : this.placementProblem(v.plantIds);
    if (problem) {
      this.notices.error(problem);
      return;
    }
    const place = toTenant ? null : this.hierarchy.targetFor(v.plantIds, v.level);
    if (!toTenant && !place) {
      this.notices.error("Those plants have no customer yet — see Access › Health.");
      return;
    }
    this.saving = true;
    this.changed();
    const tenantOthers = new Set(this.tenantGroupOptions.map((o) => o.id));
    const target: Observable<{ where: string }> = toTenant
      ? this.post(`/api/owner/TENANT/${tenantId}/USER/${user.id}`, [role!.id, ...v.groupIds.filter((id) => tenantOthers.has(id))]).pipe(map(() => ({ where: role!.name })))
      : this.hierarchy.ensureGroup(place!).pipe(
          switchMap((group) => this.hierarchy.placeUser(user.id, null, group).pipe(map(() => group))),
          switchMap((group) => this.saveUserScope(user.id, this.userScopeOf(place!, v.plantIds), v.level).pipe(map(() => ({ where: group.name }))))
        );
    let where = "";
    target
      .pipe(
        // Their record as moved: their details — a tenant-level user opening where ThingsBoard opens them (the
        // access's home taken off, as a new one's); one of the owner's, on the default home (written after).
        switchMap((t) =>
          this.get<any>(`/api/user/${user.id}`).pipe(
            switchMap((full) => {
              const info: Record<string, any> = { ...(full.additionalInfo ?? {}) };
              if (toTenant) {
                ACCESS_HOME_KEYS.forEach((k) => delete info[k]);
              }
              const write =
                full.email !== v.email ||
                (full.firstName ?? "") !== v.firstName ||
                (full.lastName ?? "") !== v.lastName ||
                JSON.stringify(info) !== JSON.stringify(full.additionalInfo ?? {});
              return write
                ? this.postUser({ ...full, email: v.email, firstName: v.firstName || null, lastName: v.lastName || null, additionalInfo: info })
                : of(null);
            }),
            map(() => t)
          )
        ),
        switchMap((t) => {
          where = t.where;
          if (toTenant) {
            return this.clearUserScope(user.id);
          }
          // They land on the default home.
          return this.applyHomes([user.id]);
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.saving = false;
          this.notices.success(`${accessUserName(user)} moved to ${toTenant ? "the tenant" : this.ownerTitle} — in ${where}`);
          this.loadUsers();
        },
        error: (err) => {
          this.failed(err, "Couldn't move the user");
          this.loadUsers(); // as far as it got
        },
      });
  }

  /** A user's scope and level removed (their server attributes — every key a scope is saved under): a tenant-level user has none. */
  private clearUserScope(userId: string): Observable<unknown> {
    const keys = [...Object.keys(scopeAttributes(EVERYTHING, () => "")), "level"];
    return this.ctx.attributeService.deleteEntityAttributes(
      { entityType: EntityType.USER, id: userId },
      AttributeScope.SERVER_SCOPE,
      keys.map((key) => ({ key, value: null })),
      QUIET_REQUEST
    );
  }

  /**
   * A new Tenant scope user: a tenant-level user of ThingsBoard in the tenant user group picked (their role — the
   * administrators' or the users'); then, as an owner's user's ({@link afterCreate}), activated for Google or the activation link.
   */
  private addTenantUser(v: { email: string; firstName: string; lastName: string; signIn?: "google" | "password"; sendActivationMail: boolean; tenantRole?: string }): void {
    const tenantId = this.ctx.currentUser?.tenantId;
    const role = this.tenantGroups.find((g) => g.id === v.tenantRole);
    if (this.saving || !tenantId || !this.manageTenant) {
      return;
    }
    if (!role) {
      this.notices.error("Pick the user's role.");
      return;
    }
    this.saving = true;
    this.changed();
    const body = {
      email: v.email,
      firstName: v.firstName || undefined,
      lastName: v.lastName || undefined,
      authority: "TENANT_ADMIN",
      tenantId: { entityType: "TENANT", id: tenantId },
      additionalInfo: {},
    };
    const sendMail = v.signIn !== "google" && v.sendActivationMail;
    this.post<{ id: TbId; email: string }>("/api/user", body, { sendActivationMail: sendMail ? "true" : "false", entityGroupIds: role.id })
      .pipe(
        switchMap((user) => this.afterCreate(user, v)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (made) => this.created(made),
        error: (err) => this.failed(err, "Couldn't add the user"),
      });
  }

  /** The viewer's own account (their own can't be disabled, deleted or logged in as here). */
  isSelf(user: AccessUser): boolean {
    return user.id === this.ctx.currentUser?.userId;
  }

  setUserEnabled(user: AccessUser, enabled: boolean): void {
    if (!enabled && this.isSelf(user)) {
      this.notices.error("You can't disable your own account.");
      return;
    }
    this.userAction(
      this.post(`/api/user/${user.id}/userCredentialsEnabled`, null, { userCredentialsEnabled: String(enabled) }),
      enabled ? "Account enabled" : "Account disabled",
      enabled ? "Couldn't enable the account" : "Couldn't disable the account",
      true
    );
  }

  /** The account being activated (its panel's Activate shows "Activating" meanwhile), "" none. */
  activatingUserId = "";

  /** An account never activated, turned on for Google sign-in ({@link activateAccount}): it shows Active, its sessions renew. */
  activateUser(user: AccessUser): void {
    this.activatingUserId = user.id;
    this.changed();
    this.userAction(
      this.activateAccount(user.id).pipe(finalize(() => (this.activatingUserId = ""))),
      "User activated",
      "Couldn't activate the account",
      true,
      // Shown activated at once (the reload follows): its Activate gone, its status Active.
      () => {
        for (const u of [this.users.find((x) => x.id === user.id), this.editingUser?.id === user.id ? this.editingUser : null]) {
          if (u) {
            u.activated = true;
            u.enabled = true;
          }
        }
        const own = this.ownRecords.get(user.id);
        this.ownRecords.set(user.id, { lastLoginTs: own?.lastLoginTs ?? user.lastLoginTs, activated: true, enabled: true });
        this.users = [...this.users];
      }
    );
  }

  resendActivation(user: AccessUser): void {
    this.userAction(this.post("/api/user/sendActivationMail", null, { email: user.email }), `Activation email sent to ${user.email}`, "Couldn't send the activation email");
  }

  showActivationLink(user: AccessUser): void {
    this.saving = true;
    this.activationLink(user.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (dialog) => {
          this.saving = false;
          this.activationDialog = dialog;
          this.changed();
        },
        error: (err) => this.failed(err, "Couldn't get the activation link"),
      });
  }

  askDeleteUser(user: AccessUser): void {
    if (this.isSelf(user)) {
      this.notices.error("You can't delete your own account.");
      return;
    }
    this.deleteUserConfirm = user;
  }

  get deleteUserMessage(): string {
    const u = this.deleteUserConfirm;
    return u ? `${u.email} loses access to every app. The account and its history are removed from ThingsBoard.` : "";
  }

  confirmDeleteUser(): void {
    const user = this.deleteUserConfirm;
    this.deleteUserConfirm = null;
    if (!user) {
      return;
    }
    this.userAction(this.ctx.http.delete(`/api/user/${user.id}`, this.options()), `${user.email} deleted`, "Couldn't delete the user", true, () => {
      this.userPanelOpen = false;
    });
  }

  /**
   * The viewer may log in as this user: ThingsBoard's `IMPERSONATE` on users —
   * generic (a tenant administrator's `ALL`), or on one of the user's groups (a
   * tenant-level user's too: ThingsBoard PE lets a tenant administrator log in as
   * another tenant administrator or tenant user, as its own Users page does). A
   * customer user (a group's manager) usually may not; nobody as themself. When
   * the permissions couldn't be read: a tenant administrator may.
   */
  canLoginAs(user: AccessUser): boolean {
    if (this.isSelf(user)) {
      return false;
    }
    const p = this.viewerPermissions;
    if (!p) {
      return this.ctx.currentUser?.authority === "TENANT_ADMIN";
    }
    const grants = (ops: string[] | undefined) => !!ops && (ops.includes("ALL") || ops.includes("IMPERSONATE"));
    const groups = user.tenant ? user.tenantGroupIds : user.groupIds;
    return grants(p.generic["USER"]) || grants(p.generic["ALL"]) || groups.some((id) => grants(p.groups[id]?.operations));
  }

  /**
   * ThingsBoard's "Login as user": the user's session replaces this one — any
   * user the viewer may impersonate, activated or not (as ThingsBoard's own
   * Users page). The token is fetched quietly (ThingsBoard's own `loginAsUser`
   * would also pop its "Permission Denied" dialog over the toast), then handed
   * to its auth service as its own login-as does.
   */
  loginAs(user: AccessUser): void {
    if (this.saving || !this.canLoginAs(user)) {
      return;
    }
    this.saving = true;
    this.get<{ token: string; refreshToken: string }>(`/api/user/${user.id}/token`)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (login) => {
          this.saving = false;
          this.ctx.authService.setUserFromJwtToken(login.token, login.refreshToken, true);
        },
        error: (err) => this.failed(err, `Couldn't log in as ${user.email}`),
      });
  }

  /** The viewer's own permissions, read once (a failure: null — see {@link canLoginAs}). */
  private loadViewerPermissions(): void {
    if (this.viewerPermissionsAsked) {
      return;
    }
    this.viewerPermissionsAsked = true;
    this.get<{ userPermissions?: { genericPermissions?: Record<string, string[]>; groupPermissions?: Record<string, { operations?: string[] }> } }>(
      "/api/permissions/allowedPermissions"
    )
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((allowed) => {
        const up = allowed?.userPermissions;
        this.viewerPermissions = up ? { generic: up.genericPermissions ?? {}, groups: up.groupPermissions ?? {} } : null;
        this.changed();
      });
  }

  private userAction(call: Observable<unknown>, ok: string, fail: string, reload = false, after?: () => void): void {
    this.saving = true;
    call.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.saving = false;
        this.notices.success(ok);
        after?.();
        if (reload) {
          this.loadUsers();
        }
        this.changed();
      },
      error: (err) => this.failed(err, fail),
    });
  }

  private failed(err: unknown, title: string): void {
    this.saving = false;
    this.notices.error(`${title}${apiMessage(err)}`);
    this.changed();
  }

  /** Activate an account without its user, for Google sign-in ({@link activateAccount} — account-activation.ts). */
  private activateAccount(userId: string): Observable<unknown> {
    return activateAccount(this.ctx.http, userId);
  }

  /** The activation link with its time to live ("23 hours 56 minutes"); the plain link when the info has none. */
  private activationLink(userId: string): Observable<ActivationLink> {
    return readActivationLink(this.ctx.http, userId);
  }

  // -- http -------------------------------------------------------------------------------------------

  private options(params?: Record<string, string>): { headers: any; params: any } {
    return defaultHttpOptionsFromConfig({ ...QUIET_REQUEST, queryParams: params });
  }

  private get<T>(url: string, params?: Record<string, string>): Observable<T> {
    return this.ctx.http.get<T>(url, this.options(params));
  }

  private post<T = unknown>(url: string, body: unknown, params?: Record<string, string>): Observable<T> {
    return this.ctx.http.post<T>(url, body, this.options(params));
  }

  /**
   * A user's record saved (read just before): a record changed meanwhile —
   * the viewer's own, saved by their Account page or alarm notifications —
   * comes back as the step's error (its toast), never ThingsBoard's
   * "already changed by someone else" dialog ({@link quietWriteOptions}).
   */
  private postUser<T = unknown>(user: unknown): Observable<T> {
    return this.ctx.http.post<T>("/api/user", user, quietWriteOptions());
  }

  /** Every page of a paged list. */
  private pages<T>(url: string, params: Record<string, string> = {}): Observable<T[]> {
    const page = (n: number): Observable<T[]> =>
      this.get<{ data: T[]; hasNext: boolean }>(url, { pageSize: "500", page: String(n), ...params }).pipe(
        switchMap((p) => (p?.hasNext ? page(n + 1).pipe(map((rest) => [...(p.data ?? []), ...rest])) : of(p?.data ?? [])))
      );
    return page(0);
  }
}

/** The Role filter's value for a Tenant scope user's role: the prefix, then the tenant user group's id. */
const TENANT_ROLE_FACET = "tenant:";

/** {@link AccessStore.facetOptions}: each filter box's options, counted. */
export interface AccessFacetOptions {
  levels: FilterListOption[];
  scopes: FilterListOption[];
  productLines: FilterListOption[];
  markets: FilterListOption[];
  /** Users and Groups: the Sites tree (in the Market filter's place). */
  sites: FilterListOption[];
  /** Roles: the actions grid's rows (Devices, Assets, …). */
  actions: FilterListOption[];
}



/** Facet values pass a filter: each of `facets` picked (none: any) has one of the values — but `skip`. */
/** Each facet's picks (none: any) — an item covering every value of a facet ({@link ALL_FACET_VALUES}: a regional group's product
 *  lines and markets) passes any pick of it. */
function facetsPass(values: Record<AccessFacet, string[]>, filter: AccessFilter, facets: AccessFacet[], skip?: AccessFacet): boolean {
  return facets.every((k) => k === skip || !filter[k].length || values[k].some((v) => v === ALL_FACET_VALUES || filter[k].includes(v)));
}


/** Access › Health before what it checks is in: no checks — one array, never a fresh one ({@link AccessStore.health}). */
const NO_HEALTH_CHECKS: AccessHealthCheck[] = [];


/** Run the steps a few at a time, a failure not stopping the rest (each told to `onError`): how many failed. */
/** The keys of a user's additional info the access writes for where they open ({@link homeInfo}) — and older access's, {@link OLD_HOME_KEYS}. */
const ACCESS_HOME_KEYS = ["homeDashboardId", "homeDashboardHideToolbar", "defaultDashboardId", "defaultDashboardFullscreen", ...OLD_HOME_KEYS];

/** A user's additional info opening on `home` (the default home: full screen, its toolbar shown) — an older "Opens on" dropped. */
function homeInfo(info: Record<string, any> | null | undefined, home: string): Record<string, any> {
  const next: Record<string, any> = {
    ...(info ?? {}),
    homeDashboardId: home,
    homeDashboardHideToolbar: false,
    defaultDashboardId: home,
    defaultDashboardFullscreen: true,
  };
  OLD_HOME_KEYS.forEach((k) => delete next[k]);
  return next;
}

/** A user's additional info differing from {@link homeInfo} past the home itself: an older "Opens on" still there, or the home's toolbar hidden. */
function homeOutdated(info: Record<string, any>): boolean {
  return OLD_HOME_KEYS.some((k) => k in info) || info.homeDashboardHideToolbar === true;
}

function runSteps(steps: Observable<unknown>[], onError?: (err: unknown) => void): Observable<number> {
  if (!steps.length) {
    return of(0);
  }
  return from(steps).pipe(
    mergeMap(
      (step) =>
        step.pipe(
          map(() => 0),
          catchError((err) => {
            onError?.(err);
            return of(1);
          })
        ),
      4
    ),
    toArray(),
    map((results) => results.reduce((n, x) => n + x, 0))
  );
}

/** A new role's id: its name as a slug ("qc-technician"), unique among the roles (the groups and users name it). */
function newRoleId(label: string, roles: AccessRole[]): string {
  const base =
    label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "role";
  const taken = new Set(roles.map((r) => r.id));
  let id = base;
  for (let n = 2; taken.has(id); n++) {
    id = `${base}-${n}`;
  }
  return id;
}

/** What a user's own record says (`/api/user/{id}`), over what a listing says. */
interface OwnRecord {
  lastLoginTs: number | null;
  activated: boolean;
  enabled: boolean;
}

