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

import { ChangeDetectorRef, Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule } from "@angular/forms";
import { CardComponent } from "../../card/card.component";
import { FormActionsComponent } from "../../form-actions/form-actions.component";
import { nameErrorOf, nameValidators } from "../../form-utils";
import { IconBadgeComponent } from "../../icon-badge/icon-badge.component";
import { SelectComponent, TbSelectOption } from "../../select/select.component";
import { ACCESS_ROLE_ICONS, AccessAction, AccessRole, AccessRoleDraft, BUILT_IN_ROLES } from "../access.models";
import { AccessLevelActionsComponent } from "../access-level-actions/access-level-actions.component";

const ICON_OPTIONS: TbSelectOption[] = ACCESS_ROLE_ICONS.map((i) => ({ value: i.id, label: i.label }));

/**
 * A role's form (Access › Roles, its panel): its name, its icon and
 * description, and what its members may do (the actions grid, editable).
 * Where it applies is its role groups' (a customer's, or a group's grants).
 * Create / Cancel always show for a new
 * role; editing one, Cancel / Apply show once it differs. A default role
 * ({@link AccessRole.default}) shows as it is: every field disabled, no
 * buttons. Save emits the draft; the access store saves the roles.
 */
@Component({
  selector: "tb-access-role-form",
  templateUrl: "./access-role-form.component.html",
  styleUrls: ["./access-role-form.component.scss"],
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    CardComponent,
    IconBadgeComponent,
    SelectComponent,
    AccessLevelActionsComponent,
    FormActionsComponent,
  ],
})
export class AccessRoleFormComponent implements OnInit, OnChanges {
  /** The role being edited (null: a new one). */
  @Input() value: AccessRole | null = null;
  /** The other roles' names — each is unique. */
  @Input() existingNames: string[] = [];
  @Input() resetKey = 0;
  @Input() saving = false;
  @Output() submitted = new EventEmitter<AccessRoleDraft>();
  @Output() cancelled = new EventEmitter<void>();

  form!: FormGroup;
  readonly iconOptions = ICON_OPTIONS;
  private baseline = "";

  constructor(
    private fb: FormBuilder,
    private cd: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.form = this.fb.group({
      label: ["", nameValidators(() => this.existingNames)],
      icon: ["badge"],
      description: [""],
      actions: [[] as AccessAction[]],
    });
    this.reset();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (this.form && (changes["resetKey"] || changes["value"])) {
      this.reset();
    }
  }

  get creating(): boolean {
    return !this.value;
  }

  /** A default role: shown, not edited. */
  get locked(): boolean {
    return !!this.value?.default;
  }

  get dirty(): boolean {
    return !!this.form && JSON.stringify(this.form.getRawValue()) !== this.baseline;
  }

  get canSubmit(): boolean {
    return !this.locked && this.form.valid && !this.saving && (this.creating || this.dirty);
  }

  get submitLabel(): string {
    if (this.saving) {
      return "Saving…";
    }
    return this.creating ? "Create role" : "Apply changes";
  }

  get actions(): AccessAction[] {
    return this.form.controls["actions"].value as AccessAction[];
  }

  get icon(): string {
    return String(this.form.controls["icon"].value || "badge");
  }

  error(control: "label"): string | null {
    return nameErrorOf(this.form.controls[control], "Another role has this name.");
  }

  setActions(actions: AccessAction[]): void {
    this.setValue("actions", actions);
  }

  cancel(): void {
    if (this.creating) {
      this.cancelled.emit();
    } else {
      this.reset();
    }
  }

  submit(): void {
    if (!this.canSubmit) {
      this.form.markAllAsTouched();
      return;
    }
    const v = this.form.getRawValue();
    const label = String(v.label).trim();
    this.submitted.emit({
      label,
      icon: this.icon,
      description: String(v.description ?? "").trim(),
      actions: [...this.actions],
    });
  }

  private setValue(control: string, value: unknown): void {
    const c = this.form.controls[control];
    c.setValue(value);
    c.markAsDirty();
  }

  private reset(): void {
    // A new role starts with a viewer's actions.
    const r = this.value;
    const base = r ?? { ...BUILT_IN_ROLES[0], label: "", icon: "badge", description: "" };
    this.form.reset(
      {
        label: base.label,
        icon: base.icon,
        description: base.description,
        actions: [...base.actions],
      },
      { emitEvent: false }
    );
    if (this.locked) {
      this.form.disable({ emitEvent: false });
    } else {
      this.form.enable({ emitEvent: false });
    }
    this.form.markAsPristine();
    this.form.markAsUntouched();
    this.baseline = JSON.stringify(this.form.getRawValue());
    this.cd.markForCheck();
  }

}
