import {
  afterEach, describe, expect, it, jest,
} from '@jest/globals';
import eventsEngine from '@js/common/core/events/core/events_engine';
import { removeEvent } from '@js/common/core/events/remove';
import $ from '@js/core/renderer';
import resizeObserverSingleton from '@js/core/resize_observer';

import Popup from '../popup';

describe('Popup dispose', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    document.body.innerHTML = '';
  });

  // T1339100: framework wrappers trigger dxremove on the element again while it is being removed
  it('T1339100: should not unobserve a missing content element when it is disposed twice', () => {
    const unobserveSpy = jest.spyOn(resizeObserverSingleton, 'unobserve');
    const $element = $('<div>').appendTo(document.body);

    eventsEngine.one($element, removeEvent, () => {
      eventsEngine.triggerHandler($element, { type: removeEvent });
    });

    // @ts-expect-error DOMComponent constructor is not typed for direct instantiation
    new Popup($element, {}); // eslint-disable-line no-new

    $element.remove();

    expect(unobserveSpy).toHaveBeenCalled();
    unobserveSpy.mock.calls.forEach(([element]) => {
      expect(element).toBeInstanceOf(Element);
    });
  });
});
