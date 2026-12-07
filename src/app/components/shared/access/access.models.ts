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

import { SectionNavItem } from "../section-nav/section-nav.component";
import { AssetRow, lineWithin } from "../organization/organization.models";
import type { DataTableColumn } from "../data-table/data-table.component";
import { CREATED_ON_COLUMN } from "../time-format";

/**
 * Access: who sees what, by the **customer hierarchy** — the tenant's WCAN
 * customer, its market customers, their site customers (each Market and Site
 * asset names its customer, `customerId`). A site's devices and assets belong
 * to the site's customer; a customer's users see what it and the customers
 * under it own. Each customer has **role groups** — ThingsBoard user groups
 * ("Richmond Lab · Viewers"), made on first use (`OrgStore.ensureGroup`) with
 * the Scope roles' grants; product-line groups sit at WCAN with grants on
 * their sites' customers. Every user lands on the default home (Home).
 *
 * A **role** (Access › Roles, kept on the access owner's `accessRoles`) is a
 * template of access: what its members may do (its actions). A user is given
 * a role and the plants they have access to: every plant places them in
 * WCAN, all of a market's plants in the market's customer, one plant in the
 * site's — each in its role group of the role. Their scope and level are kept
 * as server attributes on the user too. Viewer, Operator and Manager are the
 * roles to start (kept by id).
 */

/** A group's (and a user's) role: its id among the roles ({@link AccessRole.id}). */
export type AccessLevel = string;

/** An action a role may take — `<what>.<view | edit | control>`. */
export type AccessAction = string;

/** A row of the roles' actions grid: what's reached, and its actions by column (null: no such action there). */
export interface AccessActionRow {
  key: string;
  label: string;
  view: AccessAction | null;
  edit: AccessAction | null;
  control: AccessAction | null;
}

/**
 * The actions a role can have — the forms' grid (`tb-access-level-actions`):
 * devices (read; edit
 * attributes and settings; send commands), assets (read; edit), dashboards
 * (open), alarms (read; acknowledge and clear) and the group's members (see;
 * add and remove). An edit or a control takes the view with it.
 */
export const ACCESS_ACTION_ROWS: AccessActionRow[] = [
  { key: "devices", label: "Devices", view: "devices.view", edit: "devices.edit", control: "devices.control" },
  { key: "assets", label: "Assets", view: "assets.view", edit: "assets.edit", control: null },
  { key: "dashboards", label: "Dashboards", view: "dashboards.view", edit: null, control: null },
  { key: "alarms", label: "Alarms", view: "alarms.view", edit: "alarms.edit", control: null },
  { key: "members", label: "Group members", view: "members.view", edit: "members.edit", control: null },
];

/** Every action there is. */
export const ACCESS_ACTIONS: AccessAction[] = ACCESS_ACTION_ROWS.flatMap((r) => [r.view, r.edit, r.control].filter((a): a is string => !!a));

/** Where a role applies, for one kind of scope item: every one (new ones too), else the ones picked (none: no item). */
export interface AccessRoleTargets {
  all: boolean;
  ids: string[];
}

/** The scope items a role applies to. */
export interface AccessRoleScope {
  regional: boolean;
  productLines: AccessRoleTargets;
  markets: AccessRoleTargets;
  sites: AccessRoleTargets;
}

/** A role: a template of access (Access › Roles), kept with the others on the access owner (`accessRoles`). */
export interface AccessRole {
  id: string;
  /** One member's name: "Viewer". */
  label: string;
  /** Several members': "Viewers" ("Richmond Lab · Viewers"). */
  plural: string;
  icon: string;
  description: string;
  actions: AccessAction[];
  appliesTo: AccessRoleScope;
  /**
   * A default role: kept as it is — the dashboards neither edit nor delete it
   * (set on the stored list, `accessRoles`, never by the form). The three to
   * start are, unless the list says otherwise.
   */
  default: boolean;
  createdTime: number | null;
}

