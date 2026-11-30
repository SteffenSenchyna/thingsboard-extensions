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
import { defaultHttpOptionsFromConfig } from "@core/public-api";
import { appBuild } from "../app-build";
import { QUIET_REQUEST } from "../value-utils";

/**
 * A newer extension bundle on the server than the one the page runs. ThingsBoard loads the bundle once a page
 * (`ResourcesService.loadModulesWithComponents`, by its URL) and keeps it until the page is reloaded, so a tab left open across a
 * `yarn upload` runs the old code — every dashboard as it was. The bundle's ETag —
 * ThingsBoard's hash of it — read as the page first shows a dashboard is the one it runs; read again every few minutes and as the
 * tab comes back into view (a HEAD, no body), a different one is a newer bundle, and the page says so: the dashboard root's
 * toasts (`tb-ext-toasts`, a nested app's none — Home's shows it), "A new version is available", with Reload. The dev bundle
 * (`appBuild()` "development") never checks: it isn't the one on the server.
 */
const BUNDLE_URL = "/api/resource/js_module/tenant/thingsboard-extension-widgets.js";
/** How often a page with a dashboard reads the bundle's ETag again. */
const CHECK_EVERY_MS = 5 * 60_000;
/** The tab back in view reads it again, once this long has passed since the last read. */
const MIN_GAP_MS = 60_000;

/** Shows the notice (a dashboard's toasts); the last one registered is the page's. */
type Presenter = () => void;

const presenters: Presenter[] = [];
let http: HttpClient | null = null;
/** The ETag of the bundle the page runs: the first read. */
let running: string | null = null;
/** A newer bundle's ETag, and whether its notice has been shown. */
let newer: string | null = null;
let shown = false;
let timer: ReturnType<typeof setInterval> | null = null;
let lastRead = 0;
let reading = false;

/**
 * A dashboard's notice of a newer bundle: `present` is called (once a newer bundle, by the last one registered — the page's
 * current dashboard) when the server's bundle differs from the page's. The checks run while any dashboard is registered; the
 * returned function takes this one off.
 */
export function watchBundleUpdates(client: HttpClient, present: Presenter): () => void {
  if (appBuild() === "development") {
    return () => undefined;
  }
  http = client;
  presenters.push(present);
  if (newer && !shown) {
    notify();
  }
  start();
  return () => {
    const i = presenters.lastIndexOf(present);
    if (i >= 0) {
      presenters.splice(i, 1);
    }
    if (!presenters.length) {
      stop();
    }
  };
}

function start(): void {
  if (timer) {
    return;
  }
  timer = setInterval(read, CHECK_EVERY_MS);
  document.addEventListener("visibilitychange", onVisible);
  if (!running || Date.now() - lastRead >= MIN_GAP_MS) {
    read();
  }
}

function stop(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
  document.removeEventListener("visibilitychange", onVisible);
}

function onVisible(): void {
  if (document.visibilityState === "visible" && Date.now() - lastRead >= MIN_GAP_MS) {
    read();
  }
}

function read(): void {
  if (!http || reading) {
    return;
  }
  reading = true;
  lastRead = Date.now();
  http.head(BUNDLE_URL, { ...defaultHttpOptionsFromConfig(QUIET_REQUEST), observe: "response" }).subscribe({
    next: (res) => {
      reading = false;
      const etag = res.headers.get("ETag");
      if (!etag) {
        return;
      }
      if (!running) {
        running = etag;
      } else if (etag !== running && etag !== newer) {
        newer = etag;
        shown = false;
        notify();
      }
    },
    // Offline, signed out, a server error: the next read tries again.
    error: () => (reading = false),
  });
}

function notify(): void {
  const present = presenters[presenters.length - 1];
  if (present) {
    shown = true;
    present();
  }
}
