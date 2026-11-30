---
paths:
  - "src/app/gateway-management/components/esf-settings/**"
  - "src/app/gateway-management/components/esf-field/**"
  - "src/app/gateway-management/components/esf-firewall/**"
  - "src/app/gateway-management/components/esf-firewall-rule/**"
  - "src/app/gateway-management/models/esf-form.models.ts"
  - "src/app/gateway-management/models/esf-notes.models.ts"
  - "src/app/gateway-management/models/esf-script.models.ts"
  - "src/app/gateway-management/models/esf-regex.models.ts"
  - "src/app/gateway-management/models/esf-targets.models.ts"
  - "src/app/gateway-management/models/esf-layouts.models.ts"
  - "src/app/gateway-management/models/esf-firewall.models.ts"
  - "src/app/components/shared/code-editor/**"
  - "src/app/components/shared/resize-box/**"
---

# ESF Configuration view — the settings form and firewall

`tb-gm-esf-settings`: the services list, fields built from ESF's definitions, labels and notes, OSGi targets, the GraalVM script editor, Java regex checks, the firewall rules. Read `esf.md` first.

## The Configuration view (`tb-gm-esf-settings`)

The Configuration view is `tb-gm-esf-settings`
(`components/esf-settings/`, its `[api]` Configuration v2 or Network
Configuration v1): one of the unit's components picked (Configuration's
dozens — less those another ESF view shows, read from the unit with the
list: the Network view's (the network configuration v1 API's components)
the Cloud connections view's (each connection, its stack, its
publishers / subscribers), the Security view's, the Drivers and
assets view's (`esfDriverAssetPids`) and the Wire graph view's (the Wire
Graph Service and its graph's components) — `[hideShownElsewhere]`; a refused read
leaves nothing out; "Open in Configuration" still opens any — in a
Services list on the right, outside the form (the form at
`card.$narrow-page-width`, as every form, the list's 260px beside it;
the user's pick) — a
`tb-card` sticky while the settings scroll, as tall as the page's
scrolling area (`--es-nav-max`, measured), its search, a `tb-section-nav`
of each service by name and icon (`esfServiceName`: its class's words
apart, an instance named by hand its pid; `esfServiceIcon`; a product's
mark in its place, `esfServiceLogo`: Ansible's for the Ansible services,
Docker's for the container services and each Container Instance, told
by its factory from the cached `componentFactories()`), the one
picked lit — its settings to its left; a phone: a searchable select over
them, each by name over its pid; Network's firewalls,
`[picker]="'buttons'"`, the firewall card alone — IPv4 | IPv6 in its title
row), its settings a form built from ESF's own
definition (`EsfForm`, `models/esf-form.models.ts`, each field a
`tb-gm-esf-field` — the interface panel's too; a setting ESF lists twice
shown once; a one-value setting's default read as ESF makes a component
with it — Kura's `StringUtil.splitValues`, its first value: a backslash
keeps the character after it (`\,` a comma, `\\` a backslash, `\n` an
`n`), an unescaped comma ends it, unescaped whitespace at its ends —
line breaks too — dropped (`metatypeDefault`: a new component's form
starts from it — a GraalVM™ filter's default script is no JavaScript
until it's read so);
each labelled by its name — never a dotted id: where ESF
gives only the id ("clock.ntp.host", "Broker-url"), it's written out in
ESF's own names' title case ("RTC File Name"), less the leading parts
repeating the component's name, the card's title ("NTP Host", "Broker
URL") — `esfSettingLabel`, `esf-notes.models.ts`: `ESF_WORDS` its
acronyms and abbreviations ("QoS", "IPv4", "hwclock" → "Hardware Clock",
the service names' too), a device's name kept ("eth0", "3-1.1"), a Wire
asset's channel before a "·", `CURATED_LABELS` the few that still say
little (Fail2Ban's "Protect SSH", flooding's "Protect IPv4"); two that
would read alike, in full; a setting naming another of the unit's
services — an OSGi reference's target, its id "<Reference>.target", its
value "(kura.service.pid=SSLKeystore)": the SSL manager's keystores, the
HTTP service's keystore, a transport's or the console's SSL manager, a
log manager's or the diagnostics' cloud publishers — a select of the
unit's services of that type, its value the filter naming the one
picked (`esf-targets.models.ts`: the type from the reference's name — a
publisher, a subscriber, a keystore of any kind, a data transport, else
its name — matched against each component's factory class from
`pidsWithFactory`, read once a gateway and shared,
`EsfClient.componentFactories`, the Security view forgetting it as it
reads its tables again; a class-named service by its name over its pid,
one named by hand by its pid over its factory's name; the one set now
kept, "Not on this unit", if missing; any other filter, or the services
unread, stays text)) (a GraalVM™ script — a Filter Component's `script`,
a Conditional Component's `condition`, `esfScriptKindOf` — ThingsBoard's
script editor, `tb-js-func` (JavaScript highlighting, its worker's syntax
marks, Tidy — js-beautify — inside its box at its top right, no full
screen; in a `tb-resize-box`, 640px to start (`startHeight`, down to 240),
its height dragged at its foot — the box's grip held at the edge of what
scrolls round it scrolls on, the box following; its label, brackets,
undefined check and own validation off — ESF's own default script sets an
implicit global; its worker told ESF's style is fine: no semicolons,
`new Array()` / `new Object()`, `map['key']` — JSHint's `asi`, W009,
W010, W069 —
and the checks' marks put in its gutter beside the worker's —
`tbScriptEditor [marks]`, `code-editor/script-editor.directive.ts`),
ESF's completions alone (`tbScriptEditor [completers]` — Ace's snippets
and its words of the text out; `ESF_SCRIPT_COMPLETER`, by what's before
the word: after `input.` the envelope's methods, after `logger.` slf4j's,
after any other `.` a record's, a TypedValue's and an array's, elsewhere
ESF's bindings and helpers, the DataType names, the script's own names
and JavaScript's words), dressed as
the forms' code editor
(`code-editor.tb-script-editor`, the JSON editor's look — the gutter's
colour only, never the background shorthand, which wiped Ace's mark on
the active line; the selected text's other occurrences (Ace marks the
selection's own too) a hairline of the accent, no fill — never Ace's
near-white box, which left the light text unreadable under the
selection; the bracket matching the caret's a faint tint of the
brand accent with a hairline of it on the character's own cell, never
Ace's grey box a pixel up and left of it; the worker's errors left out, `[ownSyntax]` — its
guesses, "Missing ';' before statement" — ours in their place), and at
its card's top its status — the card's only note: no info icons in it,
its title's or its settings' — a title alone, always there, so nothing moves
(`EsfForm.scriptStatus`: "No problems", else the worst issue and its line,
"Syntax error on line 21" — no text, no bubble; every issue marked in the
gutter, one without a line on line 1; checked once a value;
`esfScriptIssues`,
`models/esf-script.models.ts`, from Kura's `EngineProvider`: a syntax
error — its line and a plain message: a quote never closed, a bracket out
of place, else the first line the browser's parse fails at for a reason
other than the end ("Unexpected "bbbbb" after "getType())"" — what
and where alone, never a guess at the cause) — a top-level `let` / `const` / `class` — the context is kept across
runs, so the second run fails "already declared" — a `let` / `const`
`output`, output as one record, a helper ESF doesn't bind, Java class
access, `exit` / `quit`, a `logger` method slf4j hasn't — errors, which
hold Apply; output never started anew, emitting nothing, `console` —
warnings; a carriage return alone a line break, as ESF's own script
has them) (a Regex Filter's pattern, `regex.filter` — a Java regular
expression matched whole against each property's name; one Java can't
compile and ESF filters nothing, passing every envelope through — is
checked as Java's `Pattern` reads it, `esfJavaRegexError`
(`models/esf-regex.models.ts`: its escapes, its classes — nested, a `]`
first one the character itself, a range in order — its `{n,m}`, its
group names and flags read as Java does, then its groups and repeats by
the browser's parser on the pattern reduced to them; checked against
Java 17's `Pattern.compile`, a `\p{…}` property's name aside): what's
wrong under the field in plain words, "A ( never closed", "A { that
isn't a repetition like {2} …", and Apply held; empty is ESF's default,
allowed — and, in the Wire graph, one that matches none of the
properties reaching it warned of under it in the warning tone, Apply not
held (`EsfForm.warningOf`, `form.tb-form-fields`' `-warning` line:
"Matches none of the properties it receives: TIMER" — its RETAIN would
emit empty records, its REMOVE take nothing out): what reaches it is
`esfWirePropertiesInto` (`esf-wires.models.ts`), only where every source
wired into it is known — a Timer's `TIMER`, an asset's (`esfAssetEmits`,
Kura's `WireAsset`: each channel it reads by its name, with
`_timestamp`, `_unit`, `_error`, and `assetName`, `assetTimestamp` —
its channels from the Assets REST API, read with its editor), a FIFO's
what reaches it; any other source, or nothing wired, says nothing — and
matched by the pattern as the browser's (`esfJavaRegexToJs`, whole as
Java's `matches()`; an inline flag for the whole pattern, a possessive
repeat greedy — never matching less than Java's, so it never warns of
one that matches; Java's own classes, `\p{…}`, comments mode: no
warning)) (true / false a checkbox with its name beside it — see "True
/ false in a form" — a select of its options,
a number in its bounds, its unit inside its box (`esfUnit`, `esf-notes.models.ts`: the cloud stack's known ones by id — keep-alive and timeouts in s, store capacity in messages, max payload in bytes — else the first its name or description gives; the label then without its "(seconds)"), text, a password left empty — "Unchanged" — a
list as comma-separated values; its description in the label's info
bubble, short — `esfShortNote`, `models/esf-notes.models.ts`: none where
it only says the setting's name again or its default; else a line written
for it (`CURATED`, by a phrase of ESF's text) or the first of its opening
sentences that says something, its filler cut (`REWRITES`: "Specifies
the", "If set to true,", "(default: …)", "see … for details"), 120
characters at most, ended at a clause — never cut with "…"; the
interface and firewall forms' hand-written notes the same, a field
whose name says it having none), "Apply changes" sending only
the changed settings with a snapshot taken (`takeSnapshot`). 

A firewall
component (`FirewallConfigurationService`, its IPv6 twin) shows its rules
as `tb-gm-esf-firewall` (`components/esf-firewall/`): one card, its title
row's pickers (`tb-timeframe-picker`'s look) — the firewall, IPv4 | IPv6
(`[components]`), then Open ports | Port forwarding | NAT — over a table
of the rules picked; "Create new", or a row, opens the rule's form in the
dashboard's side panel (`tb-gm-esf-firewall-rule`, `EsfFirewallRuleOpen`
up through the views — ESF's entry forms: its field names and help, its
checks, a permitted or an unpermitted interface), its "Add" / "Save"
putting it in the draft; Manage's "Delete (n)" takes rules out — all
changing the form's draft (Kura's rule strings,
`models/esf-firewall.models.ts`), sent with its "Apply changes".
