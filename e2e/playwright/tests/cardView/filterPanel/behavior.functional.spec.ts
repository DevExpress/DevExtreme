import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import Button from '../../../models/button';
import CardView from '../../../models/cardView';
import { baseConfig } from './helpers/baseConfig';

const OTHER_CONTAINER_SELECTOR = '#otherContainer';

const pressShiftTab = async (page: Page, times: number): Promise<void> => {
  for (let i = 0; i < times; i += 1) {
    await page.keyboard.press('Shift+Tab');
  }
};

test.describe('CardView - FilterPanel Behavior', () => {
  test('filterEnabled checkbox switches the filter by click', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      ...{
        filterValue: ['title', '=', 'Mr.'],
        filterPanel: {
          ...baseConfig.filterPanel,
          filterEnabled: false,
        },
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const filterEnabledCheckbox = cardView.getFilterPanel().getFilterEnabledCheckbox();

    await filterEnabledCheckbox.expectChecked(false);
    await expect(cardView.getCards()).toHaveCount(4);

    await filterEnabledCheckbox.element.click();
    await filterEnabledCheckbox.expectChecked();
    await expect(cardView.getCards()).toHaveCount(3);

    await filterEnabledCheckbox.element.click();
    await filterEnabledCheckbox.expectChecked(false);
    await expect(cardView.getCards()).toHaveCount(4);
  });

  test('filterEnabled checkbox switches the filter by keyboard', async ({ page }) => {
    await createWidget(page, 'dxButton', {
      text: 'Click Here First',
    }, OTHER_CONTAINER_SELECTOR);

    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      ...{
        filterValue: ['title', '=', 'Mr.'],
        filterPanel: {
          ...baseConfig.filterPanel,
          filterEnabled: false,
        },
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const startButton = new Button(page, OTHER_CONTAINER_SELECTOR);
    const filterEnabledCheckbox = cardView.getFilterPanel().getFilterEnabledCheckbox();

    await filterEnabledCheckbox.expectChecked(false);
    await expect(cardView.getCards()).toHaveCount(4);

    await startButton.element.click();
    await pressShiftTab(page, 4);
    await page.keyboard.press('Space');
    await filterEnabledCheckbox.expectChecked();
    await expect(cardView.getCards()).toHaveCount(3);

    // TODO: remove this click when checkbox focus loosing is fixed
    await startButton.element.click();
    await pressShiftTab(page, 4);
    await page.keyboard.press('Space');
    await filterEnabledCheckbox.expectChecked(false);
    await expect(cardView.getCards()).toHaveCount(4);
  });

  test('FilterIcon opens popup by click', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const popup = cardView.getFilterPanel().getFilterBuilderPopup();

    await expect(popup.element).not.toBeAttached();
    await cardView.getFilterPanel().getIconFilter().element.click();
    await expect(popup.element).toBeAttached();
  });

  test('FilterIcon opens popup by keyboard', async ({ page }) => {
    await createWidget(page, 'dxButton', {
      text: 'Click Here First',
    }, OTHER_CONTAINER_SELECTOR);

    await createWidget(page, 'dxCardView', {
      ...baseConfig,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const startButton = new Button(page, OTHER_CONTAINER_SELECTOR);
    const popup = cardView.getFilterPanel().getFilterBuilderPopup();

    await expect(popup.element).not.toBeAttached();
    await startButton.element.click();
    await pressShiftTab(page, 2);
    await page.keyboard.press('Enter');
    await expect(popup.element).toBeAttached();
  });

  test('FilterText opens popup by click', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const popup = cardView.getFilterPanel().getFilterBuilderPopup();

    await expect(popup.element).not.toBeAttached();
    await cardView.getFilterPanel().getFilterText().element.click();
    await expect(popup.element).toBeAttached();
  });

  test('FilterText opens popup by click by keyboard', async ({ page }) => {
    await createWidget(page, 'dxButton', {
      text: 'Click Here First',
    }, OTHER_CONTAINER_SELECTOR);

    await createWidget(page, 'dxCardView', {
      ...baseConfig,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const startButton = new Button(page, OTHER_CONTAINER_SELECTOR);
    const popup = cardView.getFilterPanel().getFilterBuilderPopup();

    await expect(popup.element).not.toBeAttached();
    await startButton.element.click();
    await pressShiftTab(page, 1);
    await page.keyboard.press('Enter');
    await expect(popup.element).toBeAttached();
  });

  test('ClearFilter button clears filter by click', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      filterValue: ['title', '=', 'Mr.'],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await expect.poll(() => cardView.option('filterValue')).toEqual(['title', '=', 'Mr.']);

    await cardView.getFilterPanel().getClearFilterButton().element.click();
    await expect.poll(() => cardView.option('filterValue')).toEqual(null);
  });

  test('ClearFilter button clears filter by keyboard', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      filterValue: ['title', '=', 'Mr.'],
    });

    await createWidget(page, 'dxButton', {
      text: 'Click Here First',
    }, OTHER_CONTAINER_SELECTOR);

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const startButton = new Button(page, OTHER_CONTAINER_SELECTOR);

    await expect.poll(() => cardView.option('filterValue')).toEqual(['title', '=', 'Mr.']);

    await startButton.element.click();
    await pressShiftTab(page, 1);
    await page.keyboard.press('Enter');
    await expect.poll(() => cardView.option('filterValue')).toEqual(null);
  });

  test('Focus returns to FilterIcon after FilterPopup is closed', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
    });

    await createWidget(page, 'dxButton', {
      text: 'Click Here First',
    }, OTHER_CONTAINER_SELECTOR);

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const startButton = new Button(page, OTHER_CONTAINER_SELECTOR);
    const filterIcon = cardView.getFilterPanel().getIconFilter();

    await startButton.element.click();
    await pressShiftTab(page, 2);
    await expect(filterIcon.element).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(filterIcon.element).not.toBeFocused();
    await page.keyboard.press('Escape');
    await expect(filterIcon.element).toBeFocused();
  });
});
