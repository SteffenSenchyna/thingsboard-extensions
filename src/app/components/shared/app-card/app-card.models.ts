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

/** An app's tally, as Home counts it (its card on a phone's Home and in the app picker). Each `null` while not yet counted. */
export interface AppStats {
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

/** An app as its card shows it: a rail entry's id, icon (or logo) and name, and its tally. */
export interface AppCardApp {
  id: string;
  icon: string;
  label: string;
  /** Its own mark (Aria's): an SVG's markup, drawn in the icon's colour. */
  logo?: string;
  stats: AppStats | null;
}

/** Which apps a list shows by their tallies: every one, those with any gateway or device in alarm, those with any offline. */
export type AppFilter = "all" | "alarms" | "offline";

export const APP_FILTERS: { id: AppFilter; label: string }[] = [
  { id: "all", label: "All" },
  { id: "alarms", label: "In alarm" },
  { id: "offline", label: "Offline" },
];

function matches(app: AppCardApp, filter: AppFilter): boolean {
  const s = app.stats;
  switch (filter) {
    case "alarms":
      return (s?.alarms ?? 0) > 0;
    case "offline": {
      const total = (s?.gateways ?? 0) + (s?.devices ?? 0);
      return s?.online != null && total > 0 && s.online < total;
    }
    default:
      return true;
  }
}

/** The apps whose names hold every one of `search` (the search box's chips and text, case aside) and that `filter` keeps. */
export function filterApps(apps: AppCardApp[], search: string[], filter: AppFilter = "all"): AppCardApp[] {
  const terms = search.map((t) => t.trim().toLowerCase()).filter((t) => !!t);
  return apps.filter((a) => terms.every((t) => a.label.toLowerCase().includes(t)) && matches(a, filter));
}
