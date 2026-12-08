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
  ComponentRef,
  Directive,
  Injector,
  Input,
  OnChanges,
  OnDestroy,
  OnInit,
  Type,
  ViewChild,
  ViewContainerRef,
} from "@angular/core";
import { firstValueFrom } from "rxjs";
import { AuthService } from "@core/public-api";
import { WidgetContext } from "@home/models/widget-component.models";
import { DashboardHost } from "./nested-dashboard";

// Each app's dashboard is its own chunk of the bundle, loaded the first time it's opened: ThingsBoard loads the bundle's entry
// (Home and the shared frame) and the app's code only when the app is. An app's selector (its widget type's, Home's
// `<tb-gm-dashboard>`) is a light stand-in — a {@link LazyDashboard} — which loads the app's chunk and puts the dashboard itself
// in its place, passing its inputs on. The stand-in draws nothing of its own (`display: contents`): nested in Home, Home's loading
// page covers the app until the app has handed itself over (`DashboardHost.attach`); standalone (its own widget), its loading
// page shows until the dashboard's own takes over.

/**
 * An app's chunk, loaded once: a fresh session token first (ThingsBoard's resource download needs one, and the chunk's fetch
 * bypasses ThingsBoard's own refresh) — then the import. A failed load is tried again the next time the app opens.
 */
async function loadChunk<T>(injector: Injector, load: () => Promise<T>): Promise<T> {
  if (!AuthService.isJwtTokenValid()) {
    try {
      await firstValueFrom(injector.get(AuthService).refreshJwtToken(false));
    } catch {
      // ThingsBoard's own refresh failed (logged out): the load below fails and says so.
    }
  }
  return load();
}

/**
 * The stand-in for an app's dashboard (see above): its inputs, passed on as they change; `load` imports the app's chunk
 * (a dynamic `import()`, which the build makes a chunk of its own).
 */
@Directive()
export abstract class LazyDashboard implements OnInit, OnChanges, OnDestroy {
  @Input() ctx!: WidgetContext;
  /** Nested in Home: its host (else standalone, its own widget). */
  @Input() host: DashboardHost | null = null;

  @ViewChild("outlet", { read: ViewContainerRef, static: true }) private outlet!: ViewContainerRef;

  /** The dashboard is in place. */
  loaded = false;

  /** The dashboard's inputs this stand-in passes on (a dashboard with no `host` input — not one of Home's apps — leaves it out). */
  protected readonly inputs: ("ctx" | "host")[] = ["ctx", "host"];

  private ref: ComponentRef<unknown> | null = null;
  private destroyed = false;

  constructor(
    private injector: Injector,
    private cd: ChangeDetectorRef,
  ) {}

  /** Imports the app's chunk: its dashboard component. */
  protected abstract load(): Promise<Type<unknown>>;

  ngOnInit(): void {
    loadChunk(this.injector, () => this.load()).then(
      (type) => {
        if (this.destroyed) {
          return;
        }
        this.ref = this.outlet.createComponent(type);
        this.passInputs();
        this.loaded = true;
        this.cd.markForCheck();
        this.cd.detectChanges();
      },
      (err) => console.error("Couldn't load the dashboard's code", err),
    );
  }

  ngOnChanges(): void {
    if (this.ref) {
      this.passInputs();
    }
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.ref?.destroy();
    this.ref = null;
  }

  private passInputs(): void {
    for (const name of this.inputs) {
      this.ref!.setInput(name, this[name]);
    }
  }
}
