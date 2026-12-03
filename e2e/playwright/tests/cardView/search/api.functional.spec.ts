import type { Locator } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';
import { typeText } from '../../dataGrid/helpers/typeText';
import { baseConfig } from './helpers/baseConfig';

const getWidth = (element: Locator): Promise<number> => element.evaluate(
  (node) => node.getBoundingClientRect().width,
);

test.describe('CardView - SearchPanel API', () => {
  test('searchPanel.visible API', async ({ page }) => {
    await createWidget(page, 'dxCardView', baseConfig);

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const searchBox = cardView.getSearchBox();

    await expect(searchBox.element).toBeAttached();

    await cardView.apiOption('searchPanel.visible', false);

    await expect(searchBox.element).not.toBeAttached();

    await cardView.apiOption('searchPanel.visible', true);

    await expect(searchBox.element).toBeAttached();
  });

  test('searchPanel.width API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      searchPanel: {
        ...baseConfig.searchPanel,
        width: 300,
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const searchBox = cardView.getSearchBox();

    await expect.poll(() => getWidth(searchBox.element)).toBe(300);

    await cardView.apiOption('searchPanel.width', 200);

    await expect.poll(() => getWidth(searchBox.element)).toBe(200);
  });

  test('searchPanel.placeholder API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      searchPanel: {
        ...baseConfig.searchPanel,
        placeholder: 'Test placeholder',
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const searchBox = cardView.getSearchBox();

    await expect(searchBox.input).toHaveAttribute('placeholder', 'Test placeholder');

    await cardView.apiOption('searchPanel.placeholder', 'Test placeholder 2');

    await expect(searchBox.input).toHaveAttribute('placeholder', 'Test placeholder 2');
  });

  test('searchPanel.text API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      searchPanel: {
        ...baseConfig.searchPanel,
        text: 'rt',
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const searchBox = cardView.getSearchBox();

    await expect(searchBox.input).toHaveValue('rt');

    await cardView.apiOption('searchPanel.text', '');

    await expect(searchBox.input).toHaveValue('');
  });

  test('searchPanel.text API from UI', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      searchPanel: {
        ...baseConfig.searchPanel,
        text: '',
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const searchBox = cardView.getSearchBox().input;

    await typeText(searchBox, 'rt');
    await expect.poll(() => cardView.apiOption('searchPanel.text')).toBe('rt');
  });

  test('searchPanel.searchVisibleColumnsOnly API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      columns: [
        {
          dataField: 'id',
          visible: false,
        },
        {
          dataField: 'title',
        },
        {
          dataField: 'name',
        },
        {
          dataField: 'lastName',
        },
      ],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const searchInput = cardView.getSearchBox().input;

    await expect(cardView.getCards()).toHaveCount(4);
    await typeText(searchInput, '2');
    await expect(cardView.getCards()).toHaveCount(1);

    await cardView.apiOption('searchPanel.searchVisibleColumnsOnly', true);

    await expect(cardView.getCards()).toHaveCount(0);
  });

  test('searchPanel.highlightSearchText API', async ({ page }) => {
    await createWidget(page, 'dxCardView', baseConfig);

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const searchInput = cardView.getSearchBox().input;

    await expect(cardView.getCards()).toHaveCount(4);
    await typeText(searchInput, 'rt');
    await expect(cardView.getCards()).toHaveCount(2);
    await expect(cardView.getCard(0).getHighlightedTexts()).toHaveCount(1);
    await expect(cardView.getCard(0).getHighlightedTexts().nth(0)).toHaveText('rt');
    await expect(cardView.getCard(0).getFieldValueCell('Last Name')).toHaveText('Heart');

    await cardView.apiOption('searchPanel.highlightSearchText', false);

    await expect(cardView.getCards()).toHaveCount(2);
    await expect(cardView.getCard(0).getHighlightedTexts()).toHaveCount(0);
  });

  test('searchPanel.highlightCaseSensitive API', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      searchPanel: {
        ...baseConfig.searchPanel,
        highlightCaseSensitive: true,
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const searchInput = cardView.getSearchBox().input;

    await expect(cardView.getCards()).toHaveCount(4);
    await typeText(searchInput, 'rt');
    await expect(cardView.getCards()).toHaveCount(2);
    await expect(cardView.getCard(0).getHighlightedTexts()).toHaveCount(1);
    await expect(cardView.getCard(0).getHighlightedTexts().nth(0)).toHaveText('rt');
    await expect(cardView.getCard(0).getFieldValueCell('Last Name')).toHaveText('Heart');

    await typeText(searchInput, 'RT', { replace: true });
    await expect(cardView.getCards()).toHaveCount(2);
    await expect(cardView.getCard(0).getHighlightedTexts()).toHaveCount(0);

    await cardView.apiOption('searchPanel.highlightCaseSensitive', false);

    await expect(cardView.getCard(0).getHighlightedTexts()).toHaveCount(1);
    await expect(cardView.getCard(0).getHighlightedTexts().nth(0)).toHaveText('rt');
    await expect(cardView.getCard(0).getFieldValueCell('Last Name')).toHaveText('Heart');
  });
});
