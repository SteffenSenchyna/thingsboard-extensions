///
/// Copyright © 2016-2025 The Thingsboard Authors
///

import type { NavRailItem } from "../components/shared/nav-rail/nav-rail.component";

// The QC Lab dashboard's pages, apart from the dashboard: Home lists them in its rail before the dashboard's code has loaded.

/**
 * Its pages: the devices (Temperature | Ambience, a button group atop the sidebar), the Reports page and — its Managers' alone
 * (`managersOnly`) — the Users page — its own rail's, and nested, QC Lab's menu in Home's rail.
 */
export const QC_PAGES: NavRailItem[] = [
  { id: "devices", label: "Devices", icon: "device_thermostat" },
  { id: "reports", label: "Reports", icon: "analytics" },
  // Its Managers' alone, last and apart (a divider over it).
  { id: "users", label: "Users", icon: "group", managersOnly: true, divider: true },
];
