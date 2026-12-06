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


import { HttpClient } from "@angular/common/http";
import { Observable, of, throwError } from "rxjs";
import { catchError, map, switchMap } from "rxjs/operators";
import { defaultHttpOptionsFromConfig } from "@core/public-api";
import { QUIET_REQUEST } from "../value-utils";

// A new account's activation, as Access › Users and an app's Users page (a Manager's) do it: signing in with Google, the account
// activated at once; with a password, the activation email or its link to pass on.

/** An activation link, with its time to live in words ("23 hours 56 minutes 24 seconds"; "" when ThingsBoard gives none). */
export interface ActivationLink {
  link: string;
  ttl: string;
}

function quiet(params?: Record<string, string>): { headers: any; params: any } {
  return defaultHttpOptionsFromConfig({ ...QUIET_REQUEST, queryParams: params });
}

/** A user's activation link with its time to live; the plain link on an older ThingsBoard without its info. Any other failure (already activated) as it is. */
export function readActivationLink(http: HttpClient, userId: string): Observable<ActivationLink> {
  return http.get<{ value: string; ttlMs: number }>(`/api/user/${userId}/activationLinkInfo`, quiet()).pipe(
    map((info) => ({ link: info.value, ttl: info?.ttlMs ? formatTtl(info.ttlMs) : "" })),
    catchError((err) =>
      err?.status === 404
        ? http.get(`/api/user/${userId}/activationLink`, { ...quiet(), responseType: "text" }).pipe(map((link) => ({ link, ttl: "" })))
        : throwError(() => err)
    )
  );
}

/**
 * Activate an account without its user: its activation token (from its
 * activation link) and a long random password no one is given — as
 * ThingsBoard activates the users its Google sign-in makes. Its sessions
 * then renew (ThingsBoard refuses to renew one for an account never
 * activated) and it shows Active; the user signs in with Google (or sets a
 * password with "Forgot password"). ThingsBoard's own "account activated"
 * email isn't sent; the tokens the call returns are dropped. Already
 * activated: nothing left to do.
 */
export function activateAccount(http: HttpClient, userId: string): Observable<unknown> {
  return readActivationLink(http, userId).pipe(
    map(({ link }) => /[?&]activateToken=([^&#]+)/.exec(link)?.[1] ?? ""),
    switchMap((token) =>
      token
        ? http.post("/api/noauth/activate", { activateToken: decodeURIComponent(token), password: unusedPassword() }, quiet({ sendActivationMail: "false" }))
        : throwError(() => new Error("its activation link has no token"))
    ),
    catchError((err) => (alreadyActivated(err) ? of(null) : throwError(() => err)))
  );
}

/** The activation email sent again to the user's address. */
export function resendActivationMail(http: HttpClient, email: string): Observable<unknown> {
  return http.post("/api/user/sendActivationMail", null, quiet({ email }));
}

/** "23 hours 56 minutes 24 seconds". */
export function formatTtl(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const parts: string[] = [];
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  if (days) {
    parts.push(`${days} day${days === 1 ? "" : "s"}`);
  }
  if (hours) {
    parts.push(`${hours} hour${hours === 1 ? "" : "s"}`);
  }
  if (minutes) {
    parts.push(`${minutes} minute${minutes === 1 ? "" : "s"}`);
  }
  parts.push(`${seconds} second${seconds === 1 ? "" : "s"}`);
  return parts.join(" ");
}

/**
 * A password no one is given (an account activated for Google sign-in): 32
 * random characters with every kind a password policy may ask for — upper
 * and lower case, digits, symbols — never a space.
 */
export function unusedPassword(): string {
  const sets = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnopqrstuvwxyz", "23456789", "!@#$%^&*-_=+"];
  const all = sets.join("");
  const pick = (chars: string): string => {
    const n = new Uint32Array(1);
    crypto.getRandomValues(n);
    return chars[n[0] % chars.length];
  };
  const out = [...sets.map(pick), ...Array.from({ length: 28 }, () => pick(all))];
  // Shuffled, so the kinds aren't always first.
  for (let i = out.length - 1; i > 0; i--) {
    const n = new Uint32Array(1);
    crypto.getRandomValues(n);
    const j = n[0] % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out.join("");
}

/** ThingsBoard refused an activation step: the account is already activated ("User is already activated!", error code 31). */
export function alreadyActivated(err: any): boolean {
  return err?.status === 400 && (err?.error?.errorCode === 31 || /already activated/i.test(String(err?.error?.message ?? "")));
}
