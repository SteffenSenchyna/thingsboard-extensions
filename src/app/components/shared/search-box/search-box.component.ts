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
  AfterViewInit,
  Component,
  DestroyRef,
  ElementRef,
  EventEmitter,
  HostBinding,
  Input,
  NgZone,
  OnChanges,
  OnDestroy,
  Output,
  SimpleChanges,
  ViewChild,
  inject,
} from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { CommonModule } from "@angular/common";
import { SharedModule } from "@shared/public-api";
import { DashboardRootDirective } from "../dashboard/dashboard-root.directive";
import { inMobileShell } from "../dashboard/mobile-app";
import { PHONE_TITLE_ACTIONS, PhoneTitleAction } from "../dashboard/phone-title-actions";

/** Characters a crowded chip keeps before it cuts to "…". */
const CHIP_MIN_CHARS = 6;
/** A chip's padding, gap and × button (keep in step with `.tbsb-chip` in the SCSS). */
const CHIP_CHROME_PX = 34;
/** Each box's own title bar search: another page's is another search to the app (its field closes, its text gone). */
let titleSearchCount = 0;

/**
 * A page's search field for the sidebar (UniFi style): the shared text input
 * (as in every form) with a search icon — highlighted while it has focus.
 * Enter turns the text into a chip (brand-blue, with its own ×); more chips
 * narrow the search further (a row must match every one), Backspace in the
 * empty box removes the last, and "Reset" clears it all. Bind the chips and
 * the text two-way, and feed {@link searchChange} — the chips plus the text
 * being typed — to a table's `search`:
 *
 * ```html
 * <tb-search-box [(terms)]="terms" [(text)]="text"
 *                (searchChange)="search = $event"></tb-search-box>
 * <tb-data-table [showHeader]="false" [search]="search" …></tb-data-table>
 * ```
 *
 * `titleSearch` (its name there: "Search Devices") makes a page's search the IoTA app's title bar's on a phone — see
 * {@link titleSearch}.
 */
@Component({
  selector: "tb-search-box",
  templateUrl: "./search-box.component.html",
  styleUrls: ["./search-box.component.scss"],
  standalone: true,
  imports: [CommonModule, SharedModule],
})
export class SearchBoxComponent implements OnChanges, AfterViewInit, OnDestroy {
  /** The committed search terms (the chips). */
  @Input() terms: string[] = [];
  /** The text being typed (searched as you type, a chip on Enter). */
  @Input() text = "";
  @Input() placeholder = "Search";
  /** The compact control height (a table's title row, beside its window picker) instead of a form input's — as `tb-select`'s. */
  @Input() @HostBinding("class.tbsb-compact") compact = false;
  /** A phone's: a filled capsule at a thumb's height, its text at a phone's size (UniFi's, the IoTA app's app picker's). */
  @Input() @HostBinding("class.tbsb-capsule") capsule = false;
  /**
   * A page's search in a `tb-sidebar-layout`'s sidebar, named for the IoTA app's title bar ("Search Devices"): in the app on a
   * phone it isn't in the Filters page — it's the title bar's search (`PHONE_TITLE_ACTIONS`: a tap opens its field over the title,
   * as the Alarms tab's), left of the filters' button in one capsule. That field's text is searched as it's typed, one term (its
   * words together, as this box's text), no chips; it starts empty (the field shows no search left from before). Elsewhere — a
   * phone's browser, a wider screen — the box as ever. Left out: never the title bar's.
   */
  @Input() titleSearch = "";
  @Output() termsChange = new EventEmitter<string[]>();
  @Output() textChange = new EventEmitter<string>();
  /** The whole search — the chips plus the text being typed — on any change. */
  @Output() searchChange = new EventEmitter<string[]>();

