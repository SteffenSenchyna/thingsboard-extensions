/**
 * A page's views (QC Lab's Devices: Temperature | Ambience; a list's Table | Map): the one way a dashboard offers them, on every
 * screen (`rules/ui/mobile-nav.md`).
 *
 * A dashboard puts it in twice with the same options, once in each place, and each shows itself only where it belongs:
 *
 * - `place="sidebar"` — atop the sidebar on a wider screen: the button tab group, the sidebar's width.
 * - `place="page"` — atop the page's column on a phone: the pinned tab group in a browser; in the IoTA app it hands its options
 *   to the app, which shows them as the list on the page's own pill ("Devices ⌄"), and draws nothing itself.
 *
 * With fewer than two options it shows nothing (a page with no views): bind the page's views, or `null`, and leave the rest to it.
 *
 *   <tb-page-views place="sidebar" [options]="viewOptions" [selected]="view" (selectedChange)="selectView($event)"></tb-page-views>
 *   …
 *   <tb-page-views place="page" [options]="viewOptions" [selected]="view" (selectedChange)="selectView($event)"></tb-page-views>
 */
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, DestroyRef, EventEmitter, Input, Output, inject } from "@angular/core";
import { takeUntilDestroyed } from "@angular/core/rxjs-interop";
import { CommonModule } from "@angular/common";
import { DashboardRootDirective } from "../dashboard/dashboard-root.directive";
import { SegmentOption, SegmentedControlComponent } from "../segmented-control/segmented-control.component";

@Component({
  selector: "tb-page-views",
  standalone: true,
  imports: [CommonModule, SegmentedControlComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  // The control stands in the host's place: a child of the sidebar's or the page's column, its own height.
  styles: [":host { display: contents; } .pv-control { flex: 0 0 auto; }"],
  template: `
    <tb-segmented-control
      *ngIf="shown"
      class="pv-control"
      [pinned]="place === 'page'"
      [options]="options || []"
      [selected]="selected"
      [showActiveLabel]="true"
      [fullWidth]="true"
      tooltipPosition="below"
      (selectedChange)="selectedChange.emit($event)"
    ></tb-segmented-control>
  `,
})
export class PageViewsComponent {
  private readonly root = inject(DashboardRootDirective, { optional: true });

  /** Where this one stands: atop the sidebar (a wider screen's), or atop the page's column (a phone's). */
  @Input() place: "sidebar" | "page" = "sidebar";
  /** The page's views; `null` or fewer than two: none, and nothing shows. */
  @Input() options: SegmentOption[] | null = null;
  @Input() selected = "";
  @Output() selectedChange = new EventEmitter<string>();

  constructor() {
    const cd = inject(ChangeDetectorRef);
    this.root?.changes.pipe(takeUntilDestroyed(inject(DestroyRef))).subscribe(() => cd.markForCheck());
  }

  /** In its place for the screen: the page's on a phone, the sidebar's otherwise. */
  get shown(): boolean {
    const phone = !!this.root?.phone;
    return (this.options?.length ?? 0) > 1 && (this.place === "page" ? phone : !phone);
  }
}
