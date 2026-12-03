import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';
import { baseConfig } from './helpers/baseConfig';

test.describe('CardView - FilterPanel API', () => {
  test('filterPanel.customizeText API', async ({ page }) => {
    await createWidget(page, 'dxCardView', (config) => ({
      ...config,
      ...{
        filterValue: ['title', '=', 'Mr.'],
        filterPanel: {
          ...config.filterPanel,
          customizeText(e) {
            if (e.text === '[Title] Equals \'Mr.\'') {
              return 'Men';
            }
            if (e.text === '[Title] Equals \'Mrs.\'') {
              return 'Women';
            }
            return e.text;
          },
        },
      },
    }), DEFAULT_SELECTOR, { arg: baseConfig });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await expect(cardView.getFilterPanel().getFilterText().element).toHaveText('Men');

    await page.evaluate(() => {
      (window as any).widget.option('filterPanel.customizeText', (e: { text: string }) => {
        if (e.text === '[Title] Equals \'Mr.\'') {
          return 'Not women';
        }
        if (e.text === '[Title] Equals \'Mrs.\'') {
          return 'Not men';
        }
        return e.text;
      });
    });

    await expect(cardView.getFilterPanel().getFilterText().element).toHaveText('Not women');
  });

  test('filterEnabled API', async ({ page }) => {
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

    await cardView.getFilterPanel().getFilterEnabledCheckbox().expectChecked(false);
    await expect(cardView.getCards()).toHaveCount(4);

    await cardView.apiOption('filterPanel.filterEnabled', true);

    await cardView.getFilterPanel().getFilterEnabledCheckbox().expectChecked();
    await expect(cardView.getCards()).toHaveCount(3);
  });

  test('filterPanel.texts API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      ...{
        filterValue: ['title', '=', 'Mr.'],
        filterPanel: {
          ...baseConfig.filterPanel,
          texts: {
            clearFilter: 'Custom Clear Filter',
            createFilter: 'Custom Create Filter',
            filterEnabledHint: 'Custom Filter Enabled Hint',
          },
        },
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const filterPanel = cardView.getFilterPanel();

    await expect(filterPanel.getFilterEnabledCheckbox().element).toHaveAttribute('title', 'Custom Filter Enabled Hint');
    await expect(filterPanel.getClearFilterButton().element).toHaveText('Custom Clear Filter');

    await cardView.apiOption('filterPanel.texts.clearFilter', 'Custom Clear Filter2');
    await cardView.apiOption('filterPanel.texts.filterEnabledHint', 'Custom Filter Enabled Hint2');

    await expect(filterPanel.getFilterEnabledCheckbox().element).toHaveAttribute('title', 'Custom Filter Enabled Hint2');
    await expect(filterPanel.getClearFilterButton().element).toHaveText('Custom Clear Filter2');

    await filterPanel.getClearFilterButton().element.click();
    await expect(filterPanel.getFilterText().element).toHaveText('Custom Create Filter');

    await cardView.apiOption('filterPanel.texts.createFilter', 'Custom Create Filter2');

    await expect(filterPanel.getFilterText().element).toHaveText('Custom Create Filter2');
  });

  test('filterPanel.visible API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      ...{
        filterValue: ['title', '=', 'Mr.'],
        filterPanel: {
          ...baseConfig.filterPanel,
          visible: false,
        },
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await expect(cardView.getFilterPanel().element).not.toBeAttached();

    await cardView.apiOption('filterPanel.visible', true);

    await expect(cardView.getFilterPanel().element).toBeAttached();
  });

  test('filterValue API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      ...{
        filterValue: ['title', '=', 'Mr.'],
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const filterText = cardView.getFilterPanel().getFilterText();

    await expect(filterText.element).toHaveText('[Title] Equals \'Mr.\'');

    await cardView.apiOption('filterValue', ['title', '=', 'Mrs.']);

    await expect(filterText.element).toHaveText('[Title] Equals \'Mrs.\'');
  });

  test('clearFilter API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      ...{
        filterValue: ['title', '=', 'Mr.'],
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const filterText = cardView.getFilterPanel().getFilterText();

    await expect(filterText.element).toHaveText('[Title] Equals \'Mr.\'');
    await expect(cardView.getCards()).toHaveCount(3);

    await cardView.apiClearFilter();

    await expect(filterText.element).toHaveText('Create Filter');
    await expect(cardView.getCards()).toHaveCount(4);
  });
});
