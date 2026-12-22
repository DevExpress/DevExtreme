/**
 * @jest-environment jsdom
 */
import {
  beforeEach, describe, expect, it,
} from '@jest/globals';

import { renderTrialPanel } from './trial_panel.client';

const getPanel = (): HTMLElement => document.querySelector('dx-license') as HTMLElement;

const getText = (panel: HTMLElement): string => Array.from(panel.querySelectorAll('span, a'))
  .map((element) => (element as HTMLElement).innerText)
  .join('');

describe('trial panel client', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('should not display subscription text when subscriptions parameter is empty string', () => {
    renderTrialPanel(
      'https://example.com/buy',
      'https://example.com/docs',
      '25.2.0',
      '',
    );

    const triggerElement = document.querySelector('dx-license-trigger');
    expect(triggerElement).not.toBeNull();

    expect(getText(getPanel())).not.toContain('Included in Subscriptions:');
  });

  it('should set subscriptions attribute when parameter is a valid string', () => {
    renderTrialPanel(
      'https://example.com/buy',
      'https://example.com/docs',
      '25.2.0',
      'Universal, DXperience',
    );

    const triggerElement = document.querySelector('dx-license-trigger');
    expect(triggerElement).not.toBeNull();

    const subscriptionsAttr = triggerElement?.getAttribute('subscriptions');
    expect(subscriptionsAttr).toBe('Universal, DXperience');
  });

  it('should not display subscription text when subscriptions parameter is actual null', () => {
    renderTrialPanel(
      'https://example.com/buy',
      'https://example.com/docs',
      '25.2.0',
      null, // Actual null value
    );

    const triggerElement = document.querySelector('dx-license-trigger');
    expect(triggerElement).not.toBeNull();

    // When null is passed, it gets converted to string "null" as HTML attribute
    const subscriptionsAttr = triggerElement?.getAttribute('subscriptions');
    expect(subscriptionsAttr).toBe('');

    // Ensure the panel element doesn't show "Included in Subscriptions: null"
    // This is the key test - our fix should prevent displaying "null"
    expect(getText(getPanel())).not.toContain('Included in Subscriptions: null');
  });
});
