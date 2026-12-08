///
/// Copyright © 2023 ThingsBoard, Inc.
///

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
