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

import { Component, HostBinding, Input } from "@angular/core";
import { SharedModule } from "@shared/public-api";
import { TipDirective } from "../tip/tip.directive";

/**
 * Small brand-blue info icon, its note in the dashboards' bubble on hover or focus — `tbTip`'s, drawn at the top of the page, so no
 * card or panel cuts it: centred above the icon (under it with no room above), or beside it on its right (`placement="right"`: the
 * figures strip's — the value under the label stays in view; its left with no room on its right).
 */
@Component({
  selector: "tb-info-icon",
  templateUrl: "./info-icon.component.html",
  styleUrls: ["./info-icon.component.scss"],
  standalone: true,
  imports: [SharedModule, TipDirective],
})
export class InfoIconComponent {
  /** Strip the reflected native `title` so the browser shows no tooltip. */
  @HostBinding("attr.title") readonly hostTitle: string | null = null;

  /** Tooltip text. */
  @Input() text = "";
  /** Where the note opens: above the icon (the default), or beside it on its right. */
  @Input() placement: "above" | "right" = "above";
}
