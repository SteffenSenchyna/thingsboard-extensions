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

import { ChangeDetectorRef, Component, DestroyRef, DoCheck, EventEmitter, Input, OnChanges, Output, SimpleChanges, inject } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { CommonModule } from "@angular/common";
import { SharedModule } from "@shared/public-api";
import { DataTableCellDirective, DataTableComponent } from "../../data-table/data-table.component";
import { TableLinksComponent } from "../../table-links/table-links.component";
import { TableCountComponent } from "../../table-count/table-count.component";
import { StatusPillComponent } from "../../status-pill/status-pill.component";
import { TipDirective } from "../../tip/tip.directive";
import { createdCells, formatDateTime } from "../../time-format";
import { AssetRow, codedAssets } from "../../organization/organization.models";
import {
  ACCESS_ACTION_ROWS,
  ACCESS_USERS_PAGE_LISTS,
  accessSectionOf,
  ACCESS_HEALTH_COLUMNS,
  AccessHealthCheck,
  ACCESS_SCOPE_TYPES,
  TENANT_SCOPE_TYPE,
  AccessPage,
  AccessRole,
  AccessScope,
  AccessUser,
  accessScopeType,
  completeScope,
  roleScopeText,
  scopeLabel,
} from "../access.models";
import { AccessStore } from "../access-store";
import { DashboardRootDirective } from "../../dashboard/dashboard-root.directive";
import { SegmentedControlComponent, SegmentOption } from "../../segmented-control/segmented-control.component";
import { DashboardLoadingComponent, FirstLoads, firstLoadsOf } from "../../dashboard-loading/dashboard-loading.component";

/**
 * The Settings page's Access (shared by the dashboards), a list each
 * ({@link page}). The **Users** page holds two, switched by the button group
 * atop its filters ("Users | Groups", `tb-access-filters`): the **users** —
 * the access owner's, with their role and plants; a row opens one (its
 * details, and Manage: log in as them, activation, sign-in, delete), "Create
 * new" adds one — and the **customers** — the customer hierarchy (WCAN, its
 * markets, their sites) with each one's role groups and members. Then the
 * **Roles** — the templates of access: what each may do, its role groups'
 * members; a row edits one, "Create new" adds one. Everything is done by the
 * {@link AccessStore}; its panels and dialogs show with `tb-access-panels` in
 * the dashboard root.
 */
@Component({
  selector: "tb-access-settings",
  templateUrl: "./access-settings.component.html",
  styleUrls: ["./access-settings.component.scss"],
  standalone: true,
  imports: [
    DashboardLoadingComponent,
    CommonModule,
    SharedModule,
    DataTableCellDirective,
    DataTableComponent,
    TableLinksComponent,
    StatusPillComponent,
    TableCountComponent,
    TipDirective,
    SegmentedControlComponent,
  ],
})
export class AccessSettingsComponent implements OnChanges, DoCheck {
  /** The loading page: the groups, the users, each the first time it shows (kept on the store: the component is made anew per visit). */
  get firstLoads(): FirstLoads {
    return firstLoadsOf(this.store);
  }

  @Input() store!: AccessStore;
  @Input() page: AccessPage = "groups";
  /** A phone: the Users page's other list picked in its button group atop the page — its section ("accessUsers" / "accessGroups"). */
  @Output() sectionChange = new EventEmitter<string>();
  /** The Users page's lists, each its icon and name — on a phone atop the page (wider: atop its filters, `tb-access-filters`). */
  readonly listOptions: SegmentOption[] = ACCESS_USERS_PAGE_LISTS.map((l) => ({ id: l.page, label: l.label, icon: l.icon }));
  /** The dashboard's root: whether it's laid out for a phone. */
  private readonly root = inject(DashboardRootDirective, { optional: true });

  constructor() {
    const cd = inject(ChangeDetectorRef);
    this.root?.changes.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(() => cd.detectChanges());
  }

  /** A phone's Users page: its button group atop the page (as QC Lab's views), not in the filters' sheet. */
  get phoneLists(): boolean {
    return !!this.root?.phone && ACCESS_USERS_PAGE_LISTS.some((l) => l.page === this.page);
  }

  pickList(page: AccessPage): void {
    if (page !== this.page) {
      this.sectionChange.emit(accessSectionOf(page));
    }
  }

  userRows: Record<string, any>[] = [];
  roleRows: Record<string, any>[] = [];
  /** Access › Health: a row a check — its failing items counted; fine ones last. */
  healthRows: Record<string, any>[] = [];
  readonly healthColumns = ACCESS_HEALTH_COLUMNS;
  private seenHealth?: AccessHealthCheck[];

  private seen: {
    users?: AccessUser[];
    sites?: unknown;
    markets?: unknown;
    productLines?: unknown;
    userFilter?: unknown;
    roles?: unknown;
    roleFilter?: unknown;
  } = {};

