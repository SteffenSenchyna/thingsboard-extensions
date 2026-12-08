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

import {
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  HostBinding,
  HostListener,
  Input,
  NgZone,
  OnChanges,
  OnInit,
  Output,
  SimpleChanges,
  ViewChild,
  effect,
  inject,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { SharedModule } from "@shared/public-api";
import { BottomSheetComponent } from "../bottom-sheet/bottom-sheet.component";
import { DashboardRootDirective } from "../dashboard/dashboard-root.directive";
import { PHONE_TITLE_ACTIONS, PhoneTitleAction } from "../dashboard/phone-title-actions";
import { FILTER_PICKED_CLASS, FilterPicks } from "./filter-picks";

/** What a filter is (a card of the drawer's, kept or hidden whole by "n Selected"). */
const FILTER_UNIT = "tb-check-filter, tb-filter-section, tb-filter-list";
/** The class that hides what "n Selected" took out. */
const PICK_HIDDEN = "sl-pick-hidden";
/** A spring that overshoots and settles (the sliders' knob's, iOS's): a card popping back in. */
const SPRING =
  "linear(0, 0.051, 0.184, 0.365, 0.566, 0.761, 0.933, 1.071, 1.169, 1.227, 1.249, 1.241, 1.211, 1.168, 1.118, 1.069, 1.025, 0.988, 0.962, 0.945, 0.938, 0.939, 0.945, 0.956, 0.968, 0.98, 0.992, 1.001, 1.008, 1.013, 1.015, 1.015, 1.014, 1.012, 1.009, 1.005, 1.003)";
const EASE_OUT = "cubic-bezier(0.25, 1, 0.5, 1)";
const EASE_IN = "cubic-bezier(0.4, 0, 0.7, 0.2)";

/**
 * Two-pane layout: a fixed-width left sidebar (divided from the content by a
 * rule) and a flexible main area that fills the rest. {@link open} collapses the
 * sidebar so the content takes the full width — sliding closed / open with the
 * same shared expand timing as the collapsible cards. The sidebar stays mounted, so its
 * state (search text, scroll) survives a collapse.
 *
 * ```html
 * <tb-sidebar-layout [open]="sidebarOpen">
 *   <div sidebar>…filters…</div>
 *   …main content…
 * </tb-sidebar-layout>
 * ```
 *
 * {@link collapseToggle} adds the open / close control (UniFi style): a small
 * bordered button at the top of the sidebar's divider — "←|" — that, once
 * closed, sits at the layout's left edge — "|→" — in the 16px gutter the main
 * column frames the layout with, so the content takes the full width. Bind
 * `[(open)]`.
 *
 * On a phone (the dashboard root's `tb-phone`, `tbDashboardRoot`) the sidebar isn't beside the content — which takes the
 * screen's width — but in a sheet from the bottom (`tb-bottom-sheet`, {@link sheetTitle}): a round button floating over the
 * content's bottom-right corner, above the navbar, opens it (whatever `open` says — kept for a wider screen). What the sidebar
 * holds (the search, the filters, a page's view switch, a section menu) is all there, at the sheet's width; a pick that goes
 * somewhere (a section of a `tb-section-nav`, a view of the `tb-segmented-control` atop it) closes the sheet, a filter doesn't.
 * The sheet is a tall one up from the foot (`tb-bottom-sheet`'s `tall`, iOS's page sheet): the screen's height but the title bar's,
 * which stays showing over it, its header the filters' name ({@link sheetTitle}) and a close button, closed by that, the app's back,
 * a tap on the title bar or a swipe down; the
 * search a filled capsule, each filter's options an inset card of tall rows under its grey name, a long list's
 * first rows and "Show More" (`.sl-sheet`'s styles).
 */
@Component({
  selector: "tb-sidebar-layout",
  // The wrapper animates its width (and the gap after it) between the sidebar
  // width and 0; the inner panel keeps its full width, so the filters slide
  // out of view instead of reflowing. `inert` keeps a closed sidebar out of
  // the tab order.
  template: `<!-- The sidebar's content: beside the main area, or — a phone — in the sheet (one place at a time). -->
    <ng-template #side><ng-content select="[sidebar]"></ng-content></ng-template>
    <aside *ngIf="!phone" class="sl-sidebar-wrap" [class.sl-closed]="!shown" [class.sl-has-toggle]="collapseToggle && hasSidebar"
           [style.width.px]="shown ? width : 0" [attr.inert]="shown ? null : ''" [attr.aria-hidden]="!shown">
      <div class="sl-sidebar" [style.width.px]="width">
        <ng-container *ngTemplateOutlet="side"></ng-container>
      </div>
    </aside>
    <!-- One glyph, "|→" ("start"), mirrored to "←|" while open: the bar stays on the edge side. None on a phone (its sheet's button). -->
    <button *ngIf="collapseToggle && hasSidebar && !phone" type="button" class="sl-toggle" [class.sl-toggle--closed]="!open"
            [style.left]="open ? 'calc(' + width + 'px - 11px)' : null" [attr.aria-expanded]="open"
            [attr.aria-label]="open ? hideLabel : showLabel" (click)="toggle()">
      <mat-icon>start</mat-icon>
    </button>
    <div class="sl-main" [class.sl-main--toggle]="collapseToggle && hasSidebar && !open && !phone"><ng-content></ng-content></div>
    <!-- A phone: the sidebar in a tall sheet up from the foot, the title bar left showing over it (its header the filters' name
         and a close button, swiped down to close), opened by its button in the title bar (\`PHONE_TITLE_ACTIONS\`). -->
    <ng-container *ngIf="phone">
      <tb-bottom-sheet [tall]="true" [open]="sheetOpen && hasSidebar" icon="tune" [title]="sheetTitle" (closed)="sheetOpen = false">
        <div #sheet class="sl-sheet" [class.sl-picked-only]="pickedOnly">
          <ng-container *ngTemplateOutlet="side"></ng-container>
          <!-- With options picked, as UniFi's drawer: "n Selected" (only the filters with picks, again for all) and "Clear Filters",
               floating over its foot. -->
          <div class="sl-picks" [class.sl-picks--on]="picks.total() > 0" [attr.inert]="picks.total() > 0 ? null : ''">
            <button type="button" class="sl-pick-btn sl-pick-btn--count" [class.sl-pick-btn--active]="pickedOnly"
                    [attr.aria-pressed]="pickedOnly" (click)="togglePickedOnly()">
              <mat-icon>filter_list</mat-icon>{{ picks.total() }} Selected
            </button>
            <button type="button" class="sl-pick-btn" (click)="clearPicks()">Clear Filters</button>
          </div>
        </div>
      </tb-bottom-sheet>
    </ng-container>`,
  styleUrls: ["./sidebar-layout.component.scss"],
  standalone: true,
  imports: [CommonModule, SharedModule, BottomSheetComponent],
  providers: [FilterPicks],
})
export class SidebarLayoutComponent implements OnChanges, OnInit {
  @Input() open = true;
  /**
   * Whether the current view has a sidebar at all. `false` takes it away at
   * once (and hides the collapse tab) whatever {@link open} says — a page whose
   * open section has no filters — and the content takes the full width; `open`
   * is kept, so the sidebar comes back as it was for the next view that has
   * one. A page change just changes: only the open / close tab slides.
   */
  @Input() hasSidebar = true;
  /** Sidebar width in px (including its right padding). */
  @Input() width = 300;
  /** Show the open / close tab on the sidebar's edge (see the class docs). */
  @Input() collapseToggle = false;
  /** The button's accessible label while open / closed (no tooltip). */
  @Input() hideLabel = "Hide filters";
  @Input() showLabel = "Show filters";
  /** A phone's sheet (the sidebar there): its name. */
  @Input() sheetTitle = "Filters";
  /** A phone's sheet is open. */
  private _sheetOpen = false;
  get sheetOpen(): boolean {
    return this._sheetOpen;
  }
  set sheetOpen(open: boolean) {
    this._sheetOpen = open;
    // Closed: all the filters back for next time, at once.
    if (!open && this.pickedOnly) {
      this.showAll(false);
    }
  }
  /** The filters' picks (the drawer's "n Selected"). */
  readonly picks = inject(FilterPicks);
  /** "n Selected" is on: only the filters with picks show. */
  pickedOnly = false;
  /** What it took out, to bring back. */
  private pickHidden: HTMLElement[] = [];
  /** The filters it kept (each slides to its new place). */
  private pickKept: HTMLElement[] = [];
  /** The hide still to land (a quick second tap cancels it). */
  private pickTimer: ReturnType<typeof setTimeout> | null = null;
  @ViewChild("sheet") private sheetRef?: ElementRef<HTMLElement>;
  /** The tab was clicked: the new open state. */
  @Output() openChange = new EventEmitter<boolean>();

  /**
   * A width change while open (a sidebar growing for a panel beside its
   * filters, e.g. a column picker) and a page with or without a sidebar
   * ({@link hasSidebar}) land at once: only opening and closing (the tab)
   * slide. Set for the frame the new layout paints in, which switches the
   * slide transitions off.
   */
  @HostBinding("class.sl-resizing") resizing = false;

  private readonly cd = inject(ChangeDetectorRef);
  private readonly destroyRef = inject(DestroyRef);
  /** The dashboard's root: whether it's laid out for a phone. */
  private readonly root = inject(DashboardRootDirective, { optional: true });

  private readonly zone = inject(NgZone);
  private readonly hostEl = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  /** Its button in a phone's title bar (the filters' sheet), while it has one: what takes it out again. */
  private titleAction: (() => void) | null = null;
  /** …and the button itself (its on / off follows the picks). */
  private titleActionRef: PhoneTitleAction | null = null;

  constructor() {
    // A phone or not: the layout redrawn with the root's class (before the next paint).
    this.root?.changes.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.sheetOpen = false;
      this.syncTitleAction();
      this.cd.detectChanges();
    });
    this.destroyRef.onDestroy(() => this.setTitleAction(false));
    // The last pick cleared: everything back. And the filters' button in the title bar: blue while any are picked, else grey.
    effect(() => {
      const on = this.picks.total() > 0;
      if (this.titleActionRef && this.titleActionRef.active !== on) {
        this.titleActionRef.active = on;
        PHONE_TITLE_ACTIONS.update();
      }
      if (this.picks.total() === 0 && this.pickedOnly) {
        this.showAll(true);
        this.cd.markForCheck();
      }
    });
  }

  /** "n Selected": only the filters with picks — the others shrink and fade away, the kept ones closing up — or all again. */
  togglePickedOnly(): void {
    if (this.pickedOnly) {
      this.showAll(true);
      return;
    }
    const sheet = this.sheetRef?.nativeElement;
    if (!sheet) {
      return;
    }
    this.pickedOnly = true;
    this.pickHidden = [];
    this.pickKept = [];
    this.collectUnpicked(sheet, this.pickHidden, this.pickKept);
    const hidden = this.pickHidden;
    const kept = this.pickKept;
    // Only transforms and opacity move (the compositor's, no layout per frame): the others shrink and fade where they are, then go
    // at once, and the kept filters slide up from where they were to their new places.
    hidden.forEach((el, i) => fadeOut(el, i));
    const fadeEnd = FADE_OUT_MS + Math.min(hidden.length - 1, 4) * STAGGER_MS;
    this.pickTimer = setTimeout(() => {
      this.pickTimer = null;
      slide(kept, () => {
        hidden.forEach((el) => {
          el.classList.add(PICK_HIDDEN);
          el.getAnimations().forEach((a) => a.cancel());
        });
        const scroller = scrollerOf(sheet);
        if (scroller) {
          scroller.scrollTop = 0;
        }
      });
    }, fadeEnd);
  }

  /** "Clear Filters": the page's own "Clear filters" (its search too) where it has one, else each filter's picks. */
  clearPicks(): void {
    const own = this.sheetRef?.nativeElement.querySelector<HTMLButtonElement>(".tb-clear-filters");
    if (own && !own.disabled) {
      own.click();
    } else {
      this.picks.clearAll();
    }
  }

  /** Everything "n Selected" took out back — popping in on a spring, or at once (the drawer closed). */
  private showAll(animate: boolean): void {
    this.pickedOnly = false;
    const els = this.pickHidden;
    const kept = this.pickKept;
    this.pickHidden = [];
    this.pickKept = [];
    if (this.pickTimer) {
      clearTimeout(this.pickTimer);
      this.pickTimer = null;
    }
    const restore = () =>
      els.forEach((el) => {
        el.getAnimations().forEach((a) => a.cancel());
        el.classList.remove(PICK_HIDDEN);
      });
    if (!animate) {
      restore();
      return;
    }
    // The kept filters slide down to their old places, and the others pop back in on a spring just after.
    slide(kept, restore);
    els.forEach((el, i) => popIn(el, i));
  }

  /**
   * What "n Selected" takes out under `parent`: every item that isn't a filter with picks and holds none — a filter (its heading,
   * its card) kept or taken whole; a box holding one is looked into. Not the buttons, nor what isn't showing.
   */
  private collectUnpicked(parent: Element, out: HTMLElement[], kept: HTMLElement[]): void {
    for (const child of Array.from(parent.children) as HTMLElement[]) {
      if (child.classList.contains("sl-picks") || child.classList.contains(PICK_HIDDEN)) {
        continue;
      }
      const display = getComputedStyle(child).display;
      if (display === "none") {
        continue;
      }
      const picked = child.classList.contains(FILTER_PICKED_CLASS) || !!child.querySelector(`.${FILTER_PICKED_CLASS}`);
      if (display === "contents" || (picked && !child.matches(FILTER_UNIT))) {
        if (picked || display === "contents") {
          this.collectUnpicked(child, out, kept);
        }
        continue;
      }
      if (child.getClientRects().length) {
        (picked ? kept : out).push(child);
      }
    }
  }

  /** On a phone with a sidebar: its sheet's button in the title bar, next to the alarms — else none. */
  private syncTitleAction(): void {
    this.setTitleAction(this.phone && this.hasSidebar);
  }

  private setTitleAction(on: boolean): void {
    if (on && !this.titleAction) {
      this.titleActionRef = {
        id: "filters",
        active: this.picks.total() > 0,
        icon: "tune",
        label: this.sheetTitle,
        el: this.hostEl,
        // Its button opens the sheet, and shuts it again (the drawer has no close button of its own).
        run: () =>
          this.zone.run(() => {
            this.sheetOpen = !this.sheetOpen;
            this.cd.detectChanges();
          }),
      };
      this.titleAction = PHONE_TITLE_ACTIONS.add(this.titleActionRef);
    } else if (!on && this.titleAction) {
      this.titleAction();
      this.titleAction = null;
      this.titleActionRef = null;
    }
  }

  /** Laid out for a phone: the sidebar in a sheet. */
  get phone(): boolean {
    return !!this.root?.phone;
  }

  ngOnInit(): void {
    // Made on a phone already (a page opened there): its button from the start.
    this.syncTitleAction();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["hasSidebar"] && !changes["hasSidebar"].firstChange) {
      this.syncTitleAction();
    }
    const widthChanged = changes["width"] && !changes["width"].firstChange && !changes["open"];
    const sidebarChanged = changes["hasSidebar"] && !changes["hasSidebar"].firstChange;
    if (widthChanged || sidebarChanged) {
      this.resizing = true;
      // The first frame paints the new width without a transition; the next lets the slides back.
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          this.resizing = false;
          this.cd.markForCheck();
        })
      );
    }
  }

  /** The sidebar is beside the content: the view has one, it's open, and it isn't a phone. */
  get shown(): boolean {
    return this.hasSidebar && this.open && !this.phone;
  }

  /**
   * A tap in a phone's sheet: one that goes somewhere (a section of the menu, a view of the tab group) closes it — a filter
   * doesn't, the time frame's segments and its calendar (`tb-timeframe-picker`, a segmented control too) included.
   */
  @HostListener("click", ["$event"])
  onSheetClick(event: MouseEvent): void {
    const target = event.target as Element | null;
    if (
      this.sheetOpen &&
      target?.closest(".sl-sheet") &&
      target.closest("tb-section-nav button, tb-section-nav a, tb-segmented-control button") &&
      !target.closest("tb-timeframe-picker")
    ) {
      this.sheetOpen = false;
    }
  }

  toggle(): void {
    this.openChange.emit(!this.open);
  }
}