/** A role being made or saved (the role form's) — its default flag isn't the form's to set. */
export type AccessRoleDraft = Omit<AccessRole, "id" | "createdTime" | "default">;

const EVERY: AccessRoleTargets = { all: true, ids: [] };
const EVERYWHERE: AccessRoleScope = { regional: true, productLines: EVERY, markets: EVERY, sites: EVERY };
export const NOWHERE: AccessRoleScope = { regional: false, productLines: { all: false, ids: [] }, markets: { all: false, ids: [] }, sites: { all: false, ids: [] } };

/** The roles to start (their ids kept: the groups and users name them). */
export const BUILT_IN_ROLES: AccessRole[] = [
  {
    id: "viewer",
    label: "Viewer",
    plural: "Viewers",
    icon: "visibility",
    description: "Views devices, data and alarms.",
    actions: ["devices.view", "assets.view", "dashboards.view", "alarms.view"],
    appliesTo: EVERYWHERE,
    default: true,
    createdTime: null,
  },
  {
    id: "operator",
    label: "Operator",
    plural: "Operators",
    icon: "tune",
    description: "Also controls devices and handles alarms.",
    actions: ["devices.view", "devices.edit", "devices.control", "assets.view", "assets.edit", "dashboards.view", "alarms.view", "alarms.edit"],
    appliesTo: EVERYWHERE,
    default: true,
    createdTime: null,
  },
  {
    id: "manager",
    label: "Manager",
    plural: "Managers",
    icon: "manage_accounts",
    description: "Also manages the group's members.",
    actions: [
      "devices.view",
      "devices.edit",
      "devices.control",
      "assets.view",
      "assets.edit",
      "dashboards.view",
      "alarms.view",
      "alarms.edit",
      "members.view",
      "members.edit",
    ],
    appliesTo: EVERYWHERE,
    default: true,
    createdTime: null,
  },
];

/** The icons a role can take (the role form's choices). */
export const ACCESS_ROLE_ICONS: { id: string; label: string }[] = [
  { id: "visibility", label: "Viewer" },
  { id: "tune", label: "Controls" },
  { id: "manage_accounts", label: "Manager" },
  { id: "badge", label: "Badge" },
  { id: "engineering", label: "Engineer" },
  { id: "construction", label: "Maintenance" },
  { id: "science", label: "Lab" },
  { id: "local_gas_station", label: "Fuel" },
  { id: "local_shipping", label: "Transport" },
  { id: "support_agent", label: "Support" },
  { id: "admin_panel_settings", label: "Administrator" },
  { id: "shield_person", label: "Security" },
  { id: "monitoring", label: "Analyst" },
  { id: "person", label: "Person" },
];

/**
 * The roles back from the access owner's `accessRoles` attribute (a list, or its JSON) — none stored, or unreadable: the
 * three to start. Older lists carry `appIds` / `runningApps` (apps granted by a role) and `startApp` / `homeDashboardId`
 * (where its groups' members opened): read past, ignored — the next save of the roles drops them.
 */
export function parseRoles(value: unknown): AccessRole[] {
  let list: unknown = value;
  if (typeof value === "string") {
    try {
      list = JSON.parse(value);
    } catch {
      list = null;
    }
  }
  if (!Array.isArray(list) || !list.length) {
    return BUILT_IN_ROLES;
  }
  const str = (x: unknown, fallback = "") => (typeof x === "string" ? x : fallback);
  const ids = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string" && !!v) : []);
  const targets = (x: any): AccessRoleTargets => ({ all: x?.all === true, ids: ids(x?.ids) });
  const roles = list
    .filter((r: any) => r && typeof r === "object" && typeof r.id === "string" && r.id)
    .map((r: any): AccessRole => {
      const label = str(r.label, r.id);
      return {
        id: r.id,
        label,
        plural: str(r.plural) || `${label}s`,
        icon: str(r.icon) || "badge",
        description: str(r.description),
        actions: ids(r.actions).filter((a) => ACCESS_ACTIONS.includes(a)),
        appliesTo: {
          regional: r.appliesTo?.regional === true,
          productLines: targets(r.appliesTo?.productLines),
          markets: targets(r.appliesTo?.markets),
          sites: targets(r.appliesTo?.sites),
        },
        // As stored; not stored — one of the three to start is, any other isn't.
        default: typeof r.default === "boolean" ? r.default : BUILT_IN_ROLES.some((b) => b.id === r.id),
        createdTime: Number(r.createdTime) || null,
      };
    });
  return roles.length ? roles : BUILT_IN_ROLES;
}