  /** Another list (the Users page's Users / Groups, Roles): its columns and sort as the user picked them (read once). */
  ngOnChanges(changes: SimpleChanges): void {
    if (changes["page"] || changes["store"]) {
      this.store?.columnsOf(this.page).load();
      this.store?.savedSortOf(this.page).load();
      if (this.page === "health") {
        // The devices, for the checks on their names.
        this.store?.loadHealthDevices();
      }
    }
  }

  ngDoCheck(): void {
    const s = this.store;
    if (!s) {
      return;
    }
    if (this.page === "groups") {
      this.refreshCustomers();
    }
    // The checks (their own cache says when they change): failing ones first, by how bad.
    const health = this.page === "health" ? s.health : this.seenHealth;
    if (health && health !== this.seenHealth) {
      this.seenHealth = health;
      const order = { error: 0, warning: 1, info: 2 };
      this.healthRows = health
        .map((c) => {
          const n = c.items.length;
          return {
            id: c.id,
            check: c,
            label: c.label,
            count: n,
            order: n ? order[c.severity] : 3,
            status: n ? (c.severity === "error" ? "Fix" : c.severity === "warning" ? "Check" : "Note") : "OK",
            tone: n ? (c.severity === "error" ? "error" : c.severity === "warning" ? "warning" : "neutral") : "success",
            icon: n ? (c.severity === "error" ? "error" : c.severity === "warning" ? "warning" : "info") : "check_circle",
          };
        })
        .sort((a, b) => a.order - b.order || b.count - a.count);
    }
    const org = s.org;
    const changed =
      s.users !== this.seen.users ||
      org.sites.rows !== this.seen.sites ||
      org.markets.rows !== this.seen.markets ||
      org.productLines.rows !== this.seen.productLines ||
      s.userFilter !== this.seen.userFilter ||
      s.roles !== this.seen.roles ||
      s.roleFilter !== this.seen.roleFilter;
    if (!changed) {
      return;
    }
    const names = new Map<string, string>();
    [...org.productLines.rows, ...org.markets.rows, ...org.sites.rows].forEach((a) => names.set(a.id, a.label || a.name));
    /**
     * Assets by their names (their codes), in their codes' order, their labels for the bubble ("" when they're the names, or none): "All"
     * where the scope takes every one. A longer list than `CELL_LIST_MAX` shows its first few and how many more ("4B01, 4B02, 4B04
     * +7"), the bubble the whole list, each by its label and code ("Richmond Lab (4R20), …") — searched with the cell, so every one is found.
     */
    const coded = (rows: AssetRow[], ids: (string | null | undefined)[]): { text: string; label: string } =>
      ids.some((id) => !!id) ? codedAssets(rows, ids) : { text: "All", label: "" };
    const codedCells = (scope: AccessScope) => {
      // Several plants (a user's): their product lines and markets.
      const plants = scope.siteIds.length > 1 ? org.sites.rows.filter((x) => scope.siteIds.includes(x.id)) : [];
      const of = (key: "productLineId" | "marketId", own: string | null) => (plants.length ? [...new Set(plants.map((p) => p[key]))] : [own]);
      const line = coded(org.productLines.rows, of("productLineId", scope.productLineId));
      const market = coded(org.markets.rows, of("marketId", scope.marketId));
      const plant = coded(org.sites.rows, scope.siteIds);
      return {
        productLine: line.text,
        market: market.text,
        plant: plant.text,
        productLineLabel: line.label,
        marketLabel: market.label,
        plantLabel: plant.label,
      };
    };
    /**
     * A scope's cells: its type (icon, order, in words), and its product line, market and plant — each by its name (its code), the
     * label for the bubble (`productLineLabel`, …) — "All" where it takes every one; none: "—".
     */
    const scopeCells = (raw: AccessScope | null) => {
      if (!raw) {
        return {
          scope: "—",
          scopeIcon: "",
          scopeOrder: ACCESS_SCOPE_TYPES.length,
          scopeText: "",
          productLine: "—",
          market: "—",
          plant: "—",
          productLineLabel: "",
          marketLabel: "",
          plantLabel: "",
        };
      }
      // A plant's product line and market as it now has them (older plant scopes named neither).
      const scope = completeScope(raw, org.sites.rows, org.productLines.rows);
      const type = ACCESS_SCOPE_TYPES.find((t) => t.id === accessScopeType(scope)) ?? ACCESS_SCOPE_TYPES[0];
      return {
        scope: type.label,
        scopeIcon: type.icon,
        scopeOrder: ACCESS_SCOPE_TYPES.indexOf(type),
        scopeText: scopeLabel(scope, (id) => names.get(id) ?? "—"),
        ...codedCells(scope),
      };
    };
    // The users the filters let through (the sidebar's column).
    // A Tenant scope user's scope cells: the tenant, over every product line, market and plant — first when sorted.
    const tenantCells = {
      ...scopeCells(null),
      scope: TENANT_SCOPE_TYPE.label,
      scopeIcon: TENANT_SCOPE_TYPE.icon,
      scopeOrder: -1,
      scopeText: TENANT_SCOPE_TYPE.label,
      productLine: "All",
      market: "All",
      plant: "All",
    };
    // A Tenant scope user's access groups: their other tenant user groups, by name.
    const tenantGroupName = new Map(s.tenantGroups.map((g) => [g.id, g.name]));
    const tenantGroupNames = (u: AccessUser) => s.tenantAccessGroupsOf(u).map((id) => tenantGroupName.get(id) ?? "").filter(Boolean);
    this.userRows = s.users.filter((u) => s.userPasses(u)).map((u) => ({
      id: u.id,
      user: u,
      name: u.name,
      email: u.email,
      ...(u.tenant ? tenantCells : scopeCells(u.scope)),
      // Their role: their level's — a Tenant scope user's, their tenant user group.
      level: s.userRoleLabel(u),
      levelIcon: s.userRoleIcon(u),
      // Their groups: a Tenant scope user's other tenant user groups; anyone else's role group ("No access": in none).
      groups: u.tenant ? tenantGroupNames(u).join(", ") : (s.hierarchy.groupOfUser(u.id)?.name ?? (u.groupIds.length ? "" : "No access")),
      noAccess: !u.tenant && !u.groupIds.length,
      lastLogin: u.lastLoginTs ? formatDateTime(u.lastLoginTs) : "Never",
      lastLoginTs: u.lastLoginTs,
      ...createdCells(u.createdTime),
      // Not activated first: ThingsBoard keeps a new account's sign-in off until it's activated (not a disabled one).
      status: !u.activated
        ? { label: "Not activated", icon: "schedule", tone: "warning" }
        : !u.enabled
          ? { label: "Disabled", icon: "block", tone: "neutral" }
          : { label: "Activated", icon: "check_circle", tone: "success" },
    }));
    // The roles: what each may do (its actions in words), where it applies, its role groups' members.
    const search = s.roleFilter.search.map((t) => t.toLowerCase());
    this.roleRows = s.roles
      .filter((r) => s.rolePasses(r))
      .map((r) => this.roleRow(r))
      .filter((row) => !search.length || search.every((t) => `${row["name"]} ${row["description"]} ${row["permissions"]} ${row["appliesTo"]}`.toLowerCase().includes(t)));
    this.seen = {
      roles: s.roles,
      roleFilter: s.roleFilter,
      users: s.users,
      sites: org.sites.rows,
      markets: org.markets.rows,
      productLines: org.productLines.rows,
      userFilter: s.userFilter,
    };
  }

