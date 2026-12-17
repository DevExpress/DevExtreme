import { BrowserModule, provideClientHydration } from '@angular/platform-browser';
import {
  AfterViewChecked,
  ApplicationRef,
  Component,
  destroyPlatform,
  NgModule,
  PLATFORM_ID,
  importProvidersFrom,
  inject,
  InjectionToken,
  PendingTasks,
  signal,
  ViewChild,
  WritableSignal,
} from '@angular/core';
import { ServerModule, renderModule } from '@angular/platform-server';
import { FormsModule } from '@angular/forms';
import { DxServerModule } from 'devextreme-angular/server';
import infernoRenderer from 'devextreme/core/inferno_renderer';
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import { DevExtremeModule, DxListComponent, DX_SERVER_RENDERING_TIMEOUT } from 'devextreme-angular';
import CustomStore from 'devextreme/data/custom_store';
import DataSource from 'devextreme/data/data_source';
import { Deferred } from 'devextreme/core/utils/deferred';
import { componentNames as componentNamesAll } from './component-names';
import type { MockInstance } from 'vitest';
import { isZoneless, itWithZone, provideChangeDetection } from '../helpers/zone-mode';

const itZoneless = (isZoneless ? it : it.skip) as typeof it;

const componentNames = componentNamesAll.filter((n) => ['toast', 'action-sheet'].includes(n));

const containerClass = 'container';
const containerSelector = `.${containerClass}`;

@Component({
  selector: 'app-root',
  standalone: false,
  template: `<div class="${containerClass}">
    ${componentNames.map((name) => `<dx-${name}></dx-${name}>`).join('\n')}
  </div>`,
})
class AppComponent {}

@NgModule({
  declarations: [AppComponent],
  imports: [BrowserModule, DevExtremeModule],
  bootstrap: [AppComponent],
  providers: [provideClientHydration(), provideChangeDetection()],
})
class AppBrowserModule {}

