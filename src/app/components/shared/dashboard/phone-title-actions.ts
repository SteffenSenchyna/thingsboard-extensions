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
 * A button a piece puts in a phone's title bar (`tb-nav-rail`'s, across the dashboard's top) — the filters' sheet of a
 * `tb-sidebar-layout`: its icon and name, what a tap does, and the element it belongs to (a title bar shows those inside its own
 * dashboard root: an app nested in Home puts its filters in Home's bar).
 */
export interface PhoneTitleAction {
  id: string;
  /** A Material Symbols name. The IoTA app draws its title bar itself, from its own set (`tbRailIcon` in thingsboard-mobile):
   *  a name it lacks shows as its grid, so a new one goes there too. */
  icon: string;
  label: string;
  /** Its owner's element: the title bar whose dashboard root holds it shows the button. */
  el: Element;
  run: () => void;
  /** On or off (its glyph the accent, or grey — the filters' while none are picked); left out, it's always the accent. */
  active?: boolean;
  /**
   * A search (a list's: the alarms'): in the IoTA app a tap opens a search field over the title bar, each change of its text run
   * here ("" — cleared, the field closed); a search and a filter's button share one capsule there.
   */
  search?: (text: string) => void;
  /** A search's text now. */
  query?: string;
  /** Its glyph drawn as an outline (the calendar's: filled, its frame and date grid run together), not filled as the others. */
  outline?: boolean;
  /** Its place among the title bar's buttons, lowest first (the calendar's before the filters'); left out, 0. Ties keep the order
   *  they came in. */
  order?: number;
  /** A tap opens a card up from the screen's foot (the calendar's Time Range card), not a page: the IoTA app doesn't start its
   *  tab bar under a page for it (as it does for the filters', whose page slides in over the bar). */
  card?: boolean;
  /**
   * A pick of one of a few (the Insights tab's window: 1 day, 1 week, 1 month): in the IoTA app a pushed page's title bar shows it as
   * a round button whose menu lists `options`, the `selected` one ticked; a pick runs `pick` with its id. Not shown in the
   * dashboard's own title bar.
   */
  menu?: { options: { id: string; label: string; icon?: string }[]; selected: string; pick: (id: string) => void };
}

const actions = new Set<PhoneTitleAction>();
const changed = new Subject<void>();

/** The phone title bar's buttons put there by the pieces under it (the filters' button). */
export const PHONE_TITLE_ACTIONS = {
  /** A button added or taken away. */
  changes: changed.asObservable() as Observable<void>,
  /** Put a button in the title bar over `action.el`; the returned function takes it out again. */
  add(action: PhoneTitleAction): () => void {
    actions.add(action);
    changed.next();
    return () => {
      if (actions.delete(action)) {
        changed.next();
      }
    };
  },
  /** A button's state changed (its {@link PhoneTitleAction.active}): the title bar redraws it. */
  update(): void {
    changed.next();
  },
  /** The buttons put there by pieces inside `root` (a dashboard root's title bar), by {@link PhoneTitleAction.order}, then in the
   *  order they came. */
  within(root: Element | null): PhoneTitleAction[] {
    return root ? [...actions].filter((a) => root.contains(a.el)).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)) : [];
  },
};
