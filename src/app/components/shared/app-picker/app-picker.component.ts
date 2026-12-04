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
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EventEmitter,
  HostBinding,
  HostListener,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  Output,
  inject,
} from "@angular/core";
import { CommonModule } from "@angular/common";
import { SharedModule } from "@shared/public-api";
import { SearchBoxComponent } from "../search-box/search-box.component";
import { AppCardComponent } from "../app-card/app-card.component";
import { APP_FILTERS, AppCardApp, AppFilter, AppStats, filterApps } from "../app-card/app-card.models";
import { MOBILE_PAGES } from "../dashboard/mobile-app";
import { sectionNavLogoUrl } from "../section-nav/section-nav.component";
import type { NavRailItem } from "../nav-rail/nav-rail.component";

/**
 * What the app picker lists:
 * - `apps`: UniFi's site selector — a search and a filter (all, in alarm, any offline), the apps as their cards (the one open on
 *   the brand tint), an "All apps" capsule to Home's own page, and the open app's pages when no tab bar has them;
 * - `menu`: the rest of the rail, from Home's own page (behind the user's initials) — its other pages as tiles, the second group
 *   and the foot as chips;
 * - `pages`: a rail with no tallies (a dashboard on its own) — every page as tiles, the open one's pages, the chips.
 */
export type AppPickerMode = "apps" | "menu" | "pages";

/**
 * A phone's app picker: a glass popover from the title bar's top-left corner, over the page (the title bar's capsule, or Home's
 * initials, opens it) — see {@link AppPickerMode}. A pick is `pick` (an entry's id, which the rail opens as its own title bar
 * would), and closes it, as do a tap beside it and Escape (in the IoTA app, the app's back too: it's a {@link MOBILE_PAGES}
 * popover while open). Its height stops above the app's tab bar.
 */
@Component({
  selector: "tb-app-picker",
  standalone: true,
  imports: [CommonModule, SharedModule, SearchBoxComponent, AppCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: "./app-picker.component.html",
  styleUrls: ["./app-picker.component.scss"],
})
export class AppPickerComponent implements OnChanges, OnDestroy {
  /** Never let the browser's native tooltip show on the host. */
  @HostBinding("attr.title") readonly hostTitle: string | null = null;

  @Input() open = false;
  @Input() mode: AppPickerMode = "pages";
  /** The rail's pages, as a phone lists them. */
  @Input() items: NavRailItem[] = [];
  /** The rail's second group and its foot, as a phone lists them: chips at the foot. */
  @Input() extra: NavRailItem[] = [];
  /** The page shown's id. */
  @Input() active = "";
  /** Each app's tally, by its entry's id: the apps are the entries with one. */
  @Input() stats: Record<string, AppStats> | null = null;
  /** The open app's pages are listed (no tab bar has them: a phone's browser). */
  @Input() showPages = true;
  /** An entry picked: its id. */
  @Output() pick = new EventEmitter<string>();
  @Output() closed = new EventEmitter<void>();

  readonly filters = APP_FILTERS;
  terms: string[] = [];
  text = "";
  search: string[] = [];
  filter: AppFilter = "all";
  filtersShown = false;

  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly zone = inject(NgZone);
  private unpush: (() => void) | null = null;

  ngOnChanges(): void {
    if (this.open && !this.unpush) {
      this.unpush = MOBILE_PAGES.push({ kind: "popover", title: "", el: this.host, close: () => this.zone.run(() => this.closed.emit()) });
    } else if (!this.open && this.unpush) {
      this.unpush();
      this.unpush = null;
    }
  }

  ngOnDestroy(): void {
    this.unpush?.();
    this.unpush = null;
  }

  @HostListener("document:keydown.escape")
  onEscape(): void {
    if (this.open) {
      this.closed.emit();
    }
  }

  /** The apps: the entries with a tally, as cards. */
  get apps(): AppCardApp[] {
    const stats = this.stats ?? {};
    return this.items
      .filter((i) => !!stats[i.id])
      .map((i) => ({ id: i.id, icon: i.icon, label: i.label, logo: i.logo, stats: stats[i.id] }));
  }

  get shownApps(): AppCardApp[] {
    return filterApps(this.apps, this.search, this.filter);
  }

  /** Home's own page (the rail's first entry, no app): "All apps". */
  get home(): NavRailItem | null {
    const first = this.items[0];
    return first && !this.stats?.[first.id] ? first : null;
  }

  /** The tiles, in the rail's groups (an entry's `divider` starts one): a menu's, every page but the apps and the one shown. */
  get groups(): NavRailItem[][] {
    const groups: NavRailItem[][] = [];
    for (const item of this.items) {
      if (!groups.length || item.divider) {
        groups.push([]);
      }
      if (this.mode !== "menu" || (!this.stats?.[item.id] && !this.isActive(item))) {
        groups[groups.length - 1].push(item);
      }
    }
    return groups.filter((g) => g.length);
  }

  /** The app shown (its pages listed under the tiles or the cards), if it has two or more. */
  get current(): NavRailItem | null {
    const item = this.items.find((i) => this.isActive(i));
    return this.showPages && item && (item.children?.length ?? 0) > 1 ? item : null;
  }

  /** An entry (an app's card too) is the page shown, or holds it. */
  isActive(item: { id: string }): boolean {
    const entry = this.items.find((i) => i.id === item.id) ?? (item as NavRailItem);
    return this.active === entry.id || !!entry.children?.some((c) => c.id === this.active);
  }

  /** An entry picked: the app or page shown only closes the picker. */
  choose(item: NavRailItem | AppCardApp | string): void {
    const id = typeof item === "string" ? item : item.id;
    const entry = this.items.find((i) => i.id === id);
    if (id !== this.active && !(entry?.children?.length && this.isActive(entry))) {
      this.pick.emit(id);
    }
    this.closed.emit();
  }

  setFilter(filter: AppFilter): void {
    this.filter = filter;
  }

  count(n: number | undefined): string {
    return !n ? "" : n > 99 ? "99+" : String(n);
  }

  private readonly logoUrls = new Map<string, string>();

  logoUrl(svg: string): string {
    let url = this.logoUrls.get(svg);
    if (!url) {
      url = sectionNavLogoUrl(svg);
      this.logoUrls.set(svg, url);
    }
    return url;
  }

  trackById(_: number, item: { id: string }): string {
    return item.id;
  }
}
