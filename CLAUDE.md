# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is an Angular library that extends the [ThingsBoard](https://thingsboard.io) IoT platform with custom widgets and sensor configuration components. It compiles to a JavaScript extension module deployed into a running ThingsBoard instance.

## Commands

```bash
# Development server (compiles SCSS first, then serves on port 5000)
yarn start

# Development with Tailscale tunnel for remote access
yarn dev

# Build the library and move output to target/generated-resources/
yarn build

# Build, then upload to ThingsBoard via 1Password-authenticated Python script
yarn upload

# Compile SCSS through PostCSS pipeline only
yarn build:scss

# Lint
yarn lint

# Compile the white-labeling CSS (ThingsBoard's side nav as the rail, the
# login page, the logo spinner) and save it to ThingsBoard — see
# .claude/rules/white-labeling.md
yarn upload:white-label
```

**Important:** The build requires `OP_SERVICE_ACCOUNT_TOKEN` in `.env` for the `upload` command (1Password service account for retrieving ThingsBoard credentials).

The build allocates 8GB of Node memory (`--max_old_space_size=8048`) — this is intentional for handling Angular's compilation of the large library.

## Documentation in Obsidian — the apps' docs site

The Obsidian vault (`/Users/steffensenchyna/Documents/Gitlab/obsidian`,
outside this repo) is the **documentation site** for the apps built here.
The user publishes it to a web page with Obsidian, so people can learn how
the apps work and how to use them. Write it like any software product's
docs, never like a work log. Every change of logic or behaviour updates the
docs **in the same task** (never left as a follow-up): the dashboards'
behaviour, and everything on the ThingsBoard side (rule chains, calculated
fields, alarm rules, attributes and time-series keys, event codes, a
gateway's or a PLC's configuration). A purely visual change (a colour, a
spacing) goes in only where a page already describes that look.

- **Where:** the page covering the area.
  - An app: its folder, `Projects/<App>/` (`Fuel`, `Asphalt`, `Marine`,
    `Water-Metering`, `In-Transit`, …).
  - The platform (access, the organization, the entity hierarchy, an
    integration): `Thingsboard/`.
  - ESF units: `Eurotech/`. ChirpStack: `Chirpstack/`.

  Update the page that already covers the area. Make a new page only when
  none does, in that folder, and link it with `[[…]]` from the pages it
  relates to.
