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

import { guardLeave } from "../dashboard/unsaved-changes";
import { FEEDBACK_RAIL_ID } from "../feedback/feedback.models";
import {
  AfterViewInit,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  HostBinding,
  Input,
  NgZone,
  OnChanges,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { SharedModule } from "@shared/public-api";
import { PHONE_TITLE_ACTIONS, PhoneTitleAction } from "../dashboard/phone-title-actions";
import { WidgetContext } from "@home/models/widget-component.models";
import { DashboardRootDirective } from "../dashboard/dashboard-root.directive";
import { DASHBOARD_PAGE_MOVES } from "../dashboard/page-moves";
import {
  MOBILE_RAIL_VERSION,
  MobileRailCommand,
  MobileRailMenuAction,
  MobileRailEntry,
  MobileRailState,
  MOBILE_PAGES,
  MOBILE_VIEWS,
  MobilePage,
  MobileViews,
  announceMobileRail,
  inMobileShell,
  onMobileRailCommand,
} from "../dashboard/mobile-app";
import { sectionNavLogoUrl } from "../section-nav/section-nav.component";
import { AppStats } from "../app-card/app-card.models";
import { AppPickerComponent, AppPickerMode } from "../app-picker/app-picker.component";

/** One entry of a {@link NavRailComponent}. */
export interface NavRailItem {
  id: string;
  /** Material Symbols icon name. */
  icon: string;
  /**
   * A logo in the icon's place (an app's own mark — Aria's): an SVG's markup, drawn in the icon's colour (its shape alone — a
   * mask, as `SectionNavItem.logo`), so it's muted, hovered and lit as an icon is, in both themes. {@link icon} still names it
   * where only an icon will do.
   */
  logo?: string;
  /** Hover tooltip (and accessible label). */
  label: string;
  /** Count badge on the icon; hidden when 0 / unset. */
  badge?: number;
  /** A divider before it (a group of its own) — an app's page too: in its menu and its folded-open pages (an app's Users page). */
  divider?: boolean;
  /** Its pages (an app's, in the Home dashboard's rail): a menu beside it on hover, in place of its tooltip — a page picked opens it. */
  children?: NavRailItem[];
  /** A switch (a `footItems` one — the Home dashboard's development version): marked as the active page while on. */
  on?: boolean;
  /** A `bottomItems` one shown at the rail's foot instead (the theme toggle, Send feedback, Account), after `footItems`. */
  foot?: boolean;
  /** On a phone: a button of its own in the page's title bar (its icon, its count — the alarms) in place of its entry in the app picker. */
  phoneTitleButton?: boolean;
  /** Not on a phone (its app picker leaves it out): the development switch and the theme toggle — a tenant administrator's, for a wider screen. */
  phoneHidden?: boolean;
  /**
   * An app's page for its Managers alone (QC Lab's Users — a user in a group whose role manages members, at a plant running the
   * app: `managesApp`, plant-users.ts): whoever builds the rail leaves it out for anyone else (`railPagesFor`).
   */
  managersOnly?: boolean;
}

/** An app's pages as the viewer may see them: those for Managers ({@link NavRailItem.managersOnly}) only when they manage users there. */
export function railPagesFor(pages: NavRailItem[], manages: boolean): NavRailItem[] {
  return manages ? pages : pages.filter((p) => !p.managersOnly);
}

/** The expand / collapse toggle at the rail's foot: its icon and name what a click does. */
const RAIL_EXPAND: NavRailItem = { id: "nr-expand", icon: "left_panel_open", label: "Expand" };
const RAIL_COLLAPSE: NavRailItem = { id: "nr-expand", icon: "left_panel_close", label: "Collapse" };

/** A title bar button's entry (a phone's): a click is the rail's `bottomClick` (`bottom`: the second group's, the foot's). */
interface RailEntry {
  item: NavRailItem;
  bottom: boolean;
}

/**
 * The rail expanded (a list: each entry's icon and name) or collapsed (its icons): the user's pick, the same on every dashboard —
 * kept in their settings, and in this browser (local storage) so a dashboard starts as last shown, before the settings arrive.
 * Expanded until they pick.
 */
export const RAIL_EXPANDED_SETTING = "navRailExpanded";
/** The rail's width, collapsed and expanded (keep in step with `rail.$width` / `$expanded-width`): marked on the dashboard root. */
const RAIL_COLLAPSED_PX = 50;
const RAIL_EXPANDED_PX = 212;
const RAIL_EXPANDED_CACHE_KEY = "tb-ext-rail-expanded";
/** Collapsing, the list look ends with the width's ease (`motion.$expand-duration`, 0.25s) — or after this, should none run. */
const RAIL_EASE_FALLBACK_MS = 400;
/** The divider over the foot (expanded): its room — the line and its margin under it (keep with the stylesheet's `.nr-divider`). */
const FOOT_DIVIDER_ROOM_PX = 17;

function cachedRailExpanded(): boolean {
  try {
    return window.localStorage.getItem(RAIL_EXPANDED_CACHE_KEY) !== "0"; // no pick in this browser yet: expanded
  } catch {
    return true; // storage blocked: expanded, until the settings arrive
  }
}

function cacheRailExpanded(expanded: boolean): void {
  try {
    window.localStorage.setItem(RAIL_EXPANDED_CACHE_KEY, expanded ? "1" : "0");
  } catch {
    // storage blocked: the next load starts expanded until the settings arrive
  }
}

/**
 * Compact vertical icon rail for switching a dashboard's views (UniFi style):
 * one round icon button per view, the active one ringed in brand blue, each
 * with a navy tooltip to its right; a second group (`bottomItems`: the
 * alarms, Settings) right under the pages, after a short divider; the foot
 * at its bottom edge (`footItems`: the development switch — then the theme
 * toggle, Send feedback, Account: `foot` items, the last at the edge). An item may start a group of its own (`divider`: the Home
 * dashboard's apps) and carry pages of its own (`children`): hovered or
 * focused, they open as a menu beside it (the tooltip's navy, its name on
 * top) — the active one marked, a click opens it; the item is active while
 * it or one of them is. Expanded (the toggle first at its foot — the user's pick, kept in their settings: {@link ctx}) it's a
 * list: each entry's icon and name, the page shown on the brand tint, an app's pages folding open under it (its own open to
 * start, every other shut once another page shows — one opened by hand too), no bubbles — its width easing open and shut, the list look kept until it has eased shut (nothing jumps). An entry
 * pressed puts its bubble down until the pointer leaves it. On a phone (the dashboard root's `tb-phone`, `tbDashboardRoot`) it's
 * no column but a title bar over the page's top, UniFi's — glass, the page scrolling up under it: the app picker's capsule at its
 * start (the app shown, its page muted; `tb-app-picker`: the apps, or every page) — on Home's own page the user's initials (the
 * rest of the rail) and "Apps" in its middle — and its buttons at its end, the pieces' (`PHONE_TITLE_ACTIONS`: the filters') and
 * the `phoneTitleButton` entries' (the alarms). In the IoTA app (`mobile-app.ts`) it also tells the app's tab bar what it needs —
 * the open app's pages as its tabs, what covers the page — and runs the app's taps as its own. Replaces the
 * filter sidebar where a dashboard has nothing to filter:
 *
 * ```html
 * <tb-nav-rail [items]="views" [active]="view" (activeChange)="selectView($event)"
 *              [bottomItems]="[{ id: 'theme', icon: 'dark_mode', label: 'Dark mode' }]"
 *              (bottomClick)="toggleTheme()"></tb-nav-rail>
 * ```
 */
/** The alarms' entry (a `phoneTitleButton` one): in the IoTA app, an open app's last tab. */
const ALARMS_TAB_ID = "alarms";

@Component({
  selector: "tb-nav-rail",
  template: `<!-- The rail's column (not on a phone: the title bar's app picker lists its entries there). -->
  <div class="nr-column">
    <!-- The pages and the second group: expanded, scrolling on their own when taller than the rail leaves them — the foot stays
         put under them (a divider over it while they scroll). -->
    <div #scroller class="nr-scroll">
      <div #scrollBody class="nr-scroll-body">
        <nav class="nr" aria-label="Views">
          <ng-container *ngFor="let item of pageItems; trackBy: trackById">
            <span *ngIf="item.divider" class="nr-divider" role="separator"></span>
            <ng-container *ngTemplateOutlet="railItem; context: { $implicit: item, current: isActive(item), bottom: false }"></ng-container>
          </ng-container>
        </nav>
        <!-- The second group (the alarms, Settings): right under the pages, after a divider. -->
        <span *ngIf="groupItems.length && pageItems.length" class="nr-divider" role="separator"></span>
        <div *ngIf="groupItems.length" class="nr nr-bottom">
          <ng-container *ngFor="let item of groupItems; trackBy: trackById">
            <ng-container *ngTemplateOutlet="railItem; context: { $implicit: item, current: active === item.id, bottom: true }"></ng-container>
          </ng-container>
        </div>
      </div>
    </div>
    <span class="nr-divider nr-foot-divider" role="separator"></span>
    <!-- At the rail's foot, apart from both groups: the expand / collapse toggle, the development switch, then the theme toggle,
         Send feedback, Account (\`foot\` ones). -->
    <div #foot class="nr nr-foot">
      <!-- The expand / collapse toggle. -->
      <ng-container *ngIf="!phone">
        <ng-container *ngTemplateOutlet="railItem; context: { $implicit: expandItem, current: false, bottom: true, toggle: true }"></ng-container>
      </ng-container>
      <ng-container *ngFor="let item of footList; trackBy: trackById">
        <ng-container *ngTemplateOutlet="railItem; context: { $implicit: item, current: active === item.id || !!item.on, bottom: true }"></ng-container>
      </ng-container>
    </div>
  </div>

  <!-- A phone: the title bar over the page's top (glass, the page scrolling up under it) — the app picker's capsule (the app shown,
       its page muted while no tab bar has its pages) or, on Home's own page, the user's initials (the rest of the rail) and "Apps";
       its buttons at its end: the pieces' under it (the filters'), then the alarms (their count). -->
  <header class="nr-top" [class.nr-top-home]="homeGrid">
    <span class="nr-top-start">
      <button *ngIf="homeGrid; else capsule" type="button" class="nr-glass nr-round nr-initials" aria-label="Menu" aria-haspopup="dialog"
              [attr.aria-expanded]="pickerOpen" (click)="jiggle($event); pickerOpen = !pickerOpen">
        <span *ngIf="initials; else person">{{ initials }}</span>
        <ng-template #person><mat-icon>person</mat-icon></ng-template>
      </button>
      <ng-template #capsule>
        <button type="button" class="nr-glass nr-capsule" [attr.aria-label]="'Switch app, ' + capsuleName" aria-haspopup="dialog"
                [attr.aria-expanded]="pickerOpen" (click)="jiggle($event); pickerOpen = !pickerOpen">
          <mat-icon *ngIf="currentItem as item" class="nr-capsule-icon">{{ item.logo ? "" : item.icon }}<span *ngIf="item.logo" class="nr-logo" [style.--nr-logo]="logoUrl(item.logo)"></span></mat-icon>
          <span class="nr-capsule-name">{{ capsuleName }}</span>
          <span *ngIf="capsulePage" class="nr-capsule-page">{{ capsulePage }}</span>
          <mat-icon class="nr-capsule-chevron" aria-hidden="true">expand_more</mat-icon>
        </button>
      </ng-template>
    </span>
    <h1 *ngIf="homeGrid" class="nr-top-title">Apps</h1>
    <span class="nr-top-actions">
      <button *ngFor="let action of titleActions; trackBy: trackByAction" type="button" class="nr-glass nr-round" [attr.aria-label]="action.label"
              [class.nr-off]="action.active === false" [class.nr-outline]="action.outline" aria-haspopup="dialog"
              (click)="jiggle($event); action.run()">
        <mat-icon>{{ action.icon }}</mat-icon>
      </button>
      <button *ngFor="let entry of headerEntries; trackBy: trackByEntry" type="button" class="nr-glass nr-round" [attr.aria-label]="entry.item.label"
              [class.active]="isCurrent(entry)" (click)="jiggle($event); go(entry)">
        <mat-icon>{{ entry.item.logo ? "" : entry.item.icon }}<span *ngIf="entry.item.logo" class="nr-logo" [style.--nr-logo]="logoUrl(entry.item.logo)"></span></mat-icon>
        <span *ngIf="entry.item.badge" class="nr-top-count">{{ entry.item.badge > 99 ? "99+" : entry.item.badge }}</span>
      </button>
    </span>
    <tb-app-picker *ngIf="phone" [open]="pickerOpen" [mode]="pickerMode" [items]="pageItems" [extra]="extraItems" [active]="active"
                   [stats]="appStats" (pick)="openEntry($event)" (closed)="pickerOpen = false"></tb-app-picker>
  </header>

  <!-- An entry: its icon (its count on it) and — expanded — its name; collapsed, its name in a bubble beside it, an app's pages a
       menu there (its click: its first page). Expanded, an app's row — its chevron at its end — folds its pages open and shut
       under it, the page shown on the brand tint. -->
  <ng-template #railItem let-item let-current="current" let-bottom="bottom" let-toggle="toggle">
    <span class="nr-item">
      <button class="nr-btn" type="button" [class.active]="current" [class.nr-here]="current && !foldOpen(item)"
              [attr.aria-label]="item.label" [attr.aria-current]="current && item.on === undefined ? 'page' : null"
              [attr.aria-pressed]="item.on ?? null"
              [attr.aria-expanded]="toggle ? expanded : listPicked && item.children?.length ? foldOpen(item) : null"
              (click)="pickItem(item, bottom, toggle, $event)">
        <span class="nr-icon-wrap">
          <mat-icon>{{ item.logo ? "" : item.icon }}<span *ngIf="item.logo" class="nr-logo" [style.--nr-logo]="logoUrl(item.logo)"></span></mat-icon>
          <span *ngIf="item.badge" class="nr-badge">{{ item.badge }}</span>
        </span>
        <span class="nr-label">{{ item.label }}</span>
        <mat-icon *ngIf="item.children?.length" class="nr-chevron" [class.open]="foldOpen(item)" aria-hidden="true">expand_more</mat-icon>
      </button>
      <span *ngIf="!item.children?.length" class="nr-tooltip">{{ item.label }}</span>
      <!-- Its pages: a menu beside it (in the tooltip's place), the active one marked. -->
      <div *ngIf="item.children?.length" class="nr-flyout" role="menu" [attr.aria-label]="item.label">
        <span class="nr-flyout-title">{{ item.label }}</span>
        <ng-container *ngFor="let child of item.children; trackBy: trackById">
          <!-- A page starting a group of its own (\`divider\`: an app's Users page). -->
          <span *ngIf="child.divider" class="nr-sub-divider" role="separator"></span>
          <button type="button" role="menuitem" class="nr-flyout-item"
                  [class.active]="active === child.id" [attr.aria-current]="active === child.id ? 'page' : null" (click)="select(child.id)">
            <mat-icon>{{ child.logo ? "" : child.icon }}<span *ngIf="child.logo" class="nr-logo" [style.--nr-logo]="logoUrl(child.logo)"></span></mat-icon>
            <span>{{ child.label }}</span>
          </button>
        </ng-container>
      </div>
    </span>
    <!-- Expanded: its pages under it, folding open and shut with the collapsible cards' motion (kept in the DOM — collapsed
         too, shut and taking no room, so they fold open and shut in step with the rail's width; inert while shut), the page
         shown on the brand tint. -->
    <div *ngIf="item.children?.length" class="nr-pages-fold" [class.open]="foldOpen(item)" [attr.inert]="foldOpen(item) ? null : ''">
      <div class="nr-pages-clip">
        <div class="nr-pages" role="group" [attr.aria-label]="item.label">
          <ng-container *ngFor="let child of item.children; trackBy: trackById">
            <span *ngIf="child.divider" class="nr-sub-divider" role="separator"></span>
            <button type="button" class="nr-page" [class.active]="active === child.id"
                    [attr.aria-current]="active === child.id ? 'page' : null" (click)="pickPage(child.id)">
              <mat-icon>{{ child.logo ? "" : child.icon }}<span *ngIf="child.logo" class="nr-logo" [style.--nr-logo]="logoUrl(child.logo)"></span></mat-icon>
              <span class="nr-page-label">{{ child.label }}</span>
              <span *ngIf="child.badge" class="nr-page-count">{{ child.badge }}</span>
            </button>
          </ng-container>
        </div>
      </div>
    </div>
  </ng-template>`,
  styleUrls: ["./nav-rail.component.scss"],
  standalone: true,
  imports: [CommonModule, SharedModule, AppPickerComponent],
})
export class NavRailComponent implements OnChanges, AfterViewInit {
  /** Never let the browser's native tooltip show on the host. */
  @HostBinding("attr.title") readonly hostTitle: string | null = null;

  @Input() items: NavRailItem[] = [];
  @Input() active = "";
  @Output() activeChange = new EventEmitter<string>();
  /**
   * The second group — the alarms, Settings — under the pages, after a divider; clicks emit `bottomClick`. Its `foot`
   * ones (the theme toggle, Send feedback, Account) show at the rail's foot instead, after {@link footItems}.
   */
  @Input() bottomItems: NavRailItem[] = [];
  /** At the rail's foot, apart from both groups, before the `foot` ones — the Home dashboard's development switch; clicks emit `bottomClick` too. */
  @Input() footItems: NavRailItem[] = [];
  @Output() bottomClick = new EventEmitter<string>();
  /**
   * Each app's tally, by its entry's id (Home's): on a phone the app picker lists the entries with one as the apps' cards, and Home's
   * own page (the rail's first entry) is their grid — its title bar the user's initials and "Apps".
   */
  @Input() appStats: Record<string, AppStats> | null = null;

  /** Expanded: a list (each entry's icon and name) — the user's pick ({@link toggleExpanded}), as last shown in this browser to start. */
  expanded = cachedRailExpanded();

  /** Its width: as wide as the list while expanded (`nr-wide` — easing open and shut). */
  @HostBinding("class.nr-wide") get wide(): boolean {
    return this.expanded;
  }

  /**
   * Collapsing: the list look stays while the width eases shut — each icon where it stands, the names cut at the rail's edge, an
   * app's pages folding shut — and gives way to the collapsed look once it's in (its icons centred in the rail: switched while
   * the rail was still wide, they jumped to its middle and slid back). Ends with the width's ease, or {@link RAIL_EASE_FALLBACK_MS}.
   */
  private easingShut = false;
  private easeTimer: ReturnType<typeof setTimeout> | undefined;

  /** The list look shown: expanded, or easing shut ({@link easingShut}). */
  @HostBinding("class.nr-expanded") get listView(): boolean {
    return this.listPicked || this.easingShut;
  }

  /** The list look as picked (expanded) — what an entry's click and an app's pages go by. */
  get listPicked(): boolean {
    return this.expanded;
  }

  /**
   * The pages and the second group reach the foot — less room left between them than a divider takes, or past it (they scroll):
   * in the list look, a divider over the foot. Its class (`nr-crowded`) is set on the host straight from the size watch — a host
   * binding is refreshed with the dashboard's view, which a size change doesn't run (the divider showed only later).
   */
  private crowded = false;
  @ViewChild("scroller", { static: true }) private scroller!: ElementRef<HTMLElement>;
  @ViewChild("scrollBody", { static: true }) private scrollBody!: ElementRef<HTMLElement>;
  @ViewChild("foot", { static: true }) private foot!: ElementRef<HTMLElement>;

  /** The dashboard's widget context: the rail's expanded / collapsed read from the user's settings, and kept there as it's toggled. */
  @Input() set ctx(ctx: WidgetContext | null | undefined) {
    this.widgetCtx = ctx ?? null;
    if (!ctx || this.settingsRead) {
      return;
    }
    this.settingsRead = true;
    ctx.userSettingsService
      .loadUserSettings()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((settings: any) => {
        // Toggled meanwhile (a first load: no pick in this browser yet, the read slow): the user's click stands — a read that
        // lands after it would put the rail back.
        const saved = settings?.[RAIL_EXPANDED_SETTING];
        if (!this.toggled && typeof saved === "boolean" && saved !== this.expanded) {
          this.setExpanded(saved);
          this.cd.markForCheck();
        }
      });
  }

  private widgetCtx: WidgetContext | null = null;
  private settingsRead = false;
  /** The user has toggled the rail here: their pick stands over the settings' read. */
  private toggled = false;

  /** The toggle first at the rail's foot: its icon and name what it does. */
  get expandItem(): NavRailItem {
    return this.expanded ? RAIL_COLLAPSE : RAIL_EXPAND;
  }

  /** Expand / collapse: shown at once, kept in the user's settings (and this browser's, for the next start). */
  toggleExpanded(): void {
    this.toggled = true;
    this.setExpanded(!this.expanded);
    this.widgetCtx?.userSettingsService.putUserSettings({ [RAIL_EXPANDED_SETTING]: this.expanded } as any).subscribe({ error: () => undefined });
  }

  /** Expanded or collapsed (the toggle, the settings' read): its width easing — collapsing, the list look kept meanwhile ({@link easingShut}). */
  private setExpanded(expanded: boolean): void {
    this.expanded = expanded;
    cacheRailExpanded(expanded);
    this.markWidth();
    clearTimeout(this.easeTimer);
    this.easingShut = !expanded && !this.phone;
    if (this.easingShut) {
      this.easeTimer = setTimeout(() => this.endEase(), RAIL_EASE_FALLBACK_MS);
    }
  }

  /** The width has eased shut: the collapsed look. */
  private endEase(): void {
    clearTimeout(this.easeTimer);
    if (!this.easingShut) {
      return;
    }
    this.zone.run(() => {
      this.easingShut = false;
      this.cd.markForCheck();
    });
  }

  /**
   * An entry pressed: its bubble goes down and stays down until the pointer leaves it — collapsing brings the toggle back under
   * a pointer resting on its icon, and the hover alone would pop its bubble again.
   */
  private holdTipDown(event: MouseEvent | undefined): void {
    const entry = (event?.currentTarget as HTMLElement | null)?.closest<HTMLElement>(".nr-item");
    if (!entry || entry.classList.contains("nr-pressed")) {
      return;
    }
    entry.classList.add("nr-pressed");
    this.zone.runOutsideAngular(() => entry.addEventListener("mouseleave", () => entry.classList.remove("nr-pressed"), { once: true }));
  }

  /** Expanded: the user's own folds (open or shut), by id, over the page shown's app open — forgotten at the next page shown. */
  private readonly folds = new Map<string, boolean>();
  private followedActive: string | null = null;

  /** An app's pages show under it (expanded): as the user folded them, else while its page is the one shown. */
  pagesShown(item: NavRailItem): boolean {
    if (!item.children?.length) {
      return false;
    }
    return this.folds.get(item.id) ?? this.isActive(item);
  }

  /** Another page shown: the user's folds forgotten — only the page shown's app open, every other shut (the Alarms too). */
  private followActive(): void {
    if (this.active === this.followedActive) {
      return;
    }
    this.followedActive = this.active;
    this.folds.clear();
  }

  /** An app's pages folded open as shown: in the list look as picked (collapsing, they fold shut as the width eases). */
  foldOpen(item: NavRailItem): boolean {
    return this.listPicked && this.pagesShown(item);
  }

  /**
   * An entry's click: the toggle expands / collapses the rail; an app (with pages) folds them open or shut while expanded, and —
   * collapsed — opens its first page; any other a page selected, or the second group's / the foot's `bottomClick`. Its bubble
   * goes down ({@link holdTipDown}).
   */
  pickItem(item: NavRailItem, bottom: boolean, toggle: boolean, event?: MouseEvent): void {
    this.holdTipDown(event);
    if (toggle) {
      this.toggleExpanded();
      return;
    }
    if (item.children?.length) {
      if (this.listPicked) {
        this.togglePages(item);
      } else {
        this.select(item.children[0].id);
      }
      return;
    }
    if (bottom) {
      this.bottomPick(item.id);
    } else {
      this.select(item.id);
    }
  }

  /** The rail's entries that open something over the page (a panel, a dialog) or flip the theme — the page stays: nothing to guard. */
  private static readonly STAYS = new Set(["alarms", "theme", FEEDBACK_RAIL_ID]);

  /** A second group's / the foot's entry: one that goes somewhere asks first with unapplied edits (`guardLeave`). */
  private bottomPick(id: string): void {
    if (NavRailComponent.STAYS.has(id)) {
      this.bottomClick.emit(id);
    } else {
      guardLeave(() => this.bottomClick.emit(id));
    }
  }


  /** An app's row (expanded): its pages folded open or shut (nothing opened). */
  togglePages(item: NavRailItem): void {
    this.folds.set(item.id, !this.pagesShown(item));
  }

  /**
   * In the list as shown: on a phone, the app picker leaves out what has a button of its own in the title bar (`phoneTitleButton`:
   * the alarms) and what isn't for a phone (`phoneHidden`: the development switch, the theme toggle).
   */
  private readonly listed = (i: NavRailItem): boolean => !this.phone || (!i.phoneHidden && !i.phoneTitleButton);

  /** The pages as shown (a phone's app picker: see {@link listed}). */
  get pageItems(): NavRailItem[] {
    return this.phone ? this.items.filter(this.listed) : this.items;
  }

  /** The second group as shown: the `bottomItems` that aren't `foot` ones (a phone's app picker: see {@link listed}). */
  get groupItems(): NavRailItem[] {
    return this.bottomItems.filter((i) => !i.foot && this.listed(i));
  }

  /** The rail's foot as shown: `footItems`, then the `foot` ones of `bottomItems` (the last at the bottom edge; a phone's: see {@link listed}). */
  get footList(): NavRailItem[] {
    return [...this.footItems, ...this.bottomItems.filter((i) => i.foot)].filter(this.listed);
  }

  // -- a phone: the title bar and the app picker ---------------------------------------

  /** The title bar's buttons on a phone (`phoneTitleButton`: the alarms), at its end. */
  headerEntries: RailEntry[] = [];
  /** The title bar's buttons the pieces under it put there (the filters' sheet, `PHONE_TITLE_ACTIONS`), before the alarms. */
  titleActions: PhoneTitleAction[] = [];
  /** The app picker is open (the capsule's, the initials'). */
  pickerOpen = false;
  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly cd = inject(ChangeDetectorRef);
  private readonly zone = inject(NgZone);
  private readonly destroyRef = inject(DestroyRef);
  /** The dashboard's root: whether it's laid out for a phone (the title bar). */
  private readonly root = inject(DashboardRootDirective, { optional: true });

  constructor() {
    // A phone or not: the app picker shut, the rail drawn again (before the next paint).
    this.root?.changes.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.pickerOpen = false;
      this.cd.detectChanges();
      this.syncShell();
    });
    // The app's title bar: its taps run here while this rail is the one it shows; gone, the app is told (its bar leaves).
    const stopCommands = onMobileRailCommand(this, (command) => this.runShellCommand(command));
    this.destroyRef.onDestroy(() => {
      this.gone = true;
      stopCommands();
      announceMobileRail(this, null);
    });
  }

  /** Laid out for a phone: a title bar over the top, the rail's entries in its app picker. */
  get phone(): boolean {
    return !!this.root?.phone;
  }

  ngOnChanges(changes: SimpleChanges): void {
    // Another page lit (not the first one shown): the side panels open in this rail's dashboard close — told once this
    // check is through, as their owners change state when they close.
    const moved = changes["active"];
    if (moved && moved.previousValue !== moved.currentValue) {
      this.pickerOpen = false; // a page picked (here, in the app's tab bar): the app picker closes
    }
    if (moved && !moved.firstChange && moved.previousValue && moved.previousValue !== moved.currentValue) {
      const root = this.host.closest("[tbdashboardroot]") ?? this.host.parentElement;
      if (root) {
        void Promise.resolve().then(() => DASHBOARD_PAGE_MOVES.next(root));
      }
    }
    // Every entry, as given (the app picker leaves out the ones with a title-bar button).
    const entries: RailEntry[] = [
      ...this.items.map((item) => ({ item, bottom: false })),
      ...[...this.bottomItems, ...this.footItems].map((item) => ({ item, bottom: true })),
    ];
    this.headerEntries = entries.filter((e) => e.item.phoneTitleButton);
    this.followActive();
    this.syncShell();
  }

  /** The rail's width on the dashboard root (`--tb-rail-width`): what's placed past the rail (the toasts) follows it. */
  private markWidth(): void {
    this.host.parentElement?.style.setProperty("--tb-rail-width", `${this.expanded ? RAIL_EXPANDED_PX : RAIL_COLLAPSED_PX}px`);
  }

  /**
   * A tap on a title bar button: it springs back from its press — swelling past its size, then a smaller dip, and settling (UniFi's,
   * iOS's glass buttons) — a transform only.
   */
  jiggle(event: Event): void {
    const el = event.currentTarget as HTMLElement | null;
    if (!el?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    el.getAnimations().forEach((a) => a.cancel());
    el.animate(
      [
        { transform: "scale(0.88)", offset: 0 },
        { transform: "scale(1.1)", offset: 0.3 },
        { transform: "scale(0.96)", offset: 0.56 },
        { transform: "scale(1.025)", offset: 0.78 },
        { transform: "scale(1)", offset: 1 },
      ],
      { duration: 520, easing: "ease-out" }
    );
  }

  ngAfterViewInit(): void {
    // The pieces' title bar buttons inside this rail's dashboard root (an app nested in it too) — again as they come and go.
    const syncActions = () => {
      // A pushed page's menus (the Insights tab's window) are its title bar's alone, not this one's.
      const next = PHONE_TITLE_ACTIONS.within(this.host.parentElement).filter((a) => !a.menu);
      if (next.length !== this.titleActions.length || next.some((a, i) => a !== this.titleActions[i])) {
        this.titleActions = next;
        this.cd.detectChanges();
        this.syncShell();
      } else {
        // The same buttons, a state changed (the filters' on or off): here, and in the app's title bar.
        this.cd.detectChanges();
        this.syncShell();
      }
    };
    syncActions();
    const actionsSub = PHONE_TITLE_ACTIONS.changes.subscribe(() => syncActions());
    // A page pushed over the dashboard in the app, or closed: the app's title bar is its, or the rail's again.
    const pagesSub = MOBILE_PAGES.changes.subscribe(() => this.syncShell());
    this.destroyRef.onDestroy(() => {
      actionsSub.unsubscribe();
      pagesSub.unsubscribe();
    });
    this.markWidth();
    // The width eased shut: the collapsed look (only the host's own width — its entries' transitions bubble here too; outside
    // Angular, so a hover's doesn't run change detection).
    const onEaseEnd = (e: TransitionEvent) => {
      if (e.target === this.host && e.propertyName === "width") {
        this.endEase();
      }
    };
    this.zone.runOutsideAngular(() => this.host.addEventListener("transitionend", onEaseEnd));
    this.destroyRef.onDestroy(() => {
      this.host.removeEventListener("transitionend", onEaseEnd);
      clearTimeout(this.easeTimer);
    });
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    // The rail's height, the scrolling part's and its content's (an app's pages folding open): whether it meets the foot.
    const scrollWatch = new ResizeObserver(() => this.checkCrowded());
    scrollWatch.observe(this.host);
    scrollWatch.observe(this.scroller.nativeElement);
    scrollWatch.observe(this.scrollBody.nativeElement);
    this.destroyRef.onDestroy(() => scrollWatch.disconnect());
  }

  /**
   * Whether the pages and the second group meet the foot: the room between the scrolling part's top and the foot's (a divider's
   * place, whether it shows or not — so showing it never changes the answer) less their content's height, under what a divider
   * takes. Marked on the host only as it changes.
   */
  private checkCrowded(): void {
    const scroller = this.scroller.nativeElement;
    if (!scroller.clientHeight) {
      return; // hidden (a phone's)
    }
    const free = this.foot.nativeElement.offsetTop - scroller.offsetTop - this.scrollBody.nativeElement.offsetHeight;
    const crowded = free < FOOT_DIVIDER_ROOM_PX;
    if (crowded !== this.crowded) {
      this.crowded = crowded;
      this.host.classList.toggle("nr-crowded", crowded);
    }
  }

  /** A phone's title bar: the page shown — an entry's page (an app's) with its entry after it; none while no entry is the page. */
  get phoneTitle(): { title: string; sub: string } | null {
    for (const item of this.items) {
      const page = item.children?.find((c) => c.id === this.active);
      if (page) {
        return { title: page.label, sub: item.label };
      }
      if (item.id === this.active) {
        return { title: item.label, sub: "" };
      }
    }
    const other = [...this.bottomItems, ...this.footItems].find((i) => i.id === this.active);
    return other ? { title: other.label, sub: "" } : null;
  }

  /** A title bar button lit: the page shown is it or one of its pages (a switch: while on). */
  isCurrent(entry: RailEntry): boolean {
    return entry.bottom ? this.active === entry.item.id || !!entry.item.on : this.isActive(entry.item);
  }

  /** An app's page (the expanded list's): opened. */
  pickPage(id: string): void {
    this.select(id);
  }

  /** The entry shown — the page shown, or the app holding it — among the pages (what the capsule names). */
  get currentItem(): NavRailItem | null {
    return this.pageItems.find((i) => this.isActive(i)) ?? null;
  }

  /** The capsule's name: the app (or page) shown, else the page's (a second group's, the foot's). */
  get capsuleName(): string {
    return this.currentItem?.label ?? this.phoneTitle?.title ?? "";
  }

  /** The capsule's muted page: an app's page shown. */
  get capsulePage(): string {
    const page = this.currentItem?.children?.find((c) => c.id === this.active);
    return page && page.label !== this.capsuleName ? page.label : "";
  }

  /** Home's own page (the rail's first entry, beside the apps' tallies): the apps' grid — the initials and "Apps" in the title bar. */
  get homeGrid(): boolean {
    const first = this.pageItems[0];
    return this.hasApps && !!first && this.active === first.id && !this.appStats?.[first.id];
  }

  /** Some entries are apps with a tally (Home's rail). */
  private get hasApps(): boolean {
    return !!this.appStats && this.pageItems.some((i) => !!this.appStats?.[i.id]);
  }

  /** What the app picker lists: Home's menu from its own page, the apps from an app, every page in a rail with no apps. */
  get pickerMode(): AppPickerMode {
    return this.homeGrid ? "menu" : this.hasApps ? "apps" : "pages";
  }

  /** The app picker's chips: the second group and the foot, as a phone lists them. */
  get extraItems(): NavRailItem[] {
    return [...this.groupItems, ...this.footList];
  }

  /** The user's initials (the menu's button on Home's own page): their first and last names', else their email's first letter. */
  get initials(): string {
    const user = this.widgetCtx?.currentUser;
    const first = user?.firstName?.trim()?.[0] ?? "";
    const last = user?.lastName?.trim()?.[0] ?? "";
    return (first + last || user?.sub?.trim()?.[0] || "").toUpperCase();
  }

  /** A title bar button's own click: a page selected, or the second group's / the foot's `bottomClick`. */
  go(entry: RailEntry): void {
    if (entry.bottom) {
      this.bottomPick(entry.item.id);
    } else {
      this.select(entry.item.id);
    }
  }

  trackByAction(_: number, action: PhoneTitleAction): string {
    return action.id;
  }

  trackByEntry(_: number, entry: RailEntry): string {
    return entry.item.id;
  }

  /** A page picked: moved to — once a page with unapplied edits has been told to drop them (`guardLeave`). */
  select(id: string): void {
    if (id !== this.active) {
      guardLeave(() => this.activeChange.emit(id));
    }
  }

  /** An item is active while it, or one of its pages, is. */
  isActive(item: NavRailItem): boolean {
    return this.active === item.id || !!item.children?.some((c) => c.id === this.active);
  }

  trackById(_: number, item: NavRailItem): string {
    return item.id;
  }

  // -- the IoTA app's title bar (a phone's, in the app: `mobile-app.ts`) ---------------

  /** The app draws the title bar: a phone's layout, in the IoTA app (`tb-mobile-shell` on `html`). */
  get shell(): boolean {
    return this.phone && inMobileShell();
  }

  private gone = false;
  private shellQueued = false;
  /** The state the app was last told (its JSON; empty: none, or the rail left its bar). */
  private shellSent = "";

  /**
   * The app's title bar told what the rail shows now — once, after whatever changed it this turn, and only as it changes — and
   * the page's own title bar left out while the app draws it (`nr-shell`: set on the host straight away — a host binding waits for
   * the dashboard's own check). No longer a phone's: the app's bar leaves, the page's comes back.
   */
  private syncShell(): void {
    if (this.shellQueued) {
      return;
    }
    this.shellQueued = true;
    queueMicrotask(() => {
      this.shellQueued = false;
      if (this.gone) {
        return;
      }
      const shell = this.shell;
      this.host.classList.toggle("nr-shell", shell);
      if (shell && this.pickerOpen) {
        this.pickerOpen = false;
        this.cd.markForCheck();
      }
      const state = shell ? this.shellState() : null;
      const sent = state ? JSON.stringify(state) : "";
      if (sent === this.shellSent) {
        return;
      }
      this.shellSent = sent;
      announceMobileRail(this, state);
    });
  }

  /** What the app's title bar shows: the rail's lists (its app picker), the page shown, the title bar's buttons, what covers it. */
  private shellState(): MobileRailState {
    const entry = (item: NavRailItem, current: boolean): MobileRailEntry => ({
      id: item.id,
      icon: item.icon,
      label: item.label,
      ...(item.logo ? { logo: item.logo } : {}),
      ...(item.badge ? { badge: item.badge } : {}),
      ...(item.divider ? { divider: true } : {}),
      ...(item.on !== undefined ? { on: item.on } : {}),
      ...(current ? { current: true } : {}),
      ...(item.children?.length ? { children: item.children.map((c) => entry(c, c.id === this.active)) } : {}),
      ...(this.appStats?.[item.id] ? { stats: this.appStats[item.id] } : {}),
    });
    const within = this.host.parentElement;
    const page = MOBILE_PAGES.topWithin(within, "page");
    const tab = MOBILE_PAGES.topWithin(within, "tab");
    const actions = this.shownActions;
    // An app's tabs (an app of Home's, open): its pages — the app itself, with none — then its Alarms, lit while they show.
    const alarms = this.headerEntries.find((e) => e.item.id === ALARMS_TAB_ID)?.item;
    const app = (item: NavRailItem): MobileRailEntry => {
      const shown = entry(item, true);
      if (!alarms || !this.appStats?.[item.id]) {
        return shown;
      }
      const pages = (shown.children?.length ? shown.children : [{ ...entry(item, true), children: undefined }]).map((c) => ({
        ...c,
        current: !tab && !!c.current,
      }));
      if (!shown.children?.length) {
        pages[0].current = !tab;
      }
      const tabEntry: MobileRailEntry = {
        id: ALARMS_TAB_ID,
        icon: "warning",
        label: alarms.label,
        ...(alarms.badge ? { badge: alarms.badge } : {}),
        ...(tab ? { current: true } : {}),
      };
      return { ...shown, children: [...pages, tabEntry] };
    };
    return {
      version: MOBILE_RAIL_VERSION,
      items: this.pageItems.map((i) => (this.isActive(i) ? app(i) : entry(i, false))),
      group: this.groupItems.map((i) => entry(i, this.active === i.id)),
      foot: this.footList.map((i) => entry(i, this.active === i.id || !!i.on)),
      active: this.active,
      title: this.phoneTitle,
      // A button's on / off (the filters': grey with none picked) as `on`.
      actions: actions.map(({ id, icon, label, active, search, query, card }) => ({
        id,
        icon,
        label,
        ...(active === undefined ? {} : { on: active }),
        ...(search ? { search: true, query: query ?? "" } : {}),
        ...(card ? { card: true } : {}),
      })),
      buttons: this.headerEntries.map((e) => entry(e.item, this.isCurrent(e))),
      page: page
        ? {
            title: page.title,
            ...(page.edit ? { edit: { canApply: page.edit.canApply } } : {}),
            ...(this.pageMenus(page).length ? { actions: this.pageMenus(page).map((a) => this.menuAction(a)) } : {}),
            // Over another page (an alarm's over a device's): the app's back leaves a page, its bar stays a page's.
            ...(MOBILE_PAGES.countWithin(within, "page") > 1 ? { under: true } : {}),
          }
        : null,
      drawer: !!MOBILE_PAGES.topWithin(within, "drawer"),
      sheet: !!MOBILE_PAGES.topWithin(within, "sheet"),
      views: this.shownViews ? { options: this.shownViews.options(), selected: this.shownViews.selected() } : null,
    };
  }

  /**
   * The title bar's buttons in the app: a tab's page up (the alarms'), its buttons alone, not those of the page under it — which
   * may share their ids (each `tb-sidebar-layout`'s is "filters"), so a tap runs the one it shows.
   */
  private get shownActions(): PhoneTitleAction[] {
    const tab = MOBILE_PAGES.topWithin(this.host.parentElement, "tab");
    return tab ? this.titleActions.filter((a) => tab.el.contains(a.el)) : this.titleActions;
  }

  /** The menus a pushed page's pieces put in its title bar ({@link PhoneTitleAction.menu}: the Insights tab's window). */
  private pageMenus(page: MobilePage): PhoneTitleAction[] {
    // The page's own, wherever it sits (a panel may be outside the dashboard root, in an overlay).
    return PHONE_TITLE_ACTIONS.within(page.el).filter((a) => a.menu);
  }

  /** A pushed page's menu, for the app's title bar. */
  private menuAction(a: PhoneTitleAction): MobileRailMenuAction {
    const menu = a.menu!;
    return {
      id: a.id,
      icon: a.icon,
      label: a.label,
      children: menu.options.map((o) => ({ id: o.id, icon: o.icon ?? "", label: o.label, ...(o.id === menu.selected ? { current: true } : {}) })),
    };
  }

  /** The page shown's views (its pinned segmented control), a tab's page up (the alarms') its own: what the app's pills pick. */
  private get shownViews(): MobileViews | null {
    const within = this.host.parentElement;
    const tab = MOBILE_PAGES.topWithin(within, "tab");
    // A pushed page (a device's, an alarm's): its own views alone — an alarm's page over a device's has none of the device's tabs.
    const page = MOBILE_PAGES.topWithin(within, "page");
    return MOBILE_VIEWS.topWithin(page ? page.el : tab ? tab.el : within);
  }

  /** What's over this rail's dashboard (an app nested in it too) on top — a page, a drawer: what a `back` closes. */
  private get topPushed(): MobilePage | null {
    return MOBILE_PAGES.topWithin(this.host.parentElement);
  }

  /** A tap in the app's title bar: run as the page's own title bar runs it. */
  private runShellCommand(command: MobileRailCommand): void {
    this.zone.run(() => {
      if (command.kind === "back") {
        this.topPushed?.close();
      } else if (command.kind === "search") {
        this.shownActions.find((a) => a.id === command.id)?.search?.(command.text ?? "");
      } else if (command.kind === "apply" || command.kind === "cancel") {
        // The edit bar's check or X: the top page's form applies or cancels its changes.
        const edit = MOBILE_PAGES.topWithin(this.host.parentElement, "page")?.edit;
        if (command.kind === "apply" && edit?.canApply) {
          edit.apply();
        } else if (command.kind === "cancel") {
          edit?.cancel();
        }
      } else if (command.kind === "view") {
        this.shownViews?.select(command.id);
      } else if (command.kind === "action" && command.text !== undefined) {
        // A pushed page's menu picked an option.
        const page = MOBILE_PAGES.topWithin(this.host.parentElement, "page");
        const menu = page ? this.pageMenus(page).find((a) => a.id === command.id)?.menu : undefined;
        menu?.pick(command.text);
      } else if (command.kind === "action") {
        this.shownActions.find((a) => a.id === command.id)?.run();
      } else {
        // A tab picked in the app's tab bar: a tab's page up (the alarms') gives way to it — or stays, its own tab picked again.
        const tab = MOBILE_PAGES.topWithin(this.host.parentElement, "tab");
        if (tab && command.id === ALARMS_TAB_ID) {
          return;
        }
        tab?.close();
        this.openEntry(command.id);
      }
      this.cd.markForCheck();
    });
  }

  /**
   * An entry picked (the app picker's, the app's tab bar's): a title bar button's (the alarms), an app — its first page, as the
   * collapsed rail opens it, unless it's the app shown —, a page, or a second group's / the foot's (`bottomClick`); the page with
   * unapplied edits asks first.
   */
  openEntry(id: string): void {
    const button = this.headerEntries.find((e) => e.item.id === id);
    if (button) {
      this.go(button);
      return;
    }
    const item = this.items.find((i) => i.id === id);
    if (item) {
      if (!item.children?.length) {
        this.select(item.id);
      } else if (!this.isActive(item)) {
        this.select(item.children[0].id);
      }
      return;
    }
    if (this.items.some((i) => i.children?.some((c) => c.id === id))) {
      this.select(id);
    } else if ([...this.bottomItems, ...this.footItems].some((i) => i.id === id)) {
      this.bottomPick(id);
    }
  }

  /** Each logo's mask (by its markup), made once. */
  private readonly logoUrls = new Map<string, string>();

  /** An entry's logo ({@link NavRailItem.logo}) as its mask's `url()`. */
  logoUrl(svg: string): string {
    let url = this.logoUrls.get(svg);
    if (!url) {
      url = sectionNavLogoUrl(svg);
      this.logoUrls.set(svg, url);
    }
    return url;
  }
}