/**
 * A role's breadth — how much it may do (its actions): a user's role, when
 * they set none, is their groups' broadest; the later role in the list wins a
 * tie.
 */
export function roleBreadth(role: AccessRole | undefined): number {
  return role?.actions.length ?? 0;
}

/** Where a role applies, in words: "Regional, every product line, 3 markets, every plant" ("Nowhere" for none). */
export function roleScopeText(role: AccessRole): string {
  const t = role.appliesTo;
  const part = (x: AccessRoleTargets, one: string, many: string) =>
    x.all ? `every ${one}` : x.ids.length ? `${x.ids.length} ${x.ids.length === 1 ? one : many}` : "";
  const parts = [
    t.regional ? "Regional" : "",
    part(t.productLines, "product line", "product lines"),
    part(t.markets, "market", "markets"),
    part(t.sites, "plant", "plants"),
  ].filter(Boolean);
  const text = parts.join(", ");
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "Nowhere";
}

/**
 * Where a group's access reaches: the sites within a product line (and its
 * sub product lines) and / or a market (none: any) — or one plant, named with
 * its product line and market. Nothing set: everything. Each site brings its
 * market and product line with it; every device and asset related from them
 * is the scope's (no profile left out).
 */
export interface AccessScope {
  productLineId: string | null;
  marketId: string | null;
  /**
   * A plant scope's plants — a group's one (its product line and market then describe it); a user's, every plant they
   * have access to when that's more than one plant (the product line and market they all share, if any). Empty:
   * every site the product line / market allow.
   */
  siteIds: string[];
}

export const EVERYTHING: AccessScope = { productLineId: null, marketId: null, siteIds: [] };

/**
 * A scope's type (the group form's choice): regional — the access owner's
 * whole organization — a product line, a market (optionally one product
 * line's plants in it), or a plant.
 */
export type AccessScopeType = "all" | "productLine" | "market" | "site" | "tenant";

export function accessScopeType(scope: AccessScope): AccessScopeType {
  if (scope.siteIds.length) {
    return "site";
  }
  return scope.marketId ? "market" : scope.productLineId ? "productLine" : "all";
}

/** A role group with its access definition (`additionalInfo.access`: a site's role groups, `OrgStore.ensureGroup`'s) — an app's Users page reads them. */
export interface AccessGroup {
  /** The user group's id. */
  id: string;
  name: string;
  description: string;
  scope: AccessScope;
  level: AccessLevel;
  /** Its members (user ids). */
  members: string[];
  /** When its user group was made (null unknown). */
  createdTime: number | null;
}

/**
 * Keys of a user's additional info older access wrote for where they opened — the app Home opened on (`homeStartApp`)
 * and their own "Opens on" (`homeOverride`): read past, ignored; the next write of their home drops them.
 */
export const OLD_HOME_KEYS = ["homeStartApp", "homeOverride"];

