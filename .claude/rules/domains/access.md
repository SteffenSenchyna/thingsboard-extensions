---
paths:
  - "src/app/components/shared/access/**"
  - "src/app/components/shared/account-settings/**"
  - "src/app/components/shared/own-profile/**"
---

# Access (users, customers, roles, health)

The access model: the customer hierarchy, role groups, roles, the user form, an app's Users page, Access › Health.

## The customer hierarchy

Access is the **customer hierarchy** (`OrgStore`, `access/org-store.ts`):
the tenant's WCAN customer (the access owner, `ownerTitle`), a customer
per market under it, a customer per site under its market's. Each Market
and Site asset names its customer in the server attribute `customerId`
(`ORG_CUSTOMER_KEY`); the "Organization Lifecycle" rule chain makes and
renames them as the Organization changes (the store reads the hierarchy
again a moment after an edit, `RULE_CHAIN_SETTLE_MS`, `afterItemChange`).
A site's devices and assets belong to the site's customer — the "Place
owner" step of the Device Site Attributes chain keeps them there; an
entity made at a site goes to its customer (`siteCustomerTarget`). A
customer's users see what it and the customers under it own. Nothing is
synced: no access entity groups, no `accessGroups` / `accessBlocks` index,
no "Access · … · Devices" groups.

Each customer has **role groups** — ThingsBoard user groups named for the
place and the role's members ("Western Canada · Viewers", "GVA ·
Operators", "Richmond Lab · Managers"), their `additionalInfo.org` naming
kind, level, scope and owner (`OrgGroup`). `OrgStore.ensureGroup` makes
one on first use with its grants: the generic `Scope · <Role>` role
(`ORG_SCOPE_ROLES`) — or, for a product-line group (`lineTarget`, at
WCAN) and a pick of plants across sites (`customTarget`: at the market's
customer within one market, else WCAN), `Scope · Grant base` and the
group roles `Access · Viewer` / `Access · Operator` (`ORG_GRANT_ROLES`) on
each of its sites' customers' "All" groups — plus Viewer on the tenant's
"Apps" dashboard group, the owner's "Access · Home" and the owner's
"Applications" asset group (`ORG_APPLICATIONS_GROUP`: the Application
assets, whose `profileIcons` mirror is how a user below the owner gets the
profiles' icons — ThingsBoard refuses them the profiles' attributes). A site's role
group also carries `additionalInfo.access` (scope, level, `org: true`) —
what Critical Alarm Email and an app's Users page read. Every site's
customer has one of each role (an app's Users page offers only the roles
whose group exists at the plant): a new site gets them once the
hierarchy is read again after its customer appears (`afterItemChange` →
`loadHierarchy(newSite)` → `OrgStore.ensureSiteGroups`, named and scoped
as `siteTarget`); Health's "Sites missing role groups" makes any missed.

## Shared Access pieces

`AccessStore` + `tb-access-settings` (the Users page — its Users and Groups
lists — Roles, Health) + `tb-access-panels` (the user, new-user, role and
Health panels, the confirmations, the activation link) +
`tb-access-filters`, in `components/shared/access/`. The Users page holds
two lists switched by "Users | Groups" atop its filters
(`tb-access-filters (pageChange)`; the sections `accessUsers` /
`accessGroups` — a switch reloads nothing, `accessListSwitch`; on a phone
the button group sits atop the page).

- **Users** — the access owner's users (its sub-customers' too) and, for a
  tenant administrator, the tenant-level ones: the scope a column per
  level (scope, product line, market, plant), role, status, last login.
  Filters: search, Roles, Scopes, the product line tree, the Sites tree
  (`userPasses`, `facetOptions`).
- **Groups** — the customer tree (`OrgStore.treeRows`): WCAN, its markets,
  their sites indented, each customer's role groups and members
  (`ACCESS_CUSTOMER_COLUMNS`; "Customize columns" kept as
  `accessCustomerColumns`). Its filters column has the search alone. Only
  a tenant administrator reads every customer: anyone else sees it empty.
- **Roles** — below; filter Permissions (`rolePasses`). A
  role's panel: Role | Groups (its role groups, `roleGroups`, by scope
  type) | Users.
- **Health** — below.

Each list but Health has its filters column beside the Settings menu
(`tb-settings-sidebar` → `tb-settings-filters`); the store keeps
`groupFilter` / `userFilter` / `roleFilter`.

## Roles

A **role** (Access › Roles, `tb-access-role-form`) is a template: its
actions (the grid, `ACCESS_ACTION_ROWS`, `tb-access-level-actions`), name,
icon and description — no place it applies to (its role groups are
where), no plural: a role group's name is the place and `rolePlural`
(`ROLE_PLURALS` — Viewers, Operators, Managers; any other role its name
with an "s"). The roles are a JSON list on the access
owner, server attribute `accessRoles` (none stored: Viewer, Operator,
Manager, `BUILT_IN_ROLES`, their ids kept); saving one writes the list,
nothing else. A role in use (a role group of it with members, a user's own
level — `roleInUse`) can't be deleted; a `default` role (set in
`accessRoles` only, never by the form) shows locked.

## The user form

`tb-access-user-form` (add and edit): "Role" (the roles' select, its
`tb-icon-badge`, `tb-access-level-actions` under it), then "Plants", a
`tb-filter-list` tree in the form's card (`plantTreeOptions`, the fuel
code forms' too; "Search", `[treeToggle]="true"`, no counts): "All plants"
› each market by its name › its plants ("Richmond Lab (4R20) · RMX";
plants with no market under "No market"), under it in the hint's style
how many are ticked ("9 of 32 plants selected"). Adding, "Sign-in"
(`tb-button-group`: Google — the default: the account activated as it's
made, `activateAccount` (its activation token, a random password no one
is given; ThingsBoard renews a session only for an activated account) —
or Password: the activation email, else its link).

