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

// The ECharts parts the charts register (`echarts.use`), each from its own file. Not from
// "echarts/charts", "echarts/components" or "echarts/renderers": those list every part ECharts
// has, and as each part's code runs when it loads, the build keeps them all, some 240 KB of
// charts, components and the canvas renderer that no chart here draws with. A chart that needs
// another part adds it here, from the file "echarts/charts" or "echarts/components" names for it.
// These paths ship no type files: each is an installer, only ever handed to `echarts.use`.
export { install as LineChart } from "echarts/lib/chart/line/install.js";
export { install as BarChart } from "echarts/lib/chart/bar/install.js";
export { install as PieChart } from "echarts/lib/chart/pie/install.js";
export { install as GridComponent } from "echarts/lib/component/grid/install.js";
export { install as LegendComponent } from "echarts/lib/component/legend/install.js";
export { install as MarkLineComponent } from "echarts/lib/component/marker/installMarkLine.js";
export { install as TooltipComponent } from "echarts/lib/component/tooltip/install.js";
export { install as SVGRenderer } from "echarts/lib/renderer/installSVGRenderer.js";