/** A user of the access owner, as the Users page shows them. */
export interface AccessUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  /** "First Last", "" for none. */
  name: string;
  phone: string;
  /** The access groups they're in (ids). */
  groupIds: string[];
  lastLoginTs: number | null;
  createdTime: number | null;
  activated: boolean;
  enabled: boolean;
  /** Their home dashboard as ThingsBoard holds it ("" none): the default home once the access has written it. */
  homeDashboardId: string;
  /**
   * Their additional info differs from where the access opens them, past the home itself — an older "Opens on" still there
   * ({@link OLD_HOME_KEYS}) or the home's toolbar hidden: the next write of their home puts it right.
   */
  homeOutdated: boolean;
  /**
   * Their scope (server attributes on the user — the Users table's and its filters'): their role group's, else
   * a plant scope listing their plants; null for none set.
   */
  scope: AccessScope | null;
  /** Their level (a server attribute): their role; null for none set. */
  level: AccessLevel | null;
  /**
   * A tenant-level user (the Tenant scope — ThingsBoard's tenant administrators and tenant users): no scope, level or
   * access groups of the owner's; their role is their tenant user group ({@link tenantGroupIds}).
   */
  tenant: boolean;
  /** A tenant user's tenant user groups (ids; "All" left out): one of the two default ones their role, the others their access groups. */
  tenantGroupIds: string[];
  /** The customer that owns them (the access owner, or one under it in the customer hierarchy); null where unknown. */
  customerId?: string | null;
}

/** Where a dashboard keeps its access. */
export interface AccessSettings {
  /** The customer whose users the access groups hold — and who owns the hierarchy's devices and assets ("WCAN"). */
  ownerTitle: string;
}

/**
 * The Settings page's Access: a group of the section menu — its pages Users,
 * Roles and Health. The Users page holds two lists, the users and the access
 * groups, switched by the button group atop its filters ("Users | Groups"):
 * a section each, the groups' shown on the Users page (no entry of its own —
 * an older link to it, or a place naming it, opens the page on the groups).
 */
export const ACCESS_SECTION: SectionNavItem = {
  id: "access",
  label: "Access",
  icon: "admin_panel_settings",
  // Users first — the page the group opens on (its Groups list with it) — then Roles, Health.
  children: [
    { id: "accessUsers", label: "Users", icon: "person" },
    { id: "accessGroups", label: "Groups", icon: "groups", shownOn: "accessUsers" },
    { id: "accessRoles", label: "Roles", icon: "badge" },
    { id: "accessHealth", label: "Health", icon: "monitor_heart" },
  ],
};

/**
 * The Settings page's Access lists, a section each: the Users page's two ("users", "groups" — its button group's), "roles"
 * and "health" (its checks — no filters column).
 */
export type AccessPage = "groups" | "users" | "roles" | "health";

/** The Users page's lists, as its button group names them (`tb-access-filters`): the users, then the access groups. */
export const ACCESS_USERS_PAGE_LISTS: { page: AccessPage; label: string; icon: string }[] = [
  { page: "users", label: "Users", icon: "person" },
  { page: "groups", label: "Groups", icon: "groups" },
];

/**
 * One check of Access › Health: what should hold, how bad it is when it
 * doesn't, and the items where it doesn't (none: fine) — each opening what
 * it is; `fix`: the one action that settles it.
 */
export interface AccessHealthCheck {
  id: string;
  label: string;
  severity: "error" | "warning" | "info";
  /** What its items are ("Devices", "Groups"): the title of its panel's list — as a side panel's tab names its list — and its icon. */
  itemsTitle: string;
  itemsIcon: string;
  items: AccessHealthItem[];
  fix?: { label: string; run: () => void };
}

export interface AccessHealthItem {
  id: string;
  name: string;
  /** What's wrong with it, its own — muted after its name on its line ("named 3D64"); kept short, the panel is narrow. */
  details?: string[];
  /**
   * What it shares with others of its check ("at STAR (3D21)", "agg-3a12-gw-01 · Squamish (3A12)", a profile): the check's list
   * groups by it — a group's row named by it, its rows leaving it off (all one value: one list, the value on each row).
   */
  group?: string;
  /** Opens the item's panel (none: nothing to open — a group not made yet). */
  open?: () => void;
  /** A device: its Details panel opens in its place — the dashboard's, `tb-access-panels (deviceOpen)`. */
  device?: AccessHealthDevice;
}

