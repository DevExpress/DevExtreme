import {
  afterEach, beforeEach, describe, expect, it,
} from '@jest/globals';
import $ from '@js/core/renderer';
import { noop } from '@js/core/utils/common';
import {
  registerKeyboardAction,
  subscribeVisibilityChange,
  unsubscribeVisibilityChange,
} from '@ts/ui/shared/accessibility';

const FOCUS_STATE_CLASS = 'dx-state-focused';

interface Markup {
  input: HTMLElement;
  view: HTMLElement;
  viewItem: HTMLElement;
}

describe('Focus state after the document visibility changes', () => {
  let root: Document | ShadowRoot = document;
  let unregister = noop;

  const render = (useShadowRoot: boolean): Markup => {
    const container = document.body.appendChild(document.createElement('div'));
    const shadowRoot = useShadowRoot ? container.attachShadow({ mode: 'open' }) : undefined;
    root = shadowRoot ?? document;
    const parent = shadowRoot ?? container;

    const focusedEditor = parent.appendChild(document.createElement('div'));
    focusedEditor.classList.add(FOCUS_STATE_CLASS);
    const input = focusedEditor.appendChild(document.createElement('input'));

    const view = parent.appendChild(document.createElement('div'));
    const viewItem = view.appendChild(document.createElement('div'));
    viewItem.tabIndex = 0;

    const instance = {
      option: (): Record<string, unknown> => ({}),
      element: (): HTMLElement => view,
    };
    unregister = registerKeyboardAction('pager', instance, $(view), undefined, noop);

    return { input, view, viewItem };
  };

  beforeEach(() => {
    subscribeVisibilityChange();
  });

  afterEach(() => {
    unregister();
    unsubscribeVisibilityChange();
    document.body.innerHTML = '';
  });

  it.each([
    { name: 'the document', useShadowRoot: false },
    { name: 'a shadow root', useShadowRoot: true },
  ])('should show the focus state of a view focused from a focused editor in $name', ({ useShadowRoot }) => {
    const { input, view, viewItem } = render(useShadowRoot);

    input.focus();
    document.dispatchEvent(new Event('visibilitychange'));
    viewItem.focus();

    expect(root.activeElement).toBe(viewItem);
    expect(view.classList.contains(FOCUS_STATE_CLASS)).toBe(true);
  });
});
