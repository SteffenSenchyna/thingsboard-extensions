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


import { Component, EventEmitter, Input, Output } from "@angular/core";
import { CommonModule } from "@angular/common";
import { ConfirmDialogComponent } from "../../confirm-dialog/confirm-dialog.component";
import { CopyBoxComponent } from "../../copy-box/copy-box.component";
import type { ActivationLink } from "../account-activation";

/**
 * A new account's activation link, to copy and pass on (a user made without
 * the activation email, or "Show activation link") — Access › Users' panels
 * and an app's Users page alike. In the dashboard root, as every dialog.
 *
 * ```html
 * <tb-ext-activation-link-dialog [link]="store.activationDialog" (closed)="store.activationDialog = null"></tb-ext-activation-link-dialog>
 * ```
 */
@Component({
  // "tb-ext-": ThingsBoard has its own tb-activation-link-dialog.
  selector: "tb-ext-activation-link-dialog",
  templateUrl: "./activation-link-dialog.component.html",
  styleUrls: ["./activation-link-dialog.component.scss"],
  standalone: true,
  imports: [CommonModule, ConfirmDialogComponent, CopyBoxComponent],
})
export class ActivationLinkDialogComponent {
  /** The link and its time to live; null: closed. */
  @Input() link: ActivationLink | null = null;
  @Output() closed = new EventEmitter<void>();
}