const FADE_OUT_MS = 200;
const STAGGER_MS = 25;

/** Taken out by "n Selected": it shrinks a little and fades where it is (it's taken out of the layout once faded). */
function fadeOut(el: HTMLElement, i: number): void {
  el.style.transformOrigin = "50% 0";
  el.animate([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(0.92)" }], {
    duration: FADE_OUT_MS,
    delay: Math.min(i, 4) * STAGGER_MS,
    easing: EASE_IN,
    fill: "forwards",
  });
}

/** Back from "n Selected": it pops in on a spring — swelling past its size and settling — a beat after the kept ones move. */
function popIn(el: HTMLElement, i: number): void {
  el.style.transformOrigin = "50% 0";
  el.animate(
    [
      { opacity: 0, transform: "scale(0.88)" },
      { opacity: 1, transform: "scale(1)" },
    ],
    { duration: 600, delay: 90 + Math.min(i, 6) * 35, easing: SPRING, fill: "backwards" }
  );
}

/**
 * The layout change `change` makes, with `els` sliding from their old places to their new ones (FLIP: measured before and after,
 * each set back by the difference and eased home — a transform only).
 */
function slide(els: HTMLElement[], change: () => void): void {
  const before = els.map((el) => el.getBoundingClientRect().top);
  change();
  els.forEach((el, i) => {
    const dy = before[i] - el.getBoundingClientRect().top;
    if (Math.abs(dy) > 0.5) {
      el.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }], { duration: 420, easing: EASE_OUT });
    }
  });
}

/** The nearest element at or under `el` that scrolls (the drawer's filters column). */
function scrollerOf(el: HTMLElement): HTMLElement | null {
  const walker = [el, ...(Array.from(el.querySelectorAll("*")) as HTMLElement[])];
  return walker.find((e) => e.scrollHeight > e.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(e).overflowY)) ?? null;
}
