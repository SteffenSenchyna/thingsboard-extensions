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
 * The hover tooltip every chart shares (line, bar, trend and donut charts, and the calendar heatmap's) — the Fuel Reports page's:
 * a surface a step above the card it pops out of (`--c-tooltip-rich-bg` / `-text`, `styles/_theme.scss` — white on light, a navy
 * step over the navy card on dark), a hairline round it (`--c-tooltip-rich-border`), 6px corners, compact regular-weight 12px text,
 * the modal shadow; its content laid out by {@link chartTooltipHtml}. Spread into an ECharts `tooltip` option; `styles` =
 * getComputedStyle of the chart element (where the theme tokens are set — resolved here, so the tooltip keeps its theme anywhere).
 *
 * Drawn on the page (`appendTo: "body"`), never inside the chart's own box: a side panel, a card or a table that clips its overflow
 * can't cut it off. Where a chart keeps it over its plot (`confine`), it still flips to stay inside the chart.
 */
export function chartTooltipStyle(styles: CSSStyleDeclaration): Record<string, unknown> {
  const cssVar = (name: string) => styles.getPropertyValue(name).trim();
  const text = cssVar("--c-tooltip-rich-text");
  return {
    appendTo: "body",
    // Glides after the pointer to each new place, as ThingsBoard's own charts' tooltips do (ECharts' default, 0.4 s). Keep it:
    // at 0 the box jumps from spot to spot (a choppy hover), and ECharts' own writing of the box's style is never patched — it
    // sets this glide only from the box's second show (.claude/rules/ui/charts.md, "A chart tooltip's motion").
    transitionDuration: 0.4,
    backgroundColor: cssVar("--c-tooltip-rich-bg"),
    borderColor: cssVar("--c-tooltip-rich-border") || hexToRgba(text, 0.14),
    borderWidth: 1,
    padding: [6, 10],
    textStyle: { color: text, fontSize: 12, fontWeight: 400, lineHeight: 16, fontFamily: styles.fontFamily || "Roboto, \"Helvetica Neue\", sans-serif" },
    extraCssText: `border-radius: 6px; box-shadow: ${cssVar("--shadow-box-modal-normal") || "0 4px 35px 0 rgba(0, 0, 0, 0.25)"};`,
  };
}

/**
 * A chart's tooltip hidden as the pointer leaves the chart: ECharts hides it on its own "globalout", which a quick exit — over the
 * tooltip itself, a small chart's tooltip drawn past its box (the doughnut's) — can miss, leaving it up with nothing hovered.
 * A finger never leaves (a phone): a touch anywhere else hides it too, and so does the chart going out of sight — hidden (its
 * tab switched), or, after a touch, scrolled away — since the tooltip, drawn on the page, would stay up over whatever comes. (A
 * mouse's click elsewhere, or a chart merely scrolled off, keeps what it shows: a time picked elsewhere — the Time Machine's —
 * stays on it.) Listened to on the chart's element (gone with it) and the page (let go once the chart is gone or disposed);
 * never `off` ECharts' own events.
 */
export function hideChartTooltipOnLeave(
  chart: {
    dispatchAction: (action: Record<string, unknown>) => void;
    isDisposed?: () => boolean;
    containPixel?: (finder: unknown, point: number[]) => boolean;
  },
  el: HTMLElement
): void {
  let io: IntersectionObserver | null = null;
  /** The last press on the page was a touch (a finger, a pen): the chart's tooltip may be up with nothing to take it down. */
  let touched = false;
  const gone = () => !el.isConnected || !!chart.isDisposed?.();
  const release = () => {
    document.removeEventListener("pointerdown", onDown, true);
    io?.disconnect();
  };
  const hide = () => {
    if (gone()) {
      release();
      return;
    }
    chart.dispatchAction({ type: "hideTip" });
  };
  const onDown = (e: PointerEvent) => {
    if (gone()) {
      release();
      return;
    }
    touched = e.pointerType !== "mouse";
    if (touched && !el.contains(e.target as Node | null)) {
      hide();
    }
  };
  el.addEventListener("mouseleave", hide);
  document.addEventListener("pointerdown", onDown, true);
  if (typeof IntersectionObserver !== "undefined") {
    io = new IntersectionObserver((entries) => {
      const out = entries.find((entry) => !entry.isIntersecting);
      if (out && (touched || !out.boundingClientRect.width || !out.boundingClientRect.height)) {
        hide();
      }
    });
    io.observe(el);
  }
  holdForChartTooltip(chart, el);
}

/** A finger held this long (ms) on a chart's plot shows its tooltip; a move this far (px) first is a scroll, not a hold. */
const TOOLTIP_HOLD_MS = 350;
const TOOLTIP_HOLD_SLOP_PX = 8;

/**
 * A finger on a chart's plot (a phone): its tooltip only once the finger has been held there a moment (iOS Stocks' charts), not
 * at the first touch — a touch that moves first scrolls the page, a quick tap does nothing. Once shown, it follows the finger (the
 * page stays put) and goes as the finger lifts. ECharts reads a phone's touches as touch events (never pointer ones off Edge): a
 * touch on the plot is kept from it, on the chart's element, the tooltip moved by this instead; one off the plot (a legend's)
 * reaches it as ever.
 */
function holdForChartTooltip(
  chart: { dispatchAction: (action: Record<string, unknown>) => void; containPixel?: (finder: unknown, point: number[]) => boolean },
  el: HTMLElement
): void {
  let timer = 0;
  /** The touch being held (not yet a hold, or a hold): where it started, on the chart; none: no touch gated. */
  let start: { x: number; y: number } | null = null;
  let held = false;
  /** The touch moved before it was held: the page's scroll, to its end. */
  let scrolling = false;
  /** Where the finger is now, on the chart. */
  let last = { x: 0, y: 0 };
  const at = (t: Touch) => {
    const box = el.getBoundingClientRect();
    return { x: t.clientX - box.left, y: t.clientY - box.top };
  };
  const onPlot = (p: { x: number; y: number }) => {
    try {
      return !!chart.containPixel?.({ gridIndex: 0 }, [p.x, p.y]);
    } catch {
      return false; // no grid (a doughnut): its own touches as ever
    }
  };
  // A held finger is the chart's, not the page's: no text selection, loupe or callout (iOS's long press).
  el.style.setProperty("-webkit-user-select", "none");
  el.style.setProperty("user-select", "none");
  el.style.setProperty("-webkit-touch-callout", "none");
  /** Where the touch started: its later moves and its end go to it alone — even once ECharts has redrawn it out of the page. */
  let target: EventTarget | null = null;
  const reset = () => {
    clearTimeout(timer);
    target?.removeEventListener("touchmove", onMove as EventListener);
    target?.removeEventListener("touchend", onEnd as EventListener);
    target?.removeEventListener("touchcancel", onEnd as EventListener);
    target = null;
    start = null;
    held = false;
    scrolling = false;
  };
  const onMove = (e: TouchEvent) => {
    if (!start || e.touches.length !== 1) {
      return;
    }
    last = at(e.touches[0]);
    e.stopPropagation();
    if (held) {
      // The tooltip follows the finger; the page doesn't scroll under it.
      e.preventDefault();
      chart.dispatchAction({ type: "showTip", x: last.x, y: last.y });
    } else if (!scrolling && Math.hypot(last.x - start.x, last.y - start.y) > TOOLTIP_HOLD_SLOP_PX) {
      // A scroll: no hold now, and ECharts still sees none of it (it would show its tooltip as the finger passes).
      scrolling = true;
      clearTimeout(timer);
    }
  };
  const onEnd = (e: TouchEvent) => {
    if (held) {
      // Its box and its axis line both (the line stays up after a `hideTip` alone).
      chart.dispatchAction({ type: "hideTip" });
      chart.dispatchAction({ type: "updateAxisPointer", currTrigger: "leave" });
    }
    // ECharts never saw the touch; nor does it see the mouse events a browser makes of a tap after.
    e.stopPropagation();
    if (e.cancelable && !scrolling) {
      e.preventDefault();
    }
    reset();
  };
  el.addEventListener(
    "touchstart",
    (e) => {
      reset();
      if (e.touches.length !== 1) {
        return;
      }
      const p = at(e.touches[0]);
      if (!onPlot(p)) {
        return;
      }
      start = p;
      last = p;
      e.stopPropagation();
      target = e.target;
      target?.addEventListener("touchmove", onMove as EventListener, { passive: false });
      target?.addEventListener("touchend", onEnd as EventListener, { passive: false });
      target?.addEventListener("touchcancel", onEnd as EventListener, { passive: false });
      timer = window.setTimeout(() => {
        if (!start) {
          return;
        }
        held = true;
        chart.dispatchAction({ type: "showTip", x: last.x, y: last.y });
      }, TOOLTIP_HOLD_MS);
    },
    { capture: true, passive: true }
  );
}

/**
 * The same tooltip as CSS, for one drawn outside ECharts (the calendar
 * heatmap's): an `[ngStyle]` map — so every chart's tooltip has one look.
 */
export function chartTooltipCss(styles: CSSStyleDeclaration): Record<string, string> {
  const t = chartTooltipStyle(styles) as {
    backgroundColor: string;
    borderColor: string;
    borderWidth: number;
    padding: number[];
    textStyle: { color: string; fontSize: number; fontWeight: number; lineHeight: number; fontFamily: string };
    extraCssText: string;
  };
  const css: Record<string, string> = {
    background: t.backgroundColor,
    border: t.borderWidth ? `${t.borderWidth}px solid ${t.borderColor}` : "none",
    padding: t.padding.map((p) => `${p}px`).join(" "),
    color: t.textStyle.color,
    "font-size": `${t.textStyle.fontSize}px`,
    "font-weight": String(t.textStyle.fontWeight),
    "line-height": `${t.textStyle.lineHeight}px`,
    "font-family": t.textStyle.fontFamily,
  };
  for (const declaration of t.extraCssText.split(";")) {
    const [property, ...value] = declaration.split(":");
    if (property.trim() && value.length) {
      css[property.trim()] = value.join(":").trim();
    }
  }
  return css;
}

/** A row of {@link chartTooltipHtml}: its swatch (a colour, or any CSS background — a pattern), its name and its value. */
export interface ChartTooltipRow {
  name: string;
  value: string;
  /** The swatch's fill: a colour or a CSS background ("repeating-linear-gradient(…)"); none: no swatch. */
  swatch?: string;
  /** A hairline round the swatch, in this colour (a pattern's edge). */
  swatchBorder?: string;
}

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

/**
 * The charts' tooltip content, the Fuel Reports page's layout (inside {@link chartTooltipStyle}'s surface): what's hovered as its
 * title ("Tue, Nov 10"), then a row a series — a bar in its colour down its left (one series: down the title and its row together),
 * its name muted, its value plain on the right in tabular figures — and, given a total, a hairline and the total. No title (""):
 * the rows alone; a row with no value: its name alone. Inline styles: ECharts draws the tooltip outside Angular's view, where no
 * component style reaches.
 */
export function chartTooltipHtml(title: string, rows: ChartTooltipRow[], total?: { label: string; value: string }): string {
  const bar = (row: number, span: number, fill?: string, edge?: string) =>
    fill
      ? `<span style="grid-column:1;grid-row:${row} / span ${span};align-self:stretch;width:3px;border-radius:2px;background:${fill};${edge ? `box-shadow:inset 0 0 0 1px ${edge};` : ""}"></span>`
      : "";
  const name = (row: number, text: string) => `<span style="grid-column:2;grid-row:${row};opacity:0.62">${escapeHtml(text)}</span>`;
  // No value: no cell (its padding would leave a blank strip on the right).
  const value = (row: number, text: string, weight = 400) =>
    text ? `<span style="grid-column:3;grid-row:${row};padding-left:16px;text-align:right;font-weight:${weight}">${escapeHtml(text)}</span>` : "";
  const head = title ? `<span style="grid-column:2 / -1;grid-row:1;font-weight:500">${escapeHtml(title)}</span>` : "";
  /** The first row's grid row: under the title — at the top without one. */
  const first = title ? 2 : 1;
  let cells: string;
  if (rows.length === 1 && !total && title) {
    // One series: its bar down the title and its row.
    const r = rows[0];
    cells = bar(1, 2, r.swatch, r.swatchBorder) + head + name(2, r.name) + value(2, r.value);
  } else {
    cells = head + rows.map((r, i) => bar(i + first, 1, r.swatch, r.swatchBorder) + name(i + first, r.name) + value(i + first, r.value)).join("");
    if (total) {
      const at = rows.length + first;
      cells +=
        `<span style="grid-column:2 / -1;grid-row:${at};height:1px;margin:2px 0;background:currentColor;opacity:0.18"></span>` +
        name(at + 1, total.label) +
        value(at + 1, total.value, 500);
    }
  }
  return `<div style="display:grid;grid-template-columns:3px 1fr auto;column-gap:8px;row-gap:2px;font-variant-numeric:tabular-nums">${cells}</div>`;
}

/** A #rgb / #rrggbb colour as rgba() with the given alpha (anything else passes through). */
export function hexToRgba(color: string, alpha: number): string {
  const hex = (color || "").trim().replace("#", "");
  const full = hex.length === 3 ? hex.split("").map((c) => c + c).join("") : hex;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return color;
  }
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}
