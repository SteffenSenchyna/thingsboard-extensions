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

import { Observable, Subject } from "rxjs";

/**
 * The IoTA app (thingsboard-mobile) around a dashboard on a phone: it draws the title bar itself, natively and in Liquid Glass —
 * the app picker's capsule, the title bar's buttons, Home's grid of the apps, a pushed page's back button and title — above the
 * web view, and the page leaves its own out. The app marks itself on the page before the page starts (`tb-mobile-shell` on
 * `html`, from a script it injects) and listens on {@link MOBILE_RAIL_HANDLER}; the rail (`tb-nav-rail`) tells it what its title
 * bar shows ({@link MobileRailState}), and the app's taps come back as a {@link MOBILE_RAIL_COMMAND} event on the window, run as
 * the page's own title bar runs them (a page with unapplied edits asks first, the URL state follows). A page in a phone's
 * browser keeps its own glass title bar; a page that never announces leaves the app's title bar out.
 *
 * On Home's own page the app draws the apps over the page — a grid of cards, each app's {@link MobileRailStats} (the rail's
 * `appStats`) — and, an app open, its pages as the app's tab bar (they're the `children` of the entry shown). A page a piece
 * pushes over the dashboard ({@link MOBILE_PAGES}: the alarms', the filters') takes the app's title bar: its back button and its
 * title.
 */

/** On `html` while the app draws the title bar: set by the app's script before the page starts. */
export const MOBILE_SHELL_CLASS = "tb-mobile-shell";
/** The app's handler the rail's state goes to (`window.flutter_inappwebview.callHandler`); `null` when no rail shows. */
export const MOBILE_RAIL_HANDLER = "tbMobileRailHandler";
/** The window event the app's taps come back as: its `detail` a {@link MobileRailCommand}. */
export const MOBILE_RAIL_COMMAND = "tbMobileRailCommand";
/** The contract's version, in every state sent: the app reads what it knows, and leaves a newer one's extras. */
export const MOBILE_RAIL_VERSION = 1;

/** A rail entry, as the app draws it: an app (its pages under it), a page, a second group's or the foot's entry, a title bar button. */
export interface MobileRailEntry {
  id: string;
  /** A Material Symbols name (the app maps the ones it knows; an icon of its own for the rest). */
  icon: string;
  label: string;
  /** An app's own mark (Aria's): an SVG's markup, drawn in the icon's colour. */
  logo?: string;
  badge?: number;
  /** A group of its own starts here (the apps, the Settings sections). */
  divider?: boolean;
  /** A switch, on (the development version). */
  on?: boolean;
  /** The page shown is it, or one of its pages. */
  current?: boolean;
  /** An app's pages. */
  children?: MobileRailEntry[];
  /** An app's tally (the apps alone: Home's): the app draws Home as a grid of the apps, each its card with these counts. */
  stats?: MobileRailStats;
}

/** An app's tally, as Home counts it: its card on the app's Home. Each `null` while not yet counted. */
export interface MobileRailStats {
  /** The sites it runs at, of those the user can read. */
  sites: number | null;
  gateways: number | null;
  /** Its devices, gateways left out. */
  devices: number | null;
  /** Of its gateways and devices, those online. */
  online: number | null;
  /** Its gateways' and devices' active alarms, each once. */
  alarms: number | null;
}