/** A device a check lists: what its Details panel opens with (its profile for the icon, its site's code). */
export interface AccessHealthDevice {
  id: string;
  name: string;
  profile: string;
  site: string;
  /** Its owner's title (a customer's, or the tenant's own): its Details panel's form starts with it. */
  owner: string;
}

/** The Health table's columns. */
export const ACCESS_HEALTH_COLUMNS: DataTableColumn[] = [
  { key: "label", phone: "title", header: "Check", emphasis: "strong" },
  { key: "status", phone: "trail", header: "Status", sortValue: (row) => row["order"] ?? 0 },
  { key: "count", phone: "trail", header: "Items", align: "right", sortValue: (row) => row["count"] ?? 0 },
];

/** The Access list a section id shows, or null for any other section. */
export function accessPageOf(section: string): AccessPage | null {
  return section === "accessGroups" ? "groups" : section === "accessUsers" ? "users" : section === "accessRoles" ? "roles" : section === "accessHealth" ? "health" : null;
}

/** The section an Access list is ("groups": `accessGroups`, shown on the Users page). */
export function accessSectionOf(page: AccessPage): string {
  return page === "groups" ? "accessGroups" : page === "users" ? "accessUsers" : page === "roles" ? "accessRoles" : "accessHealth";
}

/** From one of the Users page's two lists to the other (its button group): the same page, nothing to reload. */
export function accessListSwitch(from: string, to: string): boolean {
  const users = (s: string) => s === "accessUsers" || s === "accessGroups";
  return from !== to && users(from) && users(to);
}

// -- stored definition ---------------------------------------------------------------------------

/** A group's definition out of its user group's additional info (`access`); null: it has none. */
export function parseAccess(info: unknown): Omit<AccessGroup, "id" | "name" | "members" | "createdTime"> | null {
  const a = info && typeof info === "object" ? (info as Record<string, any>)["access"] : null;
  if (!a || typeof a !== "object") {
    return null;
  }
  const s = a.scope ?? {};
  // Its role's id (a role since removed still names it: the store reads it as the first role).
  const level: AccessLevel = typeof a.level === "string" && a.level ? a.level : "viewer";
  const ids = (x: unknown) => (Array.isArray(x) ? x.filter((v): v is string => typeof v === "string" && !!v) : []);
  const id = (x: unknown) => (typeof x === "string" && x ? x : null);
  return {
    description: typeof (info as any).description === "string" ? (info as any).description : "",
    scope: { productLineId: id(s.productLineId), marketId: id(s.marketId), siteIds: ids(s.siteIds) },
    level,
  };
}

// -- scopes ----------------------------------------------------------------------------------------

/**
 * The sites a scope covers, out of the Organization's (each with its market
 * and product line resolved): a plant scope's plant (its product line and
 * market only describe it); else those of its product line — a sub product
 * line's too — and / or its market.
 */
export function scopeSites(scope: AccessScope, sites: AssetRow[], productLines: AssetRow[] = []): AssetRow[] {
  if (scope.siteIds.length) {
    return sites.filter((s) => scope.siteIds.includes(s.id));
  }
  return sites.filter(
    (s) => (!scope.productLineId || lineWithin(s.productLineId, scope.productLineId, productLines)) && (!scope.marketId || s.marketId === scope.marketId)
  );
}

/**
 * A plant scope as its plant now is: its market, and its product line — the
 * one named, if the plant still counts under it (a parent line), else the
 * plant's own. Older scopes named no product line or market: they're filled
 * in. Any other scope (or a plant not in the list): as it is.
 */