  /** The customer hierarchy's rows (made again when the hierarchy or the Organization is read again). */
  customerRows: Record<string, any>[] = [];
  private seenHierarchy: unknown[] = [];

  /** The Groups list's rows: the customer tree ({@link OrgStore.treeRows}), searched by its search box. */
  private refreshCustomers(): void {
    const h = this.store.hierarchy;
    const now = [h.customers, h.groups, this.store.org.markets.rows, this.store.org.sites.rows, h.loaded];
    if (now.length === this.seenHierarchy.length && now.every((x, i) => x === this.seenHierarchy[i])) {
      return;
    }
    this.seenHierarchy = now;
    const icons: Record<string, string> = { Region: "public", Market: "location_city", Site: "factory" };
    this.customerRows = h.loaded ? h.treeRows().map((r) => ({ ...r, icon: icons[r["kind"]] ?? "business", members: r["linked"] ? r["members"] : null })) : [];
  }

  onUserRow(row: Record<string, any>): void {
    this.store.openUser(row["user"] as AccessUser);
  }

  /** A check's row: its failing items, in its panel (a fine one has none to show). */
  onHealthRow(row: Record<string, any>): void {
    const check = row["check"] as AccessHealthCheck;
    if (check.items.length) {
      this.store.openHealth(check);
    }
  }

  onRoleRow(row: Record<string, any>): void {
    this.store.openEditRole(row["role"] as AccessRole);
  }

  /** A role's row. */
  private roleRow(r: AccessRole): Record<string, any> {
    const s = this.store;
    const groups = s.roleGroups(r);
    const members = new Set(groups.flatMap((g) => g.members)).size;
    // Its actions in words, a row each: "Devices: view, edit, control".
    const permissions = ACCESS_ACTION_ROWS.map((row) => {
      const on = (["view", "edit", "control"] as const).filter((k) => !!row[k] && r.actions.includes(row[k]!));
      return on.length ? `${row.label}: ${on.join(", ")}` : "";
    }).filter(Boolean);
    return {
      id: r.id,
      role: r,
      name: r.label,
      icon: r.icon,
      default: r.default,
      description: r.description || "—",
      permissionList: permissions,
      permissions: permissions.join("; ") || "None",
      actionCount: r.actions.length,
      appliesTo: roleScopeText(r),
      groups: `${groups.length}`,
      groupCount: groups.length,
      members,
      ...createdCells(r.createdTime),
    };
  }
}
