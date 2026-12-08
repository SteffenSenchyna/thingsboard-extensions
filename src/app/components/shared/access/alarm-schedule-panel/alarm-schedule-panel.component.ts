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

import { ChangeDetectorRef, Component, DestroyRef, DoCheck, Input, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { FormBuilder, ReactiveFormsModule } from "@angular/forms";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { SharedModule } from "@shared/public-api";
import { EntityDetailPanelComponent, DETAILS_TAB } from "../../entity-detail-panel/entity-detail-panel.component";
import { PanelTabComponent } from "../../panel-tab/panel-tab.component";
import { CardComponent } from "../../card/card.component";
import { SelectComponent } from "../../select/select.component";
import { DateFieldComponent } from "../../date-field/date-field.component";
import { FormActionsComponent } from "../../form-actions/form-actions.component";
import { ManageActionComponent, ManageCardComponent } from "../../manage-card/manage-card.component";
import { ConfirmDialogComponent } from "../../confirm-dialog/confirm-dialog.component";
import { AlarmScheduleStore, ON_CALL_REPEAT_MAX_DAYS, REPEAT_OPTIONS, SeriesScope, onCallDayAfter } from "../alarm-schedule";
import { TbSelectOption } from "../../select/select.component";

/**
 * A Schedule page's on-call shift panel (`AlarmScheduleStore.panelOpen`), in the dashboard root: Person (the site's users, those
 * who handle alarms first, searchable; a Viewer picked: a muted hint), Starts and Ends (days, Mountain time, inclusive), Repeat (a shift not in a series: every 1–4 weeks
 * until a day, at most a year on) or — a series' shift — Applies to (this schedule, or this and the following), Cancel / Add (a new
 * shift) or Apply changes; a shift's panel has the Manage card's Delete, confirmed (its series' later ones too, by Applies to). A shift overlapping another is refused, the toast naming it.
 */
@Component({
  selector: "tb-alarm-schedule-panel",
  templateUrl: "./alarm-schedule-panel.component.html",
  styleUrls: ["./alarm-schedule-panel.component.scss"],
  standalone: true,
  imports: [
    CommonModule,
    SharedModule,
    ReactiveFormsModule,
    EntityDetailPanelComponent,
    PanelTabComponent,
    CardComponent,
    SelectComponent,
    DateFieldComponent,
    FormActionsComponent,
    ManageCardComponent,
    ManageActionComponent,
    ConfirmDialogComponent,
  ],
})
export class AlarmSchedulePanelComponent implements DoCheck {
  /** The page's store (none while the Schedule page hasn't been opened). */
  @Input() store: AlarmScheduleStore | null = null;
  readonly tabs = [DETAILS_TAB];
  private readonly destroyRef = inject(DestroyRef);
  private readonly cd = inject(ChangeDetectorRef);
  readonly form = inject(FormBuilder).nonNullable.group({ userId: "", start: "", end: "", repeat: "0", until: "", scope: "one" as SeriesScope });
  readonly repeatOptions = REPEAT_OPTIONS;
  readonly scopeOptions: TbSelectOption[] = [
    { value: "one", label: "This schedule" },
    { value: "following", label: "This and following" },
  ];
  /** The shift the form was last filled from (filled again only when another opens). */
  private filledFor: unknown = null;

  constructor() {
    // The Ends day follows a Starts moved past it (the same length kept would surprise; the same day is the least).
    this.form.controls.start.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((start) => {
      const end = this.form.controls.end.value;
      if (start && end && end < start) {
        this.form.controls.end.setValue(start);
      }
    });
    // A repeat turned on: until three months on from its start (a rotation's usual stretch), unless a day is already set.
    this.form.controls.repeat.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((repeat) => {
      const start = this.form.controls.start.value;
      if (repeat !== "0" && start && !this.form.controls.until.value) {
        this.form.controls.until.setValue(onCallDayAfter(start, 91));
      }
    });
  }

  /** The form filled from the shift opened (a check each change detection: the store opens it). */
  ngDoCheck(): void {
    this.fill();
  }

  private fill(): void {
    const x = this.store?.panelOpen ? this.store.editing : null;
    if (x && x !== this.filledFor) {
      this.filledFor = x;
      this.form.reset({ userId: x.userId, start: x.start, end: x.end, repeat: "0", until: "", scope: "one" });
    } else if (!x) {
      this.filledFor = null;
    }
  }

  get isNew(): boolean {
    return !this.store?.editing?.id;
  }

  get name(): string {
    const s = this.store;
    return !s || this.isNew ? "New schedule" : s.nameOf(s.editing?.userId ?? "");
  }

  get subtitle(): string {
    const s = this.store;
    return s?.site ? s.site.label : "";
  }

  /** The shift is one of a repeat's: Applies to shows (Repeat doesn't). */
  get inSeries(): boolean {
    return !!this.store?.editing?.series;
  }

  get repeating(): boolean {
    return !this.inSeries && this.form.controls.repeat.value !== "0";
  }

  /** Why the repeat can't be made: no Until, Until before Starts or over a year on, a shift longer than its repeat. */
  get untilError(): string {
    if (!this.repeating) {
      return "";
    }
    const v = this.form.getRawValue();
    if (!v.until) {
      return "Pick the last day";
    }
    if (v.start && v.until < v.start) {
      return "Ends before it starts";
    }
    if (v.start && v.until > onCallDayAfter(v.start, ON_CALL_REPEAT_MAX_DAYS)) {
      return "At most a year after it starts";
    }
    return "";
  }

  get repeatError(): string {
    const v = this.form.getRawValue();
    if (!this.repeating || !v.start || !v.end || v.end < v.start) {
      return "";
    }
    const days = (Date.parse(v.end) - Date.parse(v.start)) / 86_400_000 + 1;
    return days > Number(v.repeat) * 7 ? "Longer than the time between repeats" : "";
  }

  /** A person picked whose role doesn't handle alarms (a Viewer): assigned, they see the alarm but can't act on it. */
  get viewerPicked(): boolean {
    const id = this.form.controls.userId.value;
    return !!id && !!this.store && !this.store.handlesAlarms(id);
  }

  /** What stops the Add / Apply: no person, a day missing, Ends before Starts. */
  get problem(): string {
    const v = this.form.getRawValue();
    if (!v.userId) {
      return "Pick a person";
    }
    if (!v.start || !v.end) {
      return "Pick the days";
    }
    return v.end < v.start ? "Ends before it starts" : this.untilError || this.repeatError;
  }

  get endError(): string {
    const v = this.form.getRawValue();
    return v.start && v.end && v.end < v.start ? "Ends before it starts" : "";
  }

  /** The form differs from the shift opened (a value changed back: not): its Cancel / Apply changes show. */
  get dirty(): boolean {
    const x = this.store?.editing;
    if (!x) {
      return false;
    }
    const v = this.form.getRawValue();
    return v.userId !== x.userId || v.start !== x.start || v.end !== x.end || (!this.inSeries && v.repeat !== "0");
  }

  /** Cancel: a new shift's panel closes; an existing one's form goes back to the shift. */
  cancel(): void {
    const x = this.store?.editing;
    if (this.isNew || !x) {
      this.close();
      return;
    }
    this.form.reset({ userId: x.userId, start: x.start, end: x.end, repeat: "0", until: "", scope: "one" });
  }

  submit(): void {
    const s = this.store;
    if (!s?.editing || this.problem || s.saving) {
      return;
    }
    const v = this.form.getRawValue();
    s.saveShift(
      { id: s.editing.id, userId: v.userId, start: v.start, end: v.end },
      this.repeating ? { everyWeeks: Number(v.repeat), until: v.until } : null,
      this.inSeries ? v.scope : "one"
    );
  }

  /** The Manage card's Delete: confirmed, with the series' later shifts when Applies to says so. */
  askDelete(): void {
    const s = this.store;
    if (s?.editing) {
      s.askDelete(s.editing, this.inSeries ? this.form.controls.scope.value : "one");
    }
  }

  close(): void {
    this.store?.closePanel();
    this.cd.markForCheck();
  }
}