- **What:** how it works now, in the present tense, for a reader who
  wasn't there.
  - What it is and who it's for, then how to use it (the screens and steps
    as a user meets them), then how it works (the rule chains and
    calculated fields by name and what they do, the keys and codes and
    their meaning), then why it works that way.
  - **No change history.** No dated notes or callouts, no "since …",
    "until …", "was … before", "replaced …", "changed on …". No status of
    the work: nothing about uploads, deploys, tests, proofs or what is
    still to try. That belongs in the reply and in Claude's memory, never in
    the docs. When older data means something else, say it as part of how
    things work ("Readings before 1 July 2026 are every minute"), not as
    the story of the change.
  - A limit a reader can meet is docs ("Outlook's desktop app squares the
    corners"). A gap in testing is not.
- **How:** in the vault's own format. The `obsidian-notes` agent holds the
  full style guide; use it for any page of more than a line or two.
  - The frontmatter (`aliases`, `tags`, `title`, `date created`,
    `date modified`): bump `date modified`.
  - Title Case headings (the vault's linter enforces it), tables,
    `[[wiki links]]` (`[[Pump Events#Event Codes]]`), and callouts
    (`>[!note]`, `>[!tip]`, `>[!warning]`) for a reader's tip or caution
    only: a title and a line or two, never a list, and never inside a
    numbered list.
  - Never a secret or a person's details: no token, password, webhook URL,
    real user's name or email address.
- **A page that is a spec** (the Fuel "Pump Events" page: the event codes):
  the code follows it, and the page changes with the code. If the two
  disagree, say so; never quietly settle it either way.
- Name the pages changed in the reply that reports the work.

## Architecture

### How This Integrates with ThingsBoard

ThingsBoard loads this library as JS_MODULE EXTENSION resources: an entry (`thingsboard-extension-widgets.js`) and its chunks (the core it imports, each app's dashboard — loaded as the app opens; see `rules/ui/frame-and-navigation.md` › Each app loads as it opens). `yarn build` compiles to `dist/widget-extension-build/` (`src/ng-package.build.json`) and `install.js` moves every file of the bundle to `target/generated-resources/`; `yarn upload` uploads each as a resource of its own. ThingsBoard's UI then loads the entry, which registers custom widget components.

The dev server (`yarn start` / `yarn dev`, usually left running) compiles to a **separate** folder, `dist/widget-extension/` (`src/ng-package.json`), and serves the bundle straight from disk there. Keep the two apart: a build that writes to or moves files out of `dist/widget-extension/` leaves the running dev server with nothing to serve. For quick checks, prefer the no-emit type check / lint over a full build.

### Path Aliases (tsconfig.json)

All ThingsBoard source imports resolve through path aliases pointing to `node_modules/thingsboard`:
- `@app/*`, `@core/*`, `@shared/*`, `@modules/*`, `@home/*` → ThingsBoard source
- `widget-extension*` → `dist/widget-extension/*`

This means you can import ThingsBoard internals directly — the build resolves them against the `thingsboard` npm package (pinned to GitHub release/4.2.0).

### Module Structure

**`ThingsboardExtensionWidgetsModule`** — root module, aggregates all sub-modules, registers i18n translations, and dynamically injects shared SCSS (namespaced as `tb-extension-css` to avoid ThingsBoard conflicts).

**The dashboards** — one module each: `HomeModule` (`home/`: Home, its Entities and Settings pages, and the rail that opens the others in place), `QcLabMonitoringModule`, `FuelManagementModule`, `AsphaltMonitoringModule`, `AriaMonitoringModule`, `MarineMonitoringModule`, `WaterMeteringModule` and `GatewayManagementModule` (the gateways and their ESF units). Each is a widget of its own; Home's rail also opens QC Lab, Marine, Fuel, Asphalt, Aria and the Gateways in place.

**`components/shared/`** — every piece the dashboards share: the page frame and rail, tables, filters, panels, forms, charts, the Organization, applications and Access stores, and the styles (`styles/_*.scss`). A change of look or behaviour goes here, never into one dashboard.

**`sensors/`** — TS302 temperature sensor configuration widget. Standalone Angular component with reactive forms, three tabs (General, Calibration, Alarm), syncing against ThingsBoard device server attributes.

### Styling System

Tailwind is configured to avoid conflicting with ThingsBoard's own CSS classes:
1. `load-tb-classes.js` (PostCSS plugin) extracts all class names from ThingsBoard's `styles.css`
2. The extracted names become a Tailwind blocklist (`dist/tbClasses.json`)
3. PostCSS pipeline: `load-tb-classes.js` → `tailwindcss` → `autoprefixer`
4. Source: `src/app/scss/style.scss` → compiled to `src/app/scss/style.comp.scss`

Tailwind's `preflight`, `filter`, `transform`, `blur`, and `borderRadius` core plugins are disabled to prevent ThingsBoard style collisions. All custom styles scope under `.tb-default`.

### One look across every dashboard — no per-dashboard overrides

All dashboards (QC Lab, fuel management, water metering, new ones) must look
and behave the same, so a design change made for one propagates to all. Change
the **shared source**, never one dashboard. The rules for it are in
`.claude/rules/` — see below.

## Where the rest of the instructions live

The project's conventions are split into files under `.claude/rules/`. A file
with `paths:` in its frontmatter loads by itself when a matching file is read
or edited; open one yourself when the work is about its subject but no
matching file is open (a dashboard using a shared piece, a change made on
ThingsBoard through its API).

| File | Covers | Loads with |
|---|---|---|
| `rules/ui-core.md` | The UI rules in short, the shared pieces' list, labels, toasts, times, component conventions — and which detail file to read for what | any `src/app/**/*.{ts,html,scss}` |
| `rules/ui/frame-and-navigation.md` | Page frame, rail, standalone vs nested, form vs full width, spacing, unsaved edits, shared dashboard code | `shared/dashboard`, `nav-rail`, `sidebar-layout`, … |
| `rules/ui/phone-layout.md` | The phone layout | `dashboard-root.directive.ts`, `nav-rail`, `bottom-sheet`, `detail-panel`, … |
| `rules/ui/mobile-nav.md` | The IoTA app's navigation every app dashboard follows: the fixed bottom bar, pages as pills, views as a list on the page's pill | `mobile-app.ts`, `nav-rail`, `segmented-control`, the dashboards |
| `rules/ui/tables-and-filters.md` | Filters, sorting, columns, `tb-data-table`, place columns, Settings tables, a panel's lists | `data-table`, `detail-table`, `filter-*`, … |
| `rules/ui/panels.md` | Side panels: the standard tabs, facts, the trail, sliding | `detail-panel`, `entity-detail-panel`, `panel-trail`, … |
| `rules/ui/forms-and-controls.md` | Choosing a control, true / false, selects, forms, settings cards, field components, plain labels | `select`, `switch`, `number-box`, `setting-object`, `*-form`, … |
| `rules/ui/charts.md` | Charts, the shared tooltip, figures, insights, heat maps, a time picked elsewhere | the chart components, `*-reports` |
| `rules/ui/time-machine.md` | The Time Machine and a page's Time Machine view | `time-machine`, QC Lab's states, Aria |
| `rules/ui/loading.md` | The loading page, wireframes, the new-bundle notice | `dashboard-loading`, `skeleton-card`, `toasts`, … |
| `rules/ui/colours-and-status.md` | Colour tokens, the status scale, pills, callouts | `_theme.scss`, `_status.scss`, `status-pill`, `callout`, `white-labeling/` |
| `rules/ui/tooltips.md` | Tooltips and `tbTip` | `tip`, `info-icon`, `tooltip-defaults.ts`, … |
| `rules/domains/organization.md` | Home's scope, device counts, profiles and icons, where a device is, device names, mobile devices, a site's applications, the Organization and application stores, help drawings | `shared/organization`, `applications`, `profile-icons`, `home/` |
| `rules/domains/access.md` | The access model, roles, default groups, syncs, the Groups matrix, Health | `shared/access`, `account-settings` |
| `rules/domains/alarms.md` | Alarms, alarms per day, a user's notifications, the critical-alarm email, threshold alarms | the `alarm-*` components, `device-settings-card` |
| `rules/domains/feedback.md` | Send feedback | `shared/feedback`, `install.js` |
| `rules/domains/fuel.md` | Fuel codes, totals, pump events, alarms, limits | `fuel-management/` |
| `rules/domains/asphalt.md` | Asphalt tank charts and inventory | `asphalt-monitoring/` |
| `rules/domains/qc-lab.md` | QC Lab compliance | `qc-lab-monitoring/` |
| `rules/domains/esf.md` | ESF units: connector, twin, views | `gateway-management/…/esf*`, `integrations/esf/` |
| `rules/domains/esf-settings-form.md` | The ESF Configuration view's settings form and firewall | `esf-settings`, `esf-field`, `esf-firewall*`, `code-editor` |
| `rules/domains/esf-wire-graph.md` | The ESF Wire graph view | `esf-wire-graph`, `esf-wires`, `pan-zoom` |
| `rules/backend.md` | Event-based backend logic, reads of stored points, and where each rule chain and calculated field is described | `integrations/`, `scripts/`, `*-reports`, `*.models.ts` |
| `rules/white-labeling.md` | `yarn upload:white-label` | `white-labeling/` |

**Before any change on ThingsBoard itself** — a rule chain, a calculated
field, an alarm rule, an attribute or time-series key, a gateway's or a
PLC's configuration — read `.claude/rules/backend.md` and the file its index
names. Backend logic is event-based: worked out when its event happens and
written only when it changes; a timer only for what time itself causes.

### Agents

`.claude/agents/` holds subagents for work that's best done apart:

- `ui-conventions-reviewer` — reviews a dashboard change against these rules.
- `obsidian-notes` — writes a change into the apps' docs site (the Obsidian vault), in its style.
- `tb-backend` — plans or makes a ThingsBoard backend change (rule chains,
  calculated fields, alarm rules) the event-based way.
- `esf-views` — works on the gateway page's ESF views with the ESF rules loaded.

### Keeping these instructions

- A new convention goes into the `.claude/rules/` file of its subject (a new
  file, with `paths:`, if none fits) — never back into this file. Keep this
  file under 200 lines and each rules file under 40,000 characters (past it,
  only the file's start is read).
- When a convention changes, edit it in place in its file; when a shared
  piece moves, update the `paths:` of the files that name it.
