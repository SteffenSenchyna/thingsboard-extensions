///
/// Copyright © 2023 ThingsBoard, Inc.
///

import { NgModule } from "@angular/core";
import { TranslateService } from "@ngx-translate/core";
import addCustomWidgetLocale from "./locale/custom-widget-locale.constant";
import { CommonModule } from "@angular/common";
import { GatewayDashboardLazyComponent } from "./gateway-management/gateway-dashboard.lazy";
import { MarineDashboardLazyComponent } from "./marine-monitoring/marine-dashboard.lazy";
import { FuelManagementDashboardLazyComponent } from "./fuel-management/fuel-management-dashboard.lazy";
import { QcLabMonitoringDashboardLazyComponent } from "./qc-lab-monitoring/qc-lab-monitoring-dashboard.lazy";
import { AsphaltDashboardLazyComponent } from "./asphalt-monitoring/asphalt-dashboard.lazy";
import { AriaDashboardLazyComponent } from "./aria-monitoring/aria-dashboard.lazy";
import { WaterMeteringDashboardLazyComponent } from "./water-metering/water-metering-dashboard.lazy";
import { addLibraryStyles } from "./scss/lib-styles";
import { provideTbTooltipDefaults } from "./components/shared/tooltip-defaults";
import { WidgetComponentsModule } from "@home/components/widget/widget-components.module";

@NgModule({
  declarations: [],
  // One-second show delay for every matTooltip in every dashboard of this bundle.
  providers: [provideTbTooltipDefaults()],
  imports: [
    CommonModule,
    WidgetComponentsModule,
    // The apps' stand-ins (their widget types' selectors): each loads its dashboard's chunk as it's opened (lazy-dashboard.ts).
    GatewayDashboardLazyComponent,
    MarineDashboardLazyComponent,
    FuelManagementDashboardLazyComponent,
    QcLabMonitoringDashboardLazyComponent,
    AsphaltDashboardLazyComponent,
    AriaDashboardLazyComponent,
    WaterMeteringDashboardLazyComponent,
  ],
  exports: [
    GatewayDashboardLazyComponent,
    MarineDashboardLazyComponent,
    FuelManagementDashboardLazyComponent,
    QcLabMonitoringDashboardLazyComponent,
    AsphaltDashboardLazyComponent,
    AriaDashboardLazyComponent,
    WaterMeteringDashboardLazyComponent,
    WidgetComponentsModule,
  ],
})
export class ThingsboardExtensionWidgetsModule {
  constructor(translate: TranslateService) {
    addCustomWidgetLocale(translate);
    addLibraryStyles("tb-extension-css");
  }
}
