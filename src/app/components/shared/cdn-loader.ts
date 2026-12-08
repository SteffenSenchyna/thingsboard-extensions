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

// Helpers for loading third-party libraries (Leaflet, ECharts, …) at runtime.
// ThingsBoard does not expose these to extension bundles, so widgets pull them
// from a CDN once and reuse the cached global.

/** Inject a stylesheet once (no-op if an element with the id already exists). */
export function injectCss(id: string, href: string): void {
  if (document.getElementById(id)) {
    return;
  }
  const link = document.createElement("link");
  link.id = id;
  link.rel = "stylesheet";
  link.href = href;
  document.head.appendChild(link);
}

/**
 * The icons' font (Material Symbols Rounded), loaded once by every dashboard: only the axes the styles use — size 24, weight
 * 400, filled or not, grade 0 — ~0.55 MB where the whole variable font is ~5.4 MB. A style asking for another size, weight or
 * grade (the rail's `"opsz" 20`) draws at the one there is. The bundle's entry fetches it early, as the first chunk comes in
 * (src/chunk-loader.js: the same URL and link id — change both together).
 */
export const ICON_FONT_CSS = "https://fonts.googleapis.com/css2?family=Material+Symbols+Rounded:opsz,wght,FILL,GRAD@24,400,0..1,0";

/** Loads {@link ICON_FONT_CSS} once (a dashboard's start). */
export function loadIconFont(): void {
  injectCss("tb-ext-material-symbols-rounded", ICON_FONT_CSS);
}

/** The ThingsBoard docs' face (Inter), for drawings in their look (`styles/_diagram.scss`): loaded once, as a help dialog opens. */
export function loadDocsDiagramFont(): void {
  injectCss("tb-ext-inter", "https://fonts.googleapis.com/css2?family=Inter:wght@500;600&display=swap");
}

/** Inject a script once, resolving when it has loaded (shared across callers). */
export function injectScript(id: string, src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.getElementById(id) as (HTMLScriptElement & { _loaded?: boolean }) | null;
    if (existing) {
      if (existing._loaded) {
        resolve();
      } else {
        existing.addEventListener("load", () => resolve());
        existing.addEventListener("error", reject);
      }
      return;
    }
    const script = document.createElement("script") as HTMLScriptElement & { _loaded?: boolean };
    script.id = id;
    script.src = src;
    script.onload = () => {
      script._loaded = true;
      resolve();
    };
    script.onerror = reject;
    document.body.appendChild(script);
  });
}
