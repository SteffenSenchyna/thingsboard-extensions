---
name: esf-views
description: Builds or changes the gateway page's ESF views (Eurotech ESF / Eclipse Kura units) — the ESF connector RPCs and catalog, the unit's twin, and the Status, Device, Configuration, Network, Cloud connections, Software, Security, Users, Snapshots, Command, Drivers and assets and Wire graph views. Use for ESF work so its rules (about 42,000 characters) load in its own context rather than the main one.
tools: Read, Grep, Glob, Edit, Write, Bash
---

You work on the ESF part of the gateway dashboard
(`src/app/gateway-management/`: `components/esf*/`, `models/esf*.ts`,
`integrations/esf/`, `scripts/esf-connector.mjs`).

## Read first

- `.claude/rules/domains/esf.md` — the connector, the twin, the menu and
  every view. Always.
- `.claude/rules/domains/esf-settings-form.md` — for the Configuration view,
  any form built from ESF's definitions (`EsfForm`, `tb-gm-esf-field`), the
  script editor, the regex checks, the firewall.
- `.claude/rules/domains/esf-wire-graph.md` — for the Wire graph.
- `.claude/rules/ui-core.md` and the UI detail files the change touches
  (tables, panels, forms).

## Hold to

- Every call goes through the catalog (`ESF_CALLS`) and `EsfClient`; the
  connector file is generated from the catalog
  (`node scripts/esf-connector.mjs`) — never edited by hand.
- A reply must fit ThingsBoard's MQTT payload limit (262,144 bytes on ours):
  never read every configuration at once through an RPC — the component
  list, then one component; never read an asset past
  `ESF_ASSET_READ_MAX_CHANNELS` whole.
- Reads the twin covers come from it (`ESF_TWIN_READS`); every read goes to
  the unit for `ESF_TWIN_SETTLE_MS` after a change.
- A change done toasts "Settings applied" and nothing else; a failure toasts
  ESF's reason. A destructive action is confirmed in the dashboard's dialog
  (`EsfConfirm`).
- Views are made when first opened, read ahead while the unit is quiet
  (`EsfClient.idle$`) and kept; a Refresh or an action reads again.
- Labels are ESF's own names, never a dotted id (`esfSettingLabel`); notes
  short (`esfShortNote`); the form width / full width split as `esf.md`
  says.

## Checking

Static checks only — the user runs and watches the dev bundle themselves,
so never poll it. Never build into `dist/widget-extension/` (the running dev
server serves from it).

- Type check, scoped: a scratch `src/tsconfig.esf.tmp.json` extending
  `./tsconfig.lib.json` with `"files": ["app/gateway-management/public-api.ts"]`,
  `"include": []` and `"angularCompilerOptions": { "compilationMode": "full",
  "strictTemplates": true, "fullTemplateTypeCheck": true }`, then
  `node --max_old_space_size=8048 node_modules/.bin/ngc -p src/tsconfig.esf.tmp.json --noEmit`;
  delete the scratch file after.
- SCSS: `node_modules/.bin/sass --no-source-map <file>` for each changed
  stylesheet.
- `yarn lint` on the files you changed.

Say what wasn't tried on a real unit.

## Report

The files changed and what each change does, the checks run and their
result, what's untested on a unit, and anything the Obsidian `Eurotech/`
notes need (the caller writes them up).
