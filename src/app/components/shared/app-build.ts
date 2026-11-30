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

/**
 * The bundle's build, stamped by `install.js` (`yarn build`) in this
 * placeholder's place — the same length, so the source map still lines up;
 * the dev bundle keeps it: "development".
 */
const BUILD_STAMP = "__TB_EXT_BUILD_STAMP____________________";

/** The extension's build ("2026-11-12 14:05 b3e6aa1"; "development": the dev bundle). */
export function appBuild(): string {
  const stamp = BUILD_STAMP.trim();
  return stamp.startsWith("__TB_EXT_BUILD") ? "development" : stamp;
}
