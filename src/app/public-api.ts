///
/// Copyright © 2023 ThingsBoard, Inc.
///

// What ThingsBoard loads first (the bundle's entry): the root module, Home and the apps' stand-ins — each app's dashboard a
// chunk of its own, loaded the first time it's opened (components/shared/dashboard/lazy-dashboard.ts). Only what a widget type's
// template names is exported: anything exported here is in the entry's code.
import "./ng-dev-mode";
export * from "./thingsboard-extension-widgets.module";
export * from "./sensors/public-api";
export * from "./home/home.module";
export * from "./home/states/public-api";
export * from "./gateway-management/gateway-dashboard.lazy";
export * from "./marine-monitoring/marine-dashboard.lazy";
export * from "./fuel-management/fuel-management-dashboard.lazy";
export * from "./qc-lab-monitoring/qc-lab-monitoring-dashboard.lazy";
export * from "./asphalt-monitoring/asphalt-dashboard.lazy";
export * from "./aria-monitoring/aria-dashboard.lazy";
export * from "./water-metering/water-metering-dashboard.lazy";
