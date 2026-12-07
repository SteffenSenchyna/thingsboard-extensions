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

import { ChangeDetectorRef, Component, ElementRef, EventEmitter, HostBinding, HostListener, Input, NgZone, OnDestroy, Output, ViewChild } from "@angular/core";
import { CommonModule } from "@angular/common";
import { SharedModule } from "@shared/public-api";
import { TipDirective } from "../tip/tip.directive";

/** One action of a {@link ActionMenuComponent}. */
export interface ActionMenuItem {
  id: string;
  label: string;
  /** A Material Symbols icon before the label. */
  icon: string;
  /** A destructive action (Clear, Delete): red. */
  danger?: boolean;
  /** A rule above it, setting it apart from the actions before (the destructive one, last). */
  divider?: boolean;
}

/**
 * A row's "more" button (`more_vert`) and the menu it opens — ThingsBoard's alarm table's: each action an icon and its label, a
 * destructive one last, red, under a rule. The menu sits on the window (fixed) under the button, its right edge at the button's —
 * above it when there's no room below — so nothing it's in clips it (a side panel, a card); the select's panel's look. A click
 * outside, Escape, anything scrolling or the window resizing closes it; picking an action closes it and emits {@link picked}.
 *
 * ```html
 * <tb-action-menu [items]="[{ id: 'details', label: 'Open details', icon: 'open_in_new' }]" (picked)="run($event)"></tb-action-menu>
 * ```
 */
@Component({
  selector: "tb-action-menu",
  standalone: true,
  imports: [CommonModule, SharedModule, TipDirective],
  template: `
    <button #trigger type="button" class="tam-trigger" [class.active]="open" tbTip="More" aria-label="More actions" aria-haspopup="menu"
            [attr.aria-expanded]="open" (click)="toggle($event)">
      <mat-icon>more_vert</mat-icon>
    </button>
    <div *ngIf="open" #panel class="tam-panel" role="menu" [class.tam-up]="up" [style.top.px]="top" [style.left.px]="left"
>
      <ng-container *ngFor="let item of items">
        <div *ngIf="item.divider" class="tam-divider" role="separator"></div>
        <button type="button" class="tam-item" [class.tam-danger]="item.danger" role="menuitem" (click)="pick(item)">
          <mat-icon>{{ item.icon }}</mat-icon>
          <span>{{ item.label }}</span>
        </button>
      </ng-container>
    </div>
  `,
  styleUrls: ["./action-menu.component.scss"],
})
export class ActionMenuComponent implements OnDestroy {
  /** No native tooltip. */
  @HostBinding("attr.title") readonly hostTitle: string | null = null;
  @Input() items: ActionMenuItem[] = [];
  /** An action was picked (its id). */
  @Output() picked = new EventEmitter<string>();

  /** The open menu, app-wide (one at a time). */
  private static openInstance: ActionMenuComponent | null = null;

  open = false;
  up = false;
  top = 0;
  left = 0;

  @ViewChild("trigger") private trigger?: ElementRef<HTMLButtonElement>;
  @ViewChild("panel") private panel?: ElementRef<HTMLElement>;

  constructor(
    private host: ElementRef<HTMLElement>,
    private zone: NgZone,
    private cd: ChangeDetectorRef
  ) {}

  /** A click on the button or the menu stays here: the row it's in doesn't take it (a row opens its details). */
  @HostListener("click", ["$event"])
  onHostClick(event: Event): void {
    event.stopPropagation();
  }

  ngOnDestroy(): void {
    this.close();
  }

  toggle(event: MouseEvent): void {
    event.stopPropagation();
    if (this.open) {
      this.close();
      return;
    }
    ActionMenuComponent.openInstance?.closeAndCheck();
    ActionMenuComponent.openInstance = this;
    this.open = true;
    this.place();
    this.zone.runOutsideAngular(() => {
      document.addEventListener("pointerdown", this.onOutside, true);
      document.addEventListener("keydown", this.onKey, true);
      document.addEventListener("scroll", this.onScroll, true);
      window.addEventListener("resize", this.onScroll);
    });
  }

  pick(item: ActionMenuItem): void {
    this.close();
    this.picked.emit(item.id);
  }

  /**
   * Under the button, its right edge at the button's (kept in the window); above it with too little room below. Set again once
   * drawn, should a transformed ancestor (a sliding panel) make `fixed` relative to it.
   */
  private place(): void {
    const box = this.trigger?.nativeElement.getBoundingClientRect();
    if (!box) {
      return;
    }
    const WIDTH = 200;
    const HEIGHT = 44 * Math.max(1, this.items.length) + 24;
    this.up = window.innerHeight - box.bottom < HEIGHT && box.top > window.innerHeight - box.bottom;
    this.top = this.up ? box.top - 4 : box.bottom + 4;
    this.left = Math.max(8, Math.min(box.right - WIDTH, window.innerWidth - WIDTH - 8));
    this.zone.runOutsideAngular(() =>
      requestAnimationFrame(() => {
        const panel = this.panel?.nativeElement;
        if (!panel || !this.open) {
          return;
        }
        const drawn = panel.getBoundingClientRect();
        const dx = drawn.left - this.left;
        const dy = (this.up ? drawn.bottom : drawn.top) - this.top;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          this.zone.run(() => {
            this.left -= dx;
            this.top -= dy;
            this.cd.detectChanges();
          });
        }
      })
    );
    this.cd.detectChanges();
  }

  private close(): void {
    document.removeEventListener("pointerdown", this.onOutside, true);
    document.removeEventListener("keydown", this.onKey, true);
    document.removeEventListener("scroll", this.onScroll, true);
    window.removeEventListener("resize", this.onScroll);
    this.open = false;
    if (ActionMenuComponent.openInstance === this) {
      ActionMenuComponent.openInstance = null;
    }
  }

  private closeAndCheck(): void {
    this.close();
    this.cd.detectChanges();
  }

  private readonly onOutside = (event: Event): void => {
    if (event.target instanceof Node && this.host.nativeElement.contains(event.target)) {
      return;
    }
    this.zone.run(() => this.closeAndCheck());
  };

  private readonly onKey = (event: KeyboardEvent): void => {
    if (event.key === "Escape" && !event.defaultPrevented) {
      // Handled here: the side panel or dialog under it stays open.
      event.preventDefault();
      event.stopPropagation();
      this.zone.run(() => this.closeAndCheck());
      this.trigger?.nativeElement.focus();
    }
  };

  private readonly onScroll = (event: Event): void => {
    if (event.target instanceof Node && this.panel?.nativeElement.contains(event.target)) {
      return;
    }
    this.zone.run(() => this.closeAndCheck());
  };
}
