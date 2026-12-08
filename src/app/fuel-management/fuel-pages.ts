///
/// Copyright © 2016-2025 The Thingsboard Authors
///

import type { NavRailItem } from "../components/shared/nav-rail/nav-rail.component";
import type { SectionNavItem } from "../components/shared/section-nav/section-nav.component";

// The Fuel dashboard's pages, apart from the dashboard: Home lists them in its rail before the dashboard's code has loaded.

/** The rail's pages. */
export const FUEL_PAGES: NavRailItem[] = [
  { id: "stations", label: "Stations", icon: "local_gas_station" },
  { id: "codes", label: "Codes", icon: "key" },
  { id: "activity", label: "Activity", icon: "history" },
  { id: "reports", label: "Reports", icon: "analytics" },
  // Its Managers' alone (a user in a site role group whose role manages members, at a plant running Fuel): the users there.
  { id: "users", label: "Users", icon: "group", managersOnly: true, divider: true },
];

/** The Settings section's id (its entry in the fuel dashboard's Settings menu, and — nested in Home — its app's page). */
export const FUEL_LIMITS_SECTION: SectionNavItem = { id: "fuelLimits", label: "Fuel limits", icon: "data_thresholding" };

/** Nested in the Home dashboard: its pages, then its own Settings section (Fuel limits) — the menu beside its app in Home's rail. */
export const FUEL_NESTED_PAGES: NavRailItem[] = [
  ...FUEL_PAGES.filter((p) => p.id !== "users"),
  { id: FUEL_LIMITS_SECTION.id, label: FUEL_LIMITS_SECTION.label, icon: FUEL_LIMITS_SECTION.icon },
  // The Users page last, apart (its divider).
  ...FUEL_PAGES.filter((p) => p.id === "users"),
];
