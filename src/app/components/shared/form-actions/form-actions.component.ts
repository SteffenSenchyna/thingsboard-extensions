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

import { AfterViewInit, Component, ElementRef, EventEmitter, HostBinding, Input, NgZone, OnChanges, OnDestroy, Output, ViewChild, inject } from "@angular/core";
import { MatIconModule } from "@angular/material/icon";
import { MOBILE_PAGES, MobilePage, inMobileShell } from "../dashboard/mobile-app";
import { isPhoneLayout } from "../dashboard/dashboard-root.directive";

/**
 * A panel form's buttons, under its last card (held at the panel's bottom on
 * a long form): Cancel and the submit ("Create", "Apply changes" — the
 * form's `(ngSubmit)`). Shown by the form while there's something to
 * submit: always for a new item, once changed for an existing one.
 *
 * ```html
 * <form [formGroup]="form" (ngSubmit)="submit()">
 *   …
 *   <tb-form-actions *ngIf="creating || dirty" [submitLabel]="submitLabel" [disabled]="!canSubmit" (cancelled)="cancel()"></tb-form-actions>
 * </form>
 * ```
 *
 * On a phone, on a pushed page (a detail page — {@link MOBILE_PAGES}), it's UniFi's edit bar instead: the page's title bar gets a
 * round X in its back button's place (Cancel) and a round accent check at its end (the submit, dimmed while it's off). In the
 * IoTA app the app draws them in its title bar (the page's `edit`, run back as `cancel` / `apply`) and the buttons here are left
 * out; in a phone's browser they're drawn over the page's own title bar.
 */
@Component({
  selector: "tb-form-actions",
  template: `<button #cancelButton type="button" class="fa-cancel" [disabled]="cancelDisabled" aria-label="Cancel" (click)="cancelled.emit()"
      ><mat-icon class="fa-icon">close</mat-icon><span class="fa-text">Cancel</span></button
    ><button #submitButton [attr.type]="submits ? 'submit' : 'button'" class="fa-submit" [disabled]="disabled" [attr.aria-label]="submitLabel"
      (click)="submitted.emit()"><mat-icon class="fa-icon">check</mat-icon><span class="fa-text">{{ submitLabel }}</span></button>`,
  styleUrls: ["./form-actions.component.scss"],
  standalone: true,
  imports: [MatIconModule],
})
export class FormActionsComponent implements AfterViewInit, OnChanges, OnDestroy {
  @HostBinding("attr.title") readonly hostTitle: string | null = null;
  @Input() submitLabel = "Apply changes";
  /** The submit is off (nothing to save, invalid, saving). */
  @Input() disabled = false;
  @Input() cancelDisabled = false;
  /** The submit button submits its form (off: outside a form — answer {@link submitted}). */
  @Input() submits = true;
  @Output() cancelled = new EventEmitter<void>();
  @Output() submitted = new EventEmitter<void>();

  /** On a phone's pushed page: the page's title bar holds the buttons (drawn over it here; the app's, in the IoTA app). */
  @HostBinding("class.fa-bar") bar = false;
  @HostBinding("class.fa-in-app") inApp = false;

  @ViewChild("cancelButton") private cancelButton?: ElementRef<HTMLButtonElement>;
  @ViewChild("submitButton") private submitButton?: ElementRef<HTMLButtonElement>;
  private page: MobilePage | null = null;
  private readonly host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
  private readonly zone = inject(NgZone);

  ngAfterViewInit(): void {
    if (!isPhoneLayout(this.host)) {
      return;
    }
    const page = MOBILE_PAGES.around(this.host);
    if (!page) {
      return;
    }
    this.page = page;
    // The buttons themselves run it (the submit submits its form, as a tap would).
    page.edit = {
      canApply: !this.disabled,
      apply: () => this.zone.run(() => this.submitButton?.nativeElement.click()),
      cancel: () => this.zone.run(() => this.cancelButton?.nativeElement.click()),
    };
    MOBILE_PAGES.changed();
    // Set after the view's check: the bindings show next frame.
    queueMicrotask(() => {
      this.inApp = inMobileShell();
      this.bar = !this.inApp;
      this.host.classList.toggle("fa-bar", this.bar);
      this.host.classList.toggle("fa-in-app", this.inApp);
    });
  }

  ngOnChanges(): void {
    if (this.page?.edit && this.page.edit.canApply !== !this.disabled) {
      this.page.edit.canApply = !this.disabled;
      MOBILE_PAGES.changed();
    }
  }

  ngOnDestroy(): void {
    if (this.page) {
      this.page.edit = null;
      this.page = null;
      MOBILE_PAGES.changed();
    }
  }
}
