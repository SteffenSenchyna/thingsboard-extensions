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

import { Component, DestroyRef, DoCheck, EventEmitter, Input, OnChanges, Output, SimpleChanges } from "@angular/core";
import { CommonModule } from "@angular/common";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from "@angular/forms";
import { CardComponent } from "../../card/card.component";
import { CheckboxComponent } from "../../checkbox/checkbox.component";
import { FormActionsComponent } from "../../form-actions/form-actions.component";
import { SelectComponent, TbSelectOption } from "../../select/select.component";
import { IconBadgeComponent } from "../../icon-badge/icon-badge.component";
import { TagPickerComponent, TagPickerOption } from "../../tag-picker/tag-picker.component";
import { FilterListComponent, FilterListOption } from "../../filter-list/filter-list.component";
import { AssetRow, plantsPickedText, plantTreeOptions } from "../../organization/organization.models";
import { AccessLevel, AccessRole, BUILT_IN_ROLES, TENANT_SCOPE_TYPE, tenantRoleIcon } from "../access.models";
import { AccessLevelActionsComponent } from "../access-level-actions/access-level-actions.component";
import { ButtonGroupComponent, ButtonGroupOption } from "../../button-group/button-group.component";
import { InfoIconComponent } from "../../info-icon/info-icon.component";

/**
 * How a new user signs in: Google — the account activated as it's made, with
 * a password no one is given (ThingsBoard renews a session only for an
 * activated account; Google sign-in never activates one) — or a password,
 * set from the activation email or link.
 */
export type SignInMethod = "google" | "password";

const SIGN_IN_OPTIONS: ButtonGroupOption[] = [
  { value: "google", label: "Google" },
  { value: "password", label: "Password" },
];

/** What the user form hands back on submit. */
export interface AccessUserFormValue {
  email: string;
  firstName: string;
  lastName: string;
  /** A tenant-level user's other tenant user groups picked (ids). */
  groupIds: string[];
  /** Add only: how they sign in ({@link SignInMethod}; none: a password). */
  signIn?: SignInMethod;
  /** Add only, a password's: email the activation (else its link is shown to pass on). */
  sendActivationMail: boolean;
  /** The plants they have access to (ids): with the role, the customer and role group they're placed in. */
  plantIds: string[];
  /** Their role (their role group's level). */
  level: AccessLevel;
  /** Edit: the plants or the role were changed (their role group follows); add: always. */
  accessChanged?: boolean;
  /**
   * The tenant: a tenant-level user of ThingsBoard (no plants, role or access groups of the owner's). Edit: picked for one
   * of the owner's users (or left for the plants by a tenant-level user), they move to the tenant (or back).
   */
  tenant?: boolean;
  /** A tenant-level user's role: the tenant user group (its id). */
  tenantRole?: string;
}

/** The "Access" choices (a tenant administrator's view): the plants — the owner's — or the tenant. */
const ACCESS_PLANTS = "plants";
const ACCESS_TENANT = "tenant";
const ACCESS_BOTH: TbSelectOption[] = [
  { value: ACCESS_PLANTS, label: "Plants" },
  { value: ACCESS_TENANT, label: TENANT_SCOPE_TYPE.label },
];
const ACCESS_TENANT_ONLY: TbSelectOption[] = [{ value: ACCESS_TENANT, label: TENANT_SCOPE_TYPE.label }];

/** "anne-marie" → "Anne-Marie". */
function capitalizeName(part: string): string {
  return part
    .split("-")
    .map((p) => (p ? p.charAt(0).toUpperCase() + p.slice(1).toLowerCase() : p))
    .join("-");
}

/**
 * The name an email spells (first.last@domain): "syed.rizvi@amrize.com" → Syed / Rizvi. A "+tag" and trailing
 * digits are dropped; more than one period, the rest is the last name ("mary.ann.lee" → Mary / Ann Lee); none, a first name alone.
 */
export function nameFromEmail(email: string): { firstName: string; lastName: string } {
  const local = String(email ?? "").trim().split("@")[0].split("+")[0];
  const parts = local
    .split(/[._]/)
    .map((p) => p.replace(/\d+$/, ""))
    .filter((p) => /[a-z]/i.test(p));
  return {
    firstName: parts.length ? capitalizeName(parts[0]) : "",
    lastName: parts.slice(1).map(capitalizeName).join(" "),
  };
}