/** What the rail shows, for the app's title bar and its app picker. */
export interface MobileRailState {
  version: number;
  /** The pages: Home's own, the apps (their pages), the Settings sections — as a phone lists them. */
  items: MobileRailEntry[];
  /** The second group (Settings, on a dashboard with one). */
  group: MobileRailEntry[];
  /** The foot: Send feedback, Account. */
  foot: MobileRailEntry[];
  /** The page shown's id. */
  active: string;
  /** The page shown by name, an app's page with its app after it: what the title bar names. */
  title: { title: string; sub: string } | null;
  /** The title bar's buttons the pieces under it put there (the filters' page), then those of the entries with one (the alarms). */
  actions: { id: string; icon: string; label: string; on?: boolean; search?: boolean; query?: string; card?: boolean }[];
  buttons: MobileRailEntry[];
  /**
   * A page pushed over the page shown ({@link MOBILE_PAGES}: the alarms', the filters'): the app's title bar shows its back button
   * (a `back` command) and its title in place of the app picker and the buttons, and the app's tab bar goes under it; `null`
   * while none is. `edit`: a form on it has changes (UniFi's edit bar) — a round X in the back button's place (`cancel`) and a
   * round accent check at the bar's end (`apply`, dimmed unless `canApply`).
   */
  page: { title: string; edit?: { canApply: boolean }; actions?: MobileRailMenuAction[]; under?: boolean } | null;
  /** A drawer is open over the page shown: the app's title bar and tab bar step out of its way; a `back` command closes it. */
  drawer: boolean;
  /** A card is up from the screen's foot (the Time Range card): the app's tab bar steps out of its way, its title bar stays; a
   *  `back` command closes it. */
  sheet: boolean;
  /**
   * The page shown's views ({@link MOBILE_VIEWS}: its pinned segmented control — a list's Table / Map, the alarms' Alarms /
   * Schedule): the app shows them as pills beside the page's own pill and leaves the page's control out; a `view` command picks
   * one. Absent or `null` while the page has none (an app from before it reads none).
   */
  views?: { options: { id: string; label: string; icon?: string; badge?: number }[]; selected: string } | null;
}

/**
 * A tap in the app: an entry picked (`entry`: an app — its first page, unless it's the one shown —, a page, a second group's or
 * the foot's entry, a title bar button), a title bar button the pieces put there run (`action`), or the back button (`back`:
 * the page or drawer on top closes; no `id`).
 */
/**
 * A pushed page's title-bar menu ({@link PhoneTitleAction.menu}, the Insights tab's window): its options as `children`, the one
 * picked `current`. A pick comes back as an `action` command, the option's id its `text`.
 */
export interface MobileRailMenuAction {
  id: string;
  icon: string;
  label: string;
  children: { id: string; icon: string; label: string; current?: boolean }[];
}

export interface MobileRailCommand {
  kind: "entry" | "action" | "back" | "apply" | "cancel" | "search" | "view";
  id: string;
  /** `action` with a text: a pushed page's menu ({@link MobileRailState.page}'s `actions`) picked that option.
   *  `view`: the id is the view picked ({@link MobileRailState.views}). `search`: the text in the app's search field (its title bar's, the action `id`'s); "" — cleared, the field closed. */
  text?: string;
}

/** A form with changes on a pushed page ({@link MobilePage.edit}): what the app's X and check run. */
export interface MobilePageEdit {
  canApply: boolean;
  apply: () => void;
  cancel: () => void;
}

/** What a piece put over its dashboard: a page (the filters'), a drawer, a card up from the foot (the Time Range card), a tab's
 *  page shown in place of the app's page (the alarms', the app's Alarms tab: the title bar and the tab bar stay), or the app
 *  picker. */
export type MobilePageKind = "page" | "drawer" | "sheet" | "tab" | "popover";

/**
 * Something a piece put over its dashboard on a phone ({@link MobilePageKind}): its title, the element it belongs to (the rail
 * whose dashboard root holds it tells the app), and what the app's back does.
 */
export interface MobilePage {
  kind: MobilePageKind;
  title: string;
  el: Element;
  close: () => void;
  /** A form on it has changes: the title bar's X and check in place of its back button (`tb-form-actions` sets it). */
  edit?: MobilePageEdit | null;
}

const pages: MobilePage[] = [];
const pagesChanged = new Subject<void>();

/** What's over the dashboards, the last put there on top. */
export const MOBILE_PAGES = {
  /** One put there or taken away. */
  changes: pagesChanged.asObservable() as Observable<void>,
  /** Push `page`; the returned function takes it away again. */
  push(page: MobilePage): () => void {
    pages.push(page);
    pagesChanged.next();
    return () => {
      const at = pages.indexOf(page);
      if (at >= 0) {
        pages.splice(at, 1);
        pagesChanged.next();
      }
    };
  },
  /** One put there changed (its title): the app told again. */
  changed(): void {
    pagesChanged.next();
  },
  /** The top page (`kind` "page") that holds `el` — the pushed page a form is on — if any. */
  around(el: Element): MobilePage | null {
    return [...pages].reverse().find((p) => p.kind === "page" && p.el.contains(el)) || null;
  },
  /** The top one put there by a piece inside `root` (a dashboard root's rail), if any — of `kind` alone, given one. */
  topWithin(root: Element | null, kind?: MobilePageKind): MobilePage | null {
    return (root && [...pages].reverse().find((p) => root.contains(p.el) && (!kind || p.kind === kind))) || null;
  },
  /** How many put there by pieces inside `root` are of `kind`: a page over another (its back leaves a page). */
  countWithin(root: Element | null, kind: MobilePageKind): number {
    return root ? pages.filter((p) => root.contains(p.el) && p.kind === kind).length : 0;
  },
};

