/* eslint-disable @typescript-eslint/init-declarations */
/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/no-use-before-define */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import type { Size } from '@ts/viz/core/types';

import type { ThemeValue } from './base_theme_manager';
import type BaseWidget from './base_widget';
import type { BaseWidgetInstance } from './base_widget';
import type { EventTrigger } from './base_widget.utils';
import { patchFontOptions as _patchFontOptions } from './utils';

const STATE_HIDDEN = 0;
const STATE_SHOWN = 1;

const ANIMATION_EASING = 'linear';
const ANIMATION_DURATION = 400;

const LOADING_INDICATOR_READY = 'loadingIndicatorReady';

type LoadingIndicatorNotify = (state: boolean) => void;

interface LoadingIndicatorParams {
  renderer: ThemeValue;
  eventTrigger: EventTrigger;
  notify: LoadingIndicatorNotify;
}

interface LoadingIndicatorState {
  opacity: number;
  start: () => void;
  complete: () => void;
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let LoadingIndicator = class LoadingIndicator {
  declare _group: ThemeValue;

  declare _rect: ThemeValue;

  declare _text: ThemeValue;

  declare _states: LoadingIndicatorState[];

  declare _state: number;

  declare _isHiding: boolean;

  declare _noHiding: boolean;

  constructor(parameters: LoadingIndicatorParams) {
    const { renderer } = parameters;
    this._group = renderer.g().attr({ class: 'dx-loading-indicator' }).linkOn(renderer.root, { name: 'loading-indicator', after: 'peripheral' });
    this._rect = renderer.rect().attr({ opacity: 0 }).append(this._group);
    this._text = renderer.text().attr({ align: 'center' }).append(this._group);
    this._createStates(parameters.eventTrigger, this._group, renderer.root, parameters.notify);
  }

  _createStates(
    eventTrigger: EventTrigger,
    group: ThemeValue,
    root: ThemeValue,
    notify: LoadingIndicatorNotify,
  ): void {
    this._states = [{
      opacity: 0,
      start(): void {
        notify(false);
      },
      complete(): void {
        group.linkRemove();
        root.css({ 'pointer-events': '' });
        eventTrigger(LOADING_INDICATOR_READY);
      },
    }, {
      opacity: 0.85,
      start(): void {
        group.linkAppend();
        root.css({ 'pointer-events': 'none' });
        notify(true);
      },
      complete(): void {
        eventTrigger(LOADING_INDICATOR_READY);
      },
    }];
    this._state = STATE_HIDDEN;
  }

  setSize(size: Size): void {
    const { width, height } = size;
    this._rect.attr({ width, height });
    this._text.attr({ x: width / 2, y: height / 2 });
  }

  setOptions(options: ThemeValue): void {
    this._rect.attr({ fill: options.backgroundColor });
    this._text
      .css(_patchFontOptions(options.font))
      .attr({ text: options.text, class: options.cssClass });
    this[options.show ? 'show' : 'hide']();
  }

  dispose(): void {
    this._group.linkRemove().linkOff();
    this._group = null;
    this._rect = null;
    this._text = null;
    // @ts-expect-error dispose drops the references kept in non-nullable fields
    this._states = null;
  }

  _transit(stateId: number): void {
    let state: LoadingIndicatorState;
    if (this._state !== stateId) {
      this._state = stateId;
      this._isHiding = false;
      state = this._states[stateId];
      this._rect.stopAnimation().animate({ opacity: state.opacity }, {
        complete: state.complete,
        easing: ANIMATION_EASING,
        duration: ANIMATION_DURATION,
        unstoppable: true, // T261694
      });
      this._noHiding = true;
      state.start();
      this._noHiding = false;
    }
  }

  show(): void {
    this._transit(STATE_SHOWN);
  }

  hide(): void {
    this._transit(STATE_HIDDEN);
  }

  scheduleHiding(): void {
    if (!this._noHiding) {
      this._isHiding = true;
    }
  }

  fulfillHiding(): void {
    if (this._isHiding) {
      this.hide();
    }
  }
};

type LoadingIndicatorHost = BaseWidgetInstance & {
  _loadingIndicator: InstanceType<typeof LoadingIndicator>;
  _skipLoadingIndicatorOptions?: boolean;
  _scheduleLoadingIndicatorHiding: () => void;
  _fulfillLoadingIndicatorHiding: () => void;
};

export const plugin = {
  name: 'loading_indicator',
  init(this: LoadingIndicatorHost): void {
    // eslint-disable-next-line @typescript-eslint/no-this-alias -- for nested functions
    const that = this;

    that._loadingIndicator = new LoadingIndicator({
      eventTrigger: that._eventTrigger,
      renderer: that._renderer,
      notify,
    });
    that._scheduleLoadingIndicatorHiding();
    function notify(state: boolean): void {
      // This flag is used to suppress redundant `_optionChanged` notifications caused by the
      // mechanism that synchronizes the `loadingIndicator.show` option and the loading indicator
      // visibility
      that._skipLoadingIndicatorOptions = true;
      that.option('loadingIndicator', { show: state });
      that._skipLoadingIndicatorOptions = false;
      if (state) {
        that._stopCurrentHandling();
      }
    }
  },
  dispose(this: LoadingIndicatorHost): void {
    this._loadingIndicator.dispose();
    // @ts-expect-error dispose() drops the reference
    this._loadingIndicator = null;
  },
  members: {
    _scheduleLoadingIndicatorHiding(this: LoadingIndicatorHost): void {
      this._loadingIndicator.scheduleHiding();
    },
    _fulfillLoadingIndicatorHiding(this: LoadingIndicatorHost): void {
      this._loadingIndicator.fulfillHiding();
    },
    showLoadingIndicator(this: LoadingIndicatorHost): void {
      this._loadingIndicator.show();
    },
    hideLoadingIndicator(this: LoadingIndicatorHost): void {
      this._loadingIndicator.hide();
    },
    _onBeginUpdate(this: LoadingIndicatorHost): void {
      if (!this._optionChangedLocker) {
        this._scheduleLoadingIndicatorHiding();
      }
    },
  },
  extenders: {
    _dataSourceLoadingChangedHandler(this: LoadingIndicatorHost, isLoading: boolean): void {
      if (isLoading && (this._options.silent('loadingIndicator') || {}).enabled) {
        this._loadingIndicator.show();
      }
    },

    _setContentSize(this: LoadingIndicatorHost): void {
      this._loadingIndicator.setSize(this._canvas);
    },
    endUpdate(this: LoadingIndicatorHost): void {
      if (this._initialized && this._dataIsReady()) {
        this._fulfillLoadingIndicatorHiding();
      }
    },
  },
  customize(constructor: typeof BaseWidget): void {
    const proto: ThemeValue = constructor.prototype;

    // Of course this looks dirty - but cleaning it is another task. For now it has been just
    // extracted from BaseWidget with minimal changes.
    if (proto._dataSourceChangedHandler) {
      const { _dataSourceChangedHandler: baseDataSourceChangedHandler } = proto;
      proto._dataSourceChangedHandler = function (
        this: LoadingIndicatorHost,
        ...args: unknown[]
      ): void {
        this._scheduleLoadingIndicatorHiding();
        baseDataSourceChangedHandler.apply(this, args);
      };
    }
    constructor.addChange({
      code: 'LOADING_INDICATOR',
      handler(this: LoadingIndicatorHost) {
        if (!this._skipLoadingIndicatorOptions) {
          this._loadingIndicator.setOptions(this._getOption('loadingIndicator'));
        }
        this._scheduleLoadingIndicatorHiding();
      },
      isThemeDependent: true,
      option: 'loadingIndicator',
      isOptionChange: true,
    });
    proto._eventsMap.onLoadingIndicatorReady = { name: 'loadingIndicatorReady' };
    const { _drawn: baseDrawn } = proto;
    proto._drawn = function (this: LoadingIndicatorHost, ...args: unknown[]): void {
      baseDrawn.apply(this, args);
      if (this._dataIsReady()) {
        this._fulfillLoadingIndicatorHiding();
      }
    };
  },
  fontFields: ['loadingIndicator.font'],
};

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_LoadingIndicator(value: typeof LoadingIndicator): void {
  LoadingIndicator = value;
}
/// #ENDDEBUG
