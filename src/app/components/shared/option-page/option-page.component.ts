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


import { ChangeDetectorRef, Component, DestroyRef, ElementRef, EventEmitter, Input, NgZone, OnChanges, Output, SimpleChanges, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { SharedModule } from "@shared/public-api";
import { MOBILE_PAGES, MobilePage } from "../dashboard/mobile-app";
import { moveToDashboardRoot } from "../dashboard/dashboard-root.directive";

/** An option on a {@link OptionPageComponent}. */
export interface TbOptionPageOption {
  value: string;
  label: string;
  /** A muted second line under the label. */
  note?: string;
}

/**
 * The label of the setting row an element is in (`tb-setting-field`'s, or a labelled field's): an option page's title. "" none.
 */
export function rowLabelOf(el: HTMLElement): string {
  const label = el.closest("tb-setting-field")?.querySelector(":scope > .tbsf-label");
  return label ? textOf(label) : "";
}

/** An element's text, its icons' names left out. */
export function textOf(el: Element, skip?: Element): string {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) =>
      (skip && skip.contains(n)) || n.parentElement?.closest("mat-icon, input, textarea, select, [aria-hidden='true']")
        ? NodeFilter.FILTER_REJECT
        : NodeFilter.FILTER_ACCEPT,
  });
  let text = "";
  while (walker.nextNode()) {
    text += `${walker.currentNode.textContent} `;
  }
  return text.replace(/\s+/g, " ").trim();
}

/** How long the tick shows on the picked row before the page goes back. */
const PICKED_MS = 180;

/**
 * A phone's way to pick one of a few options — UniFi's (iOS Settings'): the row shows the value and a chevron, and a tap pushes
 * this page over the dashboard — its title the row's label, the options a card of rows, the picked one ticked in the accent; a tap
 * on another picks it and the page goes back. `tb-select` and `tb-button-group` open it on a phone. It's moved into the dashboard's
 * root as it opens (no panel or card around the row cuts it), and in the IoTA app it's a pushed page ({@link MOBILE_PAGES}): the
 * app's title bar shows its title and back button (its own bar is left out), the app's back closes it.
 */
@Component({
  selector: "tb-option-page",
  templateUrl: "./option-page.component.html",
  styleUrls: ["./option-page.component.scss"],
  standalone: true,
  imports: [CommonModule, SharedModule],
})
export class OptionPageComponent implements OnChanges {
  @Input() open = false;
  @Input() title = "";
  @Input() options: readonly TbOptionPageOption[] = [];
  @Input() value: string | null = null;
  /** A search field over the options (a long list). */
  @Input() searchable = false;
  @Input() emptyText = "No matches";
  /** An option picked (the page goes back by itself a moment later — `closed`). */
  @Output() picked = new EventEmitter<string>();
  /** Back: the page is to close. */
  @Output() closed = new EventEmitter<void>();

  /** Rendered (stays while it slides out), and in (slid in). */
  rendered = false;
  shown = false;
  filter = "";

  private page: MobilePage | null = null;
  private unpush: (() => void) | null = null;
  private pickTimer?: ReturnType<typeof setTimeout>;
  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly zone = inject(NgZone);
  private readonly cd = inject(ChangeDetectorRef);

  constructor() {
    const onKey = (e: KeyboardEvent) => {
      if (this.open && e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.zone.run(() => this.closed.emit());
      }
    };
    document.addEventListener("keydown", onKey, true);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener("keydown", onKey, true);
      clearTimeout(this.pickTimer);
      this.unpush?.();
      // Moved out of its owner's element: Angular takes away only its owner's own nodes, not one moved elsewhere.
      this.host.remove();
    });
  }

  /** The options the search leaves (label or note containing it, case ignored). */
  get shownOptions(): readonly TbOptionPageOption[] {
    const text = this.filter.trim().toLowerCase();
    return text ? this.options.filter((o) => o.label.toLowerCase().includes(text) || !!o.note?.toLowerCase().includes(text)) : this.options;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["title"] && this.page) {
      this.page.title = this.title;
      MOBILE_PAGES.changed();
    }
    if (!changes["open"]) {
      return;
    }
    clearTimeout(this.pickTimer);
    if (this.open) {
      moveToDashboardRoot(this.host);
      this.filter = "";
      this.rendered = true;
      this.shown = false;
      if (!this.page) {
        this.page = { kind: "page", title: this.title, el: this.host, close: () => this.zone.run(() => this.closed.emit()) };
        this.unpush = MOBILE_PAGES.push(this.page);
      }
      // Laid out first, then slid in (two frames: the first lays it out off screen).
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          this.shown = true;
          this.cd.detectChanges();
        })
      );
    } else {
      this.shown = false;
      this.unpush?.();
      this.unpush = null;
      this.page = null;
    }
  }

  /** Slid out: gone. */
  onTransitionEnd(e: TransitionEvent): void {
    if (e.target === e.currentTarget && !this.shown) {
      this.rendered = false;
    }
  }

  pick(o: TbOptionPageOption): void {
    if (o.value !== this.value) {
      this.picked.emit(o.value);
    }
    // The tick moves to it, then the page goes back.
    clearTimeout(this.pickTimer);
    this.pickTimer = setTimeout(() => this.zone.run(() => this.closed.emit()), PICKED_MS);
  }

  trackByValue(_: number, o: TbOptionPageOption): string {
    return o.value;
  }
}