export function completeScope(scope: AccessScope, sites: AssetRow[], productLines: AssetRow[] = []): AccessScope {
  const site = scope.siteIds.length === 1 ? sites.find((s) => s.id === scope.siteIds[0]) : undefined;
  if (!site) {
    return scope;
  }
  const productLineId =
    scope.productLineId && lineWithin(site.productLineId, scope.productLineId, productLines) ? scope.productLineId : (site.productLineId ?? scope.productLineId);
  const marketId = site.marketId ?? scope.marketId;
  return productLineId === scope.productLineId && marketId === scope.marketId ? scope : { ...scope, productLineId, marketId };
}

/** How broad a scope is (0 = everything … 4 = listed sites): an item's groups are listed narrowest first. */
export function scopeBreadth(scope: AccessScope): number {
  if (scope.siteIds.length) {
    return 4;
  }
  if (scope.productLineId && scope.marketId) {
    return 3;
  }
  return scope.marketId ? 2 : scope.productLineId ? 1 : 0;
}

/** The scope types as the group form offers them: an icon each (the Organization menu's), its name in the tooltip. */
export const ACCESS_SCOPE_TYPES: { id: AccessScopeType; label: string; icon: string }[] = [
  { id: "all", label: "Regional", icon: "public" },
  { id: "productLine", label: "Product line", icon: "category" },
  { id: "market", label: "Market", icon: "storefront" },
  { id: "site", label: "Plant", icon: "factory" },
];

/**
 * A user's scope above the access owner's: the tenant — a tenant-level user of ThingsBoard (its tenant administrators and
 * tenant users), whose role is the tenant's user group they're in ("Tenant Administrators", "Tenant Users"). Users only:
 * an access group's scope is the owner's.
 */
export const TENANT_SCOPE_TYPE: { id: AccessScopeType; label: string; icon: string } = { id: "tenant", label: "Tenant", icon: "domain" };

/** A user's scope types: the tenant, then the access owner's. */
export const USER_SCOPE_TYPES = [TENANT_SCOPE_TYPE, ...ACCESS_SCOPE_TYPES];

/**
 * The Tenant scope's roles: ThingsBoard's two default tenant user groups, by name — the administrators' and the users'.
 * The tenant's other user groups are a Tenant scope user's access groups, added after (as the owner's hand-made ones).
 */
export const TENANT_ROLE_GROUP_NAMES = ["Tenant Administrators", "Tenant Users"];

/** A tenant user group's icon as a role: an administrators' group the administrator's, any other a user's. */
export function tenantRoleIcon(name: string): string {
  return /admin/i.test(name) ? "admin_panel_settings" : "person";
}

/**
 * A scope in words, by its type: "Regional", "Product line · Ready Mix",
 * "Market · Greater Vancouver Area" ("… (Ready Mix)" with a product line),
 * "Plant · Richmond Port", "3 plants".
 */
export function scopeLabel(scope: AccessScope, nameOf: (id: string) => string): string {
  switch (accessScopeType(scope)) {
    case "site":
      return scope.siteIds.length === 1 ? `Plant · ${nameOf(scope.siteIds[0])}` : `${scope.siteIds.length} plants`;
    case "market":
      return `Market · ${nameOf(scope.marketId!)}${scope.productLineId ? ` (${nameOf(scope.productLineId)})` : ""}`;
    case "productLine":
      return `Product line · ${nameOf(scope.productLineId!)}`;
    default:
      return "Regional";
  }
}

/** A user's display name: "First Last", else their email. */
export function accessUserName(u: { name: string; email: string }): string {
  return u.name || u.email;
}

/**
 * A scope as server attributes (a group's, a user's) — plain strings, so
 * filters and entity queries can use them: `scopeType`, `scope` (in words),
 * `productLine` / `productLineId`, `market` / `marketId`, `plants` /
 * `plantIds` (comma-separated). Names as they are now (`nameOf`).
 */
