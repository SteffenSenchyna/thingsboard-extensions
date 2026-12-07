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

/**
 * What a sensor monitors (a freezer, an oven, a tank, …): the device's `monitoredAsset` server attribute, picked in its
 * Settings tab ("Asset type"). Its icon stands in for the device profile's wherever the device is shown (a table's row, its panel's
 * header); none set — the profile's icon. A dashboard's filters offer the kinds ("Asset types"), the devices with none as "None".
 */
export const MONITORED_ASSET_KEY = "monitoredAsset";

/** A kind of thing a sensor can monitor. */
export interface MonitoredAsset {
  /** Stored in {@link MONITORED_ASSET_KEY}. */
  id: string;
  label: string;
  /** Material Symbols Rounded icon, over the profile's. */
  icon: string;
}

/** The kinds, in the order the select and the filter list them. */
export const MONITORED_ASSETS: readonly MonitoredAsset[] = [
  { id: "freezer", label: "Freezer", icon: "ac_unit" },
  { id: "fridge", label: "Fridge", icon: "kitchen" },
  { id: "oven", label: "Oven", icon: "oven" },
  { id: "tank", label: "Tank", icon: "water_full" },
];

/** "None": no kind (the profile's icon) — the select's value and the filter's id for the devices without one; an unset attribute
 *  reads the same. (Not "": a bulk edit's blank select means "leave each as it is".) */
export const MONITORED_ASSET_NONE = "none";

/** A stored value's kind (none, or one no longer listed: null). */
export function monitoredAssetOf(id: string | null | undefined): MonitoredAsset | null {
  return MONITORED_ASSETS.find((a) => a.id === id) ?? null;
}

/** The settings select's options: "None" (the profile's icon) first, then the kinds. */
export const MONITORED_ASSET_OPTIONS: { value: string; label: string }[] = [
  { value: MONITORED_ASSET_NONE, label: "None" },
  ...MONITORED_ASSETS.map((a) => ({ value: a.id, label: a.label })),
];
