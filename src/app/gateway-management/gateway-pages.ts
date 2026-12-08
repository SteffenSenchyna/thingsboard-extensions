///
/// Copyright © 2016-2025 The Thingsboard Authors
///

import type { NavRailItem } from "../components/shared/nav-rail/nav-rail.component";
import type { SectionNavItem } from "../components/shared/section-nav/section-nav.component";
import { ORGANIZATION_SECTION } from "../components/shared/organization/organization.models";
import { ACCOUNT_SECTION } from "../components/shared/account-settings/account-settings.component";
import { ACCESS_SECTION } from "../components/shared/access/access.models";
import { APPLICATIONS_SECTION } from "../components/shared/applications/applications.models";
import { ownSettingsSections } from "../components/shared/dashboard/nested-dashboard";

// The Gateways dashboard's pages, apart from the dashboard: Home lists them in its rail before the dashboard's code has loaded.

/** The rail's pages (Settings is at its foot). */
export const GATEWAY_PAGES: NavRailItem[] = [{ id: "gateways", label: "Gateways", icon: "router" }];

/**
 * The settings page's sections (the sidebar menu): the Organization (a group of
 * its pages — the shared `tb-organization-settings`), the applications (the
 * shared `tb-application-settings`), the access (the shared `tb-access-settings`: groups and users), the
 * templates and the Account (the shared `tb-account-settings`: the user's profile and the light / dark theme).
 */
export const GATEWAY_SETTINGS_SECTIONS: SectionNavItem[] = [
  APPLICATIONS_SECTION,
  ORGANIZATION_SECTION,
  ACCESS_SECTION,
  { id: "templates", label: "Templates", icon: "bookmarks" },
  ACCOUNT_SECTION,
];

/** The sections a page shows (a group's are its children), in menu order — the first is the default. */
export const GATEWAY_SETTINGS_SECTION_IDS: string[] = GATEWAY_SETTINGS_SECTIONS.flatMap((s) => (s.children ? s.children.map((c) => c.id) : [s.id]));

/** Nested in the Home dashboard: its pages, then its own settings sections (Templates) — the menu beside its app in Home's rail. */
export const GATEWAY_NESTED_PAGES: NavRailItem[] = [
  ...GATEWAY_PAGES,
  ...ownSettingsSections(GATEWAY_SETTINGS_SECTIONS).map((x) => ({ id: x.id, label: x.label, icon: x.icon })),
];
