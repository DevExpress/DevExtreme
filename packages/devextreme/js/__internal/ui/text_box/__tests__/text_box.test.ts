import {
  afterEach, beforeEach, describe, expect, it,
} from '@jest/globals';
import config from '@js/core/config';
import $ from '@js/core/renderer';

import TextBox, { type TextBoxProperties } from '../text_box';

const textBoxes: TextBox[] = [];

const createTextBox = (options: Partial<TextBoxProperties> = {}): TextBox => {
  const element = $('<div>').appendTo(document.body).get<HTMLElement>(0);
  const instance: TextBox = new TextBox(element, options);

  textBoxes.push(instance);

  return instance;
};

describe('TextBox search mode and the clear button', () => {
  afterEach(() => {
    textBoxes.forEach((instance) => instance.dispose());
    textBoxes.length = 0;
    document.body.innerHTML = '';
  });

  it('turns the clear button on in search mode when showClearButton is not specified', () => {
    const instance = createTextBox({ mode: 'search' });

    expect(instance.option('showClearButton')).toBe(true);
  });

  it('keeps showClearButton disabled in search mode when it is specified explicitly (T218573)', () => {
    const instance = createTextBox({ mode: 'search', showClearButton: false });

    expect(instance.option('showClearButton')).toBe(false);
  });

  it('restores the original showClearButton when search mode is turned off', () => {
    const instance = createTextBox({ mode: 'search' });

    expect(instance.option('showClearButton')).toBe(true);

    instance.option('mode', 'text');

    expect(instance.option('showClearButton')).toBe(false);
  });
});

describe('TextBox in a shadow root', () => {
  beforeEach(() => {
    config({ copyStylesToShadowDom: false });
  });

  afterEach(() => {
    textBoxes.forEach((instance) => instance.dispose());
    textBoxes.length = 0;
    document.body.innerHTML = '';
    config({ copyStylesToShadowDom: true });
  });

  it('removes focus from the input on blur()', () => {
    const host = $('<div>').appendTo(document.body).get<HTMLElement>(0);
    const shadowRoot = host.attachShadow({ mode: 'open' });
    const element = shadowRoot.appendChild(document.createElement('div'));
    const instance = new TextBox(element, {});
    textBoxes.push(instance);

    instance.focus();

    expect(shadowRoot.activeElement).toBe(instance.$element().find('.dx-texteditor-input').get(0));

    instance.blur();

    expect(shadowRoot.activeElement).toBe(null);
  });
});