/** A page's views on a phone in the app: its pinned segmented control, drawn by the app as pills ({@link MobileRailState.views}). */
export interface MobileViews {
  el: Element;
  options: () => { id: string; label: string; icon?: string; badge?: number }[];
  selected: () => string;
  select: (id: string) => void;
}

const views: MobileViews[] = [];

/** The pages' views (their pinned segmented controls) while the app draws the title bar; a change tells the app again. */
export const MOBILE_VIEWS = {
  /** Put `view` there; the returned function takes it away again. */
  push(view: MobileViews): () => void {
    views.push(view);
    pagesChanged.next();
    return () => {
      const at = views.indexOf(view);
      if (at >= 0) {
        views.splice(at, 1);
        pagesChanged.next();
      }
    };
  },
  /** One put there changed (its options, its pick): the app told again. */
  changed(): void {
    pagesChanged.next();
  },
  /** The last put there inside `root`, if any. */
  topWithin(root: Element | null): MobileViews | null {
    return (root && [...views].reverse().find((v) => root.contains(v.el))) || null;
  },
};

interface FlutterBridge {
  callHandler(name: string, ...args: unknown[]): Promise<unknown> | void;
}

function bridge(): FlutterBridge | null {
  const app = (window as unknown as { flutter_inappwebview?: FlutterBridge }).flutter_inappwebview;
  return app && typeof app.callHandler === "function" ? app : null;
}

/** The app draws the title bar ({@link MOBILE_SHELL_CLASS} on `html`). */
export function inMobileShell(): boolean {
  return typeof document !== "undefined" && document.documentElement.classList.contains(MOBILE_SHELL_CLASS);
}

/** The rail the app follows (the last to announce), and the state waiting for the app's bridge, should it not be ready. */
let shown: object | null = null;
let waiting: { state: MobileRailState | null } | null = null;

function send(state: MobileRailState | null): void {
  const app = bridge();
  if (app) {
    try {
      void Promise.resolve(app.callHandler(MOBILE_RAIL_HANDLER, state)).catch(() => undefined);
    } catch {
      // the app went meanwhile: nothing to tell
    }
    return;
  }
  // The bridge is set up a moment after the page starts: the latest state goes once it is.
  const first = !waiting;
  waiting = { state };
  if (first) {
    window.addEventListener(
      "flutterInAppWebViewPlatformReady",
      () => {
        const last = waiting;
        waiting = null;
        if (last && bridge()) {
          send(last.state);
        }
      },
      { once: true },
    );
  }
}

/**
 * Tell the app what `rail` shows (`null`: no rail — it went, or the page is no longer a phone's): the app's title bar follows the
 * last rail to announce. A `null` from a rail that isn't the one shown changes nothing.
 */
export function announceMobileRail(rail: object, state: MobileRailState | null): void {
  if (!state && shown !== rail) {
    return;
  }
  shown = state ? rail : null;
  send(state);
}

/** The app's taps on `rail`'s entries (only while it's the rail the app shows); the returned function stops listening. */
export function onMobileRailCommand(rail: object, run: (command: MobileRailCommand) => void): () => void {
  const listener = (event: Event) => {
    const command = (event as CustomEvent<MobileRailCommand>).detail;
    if (shown === rail && command && typeof command.id === "string" && ["entry", "action", "search", "back", "apply", "cancel", "view"].includes(command.kind)) {
      run(command);
    }
  };
  window.addEventListener(MOBILE_RAIL_COMMAND, listener);
  return () => window.removeEventListener(MOBILE_RAIL_COMMAND, listener);
}
