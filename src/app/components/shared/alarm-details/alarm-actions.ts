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

import { Observable, of } from "rxjs";
import { catchError, map, shareReplay } from "rxjs/operators";
import { WidgetContext } from "@home/models/widget-component.models";
import { defaultHttpOptionsFromConfig } from "@core/public-api";
import { QUIET_REQUEST } from "../value-utils";
import type { StatusPillTone } from "../status-pill/status-pill.component";
import { alarmSeverityTone } from "../dashboard/dashboard-alarms";

// What a viewer may do to an alarm from a list or its details (acknowledge, assign, comment, clear) and the
// requests that do it — each sent quietly (ThingsBoard shows nothing): its caller reports a failure in the
// dashboard's own toast (`apiMessage`).

/** An alarm as its details dialog shows it: ThingsBoard's alarm info, the fields read. */
export interface AlarmInfoView {
  id: string;
  type: string;
  severity: string;
  status: string;
  acknowledged: boolean;
  cleared: boolean;
  startTs: number;
  endTs: number;
  ackTs: number;
  clearTs: number;
  originatorName: string;
  assigneeId: string;
  assigneeName: string;
}

/** One line of an alarm's activity: a user's comment, or what ThingsBoard noted (acknowledged, severity changed…). */
export interface AlarmCommentView {
  id: string;
  createdTime: number;
  /** "SYSTEM": ThingsBoard's own note; else a user's comment. */
  system: boolean;
  text: string;
  /** Who wrote it ("" for a system note). */
  author: string;
  /** A system note's kind (ThingsBoard's `AlarmMessage` key: "ASSIGNED_TO_USER", "ACKED_BY_USER", …); "" for a comment. */
  subtype: string;
  /** A severity change's old and new severity (UPPER_CASE); "" otherwise. */
  oldSeverity: string;
  newSeverity: string;
}

/** A severity in words: "Critical". */
function severityWord(s: unknown): string {
  const v = String(s ?? "");
  return v ? v.charAt(0) + v.slice(1).toLowerCase() : "";
}

/**
 * ThingsBoard's note in a few words (who did it goes on the muted line): "Assigned to Jane Doe", "Acknowledged", "Severity Minor →
 * Major" — its own sentence ("Alarm was assigned by user … to user …") when it's of a kind not named here.
 */
function systemNoteText(comment: any): string {
  switch (comment?.subtype) {
    case "ASSIGNED_TO_USER":
      return comment.assigneeName ? `Assigned to ${comment.assigneeName}` : "Assigned";
    case "UNASSIGNED_BY_USER":
      return "Unassigned";
    case "UNASSIGNED_FROM_DELETED_USER":
      return "Unassigned (user deleted)";
    case "ACKED_BY_USER":
      return "Acknowledged";
    case "CLEARED_BY_USER":
      return "Cleared";
    case "SEVERITY_CHANGED":
      return comment.oldSeverity && comment.newSeverity
        ? `Severity ${severityWord(comment.oldSeverity)} → ${severityWord(comment.newSeverity)}`
        : String(comment.text ?? "Severity changed");
    case "COMMENT_DELETED":
      return "Comment deleted";
    default:
      return String(comment?.text ?? "");
  }
}

/** A user an alarm can be assigned to. */
export interface AlarmAssignee {
  id: string;
  name: string;
}

const WRITE_KEY = "__tbExtAlarmWrite";

/**
 * The viewer may change alarms (acknowledge, assign, comment, clear): ThingsBoard's `WRITE` on alarms in their
 * generic permissions — a tenant administrator's `ALL`, the access groups' Operator role's `ALARM: READ, WRITE`; a
 * Viewer's `ALARM: READ` may only look. Read once a widget; when the permissions can't be read, allowed (the server
 * still refuses, and its reason is the toast).
 */
export function alarmWriteAllowed(ctx: WidgetContext): Observable<boolean> {
  const host = ctx as unknown as Record<string, Observable<boolean> | undefined>;
  return (host[WRITE_KEY] ??= ctx.http
    .get<{ userPermissions?: { genericPermissions?: Record<string, string[]> } }>(
      "/api/permissions/allowedPermissions",
      defaultHttpOptionsFromConfig(QUIET_REQUEST)
    )
    .pipe(
      map((allowed) => {
        if (ctx.currentUser?.authority === "TENANT_ADMIN") {
          return true;
        }
        const generic = allowed?.userPermissions?.genericPermissions;
        if (!generic) {
          return true;
        }
        const grants = (ops: string[] | undefined) => !!ops && (ops.includes("ALL") || ops.includes("WRITE"));
        return grants(generic["ALARM"]) || grants(generic["ALL"]);
      }),
      catchError(() => of(true)),
      shareReplay(1)
    ));
}

function quiet(params?: Record<string, string>) {
  return defaultHttpOptionsFromConfig({ ...QUIET_REQUEST, queryParams: params });
}

/** A user's name as ThingsBoard shows it: first and last, else the email. */
function personName(u: { firstName?: string; lastName?: string; email?: string } | null | undefined): string {
  if (!u) {
    return "";
  }
  return [u.firstName, u.lastName].filter((s) => !!s).join(" ") || u.email || "";
}

export function ackAlarm(ctx: WidgetContext, alarmId: string): Observable<unknown> {
  return ctx.http.post(`/api/alarm/${alarmId}/ack`, null, quiet());
}

