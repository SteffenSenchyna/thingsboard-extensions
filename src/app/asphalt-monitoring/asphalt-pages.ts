///
/// Copyright © 2016-2025 The Thingsboard Authors
///

import type { NavRailItem } from "../components/shared/nav-rail/nav-rail.component";

// The Asphalt dashboard's pages, apart from the dashboard: Home lists them in its rail before the dashboard's code has loaded.

/** Its pages — its own rail's (with Settings after them), and nested in Home, Asphalt's menu in Home's rail (as Fuel's). */
export const ASPHALT_PAGES: NavRailItem[] = [
  { id: "devices", label: "Devices", icon: "oil_barrel" },
  { id: "reports", label: "Reports", icon: "analytics" },
  // Its Managers' alone (a user in a site role group whose role manages members, at a plant running Asphalt): the users there.
  { id: "users", label: "Users", icon: "group", managersOnly: true, divider: true },
];
