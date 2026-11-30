---
paths:
  - "src/app/gateway-management/components/esf-wire-graph/**"
  - "src/app/gateway-management/components/esf/esf-wires/**"
  - "src/app/gateway-management/models/esf-wires.models.ts"
  - "src/app/components/shared/pan-zoom/**"
  - "src/app/components/shared/styles/_diagram.scss"
---

# ESF Wire graph view

The Wire graph drawn and edited as ESF's Wires composer: layout, wires, palette, drafts and Apply. Read `esf.md` first.

## The Wire graph view

The
**Wire graph** is its own ESF view (`esf-wires`, `tb-gm-esf-wires`,
`components/esf/esf-wires/`, last in the menu): the Wire Graph Service
(`org.eclipse.kura.wire.graph.WireGraphService`, its one setting
`WireGraph` — Kura's JSON of the Wire components, their ports and
composer positions, and the wires, `models/esf-wires.models.ts`) drawn
as `tb-gm-esf-wire-graph` (`components/esf-wire-graph/`):
each component a box (its mark by what it does, `esfWireIcon`: a Timer's
clock, a store's database, a query's search, the math components' signs,
a GraalVM™ filter's `code`, a Conditional's fork) where ESF's Wires
composer placed it — ESF's
drawing at ESF's own size (`WIRE_SCALE` 1, from Kura's
`wires_composer.js`: a box 120 × 40 at its place, its top left, corners
6; ports each in the middle of its share of a side; every move on a grid
of 20): our box 120 × 40 (its mark, name and kind compact), the places,
the canvas' dots and a drag's snap ESF's grid (`WIRE_GRID` — `PanZoom`'s
`grid`), fitted never past 1:1 as ESF's, so a graph shows on its canvas
as ESF shows it and a box snapped here lands on ESF's grid
(`layoutWireGraph`) — its icon
and name, its factory's name under it (`pidsWithFactory`), its input
ports on its left, its outputs on its right, filled in the brand accent
(a port's name beside it; no bubble on a box) —
each wire from an output port to an input port as ESF's composer draws
it (JointJS's metro router, rounded — `wireRoute`, measured on ESF's
composer, every size ESF's × `WIRE_SCALE`): from the output port, its
first bend 25 from the port's centre, at 45° to the receiver's row,
straight into the input port (its last bend 29 from the centre); with less room across than down, at
45° across all of it, then straight up or down, then a square turn into
the port; back to a box on its left, along a lane between or under the
boxes; taken round the boxes in its way, as the metro router steers
round the composer's other components — none of its stretches within
`WIRE_CLEARANCE` (8) of a box but its own two, out of and into their
ports, else along a lane `WIRE_DETOUR` (20) above or below what's in its
way, at 45° out to it and back, the shorter that's clear (`routeAround`
— a wire to a box further along a row never runs through the boxes
between, its line past their arrowheads and out of their far sides);
its bends rounded at 10, 4 thick (`WIRE_WIDTH`, set on each path);
the ports filled dots, 10 across (`WIRE_PORT_RADIUS` — smaller than
ESF's 9, which drew large on our boxes; each centred on the box's outer
edge — placed from inside its border, so the border's width taken back,
`$box-border`, else every arrow tip falls a pixel short; the wires from and to their
edges, their bends where ESF's are), centred on the box's sides; the
neutral slate (`--c-text-neutral-semilight`), its arrowhead the same
slate, ESF's sharp filled triangle, no outline (`WIRE_HEAD` long — the line stops at its base, its
tip on the receiver's port) — the one picked in the brand accent; on the
map canvas (the shared `PanZoom`, as the fuel code's Assignment tree;
ESF's canvas' proportions, 1292 × 872, 480–900px tall, a phone's 420 —
`esf.wire-canvas-size`; its first read wireframed in the view's own
shape: the graph's card, its canvas at that size with a few boxes, the
palette's list beside it; zoomed by its buttons alone, `buttonZoom` —
the wheel scrolls the page),
its controls Show all, zoom in, zoom out; its title with no info icon;
Download | Refresh | Delete component | Delete graph in the card's title
row (Delete component — "Delete wire" while a wire is picked — off until
a box or a wire is) (`tb-collapsible-card`'s `[card-actions]`,
the graph's `[wg-actions]`), the draft's Cancel | Apply changes at its
bottom right in the same links' look (`[wg-foot]`) — the one Cancel |
Apply for everything, the graph and every component's settings edited
under it (no buttons of their own: `tb-gm-esf-settings [draft]`,
`tb-gm-esf-asset-editor [embedded]`), as ESF's composer applies a graph
and its components together: the graph put when it's changed, then the
settings in one update (`esfUpdateManyRequest`) — off until something's
edited, "Applying..." with the running dots while it's sent
(`button.tb-trailing-dots`; Delete graph's "Deleting..." the same) — no
counts. 

A box's click lights it (the
brand tint) and shows that component's settings under the graph, as ESF's
console does — every component's settings read once as the graph is
shown, one at a time, the one picked first (`preloadSettings`: a
click reads nothing), kept as forms (`unitForms`) while another is
picked; an asset the unit has as the Drivers and assets view shows it
(`tb-gm-esf-asset-editor [embedded]`: its channels' table,
Configuration | Data, then its own settings; its driver's kind, the
templates and its channels' count read with the rest; each asset's
editor kept, hidden while another is picked) — a click on the canvas
itself (not a pan's end) lets it go — `tb-gm-esf-settings picker="fixed" [wide]` on its pid,
across the view (the user's pick, as the graph — its notes too), titled
"Timer · OPC_Timer" (its kind's name, then its pid), its own Apply.

Edited as ESF's Wires composer (WIRE-V1, `rest.wires.admin` — the
gateway's ESF user needs it; without it the kinds' read is refused and
the graph stays read only, saying why): the palette beside the graph
("Wire components", 260px) — the kinds by their ports (`esfWireFactories`,
then `esfWireDefinitions` six at a time — the gateway's reply unwrapped,
`esfObject`; Emitters, Receivers, Emitters and receivers — `esfWireRole`,
each kind by ESF's palette name, "H2 DB Store (Deprecated)",
`esfWireKindName`, and its group's arrow, `ESF_WIRE_ROLE_ICONS`; the
WireAsset kind too) and the unit's assets not in the graph — as tall as
the graph's card, its list scrolling (`tb-collapsible-card [fill]
[scroll]`, absolute in its stretched grid cell); a kind dragged onto the
canvas (as ThingsBoard's rule chain editor's nodes — native drag and
drop, `WIRE_DRAG_TYPE`; the canvas lit while it's over it; the box
centred on the drop, on the grid, the view kept — `componentDrop`) or
clicked asks its component's name in the dashboard's dialog (the page's ESF confirm,
`EsfConfirm.content` — the view's template — `form`, `confirmDisabled`,
Enter adding it: `closed`) (a pid: letters, digits, `_ - .`; unique) — a
WireAsset its driver too, a select of the unit's drivers (made with its
`driver.pid`) — then puts it where it was dropped (clicked: right of the
rightmost box), picked: its
settings under the graph at once, as ESF's composer shows them, from its
kind's definition (`componentOCD`, each setting at its default —
`esfNewWireConfig`; a WireAsset's by the asset layout), edited before
Apply (`tb-gm-esf-settings [draft]`: no Apply of its own), what's changed
sent with the graph (`esfWireUpdateBody`'s settings); on the canvas a box
dragged moves in steps of the canvas' grid, on its dots, as ESF's
composer's boxes snap (`PAN_ZOOM_GRID`; the layout's origin on the grid
too; its place mapped back to the composer's, `wireLayoutToGraph`; the
layout's spread kept while edited — `layoutKey` lays out afresh — and the
view held still: an edit laid out with another origin, a box past the
left or top edge, moves the view the other way, `PanZoom.offset`, never
re-centred); a drag from an output port to another box's input port
draws a wire (`addEsfWire`; the wire — solid, as every wire — following
the pointer, snapped to the grid, pulled onto an input port near it — let
go there, it's made — the targets lit; let go elsewhere, or Escape, drops
it); what's picked, a box or a wire (a wire's click), the title row's
Delete component takes out of the draft — a box once confirmed (the
dashboard's dialog, saying what applying does to it: deleted from the
unit, an asset only leaving the graph, ESF keeping it, a new one never
made), a wire at once — Delete / Backspace the same; a wire hovered
lightens and shows a ✕ halfway along it (ESF's composer's remove tool —
halfway, as wires fanning out of one port share their start), its click
deleting the wire at once. 

Every edit is a
draft: "Apply changes" puts it in one call (`esfWireUpdate`, `PUT
…/wire/v1/graph/snapshot`, all or nothing — `esfWireUpdateBody`: the Wire
Graph Service's `WireGraph` and each new component by its
`service.factoryPid`, ESF making it with its defaults; components already
there never sent: merged, not replaced — and never a password ESF only
gave as "placeholder"; ESF answers an empty body and takes a snapshot).

**ESF deletes every component the put graph no longer holds — but an
asset**, which stays in Drivers and assets with its channels — the box's
Delete component said so as it was confirmed, so Apply asks nothing
again (the user's pick: no second confirm). 

Applied, the graph is
read again quietly (`load({ keep })`): the view as the viewer has it —
its place, its zoom, what's picked, never laid out or fitted afresh — the
forms kept, what they hold now their saved state (`EsfForm.markSaved`),
a new component's form one of the unit's; only what's missing read (the
components new to the unit) and the assets whose edits went (their
editors read again). Refresh and another gateway read it all afresh.

Cancel goes back to the unit's; Download (the graph and its components'
settings, `{ configs }`, read one at a time — never one RPC near the MQTT
limit) and Delete graph (confirmed: `esfWireDeleteGraph`, its components
deleted — whether ESF keeps its assets there too isn't tried) under it.

Tried on dev-inf-gw-01 (18 November 2026): the kinds read (15, three
batches ≤ 10 KB), a Timer and a Logger made and wired, then taken out
(deleted); a WireAsset made with its driver (`modbus`), then taken out —
kept on the unit, deleted by hand — the unit's graph as before.

Configuration leaves out the Wire Graph Service and the graph's
components (`[hideShownElsewhere]`), unless the graph can't be read —
then the service stays, its `WireGraph` text the field to fix it in (the
same drawing shows there when it does open, "Open in Configuration").