export function scopeAttributes(scope: AccessScope, nameOf: (id: string | null) => string): Record<string, string> {
  return {
    scopeType: accessScopeType(scope),
    scope: scopeLabel(scope, (id) => nameOf(id)),
    productLine: nameOf(scope.productLineId),
    productLineId: scope.productLineId ?? "",
    market: nameOf(scope.marketId),
    marketId: scope.marketId ?? "",
    plants: scope.siteIds.map(nameOf).join(", "),
    plantIds: scope.siteIds.join(","),
  };
}

/** A scope back from its server attributes (`scopeType`, the ids); null when none is set. */
export function scopeFromAttributes(attrs: Record<string, unknown>): AccessScope | null {
  const type = attrs["scopeType"];
  if (type !== "all" && type !== "productLine" && type !== "market" && type !== "site") {
    return null;
  }
  const id = (k: string) => (typeof attrs[k] === "string" && attrs[k] ? (attrs[k] as string) : null);
  const ids = (k: string) => (typeof attrs[k] === "string" ? (attrs[k] as string).split(",").filter(Boolean) : []);
  return {
    productLineId: type === "all" ? null : id("productLineId"),
    marketId: type === "market" || type === "site" ? id("marketId") : null,
    siteIds: type === "site" ? ids("plantIds") : [],
  };
}

/** A user's role back from its server attribute (`level`: the role's id); null when none is set. */
export function levelFromAttribute(value: unknown): AccessLevel | null {
  return typeof value === "string" && value ? value : null;
}

// -- the Groups and Users pages' filters ------------------------------------------------------------

/**
 * The Groups list's columns (the customer hierarchy), in order — all shown
 * until the user picks with "Customize columns" (the store's `groupColumns`).
 */
export const ACCESS_CUSTOMER_COLUMNS: DataTableColumn[] = [
  { key: "name", phone: "title", header: "Customer", emphasis: "strong" },
  { key: "kind", phone: "sub", header: "Level", nowrap: true },
  { key: "groups", phone: "note", header: "Role groups" },
  { key: "members", phone: "trail", header: "Members", count: { label: "members" } },
];

/** The Roles table's columns, in order (all shown until the user picks — the store's `roleColumns`). */
export const ACCESS_ROLE_COLUMNS: DataTableColumn[] = [
  { key: "name", phone: "title", header: "Name" },
  { key: "description", phone: "note", header: "Description", emphasis: "muted", maxWidth: "260px" },
  { key: "permissions", phone: "hide", header: "Permissions", sortValue: (row) => row["actionCount"] ?? 0 },
  { key: "appliesTo", phone: "sub", header: "Applies to" },
  { key: "members", phone: "trail", header: "Members" },
  CREATED_ON_COLUMN,
];

/** The Users table's columns, in order (all shown until the user picks — the store's `userColumns`). */
export const ACCESS_USER_COLUMNS: DataTableColumn[] = [
  { key: "name", phone: "title", header: "Name" },
  { key: "email", phone: "hide", header: "Email", copyable: true },
  { key: "status", phone: "trail", header: "Status", sortValue: (row) => row["status"]?.label ?? "" },
  // Their scope a column per level of the hierarchy, as the groups'; their level.
  { key: "scope", phone: "hide", header: "Scope", sortValue: (row) => `${row["scopeOrder"]}|${row["scopeText"]}` },
  // The product line, market and plant by their names (their codes), each label in a bubble on hover.
  { key: "productLine", phone: "hide", header: "Product line", tooltipKey: "productLineLabel" },
  { key: "market", phone: "hide", header: "Market", tooltipKey: "marketLabel" },
  { key: "plant", phone: "sub", header: "Plant", tooltipKey: "plantLabel" },
  { key: "level", phone: "sub", header: "Role" },
  { key: "lastLogin", phone: "hide", header: "Last login", emphasis: "muted", nowrap: true, sortValue: (row) => row["lastLoginTs"] ?? 0 },
  CREATED_ON_COLUMN,
];

