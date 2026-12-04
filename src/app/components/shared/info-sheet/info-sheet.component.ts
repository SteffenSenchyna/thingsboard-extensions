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


import { ChangeDetectorRef, Component, DestroyRef, ElementRef, NgZone, inject } from "@angular/core";
import { CommonModule } from "@angular/common";
import { MOBILE_PAGES } from "../dashboard/mobile-app";

/**
 * A phone's info note — UniFi's: a card floating up from the screen's foot over the dimmed page, the setting's name as its title,
 * the note under it and a "Close" text button. An info icon's tap opens it on a phone in place of the hover bubble (`tbTip` — see
 * {@link openInfoSheet}); the scrim, "Close", Escape or the IoTA app's back (it's a drawer there, {@link MOBILE_PAGES}) close it.
 */
@Component({
  selector: "tb-info-sheet",
  standalone: true,
  imports: [CommonModule],
  template: `<div class="is-scrim" [class.is-shown]="shown" (click)="dismiss()"></div>
    <div class="is-card" role="dialog" aria-modal="true" [attr.aria-label]="heading" [class.is-shown]="shown" (transitionend)="onTransitionEnd($event)">
      <h2 class="is-title">{{ heading }}</h2>
      <p class="is-text">{{ text }}</p>
      <button type="button" class="is-close" (click)="dismiss()">Close</button>
    </div>`,
  styleUrls: ["./info-sheet.component.scss"],
})
export class InfoSheetComponent {
  heading = "";
  text = "";
  shown = false;
  /** Slid out: the opener takes it away. */
  gone: () => void = () => undefined;

  private unpush: (() => void) | null = null;
  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly zone = inject(NgZone);
  private readonly cd = inject(ChangeDetectorRef);

  constructor() {
    const onKey = (e: KeyboardEvent) => {
      if (this.shown && e.key === "Escape" && !e.defaultPrevented) {
        e.preventDefault();
        e.stopImmediatePropagation();
        this.dismiss();
      }
    };
    document.addEventListener("keydown", onKey, true);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener("keydown", onKey, true);
      this.unpush?.();
      // Moved into the dashboard's root: Angular takes away only its owner's own nodes, not one moved elsewhere.
      this.host.remove();
    });
  }

  /** Up from the foot (laid out first, then slid in: two frames). */
  show(): void {
    this.unpush ??= MOBILE_PAGES.push({ kind: "sheet", title: this.heading, el: this.host, close: () => this.zone.run(() => this.dismiss()) });
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        this.shown = true;
        this.cd.detectChanges();
      })
    );
  }

  dismiss(): void {
    if (!this.shown) {
      this.gone();
      return;
    }
    this.shown = false;
    this.unpush?.();
    this.unpush = null;
    this.cd.detectChanges();
  }

  onTransitionEnd(e: TransitionEvent): void {
    if (e.target === e.currentTarget && !this.shown) {
      this.gone();
    }
  }
}
