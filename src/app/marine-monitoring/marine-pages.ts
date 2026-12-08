///
/// Copyright © 2016-2025 The Thingsboard Authors
///

import type { NavRailItem } from "../components/shared/nav-rail/nav-rail.component";

// The Marine dashboard's pages, apart from the dashboard: Home lists them in its rail before the dashboard's code has loaded.

/** The rail's views. */
export const MARINE_VIEWS: NavRailItem[] = [
  { id: "vessels", label: "Vessels", icon: "directions_boat" },
  { id: "map", label: "Map", icon: "map" },
  // Its Managers' alone (a user in a site role group whose role manages members, at a plant running Marine): the users there.
  { id: "users", label: "Users", icon: "group", managersOnly: true, divider: true },
];
