/* eslint-disable max-classes-per-file */
import {
  TransferState,
  makeStateKey,
  ChangeDetectorRef,
  Component,
  ElementRef,
  NgZone,
  QueryList,
  SimpleChanges,
  PLATFORM_ID,
  Inject,
  EventEmitter,

  OnChanges,
  OnInit,
  DoCheck,
  AfterContentChecked,
  AfterViewInit,
  AfterViewChecked,
  createNgModule,
  inject,
  Injector,
  InjectionToken,
  PendingTasks,
} from '@angular/core';

import { isPlatformServer } from '@angular/common';

import domAdapter from 'devextreme/core/dom_adapter';
import { triggerHandler } from 'devextreme/events';
import config from 'devextreme/core/config';

import { DxTemplateDirective } from './template';
import { IDxTemplateHost, DxTemplateHost } from './template-host';
import { EmitterHelper, NgEventsStrategy } from './events-strategy';
import { WatcherHelper } from './watcher-helper';

import {
  INestedOptionContainer,
  ICollectionNestedOption,
  ICollectionNestedOptionContainer,
  CollectionNestedOptionContainerImpl,
} from './nested-option';

import { DxIntegrationModule } from './integration';

import { createZoneMode, isZoneless, type ZoneMode } from './zone-mode';

import WARNING_CODES from './warning-codes';
import { logWarning } from './warning-helper';

config({
  buyNowLink: 'https://go.devexpress.com/Licensing_Installer_Watermark_DevExtremeAngular.aspx',
  licensingDocLink: 'https://www.devexpress.com/go/Licensing_Documentation_DevExpress_Angular.aspx',
});

const SERVER_RENDERING_CHECK_DELAY = 10;

const SERVER_RENDERING_TIMEOUT = 10000;

const MAX_TIMER_DELAY = 2 ** 31 - 1;

const COLUMN_LOOKUP_OPTION = /^columns\[\d+\]\.lookup(\.|$)/;

export const DX_SERVER_RENDERING_TIMEOUT = new InjectionToken<number>('DX_SERVER_RENDERING_TIMEOUT', {
  providedIn: 'root',
  factory: () => SERVER_RENDERING_TIMEOUT,
});

interface ServerRenderingState {
  instance: any;
  dataSource: any;
  failedDataSource?: unknown;
  columnsApplied?: boolean;
  awaitingDataChange?: boolean;
  awaitingColumnsChange?: boolean;
  dataController?: any;
  columnsController?: any;
  removeTask?: () => void;
  timer?: ReturnType<typeof setTimeout>;
  deadline?: ReturnType<typeof setTimeout>;
}

let serverStateKey;
export const getServerStateKey = () => {
  if (!serverStateKey) {
    serverStateKey = makeStateKey<any>('DX_isPlatformServer');
  }

  return serverStateKey;
};