/** What the filters match on (`tb-access-filters`): a scope's type, product line and market and the level — and a role's permissions (`actions`). */
export type AccessFacet = "scopes" | "productLines" | "markets" | "sites" | "levels" | "actions";

/** The Users page's facets — the Sites tree in the Market filter's place (the plants a scope covers). The Groups list has none: its search alone. */
export const ACCESS_USER_FACETS: AccessFacet[] = ["scopes", "productLines", "sites", "levels"];
/** The Roles page's: where a role applies (its kinds of scope item, as a scope's type) and its permissions (the actions grid's rows). */
export const ACCESS_ROLE_FACETS: AccessFacet[] = ["scopes", "actions"];

/** A user's scope facet when they have none set. */
export const NO_SCOPE = "none";

/** A facet value covering every option of the facet (a regional group's product lines and markets): such an item passes
 *  any pick of the facet — so the filters need no "All …" option beside "Select all". */
export const ALL_FACET_VALUES = "";

/**
 * A page's filters (its sidebar column): the search, and each facet's picks (none: any). A facet
 * value "" is one that takes every one — every product line or market.
 */
export interface AccessFilter {
  searchTerms: string[];
  searchText: string;
  /** What the table searches for (the box's terms and its text). */
  search: string[];
  scopes: string[];
  productLines: string[];
  markets: string[];
  /** Users: the sites picked in the Sites tree (site ids). */
  sites: string[];
  levels: string[];
  /** Roles: the actions grid's rows (`AccessActionRow.key`) a role has an action in. */
  actions: string[];
}

export const NO_ACCESS_FILTER: AccessFilter = {
  searchTerms: [],
  searchText: "",
  search: [],
  scopes: [],
  productLines: [],
  markets: [],
  sites: [],
  levels: [],
  actions: [],
};

// -- scope names ------------------------------------------------------------------------------------

/**
 * A scope's own name: a plant's label ("Richmond Lab"), a market's code with
 * its product line's ("GVA (RMX)"), a product line's code ("RMX"),
 * "Regional".
 */
export function scopeShortName(scope: AccessScope, codeOf: (id: string) => string, labelOf: (id: string) => string): string {
  switch (accessScopeType(scope)) {
    case "site":
      return scope.siteIds.length === 1 ? labelOf(scope.siteIds[0]) : `${scope.siteIds.length} plants`;
    case "market":
      return `${codeOf(scope.marketId!)}${scope.productLineId ? ` (${codeOf(scope.productLineId)})` : ""}`;
    case "productLine":
      return codeOf(scope.productLineId!);
    default:
      return "Regional";
  }
}

// -- a user's plants (the user form's tree) ----------------------------------------------------------

/** A plant scope of several plants (a user's scope attributes): those of `plantIds` in the list, and the product line and market they all share, if any. */
export function plantsScope(plantIds: string[], sites: AssetRow[]): AccessScope {
  const picked = new Set(plantIds);
  const chosen = sites.filter((s) => picked.has(s.id));
  const shared = (of: (s: AssetRow) => string | null | undefined): string | null => {
    const values = new Set(chosen.map((s) => of(s) ?? null));
    return values.size === 1 ? [...values][0] : null;
  };
  return { productLineId: shared((s) => s.productLineId), marketId: shared((s) => s.marketId), siteIds: chosen.map((s) => s.id) };
}

/**
 * Of several groups' roles, the broadest — the most actions
 * ({@link roleBreadth}), the later in the list on a tie; a role no longer
 * among `roles` left out (none left: undefined). A user's role, when their
 * groups have several.
 */
export function broadestLevel(levels: Iterable<AccessLevel>, roles: AccessRole[]): AccessLevel | undefined {
  const theirs = new Set(levels);
  return roles
    .map((r, i) => ({ r, i }))
    .filter(({ r }) => theirs.has(r.id))
    .sort((a, b) => roleBreadth(b.r) - roleBreadth(a.r) || b.i - a.i)[0]?.r.id;
}
