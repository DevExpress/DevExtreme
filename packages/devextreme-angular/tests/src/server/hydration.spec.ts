import { BrowserModule, provideClientHydration } from '@angular/platform-browser';
import {
  Component,
  destroyPlatform,
  NgModule,
  PLATFORM_ID,
  importProvidersFrom,
  signal,
} from '@angular/core';
import { ServerModule, renderModule } from '@angular/platform-server';
import { DxServerModule } from 'devextreme-angular/server';
import infernoRenderer from 'devextreme/core/inferno_renderer';
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import { DevExtremeModule } from 'devextreme-angular';
import CustomStore from 'devextreme/data/custom_store';
import { componentNames as componentNamesAll } from './component-names';
import type { MockInstance } from 'vitest';
import { provideChangeDetection } from '../helpers/zone-mode';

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
let gridDataSource: unknown;

@Component({
  selector: 'app-root',
  standalone: false,
  template: '<dx-data-grid [dataSource]="dataSource" [columns]="[\'id\', \'text\']"></dx-data-grid>',
})
class GridAppComponent {
  dataSource = gridDataSource;
}

@NgModule({
  declarations: [GridAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [GridAppComponent],
  providers: [
    provideChangeDetection(),
    { provide: PLATFORM_ID, useValue: 'server' },
    importProvidersFrom(DxServerModule),
  ],
})
class GridSSRModule {}

const renderGrid = (dataSource: unknown): Promise<string> => {
  gridDataSource = dataSource;

  return renderModule(GridSSRModule, {
    document: '<!DOCTYPE html><html><head></head><body><app-root></app-root></body></html>',
    url: '/',
  });
};

const loadingStore = (onLoad: () => void) => new CustomStore({
  key: 'id',
  load: () => {
    setTimeout(onLoad);
    return new Promise(() => {});
  },
});

const delayedStore = () => new CustomStore({
  key: 'id',
  load: () => new Promise((resolve) => { setTimeout(() => resolve(gridRows), 50); }),
});

let replaceLoadingDataSource: (component: { dataSource: ReturnType<typeof signal<unknown>> }) => void;

@Component({
  selector: 'app-root',
  standalone: false,
  template: `
    <dx-data-grid [dataSource]="dataSource()" [columns]="['id', 'text']"></dx-data-grid>
    <dx-list [dataSource]="listDataSource()" displayExpr="text"></dx-list>
  `,
})
class ReplacingAppComponent {
  dataSource = signal<unknown>(loadingStore(() => replaceLoadingDataSource({ dataSource: this.dataSource })));

  listDataSource = signal<unknown>(loadingStore(() => replaceLoadingDataSource({ dataSource: this.listDataSource })));
}

@NgModule({
  declarations: [ReplacingAppComponent],
  imports: [ServerModule, DevExtremeModule],
  bootstrap: [ReplacingAppComponent],
  providers: [
    provideChangeDetection(),
    { provide: PLATFORM_ID, useValue: 'server' },
    importProvidersFrom(DxServerModule),
  ],
})
class ReplacingSSRModule {}

const renderReplacing = (replace: typeof replaceLoadingDataSource): Promise<string> => {
  replaceLoadingDataSource = replace;

  return renderModule(ReplacingSSRModule, {
    document: '<!DOCTYPE html><html><head></head><body><app-root></app-root></body></html>',
    url: '/',
  });
};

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
    expect(html).toContain('dx-data-row');
  });

  it('should render headers and rows for an async CustomStore', async () => {
    const html = await renderGrid(new CustomStore({
      key: 'id',
      load: () => new Promise((resolve) => { setTimeout(() => resolve(gridRows), 50); }),
    }));

    expect(html).toContain('dx-header-row');
    expect(html).toContain('dx-data-row');
  });

  it('should render rows of a data source that replaces a loading one', async () => {
    const html = await renderReplacing(({ dataSource }) => dataSource.set(delayedStore()));

    expect(html).toContain('dx-data-row');
    expect(html).toContain('dx-list-item');
  });

  it('should finish rendering when a loading data source is cleared', async () => {
    const html = await renderReplacing(({ dataSource }) => dataSource.set(null));

    expect(html).toContain('dx-datagrid');
    expect(html).toContain('dx-list');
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