@NgModule({
  declarations: [AppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [AppComponent],
  providers: [
    provideClientHydration(),
    provideChangeDetection(),
    { provide: PLATFORM_ID, useValue: 'server' },
    importProvidersFrom(DxServerModule),
  ],
})
class AppSSRModule {}

const gridRows = [{ id: 1, text: 'first' }, { id: 2, text: 'second' }];

const serverDocument = '<!DOCTYPE html><html><head></head><body><app-root></app-root></body></html>';

const serverProviders = [
  provideChangeDetection(),
  { provide: PLATFORM_ID, useValue: 'server' },
  importProvidersFrom(DxServerModule),
];

const countText = (html: string, text: string): number => html.split(`>${text}<`).length - 1;

const delayedStore = () => new CustomStore({
  key: 'id',
  load: () => new Promise((resolve) => { setTimeout(() => resolve(gridRows), 50); }),
});

const rejectedStore = () => new CustomStore({
  key: 'id',
  load: () => new Promise((_, reject) => { setTimeout(() => reject(new Error('load failed')), 50); }),
});

const loadingStore = (onLoad: () => void) => new CustomStore({
  key: 'id',
  load: () => {
    setTimeout(onLoad);
    return new Promise(() => {});
  },
});

const delayedLookupStore = () => new CustomStore({
  key: 'id',
  load: () => new Promise((resolve) => { setTimeout(() => resolve([{ id: 1, name: 'Books' }]), 50); }),
});

const rejectedLookupStore = () => new CustomStore({
  key: 'id',
  load: () => new Promise((_, reject) => { setTimeout(() => reject(new Error('lookup failed')), 50); }),
});

const GRID_DATA_SOURCE = new InjectionToken<unknown>('GRID_DATA_SOURCE');

const GRID_COLUMNS = new InjectionToken<unknown[] | null>('GRID_COLUMNS');

type CustomizeColumns = (columns: { dataField?: string; lookup?: unknown }[]) => void;

const GRID_CUSTOMIZE_COLUMNS = new InjectionToken<CustomizeColumns | undefined>('GRID_CUSTOMIZE_COLUMNS');

@Component({
  selector: 'app-root',
  standalone: false,
  template: '<dx-data-grid [dataSource]="dataSource" [columns]="columns" [customizeColumns]="customizeColumns"></dx-data-grid>',
})
class GridAppComponent {
  dataSource = inject(GRID_DATA_SOURCE);

  columns = inject(GRID_COLUMNS);

  customizeColumns = inject(GRID_CUSTOMIZE_COLUMNS);
}

@NgModule({
  declarations: [GridAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [GridAppComponent],
  providers: serverProviders,
})
class GridSSRModule {}

const renderGrid = (
  dataSource: unknown,
  columns: unknown[] | null = ['id', 'text'],
  customizeColumns?: CustomizeColumns,
): Promise<string> => renderModule(GridSSRModule, {
  document: serverDocument,
  url: '/',
  extraProviders: [
    { provide: GRID_DATA_SOURCE, useValue: dataSource },
    { provide: GRID_COLUMNS, useValue: columns },
    { provide: GRID_CUSTOMIZE_COLUMNS, useValue: customizeColumns },
  ],
});

const addCategoryLookup = (lookupDataSource: unknown): CustomizeColumns => (columns) => {
  const category = columns.find((column) => column.dataField === 'category');
  if (category) {
    category.lookup = { dataSource: lookupDataSource, valueExpr: 'id', displayExpr: 'name' };
  }
};

const treeRows = gridRows.map((row) => ({ ...row, parentId: 0, category: 1 }));

const delayedTreeStore = () => new CustomStore({
  key: 'id',
  load: () => new Promise((resolve) => { setTimeout(() => resolve(treeRows), 50); }),
});

@Component({
  selector: 'app-root',
  standalone: false,
  template: `
    <dx-tree-list
      [dataSource]="dataSource"
      [columns]="columns"
      [customizeColumns]="customizeColumns"
      keyExpr="id"
      parentIdExpr="parentId"
    ></dx-tree-list>
  `,
})
class TreeListAppComponent {
  dataSource = inject(GRID_DATA_SOURCE);

  columns = inject(GRID_COLUMNS);

  customizeColumns = inject(GRID_CUSTOMIZE_COLUMNS);
}

@NgModule({
  declarations: [TreeListAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [TreeListAppComponent],
  providers: serverProviders,
})
class TreeListSSRModule {}

const renderTreeList = (
  dataSource: unknown,
  columns: unknown[] | null = ['id', 'text'],
  customizeColumns?: CustomizeColumns,
): Promise<string> => renderModule(TreeListSSRModule, {
  document: serverDocument,
  url: '/',
  extraProviders: [
    { provide: GRID_DATA_SOURCE, useValue: dataSource },
    { provide: GRID_COLUMNS, useValue: columns },
    { provide: GRID_CUSTOMIZE_COLUMNS, useValue: customizeColumns },
  ],
});

const STATE_STORING = new InjectionToken<unknown>('STATE_STORING');

@Component({
  selector: 'app-root',
  standalone: false,
  template: `
    <dx-data-grid [dataSource]="gridRows" [columns]="['id', 'text']" [stateStoring]="stateStoring"></dx-data-grid>
    <dx-tree-list
      [dataSource]="treeRows"
      [columns]="['id', 'text']"
      keyExpr="id"
      parentIdExpr="parentId"
      [stateStoring]="stateStoring"
    ></dx-tree-list>
  `,
})
class StateStoringAppComponent {
  gridRows = gridRows;

  treeRows = treeRows;

  stateStoring = inject(STATE_STORING);
}

@NgModule({
  declarations: [StateStoringAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [StateStoringAppComponent],
  providers: serverProviders,
})
class StateStoringSSRModule {}

const renderWithStateStoring = (stateStoring: unknown): Promise<string> => renderModule(StateStoringSSRModule, {
  document: serverDocument,
  url: '/',
  extraProviders: [{ provide: STATE_STORING, useValue: stateStoring }],
});

const isRenderedWithin = (render: Promise<string>, timeout: number): Promise<boolean> => Promise.race([
  render.then(() => true),
  new Promise<boolean>((resolve) => { setTimeout(() => resolve(false), timeout); }),
]);

const CHART_DATA_SOURCE = new InjectionToken<unknown>('CHART_DATA_SOURCE');

@Component({
  selector: 'app-root',
  standalone: false,
  template: '<dx-chart [dataSource]="dataSource" [series]="{ argumentField: \'text\', valueField: \'id\' }"></dx-chart>',
})
class ChartAppComponent {
  dataSource = inject(CHART_DATA_SOURCE);
}

@NgModule({
  declarations: [ChartAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [ChartAppComponent],
  providers: serverProviders,
})
class ChartSSRModule {}

const renderChart = (dataSource: unknown): Promise<string> => renderModule(ChartSSRModule, {
  document: serverDocument,
  url: '/',
  extraProviders: [{ provide: CHART_DATA_SOURCE, useValue: dataSource }],
});

const delayedKeyStore = () => new CustomStore({
  key: 'id',
  load: () => new Promise((resolve) => { setTimeout(() => resolve([{ id: 1, name: 'Books' }]), 50); }),
  byKey: (key) => new Promise((resolve) => { setTimeout(() => resolve({ id: key, name: 'Books' }), 50); }),
});

@Component({
  selector: 'app-root',
  standalone: false,
  template: `
    <dx-select-box class="by-value" [dataSource]="valueStore" valueExpr="id" displayExpr="name" [value]="1"></dx-select-box>
    <dx-select-box class="by-model" [dataSource]="modelStore" valueExpr="id" displayExpr="name" [(ngModel)]="selectedId"></dx-select-box>
    <dx-tag-box class="tags" [dataSource]="tagStore" valueExpr="id" displayExpr="name" [value]="[1]"></dx-tag-box>
  `,
})
class EditorsAppComponent {
  valueStore = delayedKeyStore();

  modelStore = delayedKeyStore();

  tagStore = delayedKeyStore();

  selectedId = 1;
}

@NgModule({
  declarations: [EditorsAppComponent],
  imports: [ServerModule, FormsModule, DevExtremeModule],
  bootstrap: [EditorsAppComponent],
  providers: serverProviders,
})
class EditorsSSRModule {}

const renderEditors = async (): Promise<Document> => {
  const html = await renderModule(EditorsSSRModule, { document: serverDocument, url: '/' });

  return new DOMParser().parseFromString(html, 'text/html');
};

const inputText = (doc: Document, selector: string): string | null => doc
  .querySelector(`${selector} input.dx-texteditor-input`)
  ?.getAttribute('value') ?? null;

const SCHEDULER_RESOURCES = new InjectionToken<unknown[]>('SCHEDULER_RESOURCES');

@Component({
  selector: 'app-root',
  standalone: false,
  template: `
    <dx-scheduler
      [dataSource]="appointments"
      [groups]="['categoryId']"
      [resources]="resources"
      [currentDate]="currentDate"
      currentView="week"
    ></dx-scheduler>
  `,
})
class SchedulerAppComponent {
  appointments = [{
    id: 1,
    text: 'meeting',
    categoryId: 1,
    startDate: new Date(2025, 0, 6, 10),
    endDate: new Date(2025, 0, 6, 11),
  }];

  resources = inject(SCHEDULER_RESOURCES);

  currentDate = new Date(2025, 0, 6);
}

@NgModule({
  declarations: [SchedulerAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [SchedulerAppComponent],
  providers: serverProviders,
})
class SchedulerSSRModule {}

const renderScheduler = (resourceStore: unknown): Promise<string> => renderModule(SchedulerSSRModule, {
  document: serverDocument,
  url: '/',
  extraProviders: [{
    provide: SCHEDULER_RESOURCES,
    useValue: [{
      fieldExpr: 'categoryId', dataSource: resourceStore, valueExpr: 'id', displayExpr: 'name',
    }],
  }],
});

type OnLoad = (app: LoadingAppComponent, dataSource: WritableSignal<unknown>) => void;

const ON_LOAD = new InjectionToken<OnLoad>('ON_LOAD');

@Component({
  selector: 'app-root',
  standalone: false,
  template: `
    @if (visible()) {
      <dx-data-grid [dataSource]="dataSource()" [columns]="['id', 'text']"></dx-data-grid>
      <dx-list [dataSource]="listDataSource()" displayExpr="text"></dx-list>
    }
  `,
})
class LoadingAppComponent {
  private readonly onLoad = inject(ON_LOAD);

  visible = signal(true);

  dataSource = signal<unknown>(loadingStore(() => this.onLoad(this, this.dataSource)));

  listDataSource = signal<unknown>(loadingStore(() => this.onLoad(this, this.listDataSource)));
}

@NgModule({
  declarations: [LoadingAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [LoadingAppComponent],
  providers: serverProviders,
})
class LoadingSSRModule {}

const renderWhileLoading = (onLoad: OnLoad): Promise<string> => renderModule(LoadingSSRModule, {
  document: serverDocument,
  url: '/',
  extraProviders: [{ provide: ON_LOAD, useValue: onLoad }],
});

@Component({
  selector: 'app-root',
  standalone: false,
  template: `
    <dx-list [dataSource]="dataSource" displayExpr="text" (onInitialized)="neverReady($event)"></dx-list>
    <span class="responses">{{ responses() }}</span>
  `,
})
class LateResponseAppComponent {
  dataSource = rejectedStore();

  responses = signal(0);

  constructor() {
    inject(PendingTasks).run(() => new Promise<void>((resolve) => {
      setTimeout(() => {
        this.responses.set(1);
        resolve();
      }, 150);
    }));
  }

  neverReady({ component }: { component: { isReady: () => boolean } }): void {
    component.isReady = () => false;
  }
}

@NgModule({
  declarations: [LateResponseAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [LateResponseAppComponent],
  providers: serverProviders,
})
class LateResponseSSRModule {}

const reloadingStore = () => {
  let loads = 0;
  return new CustomStore({
    key: 'id',
    load: () => {
      loads += 1;
      const text = loads === 1 ? 'first' : 'reloaded';
      return new Promise((resolve) => { setTimeout(() => resolve([{ id: 1, text }]), 50); });
    },
  });
};

interface ListInitializedEvent {
  component: { option: (name: string, value: unknown) => void; getDataSource: () => { reload: () => void } };
}

@Component({
  selector: 'app-root',
  standalone: false,
  template: '<dx-list [dataSource]="dataSource" displayExpr="text" (onInitialized)="swapLater($event)"></dx-list>',
})
class SwapOutsideChangeDetectionAppComponent {
  dataSource = loadingStore(() => {});

  swapLater({ component }: ListInitializedEvent): void {
    setTimeout(() => component.option('dataSource', delayedStore()), 20);
  }
}

@NgModule({
  declarations: [SwapOutsideChangeDetectionAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [SwapOutsideChangeDetectionAppComponent],
  providers: serverProviders,
})
class SwapOutsideChangeDetectionSSRModule {}

@Component({
  selector: 'app-root',
  standalone: false,
  template: '<dx-list [dataSource]="dataSource" displayExpr="text"></dx-list>',
})
class SwapInViewCheckedAppComponent implements AfterViewChecked {
  @ViewChild(DxListComponent) list?: DxListComponent;

  dataSource: unknown[] = [];

  private swapped = false;

  ngAfterViewChecked(): void {
    if (this.list?.instance && !this.swapped) {
      this.swapped = true;
      this.list.instance.option('dataSource', delayedStore());
    }
  }
}

@NgModule({
  declarations: [SwapInViewCheckedAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [SwapInViewCheckedAppComponent],
  providers: serverProviders,
})
class SwapInViewCheckedSSRModule {}

@Component({
  selector: 'app-root',
  standalone: false,
  template: '<dx-list [dataSource]="dataSource" displayExpr="text" [indicateLoading]="false" (onInitialized)="reloadLater($event)"></dx-list>',
})
class ReloadAfterReleaseAppComponent {
  dataSource = reloadingStore();

  constructor() {
    inject(PendingTasks).run(() => new Promise<void>((resolve) => { setTimeout(resolve, 100); }));
  }

  reloadLater({ component }: ListInitializedEvent): void {
    setTimeout(() => component.getDataSource().reload(), 80);
  }
}

@NgModule({
  declarations: [ReloadAfterReleaseAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [ReloadAfterReleaseAppComponent],
  providers: serverProviders,
})
class ReloadAfterReleaseSSRModule {}

const syncRejectedStore = () => new CustomStore({
  key: 'id',
  load: () => Deferred().reject(new Error('load failed')).promise(),
});

@Component({
  selector: 'app-root',
  standalone: false,
  template: `
    <dx-data-grid [dataSource]="gridDataSource" [columns]="['id', 'text']" (onInitialized)="loadImmediately($event)"></dx-data-grid>
    <dx-list [dataSource]="listDataSource" displayExpr="text" (onInitialized)="neverReady($event)"></dx-list>
  `,
})
class SyncRejectedAppComponent {
  gridDataSource = syncRejectedStore();

  listDataSource = syncRejectedStore();

  loadImmediately({ component }: { component: { option: (name: string, value: unknown) => void } }): void {
    component.option('loadingTimeout', null);
  }

  neverReady({ component }: { component: { isReady: () => boolean } }): void {
    component.isReady = () => false;
  }
}

@NgModule({
  declarations: [SyncRejectedAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [SyncRejectedAppComponent],
  providers: serverProviders,
})
class SyncRejectedSSRModule {}

const lookupColumnsWith = (lookupDataSource: unknown): unknown[] => [
  'id',
  'text',
  { dataField: 'category', lookup: { dataSource: lookupDataSource, valueExpr: 'id', displayExpr: 'name' } },
];

const responseRows = [{ id: 7, text: 'alpha', category: 1 }, { id: 8, text: 'beta', category: 1 }];

const LATE_ROWS_INITIAL = new InjectionToken<unknown[] | null>('LATE_ROWS_INITIAL');

const LATE_ROWS_RESPONSE = new InjectionToken<unknown>('LATE_ROWS_RESPONSE');

const LATE_ROWS_COLUMNS = new InjectionToken<unknown[]>('LATE_ROWS_COLUMNS');

@Component({
  selector: 'app-root',
  standalone: false,
  template: '<dx-data-grid [dataSource]="rows()" [columns]="columns"></dx-data-grid>',
})
class LateRowsAppComponent {
  rows = signal<unknown>(inject(LATE_ROWS_INITIAL));

  columns = inject(LATE_ROWS_COLUMNS, { optional: true }) ?? lookupColumnsWith(delayedLookupStore());

  constructor() {
    const response = inject(LATE_ROWS_RESPONSE);
    inject(PendingTasks).run(() => new Promise<void>((resolve) => {
      setTimeout(() => {
        this.rows.set(response);
        resolve();
      }, 100);
    }));
  }
}

@NgModule({
  declarations: [LateRowsAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [LateRowsAppComponent],
  providers: serverProviders,
})
class LateRowsSSRModule {}

@Component({
  selector: 'app-root',
  standalone: false,
  template: '<dx-data-grid [dataSource]="dataSource()" [columns]="columns"></dx-data-grid>',
})
class LateRejectedAppComponent {
  dataSource = signal<unknown>([]);

  columns = lookupColumnsWith(delayedLookupStore());

  constructor() {
    inject(PendingTasks).run(() => new Promise<void>((resolve) => {
      setTimeout(() => {
        this.dataSource.set(rejectedStore());
        resolve();
      }, 100);
    }));
  }
}

@NgModule({
  declarations: [LateRejectedAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [LateRejectedAppComponent],
  providers: serverProviders,
})
class LateRejectedSSRModule {}

type LateColumnsChange = (app: LateColumnsAppComponent) => void;

const LATE_COLUMNS_CHANGE = new InjectionToken<LateColumnsChange>('LATE_COLUMNS_CHANGE');

const LATE_COLUMNS_ROWS = new InjectionToken<unknown[] | null>('LATE_COLUMNS_ROWS');

@Component({
  selector: 'app-root',
  standalone: false,
  template: '<dx-data-grid [dataSource]="rows" [columns]="columns()" [customizeColumns]="customizeColumns()"></dx-data-grid>',
})
class LateColumnsAppComponent {
  rows = inject(LATE_COLUMNS_ROWS);

  columns = signal<unknown[]>(['id', 'text', 'category']);

  customizeColumns = signal<CustomizeColumns | undefined>(undefined);

  constructor() {
    const change = inject(LATE_COLUMNS_CHANGE);
    inject(PendingTasks).run(() => new Promise<void>((resolve) => {
      setTimeout(() => {
        change(this);
        resolve();
      }, 100);
    }));
  }
}

@NgModule({
  declarations: [LateColumnsAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [LateColumnsAppComponent],
  providers: serverProviders,
})
class LateColumnsSSRModule {}

const renderLateColumns = (
  change: LateColumnsChange,
  rows: unknown[] | null = gridRows.map((row) => ({ ...row, category: 1 })),
): Promise<string> => renderModule(LateColumnsSSRModule, {
  document: serverDocument,
  url: '/',
  extraProviders: [
    { provide: LATE_COLUMNS_CHANGE, useValue: change },
    { provide: LATE_COLUMNS_ROWS, useValue: rows },
  ],
});

const LATE_LOOKUP_DATA_SOURCE = new InjectionToken<unknown>('LATE_LOOKUP_DATA_SOURCE');

@Component({
  selector: 'app-root',
  standalone: false,
  template: `
    <dx-data-grid [dataSource]="rows">
      <dxi-data-grid-column dataField="id"></dxi-data-grid-column>
      <dxi-data-grid-column dataField="text"></dxi-data-grid-column>
      <dxi-data-grid-column dataField="category">
        <dxo-data-grid-column-lookup [dataSource]="categories()" valueExpr="id" displayExpr="name"></dxo-data-grid-column-lookup>
      </dxi-data-grid-column>
    </dx-data-grid>
  `,
})
class LateNestedLookupAppComponent {
  rows = gridRows.map((row) => ({ ...row, category: 1 }));

  categories = signal<unknown>([{ id: 1, name: 'Initial' }]);

  constructor() {
    const lookupDataSource = inject(LATE_LOOKUP_DATA_SOURCE);
    inject(PendingTasks).run(() => new Promise<void>((resolve) => {
      setTimeout(() => {
        this.categories.set(lookupDataSource);
        resolve();
      }, 100);
    }));
  }
}

@NgModule({
  declarations: [LateNestedLookupAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [LateNestedLookupAppComponent],
  providers: serverProviders,
})
class LateNestedLookupSSRModule {}

const renderLateNestedLookup = (lookupDataSource: unknown): Promise<string> => renderModule(LateNestedLookupSSRModule, {
  document: serverDocument,
  url: '/',
  extraProviders: [{ provide: LATE_LOOKUP_DATA_SOURCE, useValue: lookupDataSource }],
});

interface GridInternals {
  isReady: () => boolean;
  getController: (name: string) => any;
  getDataSource: () => unknown;
}

interface GridInternalsSnapshot {
  hasDataSource: boolean;
  columnsApplied: unknown;
  columnsApplying: unknown;
  stateLoading: unknown;
  ready: unknown;
}

const STORE_RESPONSE_DELAY = 50;

const PROBE_DELAY = 25;

class GridProbe {
  grid?: GridInternals;

  readonly snapshots: Record<string, GridInternalsSnapshot> = {};

  takeWhileLoading(name: string): void {
    setTimeout(() => this.take(name), PROBE_DELAY);
  }

  take(name: string): void {
    if (!this.grid) {
      return;
    }

    const columns = this.grid.getController('columns');
    const data = this.grid.getController('data');

    this.snapshots[name] = {
      hasDataSource: !!this.grid.getDataSource(),
      columnsApplied: columns?.isDataSourceAdapterApplied?.(),
      columnsApplying: data?.isDataSourceAdapterApplying,
      stateLoading: data?.isStateLoading?.(),
      ready: this.grid.isReady?.(),
    };
  }
}

interface GridProbeOptions {
  dataSource: unknown;
  columns: unknown[] | null;
  customizeColumns?: CustomizeColumns;
  stateStoring?: unknown;
}

const GRID_PROBE = new InjectionToken<GridProbe>('GRID_PROBE');

const GRID_PROBE_OPTIONS = new InjectionToken<GridProbeOptions>('GRID_PROBE_OPTIONS');

@Component({
  selector: 'app-root',
  standalone: false,
  template: `
    <dx-data-grid
      [dataSource]="options.dataSource"
      [columns]="options.columns"
      [customizeColumns]="options.customizeColumns"
      [stateStoring]="options.stateStoring"
      (onInitialized)="probe.grid = $event.component"
    ></dx-data-grid>
  `,
})
class GridProbeAppComponent {
  probe = inject(GRID_PROBE);

  options = inject(GRID_PROBE_OPTIONS);

  constructor() {
    inject(ApplicationRef).whenStable().then(() => this.probe.take('stable'));
  }
}

@NgModule({
  declarations: [GridProbeAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [GridProbeAppComponent],
  providers: serverProviders,
})
class GridProbeSSRModule {}

const renderGridProbe = (probe: GridProbe, options: GridProbeOptions): Promise<string> => renderModule(
  GridProbeSSRModule,
  {
    document: serverDocument,
    url: '/',
    extraProviders: [
      { provide: GRID_PROBE, useValue: probe },
      { provide: GRID_PROBE_OPTIONS, useValue: options },
    ],
  },
);

const probedStore = (probe: GridProbe, name: string, rows: unknown[]) => new CustomStore({
  key: 'id',
  load: () => {
    probe.takeWhileLoading(name);
    return new Promise((resolve) => { setTimeout(() => resolve(rows), STORE_RESPONSE_DELAY); });
  },
});

@Component({
  selector: 'app-root',
  standalone: false,
  template: `
    <dx-data-grid
      [dataSource]="rows"
      [columns]="['id', 'text']"
      (onInitialized)="hideColumnsController($event)"
    ></dx-data-grid>
  `,
})
class HiddenColumnsControllerAppComponent {
  rows = gridRows;

  hideColumnsController({ component }: { component: GridInternals }): void {
    const getController = component.getController.bind(component);
    component.getController = (name) => {
      const controller = getController(name);
      return name === 'columns'
        ? new Proxy(controller, {
          get: (target, key, receiver) => (key === 'isDataSourceAdapterApplied'
            ? undefined
            : Reflect.get(target, key, receiver)),
        })
        : controller;
    };
  }
}

@NgModule({
  declarations: [HiddenColumnsControllerAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [HiddenColumnsControllerAppComponent],
  providers: serverProviders,
})
class HiddenColumnsControllerSSRModule {}

const SERVER_RENDERING_TIMEOUT = new InjectionToken<number>('SERVER_RENDERING_TIMEOUT');

interface LimitedGridOptions {
  dataSource: unknown;
  columns?: unknown[] | null;
  customizeColumns?: CustomizeColumns;
  stateStoring?: unknown;
}

const LIMITED_GRID_OPTIONS = new InjectionToken<LimitedGridOptions>('LIMITED_GRID_OPTIONS');

@Component({
  selector: 'app-root',
  standalone: false,
  template: `
    <dx-data-grid
      [dataSource]="options.dataSource"
      [columns]="options.columns ?? null"
      [customizeColumns]="options.customizeColumns"
      [stateStoring]="options.stateStoring"
    ></dx-data-grid>
  `,
})
class LimitedGridAppComponent {
  options = inject(LIMITED_GRID_OPTIONS);
}

@NgModule({
  declarations: [LimitedGridAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [LimitedGridAppComponent],
  providers: [
    ...serverProviders,
    { provide: DX_SERVER_RENDERING_TIMEOUT, useFactory: () => inject(SERVER_RENDERING_TIMEOUT) },
  ],
})
class LimitedGridSSRModule {}

const renderLimitedGrid = (options: LimitedGridOptions, timeout: number): Promise<string> => renderModule(
  LimitedGridSSRModule,
  {
    document: serverDocument,
    url: '/',
    extraProviders: [
      { provide: LIMITED_GRID_OPTIONS, useValue: options },
      { provide: SERVER_RENDERING_TIMEOUT, useValue: timeout },
    ],
  },
);

const silentStore = () => new CustomStore({
  key: 'id',
  load: () => new Promise(() => {}),
});

class TestHelpers {
  static normalizeClassNames(element: HTMLElement): void {
    const classNames = Array.from(element.classList).sort();
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-expect-error
    element.classList.remove(...element.classList);
    element.classList.add(...classNames);
  }

  static hasConsoleMessage(spy: MockInstance, messages: string[]): boolean {
    return spy.mock.calls.some((args) => messages.some((msg) => args[0].toLowerCase().includes(msg.toLowerCase())));
  }
}

describe('DataGrid server rendering', () => {
  beforeEach(() => {
    destroyPlatform();
  });

  it('should render headers and rows for a local array', async () => {
    const html = await renderGrid(gridRows);

    expect(html).toContain('dx-header-row');
    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
  });

  it('should render headers and rows for an async CustomStore', async () => {
    const html = await renderGrid(delayedStore());

    expect(html).toContain('dx-header-row');
    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
  });

  it('should render rows of a preloaded data source after an async column lookup is loaded', async () => {
    const dataSource = new DataSource({ store: gridRows.map((row) => ({ ...row, category: 1 })), paginate: false });
    await dataSource.load();

    const html = await renderGrid(dataSource, [
      'id',
      'text',
      { dataField: 'category', lookup: { dataSource: delayedLookupStore(), valueExpr: 'id', displayExpr: 'name' } },
    ]);

    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
    expect(countText(html, 'Books')).toBe(2);
  });

  it('should finish rendering of a preloaded data source when an async column lookup is rejected', async () => {
    const dataSource = new DataSource({ store: gridRows.map((row) => ({ ...row, category: 1 })), paginate: false });
    await dataSource.load();

    const html = await renderGrid(dataSource, [
      'id',
      'text',
      { dataField: 'category', lookup: { dataSource: rejectedLookupStore(), valueExpr: 'id', displayExpr: 'name' } },
    ]);

    expect(html).toContain('dx-datagrid');
  });

  it('should render rows after an async column lookup is loaded', async () => {
    const html = await renderGrid(gridRows.map((row) => ({ ...row, category: 1 })), [
      'id',
      'text',
      { dataField: 'category', lookup: { dataSource: delayedLookupStore(), valueExpr: 'id', displayExpr: 'name' } },
    ]);

    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
    expect(countText(html, 'Books')).toBe(2);
  });

  it('should finish rendering when an async column lookup is rejected', async () => {
    const html = await renderGrid(gridRows.map((row) => ({ ...row, category: 1 })), [
      'id',
      'text',
      { dataField: 'category', lookup: { dataSource: rejectedLookupStore(), valueExpr: 'id', displayExpr: 'name' } },
    ]);

    expect(html).toContain('dx-datagrid');
  });

  it('should render rows after an async lookup added in customizeColumns is loaded', async () => {
    const html = await renderGrid(
      gridRows.map((row) => ({ ...row, category: 1 })),
      null,
      addCategoryLookup(delayedLookupStore()),
    );

    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
    expect(countText(html, 'Books')).toBe(2);
  });

  it('should finish rendering when an async lookup added in customizeColumns is rejected', async () => {
    const html = await renderGrid(
      gridRows.map((row) => ({ ...row, category: 1 })),
      null,
      addCategoryLookup(rejectedLookupStore()),
    );

    expect(html).toContain('dx-datagrid');
  });

  it('should finish rendering when the load is rejected', async () => {
    const html = await renderGrid(rejectedStore());

    expect(html).toContain('dx-error-row');
    expect(html).toContain('load failed');
  });

  it('should render rows of a data source that replaces a loading one', async () => {
    const html = await renderWhileLoading((_, dataSource) => dataSource.set(delayedStore()));

    expect(countText(html, 'first')).toBe(2);
    expect(countText(html, 'second')).toBe(2);
  });

  it('should finish rendering when a loading data source is cleared', async () => {
    const html = await renderWhileLoading((_, dataSource) => dataSource.set(null));

    expect(html).toContain('dx-datagrid');
    expect(html).toContain('dx-list');
  });

  it('should finish rendering when a loading widget is destroyed', async () => {
    const html = await renderWhileLoading((app) => app.visible.set(false));

    expect(html).not.toContain('dx-datagrid');
    expect(html).not.toContain('dx-list');
  });

  itZoneless('should keep rendering pending while the store does not answer', async () => {
    let answer: (rows: typeof gridRows) => void = () => {};
    const render = renderGrid(new CustomStore({
      key: 'id',
      load: () => new Promise((resolve) => { answer = resolve; }),
    }));

    expect(await isRenderedWithin(render, 300)).toBe(false);

    answer(gridRows);
    const html = await render;

    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
  });
});

describe('State storing server rendering', () => {
  beforeEach(() => {
    destroyPlatform();
  });

  it('should render rows of DataGrid and TreeList after state is restored from local storage', async () => {
    const html = await renderWithStateStoring({ enabled: true, storageKey: 'ssr-state' });

    expect(countText(html, 'first')).toBe(2);
    expect(countText(html, 'second')).toBe(2);
  });

  it('should render rows of DataGrid and TreeList after state is loaded asynchronously', async () => {
    const html = await renderWithStateStoring({
      enabled: true,
      type: 'custom',
      customLoad: () => new Promise((resolve) => { setTimeout(() => resolve({}), 50); }),
      customSave: () => {},
    });

    expect(countText(html, 'first')).toBe(2);
    expect(countText(html, 'second')).toBe(2);
  });
});

describe('TreeList server rendering', () => {
  beforeEach(() => {
    destroyPlatform();
  });

  it('should render rows for an async CustomStore', async () => {
    const html = await renderTreeList(delayedTreeStore());

    expect(html).toContain('dx-treelist');
    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
  });

  it('should render rows after an async lookup added in customizeColumns is loaded', async () => {
    const html = await renderTreeList(delayedTreeStore(), null, addCategoryLookup(delayedLookupStore()));

    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
    expect(countText(html, 'Books')).toBe(2);
  });

  it('should finish rendering when an async lookup added in customizeColumns is rejected', async () => {
    const html = await renderTreeList(delayedTreeStore(), null, addCategoryLookup(rejectedLookupStore()));

    expect(html).toContain('dx-treelist');
  });
});

describe('Chart server rendering', () => {
  beforeEach(() => {
    destroyPlatform();
  });

  it('should finish rendering when the load is rejected', async () => {
    const html = await renderChart(rejectedStore());

    expect(html).toContain('dx-chart');
  });
});

describe('Editors server rendering', () => {
  beforeEach(() => {
    destroyPlatform();
  });

  it('should render the text of a SelectBox value loaded by key', async () => {
    const doc = await renderEditors();

    expect(inputText(doc, '.by-value')).toBe('Books');
  });

  it('should render the text of a SelectBox ngModel value loaded by key', async () => {
    const doc = await renderEditors();

    expect(inputText(doc, '.by-model')).toBe('Books');
  });

  it('should render a TagBox tag of a value loaded from the store', async () => {
    const doc = await renderEditors();

    expect(doc.querySelector('.tags .dx-tag')?.textContent).toContain('Books');
  });
});

describe('Scheduler server rendering', () => {
  beforeEach(() => {
    destroyPlatform();
  });

  itZoneless('should render groups after resources are loaded asynchronously', async () => {
    const html = await renderScheduler(delayedLookupStore());

    expect(html).toContain('dx-scheduler-date-table-cell');
    expect(countText(html, 'Books')).toBeGreaterThan(0);
  });

  it('should finish rendering when the resources load is rejected', async () => {
    const render = renderScheduler(rejectedLookupStore());

    expect(await isRenderedWithin(render, 2000)).toBe(true);
    expect(await render).toContain('dx-scheduler');
  });
});

describe('Server rendering after a failed load', () => {
  beforeEach(() => {
    destroyPlatform();
  });

  it('should not hold rendering again when a later view check finds the failed source idle', async () => {
    const html = await renderModule(LateResponseSSRModule, { document: serverDocument, url: '/' });

    expect(html).toContain('dx-list');
    expect(html).toContain('<span class="responses">1</span>');
  });

  it('should hold rendering for a data source set through the widget option in a parent view check', async () => {
    const html = await renderModule(SwapInViewCheckedSSRModule, { document: serverDocument, url: '/' });

    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
  });

  it('should hold rendering for a data source that replaces a loading one through the widget option', async () => {
    const html = await renderModule(SwapOutsideChangeDetectionSSRModule, { document: serverDocument, url: '/' });

    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
  });

  it('should hold rendering for a load that starts after the previous one is finished', async () => {
    const html = await renderModule(ReloadAfterReleaseSSRModule, { document: serverDocument, url: '/' });

    expect(countText(html, 'reloaded')).toBe(1);
    expect(countText(html, 'first')).toBe(0);
  });

  it('should finish rendering when a store rejects the load synchronously', async () => {
    const warnSpy = vi.spyOn(console, 'warn');

    const html = await renderModule(SyncRejectedSSRModule, { document: serverDocument, url: '/' });

    expect(html).toContain('dx-error-row');
    expect(html).toContain('dx-list');
    expect(warnSpy.mock.calls.filter(([message]) => String(message).startsWith('W3002'))).toHaveLength(0);
  });
});

describe('DataGrid columns replacement server rendering', () => {
  beforeEach(() => {
    destroyPlatform();
  });

  it('should render lookup values of columns replaced after the data is loaded', async () => {
    const html = await renderLateColumns((app) => app.columns.set(lookupColumnsWith(delayedLookupStore())));

    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
    expect(countText(html, 'Books')).toBe(2);
  });

  it('should render lookup values of a lookup added by customizeColumns after the data is loaded', async () => {
    const html = await renderLateColumns((app) => app.customizeColumns.set(addCategoryLookup(delayedLookupStore())));

    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
    expect(countText(html, 'Books')).toBe(2);
  });

  it('should finish rendering when a lookup of replaced columns is rejected', async () => {
    const render = renderLateColumns((app) => app.columns.set(lookupColumnsWith(rejectedLookupStore())));

    expect(await isRenderedWithin(render, 2000)).toBe(true);

    const html = await render;

    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
  });

  it('should finish rendering when columns of a grid without a data source are replaced', async () => {
    const render = renderLateColumns((app) => app.columns.set(lookupColumnsWith(delayedLookupStore())), null);

    expect(await isRenderedWithin(render, 2000)).toBe(true);
    expect(await render).toContain('dx-datagrid');
  });

  it('should render lookup values of a nested lookup data source replaced after the data is loaded', async () => {
    const html = await renderLateNestedLookup(delayedLookupStore());

    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
    expect(countText(html, 'Initial')).toBe(0);
    expect(countText(html, 'Books')).toBe(2);
  });

  it('should finish rendering when a replaced nested lookup data source is rejected', async () => {
    const render = renderLateNestedLookup(rejectedLookupStore());

    expect(await isRenderedWithin(render, 2000)).toBe(true);

    const html = await render;

    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
  });
});

describe('DataGrid data source replacement server rendering', () => {
  beforeEach(() => {
    destroyPlatform();
  });

  [
    { name: 'an empty array', initial: [] },
    { name: 'null', initial: null },
  ].forEach(({ name, initial }) => {
    it(`should render rows that replace ${name} when a column has an async lookup`, async () => {
      const html = await renderModule(LateRowsSSRModule, {
        document: serverDocument,
        url: '/',
        extraProviders: [
          { provide: LATE_ROWS_INITIAL, useValue: initial },
          { provide: LATE_ROWS_RESPONSE, useValue: responseRows },
        ],
      });

      expect(countText(html, 'alpha')).toBe(1);
      expect(countText(html, 'beta')).toBe(1);
      expect(countText(html, 'Books')).toBe(2);
    });
  });

  [
    { name: 'undefined to null', initial: undefined, response: null },
    { name: 'null to undefined', initial: null, response: undefined },
  ].forEach(({ name, initial, response }) => {
    it(`should finish rendering without a timeout when the data source changes from ${name}`, async () => {
      const warnSpy = vi.spyOn(console, 'warn');

      const render = renderModule(LateRowsSSRModule, {
        document: serverDocument,
        url: '/',
        extraProviders: [
          { provide: LATE_ROWS_INITIAL, useValue: initial },
          { provide: LATE_ROWS_RESPONSE, useValue: response },
          { provide: LATE_ROWS_COLUMNS, useValue: ['id', 'text'] },
        ],
      });

      expect(await isRenderedWithin(render, 2000)).toBe(true);
      expect(await render).toContain('dx-datagrid');
      expect(warnSpy.mock.calls.filter(([message]) => String(message).startsWith('W3002'))).toHaveLength(0);
    });
  });

  it('should render rows of a preloaded data source that replaces rendered rows when a column has an async lookup', async () => {
    const preloaded = new DataSource({ store: responseRows, paginate: false });
    await preloaded.load();

    const html = await renderModule(LateRowsSSRModule, {
      document: serverDocument,
      url: '/',
      extraProviders: [
        { provide: LATE_ROWS_INITIAL, useValue: [{ id: 1, text: 'old', category: 1 }] },
        { provide: LATE_ROWS_RESPONSE, useValue: preloaded },
      ],
    });

    expect(countText(html, 'old')).toBe(0);
    expect(countText(html, 'alpha')).toBe(1);
    expect(countText(html, 'beta')).toBe(1);
    expect(countText(html, 'Books')).toBe(2);
  });

  it('should finish rendering when a data source that replaces an array is rejected', async () => {
    const render = renderModule(LateRejectedSSRModule, { document: serverDocument, url: '/' });

    expect(await isRenderedWithin(render, 2000)).toBe(true);

    const html = await render;

    expect(html).toContain('dx-error-row');
    expect(html).toContain('load failed');
  });
});

describe('Server rendering timeout', () => {
  let warnSpy: MockInstance;

  const timeoutWarnings = (): string[] => warnSpy.mock.calls
    .map(([message]) => String(message))
    .filter((message) => message.startsWith('W3002'));

  beforeEach(() => {
    destroyPlatform();
    warnSpy = vi.spyOn(console, 'warn');
  });

  itZoneless('should finish rendering when the store does not answer within the timeout', async () => {
    const render = renderLimitedGrid({ dataSource: silentStore(), columns: ['id', 'text'] }, 300);

    expect(await isRenderedWithin(render, 100)).toBe(false);
    expect(await isRenderedWithin(render, 2000)).toBe(true);

    const html = await render;

    expect(html).toContain('dx-datagrid');
    expect(countText(html, 'first')).toBe(0);
  });

  itZoneless('should warn once when the timeout expires', async () => {
    await renderLimitedGrid({ dataSource: silentStore(), columns: ['id', 'text'] }, 300);

    const warnings = timeoutWarnings();

    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain('dxDataGrid');
    expect(warnings[0]).toContain('300 ms');
    expect(warnings[0]).toContain('DX_SERVER_RENDERING_TIMEOUT');
  });

  itZoneless('should finish rendering when state restoring does not finish within the timeout', async () => {
    const render = renderLimitedGrid({
      dataSource: gridRows,
      columns: ['id', 'text'],
      stateStoring: {
        enabled: true,
        type: 'custom',
        customLoad: () => new Promise(() => {}),
        customSave: () => {},
      },
    }, 300);

    expect(await isRenderedWithin(render, 100)).toBe(false);
    expect(await isRenderedWithin(render, 2000)).toBe(true);
    expect(await render).toContain('dx-datagrid');
  });

  itZoneless('should finish rendering when columns are not applied within the timeout', async () => {
    const render = renderLimitedGrid({
      dataSource: gridRows.map((row) => ({ ...row, category: 1 })),
      columns: null,
      customizeColumns: addCategoryLookup(silentStore()),
    }, 300);

    expect(await isRenderedWithin(render, 100)).toBe(false);
    expect(await isRenderedWithin(render, 2000)).toBe(true);
    expect(await render).toContain('dx-datagrid');
  });

  itZoneless('should render rows when the store answers within the timeout', async () => {
    const html = await renderLimitedGrid({ dataSource: delayedStore(), columns: ['id', 'text'] }, 1000);

    expect(countText(html, 'first')).toBe(1);
    expect(countText(html, 'second')).toBe(1);
    expect(timeoutWarnings()).toHaveLength(0);
  });

  itZoneless('should not hold rendering when the timeout is zero', async () => {
    const render = renderLimitedGrid({ dataSource: silentStore(), columns: ['id', 'text'] }, 0);

    expect(await isRenderedWithin(render, 150)).toBe(true);
  });

  itWithZone('should not hold rendering in zone mode', async () => {
    const render = renderLimitedGrid({ dataSource: silentStore(), columns: ['id', 'text'] }, 10000);

    expect(await isRenderedWithin(render, 1000)).toBe(true);
  });
});

describe('DataGrid internals used to hold server rendering', () => {
  beforeEach(() => {
    destroyPlatform();
  });

  const renderedGridState: GridInternalsSnapshot = {
    hasDataSource: true,
    columnsApplied: true,
    columnsApplying: false,
    stateLoading: false,
    ready: true,
  };

  const rowsWithCategory = gridRows.map((row) => ({ ...row, category: 1 }));

  const lookupColumns = (probe: GridProbe): unknown[] => [
    'id',
    'text',
    {
      dataField: 'category',
      lookup: {
        dataSource: probedStore(probe, 'lookupLoading', [{ id: 1, name: 'Books' }]),
        valueExpr: 'id',
        displayExpr: 'name',
      },
    },
  ];

  it('should report the grid as not ready while the store is loading', async () => {
    const probe = new GridProbe();

    const html = await renderGridProbe(probe, {
      dataSource: probedStore(probe, 'dataLoading', gridRows),
      columns: ['id', 'text'],
    });

    expect(countText(html, 'first')).toBe(1);
    expect(probe.snapshots.dataLoading).toMatchObject({ hasDataSource: true, ready: false });
    expect(probe.snapshots.dataLoading?.columnsApplied).not.toBe(true);
    expect(probe.snapshots.stable).toEqual(renderedGridState);
  });

  it('should report columns as not applied while a lookup of a local array is loading', async () => {
    const probe = new GridProbe();

    const html = await renderGridProbe(probe, {
      dataSource: rowsWithCategory,
      columns: lookupColumns(probe),
    });

    expect(countText(html, 'Books')).toBe(2);
    expect(probe.snapshots.lookupLoading).toMatchObject({ hasDataSource: true, ready: false });
    expect(probe.snapshots.lookupLoading?.columnsApplied).not.toBe(true);
    expect(probe.snapshots.stable).toEqual(renderedGridState);
  });

  it('should report columns as applying while a lookup added in customizeColumns is loading', async () => {
    const probe = new GridProbe();

    const html = await renderGridProbe(probe, {
      dataSource: rowsWithCategory,
      columns: null,
      customizeColumns: addCategoryLookup(probedStore(probe, 'lookupLoading', [{ id: 1, name: 'Books' }])),
    });

    expect(countText(html, 'Books')).toBe(2);
    expect(probe.snapshots.lookupLoading?.columnsApplying).toBe(true);
    expect(probe.snapshots.stable).toEqual(renderedGridState);
  });

  it('should report state as loading and have no data source while an async customLoad is pending', async () => {
    const probe = new GridProbe();

    const html = await renderGridProbe(probe, {
      dataSource: gridRows,
      columns: ['id', 'text'],
      stateStoring: {
        enabled: true,
        type: 'custom',
        customLoad: () => {
          probe.takeWhileLoading('stateLoading');
          return new Promise((resolve) => { setTimeout(() => resolve({}), STORE_RESPONSE_DELAY); });
        },
        customSave: () => {},
      },
    });

    expect(countText(html, 'first')).toBe(1);
    expect(probe.snapshots.stateLoading).toMatchObject({ hasDataSource: false, stateLoading: true });
    expect(probe.snapshots.stable).toEqual(renderedGridState);
  });

  it('should finish rendering when the columns controller does not expose its state', async () => {
    const render = renderModule(HiddenColumnsControllerSSRModule, { document: serverDocument, url: '/' });

    expect(await isRenderedWithin(render, 2000)).toBe(true);

    const html = await render;

    expect(countText(html, 'first')).toBe(1);
  });
});

describe('Angular Components Hydration Test', () => {
  let consoleSpies: {
    warn: MockInstance;
    error: MockInstance;
    log: MockInstance;
  };
  const ssrState: {
    containerHtml: string;
    ssrHTML: string;
  } = {
    containerHtml: '',
    ssrHTML: '',
  };

  beforeEach(() => {
    consoleSpies = {
      warn: vi.spyOn(console, 'warn'),
      error: vi.spyOn(console, 'error'),
      log: vi.spyOn(console, 'log'),
    };

    destroyPlatform();
  });

  afterEach(() => {
    expect(consoleSpies.error).not.toHaveBeenCalled();
    expect(TestHelpers.hasConsoleMessage(consoleSpies.warn, ['exception', 'hydration'])).toBeFalsy();
  });

  it('should generate correct SSR HTML', async () => {
    const html = await renderModule(AppSSRModule, {
      document: '<!DOCTYPE html><html><head></head><body><app-root></app-root></body></html>',
      url: '/',
    });

    ssrState.ssrHTML = html
      .replace(/ng-server-context="other"/g, 'ng-server-context="ssg"')
      .replace(/^.*<body/, '<body')
      .replace(/<\/body>.*$/, '</body>');

    const tempDiv = document.createElement('div');
    tempDiv.innerHTML = ssrState.ssrHTML;

    // Assert
    ssrState.containerHtml = tempDiv.querySelector(`${containerSelector}`)?.innerHTML ?? '';

    expect(ssrState.containerHtml).toBeTruthy();
    expect(ssrState.ssrHTML).toBeTruthy();
  });

  it('should correctly hydrate server-rendered HTML', async () => {
    infernoRenderer.resetInjection();

    document.body.outerHTML = ssrState.ssrHTML;

    // Act
    await platformBrowserDynamic().bootstrapModule(AppBrowserModule);

    expect(TestHelpers.hasConsoleMessage(
      consoleSpies.log,
      ['Angular hydrated 1 component(s)'],
    )).toBeTruthy();

    expect(ssrState.containerHtml).toEqual(document.querySelector(`${containerSelector}`).innerHTML);
  });
});
