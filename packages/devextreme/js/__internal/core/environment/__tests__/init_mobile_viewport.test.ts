import {
  afterEach, beforeEach, describe, expect, it, jest,
} from '@jest/globals';
import devices from '@ts/core/devices';
import resizeCallbacks from '@ts/core/utils/resize_callbacks';

import { initMobileViewport } from '../init_mobile_viewport';

describe('initMobileViewport on Android', () => {
  const realDevice = devices.real();

  beforeEach(() => {
    jest.useFakeTimers();
    devices.real({ platform: 'android', android: true });
  });

  afterEach(() => {
    devices.real(realDevice);
    jest.useRealTimers();
    document.body.innerHTML = '';
  });

  it('should scroll the focused element inside a shadow root into view after a resize', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const input = host.attachShadow({ mode: 'open' }).appendChild(document.createElement('input'));
    const scrollHostIntoView = jest.fn();
    const scrollInputIntoView = jest.fn();
    host.scrollIntoView = scrollHostIntoView;
    input.scrollIntoView = scrollInputIntoView;

    initMobileViewport({});
    input.focus();
    resizeCallbacks.fire();
    jest.runAllTimers();

    expect(scrollInputIntoView).toHaveBeenCalledWith(false);
    expect(scrollHostIntoView).not.toHaveBeenCalled();
  });
});