/**
 * A user's form (the Users page's panels): `add` — email, name, their role
 * and the plants they have access to (a tree, market › plant, in
 * `tb-filter-list`), and whether to email the activation, its buttons always
 * shown; `edit` — the same for an existing user — Cancel / Apply showing
 * once something changed, Cancel resetting it. The role and the plants place
 * the user in a customer of the hierarchy and its role group (every plant,
 * WCAN's; all of a market's, the market's; one plant, the site's); the store
 * makes the group where missing and moves the user into it. With
 * {@link allowTenant}, "Access" sits above: Plants | Tenant — the tenant's
 * role a tenant user group, its access groups the tenant's others; picked
 * for an existing user (or left by a tenant-level user), they move between
 * the owner and the tenant. Projected content sits between the name and the
 * access (`[before-access]`: the account) and after the access (the Manage
 * actions). Submit emits {@link submitted}; the access store saves. Bump
 * {@link resetKey} to reset to {@link value}.
 */
@Component({
  selector: "tb-access-user-form",
  templateUrl: "./access-user-form.component.html",
  styleUrls: ["./access-user-form.component.scss"],
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    CardComponent,
    CheckboxComponent,
    SelectComponent,
    IconBadgeComponent,
    TagPickerComponent,
    FilterListComponent,
    AccessLevelActionsComponent,
    FormActionsComponent,
    ButtonGroupComponent,
    InfoIconComponent,
  ],
})
export class AccessUserFormComponent implements OnChanges, DoCheck {
  @Input() mode: "add" | "edit" = "add";
  @Input() value: AccessUserFormValue | null = null;
  @Input() productLines: AssetRow[] = [];
  @Input() markets: AssetRow[] = [];
  @Input() sites: AssetRow[] = [];
  /** The roles (Access › Roles): the "Role" choices. */
  @Input() roles: AccessRole[] = BUILT_IN_ROLES;
  /** The tenant's two default user groups: a tenant-level user's "Role" choices. */
  @Input() tenantRoles: TbSelectOption[] = [];
  /** The tenant's other user groups: a tenant-level user's access groups (edit — added after, as the owner's users' groups). */
  @Input() tenantGroups: TagPickerOption[] = [];
  /**
   * The tenant is offered beside the plants (a tenant administrator's view): a new user's; an existing user's, to move
   * them between the owner and the tenant (never the viewer's own). Off: an existing user stays on their side.
   */
  @Input() allowTenant = false;
  /** Editing a tenant-level user, the "Access groups" picker (the tenant's other user groups) — off on an app's Users page. */
  @Input() groupsPicker = true;
  @Input() resetKey = 0;
  @Input() saving = false;
  @Output() submitted = new EventEmitter<AccessUserFormValue>();
  @Output() cancelled = new EventEmitter<void>();

  form: FormGroup;
  /** Every role (and the one picked, if it's been removed), a select's options. */
  levelOptions: TbSelectOption[] = [];
  private levelKey = "";
  private seenRoles?: AccessRole[];
  /** The plants as a tree: "All plants" › each market (by its name) › its plants ("Richmond Lab (4R20) · RMX"); "No market" last. */
  plantOptions: FilterListOption[] = [];
  private baseline = "";
  /** Add: the names last filled from the email — a name field still holding its own is filled again; one typed over, kept. */
  private autoName = { firstName: "", lastName: "" };
  /** The plants, the role and the side as last reset (edit: whether they changed). */
  private accessBaseline = "";
  private seen: {
    sites?: AssetRow[];
    markets?: AssetRow[];
    productLines?: AssetRow[];
  } = {};

