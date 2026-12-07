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


import { Component, Input } from "@angular/core";
import { CommonModule } from "@angular/common";
import { ConfirmDialogComponent } from "../../confirm-dialog/confirm-dialog.component";
import { DetailCardComponent, DetailRowComponent } from "../../detail-rows/detail-rows.component";
import { DETAILS_TAB, EntityDetailPanelComponent } from "../../entity-detail-panel/entity-detail-panel.component";
import { ManageActionComponent, ManageCardComponent } from "../../manage-card/manage-card.component";
import { PanelTabComponent } from "../../panel-tab/panel-tab.component";
import { StatusPillComponent } from "../../status-pill/status-pill.component";
import { formatDateTime } from "../../time-format";
import { AccessUserFormComponent, AccessUserFormValue } from "../access-user-form/access-user-form.component";
import { ActivationLinkDialogComponent } from "../activation-link-dialog/activation-link-dialog.component";
import { PlantUser, PlantUsersStore, plantUserStatus } from "../plant-users";

/**
 * An app's Users page's side panels and dialogs (`PlantUsersStore`): a user's
 * — their details, account and access (the role and their plants among those
 * managed), applied together; their account's Manage actions, "Remove access"
 * last — a new user's, the "Remove access?" confirmation and the activation
 * link. Place it in the dashboard root, as every side panel:
 *
 * ```html
 * <tb-plant-users-panels *ngIf="users" [store]="users"></tb-plant-users-panels>
 * ```
 */
@Component({
  selector: "tb-plant-users-panels",
  templateUrl: "./plant-users-panels.component.html",
  styleUrls: ["./plant-users-panels.component.scss"],
  standalone: true,
  imports: [
    CommonModule,
    ConfirmDialogComponent,
    DetailCardComponent,
    DetailRowComponent,
    ActivationLinkDialogComponent,
    EntityDetailPanelComponent,
    ManageActionComponent,
    ManageCardComponent,
    PanelTabComponent,
    StatusPillComponent,
    AccessUserFormComponent,
  ],
})
export class PlantUsersPanelsComponent {
  @Input({ required: true }) store!: PlantUsersStore;

  /** A panel of a form alone: the one Details tab. */
  readonly tabs = [DETAILS_TAB];
  /** The form's value, kept for the user it was made for (a fresh object a check would reset the form). */
  private valueFor: { user: PlantUser; value: AccessUserFormValue } | null = null;

  get user(): PlantUser | null {
    return this.store.editingUser;
  }

  get userValue(): AccessUserFormValue | null {
    const u = this.user;
    if (!u) {
      return null;
    }
    if (this.valueFor?.user !== u) {
      this.valueFor = { user: u, value: this.store.formValue(u) };
    }
    return this.valueFor.value;
  }

  get subtitle(): string {
    const u = this.user;
    return u?.name ? u.email : "";
  }

  status(u: PlantUser): { label: string; icon: string; tone: "neutral" | "warning" | "success" } {
    return plantUserStatus(u);
  }

  when(ts: number | null, none: string): string {
    return ts ? formatDateTime(ts) : none;
  }

  onSubmit(v: AccessUserFormValue): void {
    if (this.user) {
      this.store.submitUser(this.user, v);
    }
  }
}
