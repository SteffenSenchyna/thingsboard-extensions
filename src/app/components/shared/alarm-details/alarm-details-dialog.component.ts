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

import { ChangeDetectorRef, Component, DestroyRef, Input, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { Subscription, forkJoin, of } from "rxjs";
import { catchError } from "rxjs/operators";
import { SharedModule } from "@shared/public-api";
import { WidgetContext } from "@home/models/widget-component.models";
import { DialogComponent } from "../dialog/dialog.component";
import { DetailCardComponent, DetailRowComponent } from "../detail-rows/detail-rows.component";
import { SeverityBarComponent } from "../severity-boxes/severity-bar.component";
import { SelectComponent, TbSelectOption } from "../select/select.component";
import { TimelineComponent, TimelineItem } from "../timeline/timeline.component";
import { SkeletonCardComponent } from "../skeleton-card/skeleton-card.component";
import { CollapsibleCardComponent } from "../collapsible-card/collapsible-card.component";
import { TipDirective } from "../tip/tip.directive";
import { alarmSeverityTone } from "../dashboard/dashboard-alarms";
import { apiMessage } from "../value-utils";
import { formatDuration, formatWhen } from "../time-format";
import type { AlarmListItem, AlarmNotices } from "../alarm-list/alarm-list.component";
import {
  AlarmAssignee,
  AlarmCommentView,
  ackAlarm,
  addAlarmComment,
  alarmActivityMark,
  alarmStatusText,
  alarmWriteAllowed,
  assignAlarm,
  currentAssignee,
  readAlarmComments,
  readAlarmInfo,
  readAssignableUsers,
  unassignAlarm,
} from "./alarm-actions";

/** What the opener of {@link AlarmDetailsDialogComponent} hears back. */
export interface AlarmDetailsHandlers {
  /** Clear was pressed: the opener clears it (a dashboard's `clearAlarm`, its list greying it out at once). */
  clear: (alarm: AlarmListItem) => void;
  /** Acknowledged or assigned here: the opener marks its row at once (the live subscription follows). */
  changed: (alarm: AlarmListItem, change: Partial<AlarmListItem>) => void;
}

/** How long a click waits for the alarm's reads before the dialog opens on its wireframe (they're usually in by then). */
const OPEN_WAIT_MS = 400;

/** The value of the assignee select for nobody. */
const UNASSIGNED = "__unassigned";

/**
 * An alarm's details, in the dashboard's own dialog (`tb-ext-dialog [narrow] [fit]`, its theme): the alarm's type over its device,
 * its severity's pill beside the close button; its facts card (device, severity, type, status, start, duration, acknowledged, the
 * reading) with the assignee a select; its activity (`tb-event-list`: the users' comments and ThingsBoard's notes, newest first)
 * under a comment box; Acknowledge and Clear along the bottom. Who may only look (no `WRITE` on alarms, `alarmWriteAllowed`) gets
 * the facts and the activity alone. One sits in the dashboard root, inside `tb-alarm-panel`; a list opens the nearest
 * (`findAlarmDetails(el).show(alarm, handlers)`).
 */
@Component({
  selector: "tb-alarm-details-dialog",
  templateUrl: "./alarm-details-dialog.component.html",
  styleUrls: ["./alarm-details-dialog.component.scss"],
  standalone: true,
  imports: [
    CommonModule,
    SharedModule,
    DialogComponent,
    DetailCardComponent,
    DetailRowComponent,
    SeverityBarComponent,
    SelectComponent,
    TimelineComponent,
    SkeletonCardComponent,
    CollapsibleCardComponent,
    TipDirective,
  ],
})
export class AlarmDetailsDialogComponent {
  @Input() ctx: WidgetContext | null = null;
  @Input() notices: AlarmNotices | null = null;

  /** The alarm shown (null: closed). */
  alarm: AlarmListItem | null = null;
  open = false;
  canWrite = false;
  loading = false;
  busy = false;
  startTs = 0;
  ackTs = 0;
  clearTs = 0;
  assigneeId = UNASSIGNED;
  assigneeOptions: TbSelectOption[] = [];
  /** The alarm's activity, newest first: — still active — how long it's been, its notes and comments, then raised. */
  activity: TimelineItem[] = [];
  private comments: AlarmCommentView[] = [];
  activityLoading = false;
  comment = "";

  private handlers: AlarmDetailsHandlers | null = null;
  private closeListeners: (() => void)[] = [];
  private reads: Subscription | null = null;
  private openTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly cd = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);

  show(alarm: AlarmListItem, handlers: AlarmDetailsHandlers): void {
    const ctx = this.ctx;
    if (!ctx) {
      return;
    }
    this.runCloseListeners();
    this.alarm = { ...alarm };
    this.handlers = handlers;
    // Opened once everything is in (its facts, assignees, activity and permissions together), so nothing pops in after; a slow
    // read opens it on its wireframe after a moment instead (the user's pick, 7 December 2026: no pop-in).
    this.open = false;
    this.clearOpenTimer();
    this.openTimer = setTimeout(() => {
      this.openTimer = null;
      this.open = true;
      this.cd.detectChanges();
    }, OPEN_WAIT_MS);
    this.comment = "";
    this.startTs = alarm.createdTime;
    this.ackTs = 0;
    this.clearTs = 0;
    this.assigneeId = alarm.assigneeId || UNASSIGNED;
    this.assigneeOptions = this.optionsWith([], alarm.assigneeId ? { id: alarm.assigneeId, name: alarm.assigneeName || "Assigned" } : null);
    this.activity = [];
    this.comments = [];
    this.loading = true;
    this.activityLoading = true;
    this.reads?.unsubscribe();
    this.reads = forkJoin({
      canWrite: alarmWriteAllowed(ctx),
      info: readAlarmInfo(ctx, alarm.id).pipe(catchError(() => of(null))),
      users: readAssignableUsers(ctx, alarm.id).pipe(catchError(() => of([] as AlarmAssignee[]))),
      comments: readAlarmComments(ctx, alarm.id).pipe(catchError(() => of([] as AlarmCommentView[]))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ canWrite, info, users, comments }) => {
        this.loading = false;
        this.activityLoading = false;
        this.canWrite = canWrite;
        this.comments = comments;
        if (info && this.alarm?.id === info.id) {
          this.alarm = {
            ...this.alarm,
            severity: info.severity || this.alarm.severity,
            acknowledged: info.acknowledged,
            cleared: info.cleared || this.alarm.cleared,
            assigneeId: info.assigneeId,
            assigneeName: info.assigneeName,
          };
          this.startTs = info.startTs || this.startTs;
          this.ackTs = info.ackTs;
          this.clearTs = info.clearTs;
          this.assigneeId = info.assigneeId || UNASSIGNED;
          this.buildActivity();
        }
        const assigned = this.alarm?.assigneeId ? { id: this.alarm.assigneeId, name: this.alarm.assigneeName || "Assigned" } : null;
        this.assigneeOptions = this.optionsWith(users, assigned);
        this.buildActivity();
        this.clearOpenTimer();
        this.open = true;
        this.cd.detectChanges();
      });
  }

  /** The facts' wireframe: as many rows as the facts will have (an acknowledged alarm's time, its details, the assignee). */
  get wireframeRows(): number {
    return 6 + (this.alarm?.acknowledged ? 1 : 0) + (this.alarm?.detailsData ? 1 : 0) + 1;
  }

  private clearOpenTimer(): void {
    if (this.openTimer) {
      clearTimeout(this.openTimer);
      this.openTimer = null;
    }
  }

  close(): void {
    this.clearOpenTimer();
    this.open = false;
    this.reads?.unsubscribe();
    this.handlers = null;
    this.runCloseListeners();
  }

  /** Runs once, as the alarm shown now closes (or another takes its place) — its row's light goes out. */
  closedOnce(listener: () => void): void {
    this.closeListeners.push(listener);
  }

  private runCloseListeners(): void {
    const listeners = this.closeListeners;
    this.closeListeners = [];
    listeners.forEach((l) => l());
  }

  get severityLabel(): string {
    const s = this.alarm?.severity ?? "";
    return s ? s.charAt(0) + s.slice(1).toLowerCase() : "";
  }

  get statusText(): string {
    return this.alarm ? alarmStatusText({ cleared: !!this.alarm.cleared, acknowledged: !!this.alarm.acknowledged }) : "";
  }

  get started(): string {
    return formatWhen(this.startTs, { seconds: true });
  }

  /** How long it's been active — till it was cleared, if it was. */
  get duration(): string {
    if (!this.startTs) {
      return "—";
    }
    const end = this.alarm?.cleared && this.clearTs ? this.clearTs : Date.now();
    return formatDuration(Math.max(0, end - this.startTs));
  }

  get acknowledgedAt(): string {
    return this.ackTs ? formatWhen(this.ackTs) : "";
  }

  get assigneeName(): string {
    return this.alarm?.assigneeName || "Unassigned";
  }

  acknowledge(): void {
    const ctx = this.ctx;
    const alarm = this.alarm;
    if (!ctx || !alarm || alarm.acknowledged || this.busy) {
      return;
    }
    this.busy = true;
    ackAlarm(ctx, alarm.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.busy = false;
          this.ackTs = Date.now();
          this.patch({ acknowledged: true });
          this.notices?.success("Alarm acknowledged");
          this.readActivity();
        },
        error: (err) => this.failed(err, "Couldn't acknowledge the alarm"),
      });
  }

  clear(): void {
    const alarm = this.alarm;
    if (!alarm || alarm.cleared) {
      return;
    }
    this.handlers?.clear(alarm);
    this.close();
  }

  setAssignee(value: string | null): void {
    const ctx = this.ctx;
    const alarm = this.alarm;
    const id = value && value !== UNASSIGNED ? value : "";
    if (!ctx || !alarm || this.busy || id === (alarm.assigneeId || "")) {
      return;
    }
    const before = this.assigneeId;
    this.assigneeId = id || UNASSIGNED;
    this.busy = true;
    const name = this.assigneeOptions.find((o) => o.value === id)?.label ?? "";
    (id ? assignAlarm(ctx, alarm.id, id) : unassignAlarm(ctx, alarm.id)).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.busy = false;
        this.patch({ assigneeId: id, assigneeName: id ? name : "" });
        this.notices?.success(id ? "Alarm assigned" : "Alarm unassigned");
        this.readActivity();
      },
      error: (err) => {
        this.assigneeId = before;
        this.failed(err, id ? "Couldn't assign the alarm" : "Couldn't unassign the alarm");
      },
    });
  }

  postComment(): void {
    const ctx = this.ctx;
    const alarm = this.alarm;
    const text = this.comment.trim();
    if (!ctx || !alarm || !text || this.busy) {
      return;
    }
    this.busy = true;
    addAlarmComment(ctx, alarm.id, text)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.busy = false;
          this.comment = "";
          this.readActivity();
        },
        error: (err) => this.failed(err, "Couldn't add the comment"),
      });
  }

  onCommentKey(event: KeyboardEvent): void {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      this.postComment();
    }
  }

  private readActivity(): void {
    const ctx = this.ctx;
    const alarm = this.alarm;
    if (!ctx || !alarm) {
      return;
    }
    this.activityLoading = true;
    readAlarmComments(ctx, alarm.id)
      .pipe(
        catchError(() => of([] as AlarmCommentView[])),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((comments) => {
        if (this.alarm?.id !== alarm.id) {
          return;
        }
        this.activityLoading = false;
        this.comments = comments;
        this.buildActivity();
        this.cd.detectChanges();
      });
  }

  /**
   * The timeline, newest first (a comment posted lands at the top, under the box it was typed in): still active, a pending step —
   * how long it's been active —, each note and comment, then "Raised as <severity>" at its start (in that severity's colour —
   * ThingsBoard notes no creation).
   */
  private buildActivity(): void {
    const alarm = this.alarm;
    if (!alarm) {
      return;
    }
    const steps: TimelineItem[] = [];
    if (!alarm.cleared) {
      steps.push({ id: "now", icon: "schedule", tone: "neutral", time: "Now", title: `Active for ${this.duration}`, pending: true });
    }
    for (const c of this.comments) {
      steps.push({ id: c.id, ...alarmActivityMark(c), time: formatWhen(c.createdTime), title: c.text, sub: c.author });
    }
    if (this.startTs) {
      // Raised at the severity it started at: the first severity change's old one (it escalated since), else the one it has.
      const firstChange = [...this.comments].reverse().find((c) => c.subtype === "SEVERITY_CHANGED" && !!c.oldSeverity);
      const raisedAs = firstChange?.oldSeverity || alarm.severity;
      const word = raisedAs ? raisedAs.charAt(0) + raisedAs.slice(1).toLowerCase() : "";
      steps.push({
        id: "raised",
        icon: "notifications_active",
        tone: alarmSeverityTone(raisedAs),
        time: formatWhen(this.startTs),
        title: word ? `Raised as ${word}` : "Raised",
      });
    }
    this.activity = steps;
  }

  /** The alarm changed here: shown at once, and the opener's row marked too. */
  private patch(change: Partial<AlarmListItem>): void {
    if (!this.alarm) {
      return;
    }
    this.alarm = { ...this.alarm, ...change };
    this.handlers?.changed(this.alarm, change);
    this.buildActivity();
    this.cd.detectChanges();
  }

  private failed(err: unknown, title: string): void {
    this.busy = false;
    this.notices?.error(`${title}${apiMessage(err)}`);
    this.cd.detectChanges();
  }

  /** The select's options: "Unassigned", the viewer, then the users it may go to — the current assignee among them. */
  private optionsWith(users: AlarmAssignee[], assigned: AlarmAssignee | null): TbSelectOption[] {
    const me = this.ctx ? currentAssignee(this.ctx) : null;
    const list: AlarmAssignee[] = [];
    const seen = new Set<string>();
    for (const u of [assigned, ...users]) {
      if (u && !seen.has(u.id)) {
        seen.add(u.id);
        list.push(u);
      }
    }
    if (me && !seen.has(me.id)) {
      list.unshift(me);
    }
    return [
      { value: UNASSIGNED, label: "Unassigned" },
      ...list.map((u) => ({ value: u.id, label: me && u.id === me.id ? `${u.name} (me)` : u.name })),
    ];
  }
}

/** Each `tb-alarm-panel` element (in a dashboard root) → its details dialog. */
const HOSTS = new WeakMap<Element, () => AlarmDetailsDialogComponent | undefined>();

/** A dashboard root's `tb-alarm-panel` offers its details dialog to the lists inside the root ({@link findAlarmDetails}). */
export function registerAlarmDetails(host: Element, dialog: () => AlarmDetailsDialogComponent | undefined): void {
  HOSTS.set(host, dialog);
}

/** The details dialog nearest above an element: a child of one of its ancestors (its dashboard root's `tb-alarm-panel`). */
export function findAlarmDetails(from: HTMLElement): AlarmDetailsDialogComponent | null {
  for (let el = from.parentElement; el; el = el.parentElement) {
    for (const child of Array.from(el.children)) {
      const dialog = child.tagName === "TB-ALARM-PANEL" ? HOSTS.get(child)?.() : undefined;
      if (dialog) {
        return dialog;
      }
    }
  }
  return null;
}