@Component({
  template: '',
})
export abstract class DxComponent implements OnChanges, OnInit, DoCheck, AfterContentChecked, AfterViewInit, AfterViewChecked,
    INestedOptionContainer, ICollectionNestedOptionContainer, IDxTemplateHost {
  private _initialOptions: any = {};

  protected _optionsToUpdate: any = {};

  private readonly _collectionContainerImpl: ICollectionNestedOptionContainer;

  private readonly zoneMode: ZoneMode;

  eventHelper: EmitterHelper;

  optionChangedHandlers: EventEmitter<any> = new EventEmitter();

  templates: DxTemplateDirective[];

  instance: any;

  isLinked = true;

  changedOptions = {};

  removedNestedComponents: string[] = [];

  recreatedNestedComponents: any[];

  widgetUpdateLocked = false;

  templateUpdateRequired = false;

  private readonly changeDetectorRef = inject(ChangeDetectorRef);

  private readonly pendingTasks = inject(PendingTasks);

  private readonly serverRenderingTimeout = inject(DX_SERVER_RENDERING_TIMEOUT);

  protected readonly serverRenderingWaitsForReady: boolean = false;

  private serverRendering?: ServerRenderingState;

  private serverRenderingExpiredInstance?: unknown;

  private readonly onServerRenderingChanged = () => {
    this._updateServerRendering(false);
  };

  private readonly onServerOptionChanged = (e: { name: string; fullName?: string }) => {
    const state = this.serverRendering;
    if (!state) {
      return;
    }

    if (e.name === 'dataSource') {
      state.awaitingDataChange = !!state.dataController;
    } else if (this._isServerReapplyingColumns(state, e)) {
      state.awaitingColumnsChange = true;
    } else {
      return;
    }

    this._addServerRenderingTask(state);
    this._scheduleServerRenderingCheck(state, 0);
  };

  private readonly onServerColumnsChanged = () => {
    const state = this.serverRendering;
    if (state?.awaitingColumnsChange) {
      state.awaitingColumnsChange = false;
      this._updateServerRendering(false);
    }
  };

  private readonly onServerDataChanged = () => {
    const state = this.serverRendering;
    if (state) {
      state.awaitingDataChange = false;
      this._updateServerRendering(false);
    }
  };

  private readonly onServerLoadError = () => {
    const state = this.serverRendering;
    if (state) {
      state.failedDataSource = state.dataSource;
      state.awaitingDataChange = false;
      this._updateServerRendering(false);
    }
  };

  private _holdServerRenderingWhileLoading() {
    if (!this.instance
      || !isPlatformServer(this.platformId)
      || !isZoneless(this.ngZone)
      || !(this.serverRenderingTimeout > 0)
      || this.serverRenderingExpiredInstance === this.instance) {
      return;
    }

    if (this.serverRendering?.instance !== this.instance) {
      this._stopServerRendering();
      const dataController = this._getServerController('data');
      const columnsController = this._getServerController('columns');
      this.serverRendering = {
        instance: this.instance,
        dataSource: null,
        dataController: typeof dataController?.changed?.add === 'function' ? dataController : undefined,
        columnsController: typeof columnsController?.columnsChanged?.add === 'function' ? columnsController : undefined,
      };
      this.serverRendering.dataController?.changed.add(this.onServerDataChanged);
      this.serverRendering.columnsController?.columnsChanged.add(this.onServerColumnsChanged);
      this.instance.on('optionChanged', this.onServerOptionChanged);
      this.instance.on('contentReady', this.onServerRenderingChanged);
    }

    this._updateServerRendering(false);
  }

  private _updateServerRendering(canRelease: boolean) {
    const state = this.serverRendering;
    if (!state) {
      return;
    }

    const dataSource = state.instance.getDataSource?.() ?? null;
    if (state.dataSource !== dataSource) {
      state.dataSource?.off('loadingChanged', this.onServerRenderingChanged);
      state.dataSource?.off('loadError', this.onServerLoadError);
      dataSource?.on('loadingChanged', this.onServerRenderingChanged);
      dataSource?.on('loadError', this.onServerLoadError);
      state.dataSource = dataSource;
    }

    if (this._isServerRenderingPending(state, dataSource)) {
      this._addServerRenderingTask(state);
      if (!dataSource?.isLoading()) {
        this._scheduleServerRenderingCheck(state, SERVER_RENDERING_CHECK_DELAY);
      }
    } else if (state.removeTask) {
      if (canRelease) {
        this._releaseServerRenderingTask(state);
      } else {
        this._scheduleServerRenderingCheck(state, 0);
      }
    }
  }

  private _isServerRenderingPending(state: ServerRenderingState, dataSource: any): boolean {
    if (state.awaitingDataChange || state.awaitingColumnsChange) {
      return true;
    }

    if (!dataSource) {
      return this._isServerRestoringState();
    }

    return dataSource.isLoading()
      || (this.serverRenderingWaitsForReady
        && (this._isServerApplyingColumns()
          || this._isServerInitializingColumns(state, dataSource)
          || (dataSource.isLoaded?.() === false && this.instance.isReady?.() === false)));
  }

  private _isServerInitializingColumns(state: ServerRenderingState, dataSource: unknown): boolean {
    if (state.columnsApplied || state.failedDataSource === dataSource) {
      return false;
    }

    const columnsController = this.instance.getController?.('columns');
    if (typeof columnsController?.isDataSourceAdapterApplied !== 'function') {
      return false;
    }

    state.columnsApplied = columnsController.isDataSourceAdapterApplied() === true;
    return !state.columnsApplied;
  }

  private _isServerReapplyingColumns(state: ServerRenderingState, e: { name: string; fullName?: string }): boolean {
    const { name, fullName = name } = e;
    return (fullName === 'columns' || COLUMN_LOOKUP_OPTION.test(fullName) || name === 'customizeColumns')
      && state.columnsController?.isDataSourceAdapterApplied?.() === true;
  }

  private _getServerController(name: 'data' | 'columns'): any {
    return this.serverRenderingWaitsForReady ? this.instance.getController?.(name) : undefined;
  }

  private _isServerApplyingColumns(): boolean {
    return this._getServerController('data')?.isDataSourceAdapterApplying === true;
  }

  private _isServerRestoringState(): boolean {
    return this._getServerController('data')?.isStateLoading?.() === true;
  }

  private _scheduleServerRenderingCheck(state: ServerRenderingState, delay: number) {
    clearTimeout(state.timer);
    state.timer = setTimeout(() => {
      this._updateServerRendering(true);
    }, delay);
  }

  private _addServerRenderingTask(state: ServerRenderingState) {
    if (state.removeTask) {
      return;
    }

    state.removeTask = this.pendingTasks.add();

    const timeout = this.serverRenderingTimeout;
    if (timeout <= MAX_TIMER_DELAY) {
      state.deadline = setTimeout(() => {
        this._expireServerRendering(state);
      }, timeout);
    }
  }

  private _expireServerRendering(state: ServerRenderingState) {
    if (this.serverRendering !== state) {
      return;
    }

    this.serverRenderingExpiredInstance = state.instance;
    this._stopServerRendering();
    logWarning(WARNING_CODES.SERVER_RENDERING_TIMEOUT_EXPIRED, {
      widget: state.instance.NAME ?? this.constructor.name,
      timeout: this.serverRenderingTimeout,
    });
  }

  private _releaseServerRenderingTask(state: ServerRenderingState) {
    clearTimeout(state.timer);
    clearTimeout(state.deadline);
    state.deadline = undefined;
    const { removeTask } = state;
    state.removeTask = undefined;
    removeTask?.();
  }

  private _stopServerRendering() {
    const state = this.serverRendering;
    if (!state) {
      return;
    }

    this.serverRendering = undefined;
    state.dataSource?.off('loadingChanged', this.onServerRenderingChanged);
    state.dataSource?.off('loadError', this.onServerLoadError);
    state.instance.off('optionChanged', this.onServerOptionChanged);
    state.instance.off('contentReady', this.onServerRenderingChanged);
    state.dataController?.changed.remove(this.onServerDataChanged);
    state.columnsController?.columnsChanged.remove(this.onServerColumnsChanged);
    this._releaseServerRenderingTask(state);
  }

  private _updateTemplates() {
    if (this.templates.length && this.templateUpdateRequired) {
      const updatedTemplates = {};
      this.templates.forEach((template) => {
        updatedTemplates[template.name] = template;
      });
      this.instance.option('integrationOptions.templates', updatedTemplates);
      this.templates = Object.values(updatedTemplates);
      this.templateUpdateRequired = false;
    }
  }

  private _initEvents() {
    this.instance.on('optionChanged', (e) => {
      this.changedOptions[e.name] = e.value;

      const value = e.name === e.fullName ? e.value : e.component.option(e.name);
      this.eventHelper.fireNgEvent(`${e.name}Change`, [value]);
      this.optionChangedHandlers.emit(e);

      if (
        !this.widgetUpdateLocked
        && this[`${e.name}Change`]
      ) {
        this.zoneMode.markForOptionChange();
      }
    });
  }

  private _initOptions() {
    this._initialOptions.integrationOptions.watchMethod = this.watcherHelper.getWatchMethod();
  }

  private _initPlatform() {
    if (this.transferState.hasKey(getServerStateKey())) {
      this._initialOptions.integrationOptions.renderedOnServer = this.transferState.get(getServerStateKey(), null);
    } else if (isPlatformServer(this.platformId)) {
      this.transferState.set(getServerStateKey(), true);
    }
  }

  protected _createEventEmitters(events) {
    const { zoneMode } = this;
    const nestedZoneMode = createZoneMode(this.ngZone);
    this.eventHelper.createEmitters(events);

    this._initialOptions.eventsStrategy = (instance) => {
      const strategy = new NgEventsStrategy(instance, zoneMode);

      events.filter((event) => event.subscribe).forEach((event) => {
        strategy.addEmitter(event.subscribe, this[event.emit]);
      });

      return strategy;
    };

    this._initialOptions.nestedComponentOptions = function (component) {
      return {
        eventsStrategy: (instance) => new NgEventsStrategy(instance, nestedZoneMode),
        nestedComponentOptions: component.option('nestedComponentOptions'),
      };
    };
  }

  protected _markForCheck() {
    this.zoneMode.markForCheck();
  }

  _shouldOptionChange(name: string, value: any) {
    if (this.changedOptions.hasOwnProperty(name)) {
      const prevValue = this.changedOptions[name];
      delete this.changedOptions[name];

      return value !== prevValue;
    }
    return true;
  }

  clearChangedOptions() {
    this.changedOptions = {};
  }

  protected _getOption(name: string) {
    return this.instance
      ? this.instance.option(name)
      : this._initialOptions[name];
  }

  lockWidgetUpdate() {
    if (!this.widgetUpdateLocked && this.instance) {
      this.instance.beginUpdate();
      this.widgetUpdateLocked = true;
      this.zoneMode.markForCheck();
    }
  }

  unlockWidgetUpdate() {
    if (this.widgetUpdateLocked) {
      this.widgetUpdateLocked = false;
      this.instance.endUpdate();
    }
  }

  protected _setOption(name: string, value: any) {
    this.lockWidgetUpdate();

    if (!this._shouldOptionChange(name, value)) {
      return;
    }

    if (this.instance) {
      this.instance.option(name, value);
    } else {
      this._initialOptions[name] = value;
    }
  }

  protected abstract _createInstance(element, options);

  protected _createWidget(element: any) {
    this._initialOptions.integrationOptions = {};
    this._initPlatform();
    this._initOptions();

    this._initialOptions.onInitializing = function () {
      this.beginUpdate();
    };
    this.instance = this._createInstance(element, this._initialOptions);
    this._initEvents();
    this._initialOptions = {};
  }

  protected _destroyWidget() {
    this.removedNestedComponents = [];
    this._stopServerRendering();
    if (this.instance) {
      const element = this.instance.element();
      triggerHandler(element, 'dxremove', { _angularIntegration: true });
      this.instance.dispose();
      domAdapter.removeElement(element);
    }
  }

  protected _setChildren(propertyName, value, className) {
    if (this.checkContentChildren(propertyName, value, className)) {
      this.setContentChildren(propertyName, value, className);
      this.setChildren(propertyName, value);
    }
  }

  constructor(
    protected element: ElementRef,
    private readonly ngZone: NgZone,
    templateHost: DxTemplateHost,
    private readonly watcherHelper: WatcherHelper,
    private readonly transferState: TransferState,
    @Inject(PLATFORM_ID) private readonly platformId: any,
  ) {
    if (!DxIntegrationModule.initialized) {
      createNgModule(DxIntegrationModule, inject(Injector));
    }

    this.templates = [];
    this.zoneMode = createZoneMode(this.ngZone, this.changeDetectorRef);
    templateHost.setHost(this);
    this._collectionContainerImpl = new CollectionNestedOptionContainerImpl(this._setOption.bind(this));
    this.eventHelper = new EmitterHelper(this.zoneMode, this);
  }

  ngOnChanges(changes: SimpleChanges) {
    for (const key in changes) {
      const change = changes[key];
      if (change.currentValue !== this[key]) {
        this._optionsToUpdate[key] = changes[key].currentValue;
      }
    }
  }

  ngOnInit() {
    this._createWidget(this.element.nativeElement);
  }

  ngDoCheck() {
    this.applyOptions();
  }

  ngAfterContentChecked() {
    this.applyOptions();
    this.resetOptions();
    this.unlockWidgetUpdate();
  }

  ngAfterViewInit() {
    this._updateTemplates();
    this.instance.endUpdate();
    this.recreatedNestedComponents = [];
  }

  ngAfterViewChecked(): void {
    this._updateTemplates();
    this._holdServerRenderingWhileLoading();
  }

  applyOptions() {
    if (Object.keys(this._optionsToUpdate).length) {
      if (this.instance) {
        this.instance.option(this._optionsToUpdate);
      }
      this._optionsToUpdate = {};
    }
  }

  resetOptions(collectionName?: string) {
    if (this.instance) {
      this.removedNestedComponents.filter((option) => (option
                && !this.isRecreated(option)
                && collectionName ? option.startsWith(collectionName) : true))
        .forEach((option) => {
          this.instance.resetOption(option);
        });

      this.removedNestedComponents = [];
      this.recreatedNestedComponents = [];
    }
  }

  isRecreated(name: string): boolean {
    return this.recreatedNestedComponents
            && this.recreatedNestedComponents.some((nestedComponent) => nestedComponent.getOptionPath() === name);
  }

  setTemplate(template: DxTemplateDirective) {
    this.templates.push(template);
    this.templateUpdateRequired = true;
  }

  contentChildren = {};

  checkContentChildren<T>(propertyName: string, items: QueryList<T>, className: string) {
    if (this.contentChildren[propertyName] && this.contentChildren[propertyName] !== className) {
      if (items.length > 0) {
        if (console && console.warn) {
          console.warn(`In ${this.constructor.name}, 
          the nested ${className} and ${this.contentChildren[propertyName]} components are incompatible. 
          Ensure that all nested components in the content area match.`);
        }
      }
      return false;
    }
    return true;
  }

  setContentChildren<T>(propertyName: string, items: QueryList<T>, className: string) {
    if (items.length > 0) {
      this.contentChildren[propertyName] = className;
    }
  }

  setChildren<T extends ICollectionNestedOption>(propertyName: string, items: QueryList<T>) {
    this.resetOptions(propertyName);
    return this._collectionContainerImpl.setChildren(propertyName, items);
  }
}

@Component({
  template: '',
})
export abstract class DxComponentExtension extends DxComponent implements OnInit, AfterViewInit {
  createInstance(element: any) {
    this._createWidget(element);
  }

  ngOnInit() {
  }

  ngAfterViewInit() {
    this._createWidget(this.element.nativeElement);
    this.instance.endUpdate();
  }
}