  @ViewChild("input") private input?: ElementRef<HTMLInputElement>;
  @ViewChild("strip") private strip?: ElementRef<HTMLElement>;

  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly zone = inject(NgZone);
  private readonly root = inject(DashboardRootDirective, { optional: true });
  private readonly destroyRef = inject(DestroyRef);
  private titleAction: PhoneTitleAction | null = null;
  private removeTitleAction: (() => void) | null = null;
  private viewReady = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes["titleSearch"] && this.viewReady) {
      requestAnimationFrame(() => this.syncLifted());
    }
    // The page's own change to the search (its "Clear filters"): the title bar's field is told. After this check — the title bar
    // redraws at once.
    const action = this.titleAction;
    if (action && changes["text"] && action.query !== this.text) {
      action.query = this.text;
      Promise.resolve().then(() => PHONE_TITLE_ACTIONS.update());
    }
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    // Projected into the filters page once laid out (and moved out of it, and back, as the dashboard goes wide and narrow).
    const sync = () => requestAnimationFrame(() => this.syncLifted());
    sync();
    this.root?.changes.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(sync);
  }

  ngOnDestroy(): void {
    this.removeTitleAction?.();
  }

  /** {@link titleSearch}, in the app's filters page: out of it, the title bar's search; elsewhere, itself. */
  private syncLifted(): void {
    const el = this.host;
    const lift = !!this.titleSearch && inMobileShell() && !!el.closest(".sl-sheet");
    // Set on the element, inline: it lands at once (not with a change detection), over a layout's own `display` for it.
    el.classList.toggle("tbsb-lifted", lift);
    el.style.display = lift ? "none" : "";
    if (lift && !this.titleAction) {
      // A search left from before (the page left and come back to, the box's own chips): the field opens empty, so none stays.
      if (this.terms.length || this.text) {
        this.zone.run(() => this.reset());
      }
      const action: PhoneTitleAction = {
        id: `search-${++titleSearchCount}`,
        icon: "search",
        label: this.titleSearch,
        el,
        run: () => undefined,
        // A search leads its capsule: before the filters' button (and the calendar's).
        order: -2,
        query: "",
        search: (text) =>
          this.zone.run(() => {
            action.query = text;
            if (this.terms.length) {
              this.terms = [];
              this.termsChange.emit(this.terms);
            }
            this.onInput(text);
          }),
      };
      this.titleAction = action;
      this.removeTitleAction = PHONE_TITLE_ACTIONS.add(action);
    } else if (lift && this.titleAction && this.titleAction.label !== this.titleSearch) {
      // One box over two lists (the fuel codes' Users and Vehicles): its name there follows.
      this.titleAction.label = this.titleSearch;
      PHONE_TITLE_ACTIONS.update();
    } else if (!lift && this.titleAction) {
      this.removeTitleAction?.();
      this.removeTitleAction = null;
      this.titleAction = null;
    }
  }

  /**
   * A press on the box but not on its text field, a chip's × or "Reset" (on
   * the icon, the padding, the strip around the chips): the text field takes
   * the focus. Without it the browser gives the focus to the nearest
   * focusable element — ThingsBoard's dashboard behind — and the box needs a
   * second click.
   */
  focusText(event: MouseEvent): void {
    const input = this.input?.nativeElement;
    const target = event.target as HTMLElement | null;
    if (!input || target === input || target?.closest("button")) {
      return;
    }
    event.preventDefault();
    input.focus();
  }

  get hasSearch(): boolean {
    return this.terms.length > 0 || this.text.trim() !== "";
  }

  onInput(value: string): void {
    this.text = value;
    this.textChange.emit(value);
    this.emitSearch();
  }

  /** Enter: the text becomes a chip (unless empty or already one). */
  commit(): void {
    const term = this.text.trim();
    if (term && !this.terms.some((t) => t.toLowerCase() === term.toLowerCase())) {
      this.terms = [...this.terms, term];
      this.termsChange.emit(this.terms);
      // Keep the caret in view when the new chip crowds the strip.
      setTimeout(() => this.strip?.nativeElement.scrollTo({ left: this.strip.nativeElement.scrollWidth }));
    }
    this.onInput("");
  }

  /** Backspace in the empty box: drop the last chip. */
  onBackspace(): void {
    if (!this.text && this.terms.length) {
      this.remove(this.terms.length - 1);
    }
  }

  remove(index: number): void {
    this.terms = this.terms.filter((_, i) => i !== index);
    this.termsChange.emit(this.terms);
    this.emitSearch();
    this.input?.nativeElement.focus();
  }

  reset(): void {
    this.terms = [];
    this.termsChange.emit(this.terms);
    this.onInput("");
  }

  /**
   * A crowded chip shrinks ("…"), but never below its first
   * {@link CHIP_MIN_CHARS} characters (all of a shorter term) plus its padding
   * and × button — so short searches always read in full.
   */
  chipMinWidth(term: string): string {
    return `calc(${Math.min(term.length, CHIP_MIN_CHARS)}ch + ${CHIP_CHROME_PX}px)`;
  }

  trackByTerm(_: number, t: string): string {
    return t;
  }

  private emitSearch(): void {
    const text = this.text.trim();
    this.searchChange.emit(text ? [...this.terms, text] : [...this.terms]);
  }
}
