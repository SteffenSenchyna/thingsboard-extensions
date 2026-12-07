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
 * Tooltips "warm up": the first waits its delay (`TB_TOOLTIP_SHOW_DELAY_MS`),
 * but while one is up — and for a moment after it goes — the next shows at
 * once, so the pointer moving along a group of buttons (the severity boxes,
 * the rail, a button group) has each one's tooltip up straight away.
 *
 * `tbTip` tells it when its bubble shows and goes; a CSS tooltip
 * (`tooltip.tb-tooltip-shown`) is seen by its opacity transition ending, the
 * mixin marking a shown one with `--tb-tip-shown: 1`. While warm, the page's
 * root carries `--tb-tip-delay: 0s`, which the CSS tooltips' delay reads.
 */

/** How long the tooltips stay warm after the last one goes (the pointer crossing the gap to the next button). */
export const TIP_WARM_MS = 700;

const shown = new Set<Element | object>();
let warm = false;
let cooling: ReturnType<typeof setTimeout> | undefined;
let installed = false;

/** Whether the next tooltip shows at once. */
export function isTipWarm(): boolean {
  return warm;
}

function setWarm(on: boolean): void {
  warm = on;
  if (on) {
    document.documentElement.style.setProperty("--tb-tip-delay", "0s");
  } else {
    document.documentElement.style.removeProperty("--tb-tip-delay");
  }
}

/** A tooltip came up (`owner`: what shows it). */
export function markTipShown(owner: Element | object): void {
  shown.add(owner);
  clearTimeout(cooling);
  if (!warm) {
    setWarm(true);
  }
}

/** A tooltip went: once none is up for {@link TIP_WARM_MS}, the next waits its delay again. */
export function markTipHidden(owner: Element | object): void {
  if (!shown.delete(owner)) {
    return;
  }
  clearTimeout(cooling);
  cooling = setTimeout(() => {
    // An element taken off the page with its tooltip up never says it went.
    shown.forEach((o) => o instanceof Element && !o.isConnected && shown.delete(o));
    if (!shown.size) {
      setWarm(false);
    }
  }, TIP_WARM_MS);
}

/** Watches the CSS tooltips (once a page): one's opacity transition ending says it came up, or went. */
export function installTipWarmth(): void {
  if (installed || typeof document === "undefined") {
    return;
  }
  installed = true;
  document.addEventListener(
    "transitionend",
    (event: TransitionEvent) => {
      if (event.propertyName !== "opacity" || !(event.target instanceof Element)) {
        return;
      }
      const el = event.target;
      if (getComputedStyle(el).getPropertyValue("--tb-tip-shown").trim() === "1") {
        markTipShown(el);
      } else {
        markTipHidden(el);
      }
    },
    { capture: true, passive: true }
  );
}