export function assignAlarm(ctx: WidgetContext, alarmId: string, userId: string): Observable<unknown> {
  return ctx.http.post(`/api/alarm/${alarmId}/assign/${userId}`, null, quiet());
}

export function unassignAlarm(ctx: WidgetContext, alarmId: string): Observable<unknown> {
  return ctx.http.delete(`/api/alarm/${alarmId}/assign`, quiet());
}

export function readAlarmInfo(ctx: WidgetContext, alarmId: string): Observable<AlarmInfoView> {
  return ctx.http.get<any>(`/api/alarm/info/${alarmId}`, quiet()).pipe(
    map((a) => ({
      id: a.id?.id ?? alarmId,
      type: a.type ?? "",
      severity: a.severity ?? "",
      status: a.status ?? "",
      acknowledged: !!(a.acknowledged ?? a.ackTs > 0),
      cleared: !!(a.cleared ?? a.clearTs > 0),
      startTs: Number(a.startTs) || Number(a.createdTime) || 0,
      endTs: Number(a.endTs) || 0,
      ackTs: Number(a.ackTs) || 0,
      clearTs: Number(a.clearTs) || 0,
      originatorName: a.originatorDisplayName || a.originatorLabel || a.originatorName || "",
      assigneeId: a.assigneeId?.id ?? "",
      assigneeName: personName(a.assignee),
    }))
  );
}

/** The alarm's activity, newest first (100 at most). */
export function readAlarmComments(ctx: WidgetContext, alarmId: string): Observable<AlarmCommentView[]> {
  return ctx.http
    .get<any>(`/api/alarm/${alarmId}/comment`, quiet({ pageSize: "100", page: "0", sortProperty: "createdTime", sortOrder: "DESC" }))
    .pipe(
      map((page) =>
        ((page?.data ?? []) as any[]).map((c) => ({
          id: c.id?.id ?? String(c.createdTime),
          createdTime: Number(c.createdTime) || 0,
          system: c.type === "SYSTEM",
          text: c.type === "SYSTEM" ? systemNoteText(c.comment) : String(c.comment?.text ?? ""),
          author: c.type === "SYSTEM" ? String(c.comment?.userName ?? "") : personName(c),
          subtype: c.type === "SYSTEM" ? String(c.comment?.subtype ?? "") : "",
          oldSeverity: String(c.comment?.oldSeverity ?? ""),
          newSeverity: String(c.comment?.newSeverity ?? ""),
        }))
      )
    );
}

export function addAlarmComment(ctx: WidgetContext, alarmId: string, text: string): Observable<unknown> {
  return ctx.http.post(
    `/api/alarm/${alarmId}/comment`,
    { alarmId: { entityType: "ALARM", id: alarmId }, type: "OTHER", comment: { text } },
    quiet()
  );
}

/** The users the alarm can be assigned to (ThingsBoard's own list for it: the alarm's owner's users). */
export function readAssignableUsers(ctx: WidgetContext, alarmId: string): Observable<AlarmAssignee[]> {
  return ctx.http
    .get<any>(`/api/users/assign/${alarmId}`, quiet({ pageSize: "200", page: "0", sortProperty: "email", sortOrder: "ASC" }))
    .pipe(map((page) => ((page?.data ?? []) as any[]).map((u) => ({ id: u.id?.id ?? "", name: personName(u) })).filter((u) => !!u.id)));
}

/** The viewer as an assignee ("Assign to me"). */
export function currentAssignee(ctx: WidgetContext): AlarmAssignee | null {
  const me = ctx.currentUser;
  return me?.userId ? { id: me.userId, name: personName(me) || "Me" } : null;
}

/** Initials for an assignee's round mark ("Jane Doe" → "JD"). */
export function assigneeInitials(name: string): string {
  const words = (name || "").replace(/@.*/, "").split(/[\s._-]+/).filter((w) => !!w);
  return (words.length > 1 ? words[0][0] + words[words.length - 1][0] : (words[0] ?? "?").slice(0, 2)).toUpperCase();
}

/** An activity line's mark: what kind of note it is (assigned, acknowledged, cleared, severity changed…), else a comment's bubble. */
export function alarmActivityMark(c: AlarmCommentView): { icon: string; tone: StatusPillTone } {
  if (!c.system) {
    return { icon: "chat_bubble", tone: "sky" };
  }
  switch (c.subtype) {
    case "ASSIGNED_TO_USER":
      return { icon: "person_add", tone: "brand" };
    case "UNASSIGNED_BY_USER":
    case "UNASSIGNED_FROM_DELETED_USER":
      return { icon: "person_remove", tone: "neutral" };
    case "ACKED_BY_USER":
      return { icon: "check_circle", tone: "success" };
    case "CLEARED_BY_USER":
      return { icon: "close", tone: "neutral" };
    case "SEVERITY_CHANGED":
      return { icon: "swap_vert", tone: c.newSeverity ? alarmSeverityTone(c.newSeverity) : "neutral" };
    case "COMMENT_DELETED":
      return { icon: "speaker_notes_off", tone: "neutral" };
    default:
      return { icon: "history", tone: "neutral" };
  }
}

/** ThingsBoard's alarm status in words: "Active · Unacknowledged", "Cleared · Acknowledged". */
export function alarmStatusText(a: { cleared: boolean; acknowledged: boolean }): string {
  return `${a.cleared ? "Cleared" : "Active"} · ${a.acknowledged ? "Acknowledged" : "Unacknowledged"}`;
}