The picks place the user (`OrgStore.targetFor`): every plant → WCAN; all
of one market's plants → the market's customer; one plant → the site's
customer; any other pick → a cross-site group (`customTarget`). The user
is made in (or moved to) that customer and its role group of their role
(`ensureGroup`, then `POST /api/user` with `entityGroupIds`, or
`OrgStore.placeUser`: ThingsBoard's change of owner where it differs, the
group joined, their other role groups of that customer left). Plants
without a customer yet refuse, pointing at Health
(`placementProblem`). Their scope attributes (`scopeAttributes` /
`saveUserScope`, and `level`) are the target's scope, or a plant scope of
the plants ticked (`userScopeOf`, `plantsScope`); the edit form reads the
plants back from their role group's scope, else their scope attributes
(`userPlants`, `userLevel`). A change of name or email alone writes the
record alone (`applyDetails`).

A never-activated user's panel offers Activate, "Resend activation email"
and "Show activation link"; "Log in as user" for any user the viewer may
impersonate, never themself; the tables show a new account "Not
activated", never "Disabled".

**The Tenant scope** (a tenant administrator's view: the form's "Access"
select above the rest, Plants | Tenant — `TENANT_SCOPE_TYPE`): a
tenant-level user, their role one of the two default tenant user groups
(`TENANT_ROLE_GROUP_NAMES`), the tenant's other user groups their "Access
groups" picker (edit only). Picking it (or leaving it) moves an existing
user (`AccessStore.moveUser`: to the tenant, their tenant groups, scope
attributes removed; back, into the customer and role group their plants
and role make), never the viewer's own.

**Every user lands on the default home (Home)**, full screen, its toolbar
shown, written at creation and on each edit (`applyHomes`, `homeInfo` —
only where it differs); no user, group or role picks where anyone opens.
A user (not a tenant administrator) whose plants run one app of Home's
(Gateways aside) opens straight on it when the URL names no place
(`applyRailApps`). Older `homeStartApp` / `homeOverride` still parse,
ignored, dropped on the next write (`OLD_HOME_KEYS`).

## An app's Users page (a Manager's)

An app's own Users page (QC Lab's: add, edit, remove; Google or Password)
is for its **Managers** alone — a user in a site role group whose role
manages members (`members.edit`), at a plant running the app: a
`managersOnly` rail page (`NavRailItem.managersOnly`, `railPagesFor`,
`managesApp`); never a tenant administrator's (the Alarms page's Schedule
is everyone's, its editors wider — `scheduleManagementOf`, `alarms.md`).
The Scope roles let a
Manager reach the site customer's users and groups. The page reads what
they may (`plantManagementOf` — once a widget, never at once,
`asapScheduler`): the viewer's groups, the site role groups they may read
(`parseAccess` + `isOrgGroup`), the roles (`accessRoles`, else the three
to start), the plants' Sites (code, label, `applications`); its users each
managed group's members. The shared pieces: `PlantUsersStore`,
`tb-plant-users` (Access › Users' columns less the scope's),
`tb-plant-users-panels` in the dashboard root, the form with
`[groupsPicker]="false"` — a role and plants alone, each plant's role
group of the role. A new user is made in them at once; an edit joins the
new groups first, then leaves the old; "Remove access" (confirmed) takes
them out of every group the page manages — the account and other plants
stay. Their scope attributes are written only while all their access is
at the page's plants. A Manager can't add someone with an account already:
ThingsBoard refuses the email, its reason the toast's.

## Access › Health

(`store.health`, the third Access page — no filters column): a row a check
over what's loaded, its failing items in its panel (`tb-detail-table`,
titled with what its items are — `itemsTitle` / `itemsIcon`; an item's
name, what's wrong muted after it, `AccessHealthItem.details`; grouped by
`AccessHealthItem.group`; a device row opens the dashboard's device panel,
`tb-access-panels (deviceOpen)`), a `fix` where one action settles it — a
fix that changes relations confirmed first (`healthFixConfirm`). The
checks:

- Users without a scope; role groups of a removed role; users in no role
  group; users in more than one; users outside their role group's
  customer.
- Sites without a market or product line; applications that run nowhere.
- `OrgStore.checks`: markets and sites without their customer (fix: make
  them); site customers under the wrong market (fix: move them); devices
  and assets not owned by their site's customer (fix: move them);
  product-line groups missing or carrying extra grants (fix: rewrite their
  grants); sites missing a role group of a role (fix: create them —
  `missingSiteGroups`, the roles' ids from `accessRoles`).
- Devices at a site that the tenant owns (fix: "Move to site customer" —
  `POST /api/owner/CUSTOMER/{site's customer}/DEVICE/{id}`; never WCAN);
  the devices' names and gateways: another site than the name says, a
  place that isn't one, a gateway named for a vehicle it doesn't serve, a
  device following another gateway ("Link to their gateway"), a device
  linked to both a site and a gateway ("Unlink from their site" — the
  Sites' devices one multi-root entity query, never a walk a device),
  vehicles without their own gateway, names off the convention, no site
  or market.

A new rule the access model must keep gets a check there.

## The signed-in user's own record

Every save of the viewer's own user record (Settings › Account, the feedback
outbox) goes through `ownProfileOf(ctx)` (`components/shared/own-profile/`):
one copy a widget, its saves one at a time through `SerialQueue`, a 409 read
again and tried once more. A user's record is saved with `saveUserRecord`,
never ThingsBoard's `userService.saveUser` (on PE its third argument is the
user's groups: quiet options land in the URL and the save is refused). It
needs `PROFILE` on the role groups' generic Scope roles.
