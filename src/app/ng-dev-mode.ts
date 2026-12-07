///
/// Copyright © 2023 ThingsBoard, Inc.
///

export * from "./components/shared/public-api";
export * from "./services/public-api";
export * from "./thingsboard-extension-widgets.module";
export * from "./sensors/public-api";
export * from "./water-metering/public-api";
export * from "./qc-lab-monitoring/public-api";
export * from "./fuel-management/public-api";
export * from "./marine-monitoring/public-api";
export * from "./asphalt-monitoring/public-api";
export * from "./aria-monitoring/public-api";
export * from "./home/public-api";

/**
 * Angular's compiler leaves `ngDevMode` checks in the bundle (a signal's debug name: `signal(0, ...(ngDevMode ? [{ debugName }] : []))`),
 * and ThingsBoard's production build defines no `ngDevMode` global: without one they throw "ngDevMode is not defined". Production's
 * value, set as the bundle loads (ThingsBoard's own code replaced it at its build, so only this bundle reads it).
 */
const g = globalThis as { ngDevMode?: unknown };
if (typeof g.ngDevMode === "undefined") {
  g.ngDevMode = false;
}

export {};