  constructor(
    private fb: FormBuilder,
    private destroyRef: DestroyRef
  ) {
    this.form = this.fb.group({
      email: ["", [Validators.required, Validators.email]],
      firstName: [""],
      lastName: [""],
      groupIds: [[] as string[]],
      signIn: ["google" as SignInMethod],
      sendActivationMail: [true],
      access: [ACCESS_PLANTS],
      plants: [[] as string[]],
      level: ["viewer"],
      tenantRole: [""],
    });
    // The plants picked: the tenant's groups drop out.
    this.form.controls["access"].valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.keepGroupsWithin());
    // Add: the first and last name follow the email (first.last@domain) until typed over.
    this.form.controls["email"].valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((email) => this.fillNameFromEmail(email));
  }

  /** Add: Google or a password ({@link SignInMethod}), and the Sign-in field's note (its label's info bubble). */
  readonly signInOptions = SIGN_IN_OPTIONS;
  readonly signInNote = "Google: the account is ready at once — they sign in with their Google account, no password. Password: they set one from the activation email or link.";

  get passwordSignIn(): boolean {
    return this.form.controls["signIn"].value === "password";
  }

  /** The tenant is picked (a tenant-level user): their role a default tenant user group, their access groups the tenant's others. */
  get tenantScope(): boolean {
    return this.form.controls["access"].value === ACCESS_TENANT;
  }

  /** "Access"'s choices: Plants | Tenant when the tenant is offered; a tenant-level user's own (fixed); none — the plants alone, no select. */
  get accessOptions(): TbSelectOption[] {
    if (this.allowTenant && this.tenantRoles.length) {
      return ACCESS_BOTH;
    }
    return this.mode === "edit" && this.value?.tenant ? ACCESS_TENANT_ONLY : [];
  }

  /** "Access"'s pick, as its icon. */
  get accessIcon(): string {
    return this.tenantScope ? TENANT_SCOPE_TYPE.icon : "factory";
  }

  /** The tenant user group picked, as its icon. */
  get tenantRoleIcon(): string {
    const label = this.tenantRoles.find((o) => o.value === this.form.controls["tenantRole"].value)?.label ?? "";
    return label ? tenantRoleIcon(label) : "person";
  }

  /** The plants ticked (ids). */
  get plants(): string[] {
    return this.form.controls["plants"].value as string[];
  }

  /** Under the tree: how many plants are ticked, of all of them ("9 of 32 plants selected"). */
  get plantsText(): string {
    const picked = new Set(this.plants);
    return plantsPickedText(this.sites.filter((s) => picked.has(s.id)).length, this.sites.length);
  }

  /** The tree (when the lists change), then the roles. */
  ngDoCheck(): void {
    const s = this.seen;
    // "Access" is fixed (one choice): its select shows it, disabled.
    const access = this.form.controls["access"];
    const fixed = this.accessOptions.length < 2;
    if (access.disabled !== fixed) {
      if (fixed) {
        access.disable({ emitEvent: false });
      } else {
        access.enable({ emitEvent: false });
      }
    }
    if (s.sites !== this.sites || s.markets !== this.markets || s.productLines !== this.productLines) {
      this.plantOptions = plantTreeOptions(this.sites, this.markets, this.productLines);
    }
    this.seen = { sites: this.sites, markets: this.markets, productLines: this.productLines };
    this.buildLevelOptions();
  }

  /** Every role — and the one picked, if it's been removed (by its id). */
  private buildLevelOptions(): void {
    const key = `${this.level}|${this.roles.map((r) => r.id).join(",")}`;
    if (key === this.levelKey && this.seenRoles === this.roles) {
      return;
    }
    this.levelKey = key;
    this.seenRoles = this.roles;
    const removed = !!this.level && !this.roles.some((r) => r.id === this.level);
    this.levelOptions = [...this.roles.map((r) => ({ value: r.id, label: r.label })), ...(removed ? [{ value: this.level, label: this.level }] : [])];
  }

  /** The role picked. */
  get role(): AccessRole | undefined {
    return this.roles.find((r) => r.id === this.level);
  }

  /** What the role picked may do (the table under it). */
  get levelActions(): string[] {
    return this.role?.actions ?? [];
  }

  /** What the role picked lets them do (under the role — as the group form's). */
  get levelHint(): string {
    return this.role?.description ?? "";
  }

  /** The role picked, as its icon (before the role's options). */
  get levelIcon(): string {
    return this.role?.icon ?? "person";
  }

  get level(): AccessLevel {
    return this.form.controls["level"].value as AccessLevel;
  }

  setPlants(ids: string[]): void {
    const c = this.form.controls["plants"];
    c.setValue(ids);
    c.markAsDirty();
  }

  /** Add: each name field empty or still the email's last fill takes the email's name now. */
  private fillNameFromEmail(email: string): void {
    if (this.mode !== "add") {
      return;
    }
    const next = nameFromEmail(email);
    for (const key of ["firstName", "lastName"] as const) {
      const c = this.form.controls[key];
      const current = String(c.value ?? "");
      if (current.trim() === "" || current === this.autoName[key]) {
        if (current !== next[key]) {
          c.setValue(next[key]);
          c.markAsDirty();
        }
        this.autoName[key] = next[key];
      }
    }
  }

  /** The picked groups that still fit: on the tenant, the tenant's; on the plants, none (a role group places them). */
  private keepGroupsWithin(): void {
    const tenant = this.tenantScope;
    const picked = this.form.controls["groupIds"].value as string[];
    const kept = picked.filter((id) => tenant && this.tenantGroups.some((o) => o.id === id));
    if (kept.length !== picked.length) {
      this.setGroups(kept);
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["resetKey"] || changes["mode"] || (changes["value"] && !this.dirty)) {
      this.reset();
    } else if (changes["tenantRoles"] && !this.form.controls["tenantRole"].value && !this.dirty) {
      // The tenant's groups arrived after the form was set: a new user's role, the least.
      this.reset();
    }
  }

  /** The email's problem once the field's been left: empty, or not an address. */
  get emailError(): string {
    const c = this.form.controls["email"];
    if (!c.touched || c.valid) {
      return "";
    }
    return c.hasError("required") ? "An email address is required." : "Enter a valid email address, like name@company.com.";
  }

  get dirty(): boolean {
    return JSON.stringify(this.form.getRawValue()) !== this.baseline;
  }

  /** The plants, the role or the side changed since the last reset (add: from the start). */
  get accessChanged(): boolean {
    return this.accessKey() !== this.accessBaseline;
  }

  get showActions(): boolean {
    return this.mode === "add" || this.dirty;
  }

  /** A plant is ticked — or, editing, the access is as it was (a user with none keeps their details editable); the tenant: a role. */
  get canSubmit(): boolean {
    const access = this.tenantScope ? !!this.form.controls["tenantRole"].value : this.plants.length > 0 || (this.mode === "edit" && !this.accessChanged);
    return !this.saving && this.form.controls["email"].valid && access && (this.mode === "add" || this.dirty);
  }

  get submitLabel(): string {
    if (this.mode === "add") {
      return this.saving ? "Creating…" : "Create user";
    }
    return this.saving ? "Saving…" : "Apply changes";
  }

  setGroups(ids: string[]): void {
    const c = this.form.controls["groupIds"];
    c.setValue(ids);
    c.markAsDirty();
  }

  cancel(): void {
    if (this.mode === "add") {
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
    this.submitted.emit({
      email: String(v.email ?? "").trim(),
      firstName: String(v.firstName ?? "").trim(),
      lastName: String(v.lastName ?? "").trim(),
      groupIds: this.tenantScope ? [...v.groupIds] : [],
      signIn: v.signIn as SignInMethod,
      sendActivationMail: !!v.sendActivationMail,
      plantIds: [...this.plants],
      level: this.level,
      accessChanged: this.mode === "add" || this.accessChanged,
      ...(this.tenantScope ? { tenant: true, tenantRole: String(v.tenantRole ?? "") } : {}),
    });
  }

  private reset(): void {
    const v = this.value;
    this.form.reset(
      {
        email: v?.email ?? "",
        firstName: v?.firstName ?? "",
        lastName: v?.lastName ?? "",
        groupIds: v?.tenant ? [...(v.groupIds ?? [])] : [],
        signIn: "google",
        sendActivationMail: true,
        access: v?.tenant ? ACCESS_TENANT : ACCESS_PLANTS,
        plants: [...(v?.plantIds ?? [])],
        level: v?.level ?? this.roles[0]?.id ?? "viewer",
        // Their tenant user group — a new one's, the least: a group that isn't the administrators'.
        tenantRole: v?.tenantRole ?? (this.tenantRoles.find((o) => !/admin/i.test(o.label)) ?? this.tenantRoles[0])?.value ?? "",
      },
      { emitEvent: false }
    );
    this.form.markAsPristine();
    this.autoName = { firstName: "", lastName: "" };
    this.baseline = JSON.stringify(this.form.getRawValue());
    this.accessBaseline = this.accessKey();
  }

  private accessKey(): string {
    const c = this.form.controls;
    return JSON.stringify({ plants: [...this.plants].sort(), access: c["access"].value, level: this.level, tenantRole: c["tenantRole"].value });
  }
}
