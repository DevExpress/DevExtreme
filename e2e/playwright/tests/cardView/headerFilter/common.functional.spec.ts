import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';
import FilterBuilder from '../../../models/filterBuilder';
import { typeText } from '../../dataGrid/helpers/typeText';
import { baseConfig } from './helpers/baseConfig';

test.describe('HeaderFilter.Common.Functional', () => {
  test('should support custom translations', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        { A: 'A_0', B: 'B_0', C: 'C_0' },
        { A: 'A_1', B: 'B_1', C: 'C_1' },
        { A: 'A_2', B: 'B_2', C: 'C_2' },
        { A: 'A_3', B: 'B_3', C: 'C_3' },
        { A: 'A_4', B: 'B_4', C: 'C_4' },
      ],
      columns: [
        {
          dataField: 'A',
          calculateFieldValue: () => undefined,
        },
        'B',
        'C',
      ],
      headerFilter: {
        visible: true,
        texts: {
          ok: 'TEST_OK',
          cancel: 'TEST_CANCEL',
          emptyValue: 'TEST_EMPTY',
        },
      },
      height: 600,
    }));

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const popup = cardView.getHeaderFilterPopup();
    const list = cardView.getHeaderFilterList();
    const doneBtn = popup.getButton(0);
    const closeBtn = popup.getButton(1);
    const firstItem = list.getItem(0);

    await expect(doneBtn.text).toHaveText('TEST_OK');
    await expect(closeBtn.text).toHaveText('TEST_CANCEL');
    await expect(firstItem.element).toHaveText('TEST_EMPTY');

    await cardView.element.click();
  });

  test('Filtering different data types', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      ...{
        columns: [
          {
            dataField: 'id',
            dataType: 'number',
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
          {
            dataField: 'birthDate',
            dataType: 'date',
            groupInterval: 'day',
          },
          {
            dataField: 'hasOrders',
            dataType: 'boolean',
          },
        ],
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const headerPanel = cardView.getHeaderPanel();

    const list = cardView.getHeaderFilterList();
    const firstItem = list.getItem(0);

    const treeView = cardView.getHeaderFilterTreeView();

    const popup = cardView.getHeaderFilterPopup();
    const doneBtn = popup.getButton(0);

    // Number type
    await headerPanel.getHeaderItem(0).getFilterIcon().click();
    await firstItem.element.click();
    await doneBtn.element.click();
    await expect(cardView.getCards()).toHaveCount(1);
    await expect(cardView.getCard(0).getFieldValueCell('Id')).toHaveText('1');
    await cardView.apiClearFilter();

    // String type
    await headerPanel.getHeaderItem(1).getFilterIcon().click();
    await firstItem.element.click();
    await doneBtn.element.click();
    await expect(cardView.getCards()).toHaveCount(3);
    await expect(cardView.getCard(0).getFieldValueCell('Id')).toHaveText('1');
    await expect(cardView.getCard(1).getFieldValueCell('Id')).toHaveText('3');
    await expect(cardView.getCard(2).getFieldValueCell('Id')).toHaveText('4');
    await cardView.apiClearFilter();

    // Date type
    await headerPanel.getHeaderItem(4).getFilterIcon().click();
    await expect.poll(() => treeView.getNodes().count()).toBeGreaterThanOrEqual(1);
    await treeView.getNode(0).getExpandButton().click();
    await expect.poll(() => treeView.getNodes().count()).toBeGreaterThanOrEqual(2);
    await treeView.getNode(1).getExpandButton().click();
    await expect.poll(() => treeView.getNodes().count()).toBeGreaterThanOrEqual(3);
    await treeView.getNode(2).getCheckBox().element.click();
    await doneBtn.element.click();
    await expect(cardView.getCards()).toHaveCount(1);
    await expect(cardView.getCard(0).getFieldValueCell('Id')).toHaveText('2');
    await cardView.apiClearFilter();

    // Boolean type
    await headerPanel.getHeaderItem(5).getFilterIcon().click();
    await firstItem.element.click();
    await doneBtn.element.click();
    await expect(cardView.getCards()).toHaveCount(2);
    await expect(cardView.getCard(0).getFieldValueCell('Id')).toHaveText('2');
    await expect(cardView.getCard(1).getFieldValueCell('Id')).toHaveText('4');
    await cardView.apiClearFilter();
  });

  test('Should apply filter to values in another column', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const popup = cardView.getHeaderFilterPopup();
    const doneBtn = popup.getButton(0);
    const cancelBtn = popup.getButton(1);

    await cardView.getHeaderPanel().getHeaderItem(0).getFilterIcon().click();
    await expect(cardView.getHeaderFilterList().items).toHaveCount(4);
    await cancelBtn.element.click();

    await cardView.getHeaderPanel().getHeaderItem(1).getFilterIcon().click();
    await cardView.getHeaderFilterList().getItem(0).element.click();
    await doneBtn.element.click();

    await expect(cardView.getCards()).toHaveCount(3);

    await cardView.getHeaderPanel().getHeaderItem(0).getFilterIcon().click();
    await expect(cardView.getHeaderFilterList().items).toHaveCount(3);
  });

  test('Filter values should not filter themselves', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const popup = cardView.getHeaderFilterPopup();
    const doneBtn = popup.getButton(0);
    const cancelBtn = popup.getButton(1);

    await cardView.getHeaderPanel().getHeaderItem(0).getFilterIcon().click();
    await expect(cardView.getHeaderFilterList().items).toHaveCount(4);
    await cancelBtn.element.click();

    await cardView.getHeaderPanel().getHeaderItem(1).getFilterIcon().click();
    await cardView.getHeaderFilterList().getItem(0).element.click();
    await doneBtn.element.click();
    await expect(cardView.getCards()).toHaveCount(3);

    await cardView.getHeaderPanel().getHeaderItem(0).getFilterIcon().click();
    await expect(cardView.getHeaderFilterList().items).toHaveCount(3);
    await cardView.getHeaderFilterList().getItem(0).element.click();
    await doneBtn.element.click();
    await expect(cardView.getCards()).toHaveCount(1);

    await cardView.getHeaderPanel().getHeaderItem(0).getFilterIcon().click();
    await expect(cardView.getHeaderFilterList().items).toHaveCount(3);
  });

  test('Filter values should be filtered by SearchPanel', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      ...{
        searchPanel: {
          visible: true,
        },
      },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const popup = cardView.getHeaderFilterPopup();
    const cancelBtn = popup.getButton(1);

    await cardView.getHeaderPanel().getHeaderItem(0).getFilterIcon().click();
    await expect(cardView.getHeaderFilterList().items).toHaveCount(4);
    await cancelBtn.element.click();

    await typeText(cardView.getSearchBox().input, 'rt');
    await expect(cardView.getCards()).toHaveCount(2);

    await cardView.getHeaderPanel().getHeaderItem(0).getFilterIcon().click();
    await expect(cardView.getHeaderFilterList().items).toHaveCount(2);
    await expect(cardView.getHeaderFilterList().getItem(0).element).toHaveText('1');
    await expect(cardView.getHeaderFilterList().getItem(1).element).toHaveText('3');
  });

  test('The item\'s selection state should be correct if a custom data source is specified', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      columns: [
        {
          dataField: 'id',
          filterValues: [1],
          headerFilter: {
            dataSource: [{
              text: 'Test1',
              value: 1,
            }, {
              text: 'Test2',
              value: 2,
            }],
          },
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

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await cardView.getHeaderPanel().getHeaderItem(0).getFilterIcon().click();

    const firstHeaderFilterItem = cardView.getHeaderFilterList().getItem(0);

    // assert
    await expect(cardView.getHeaderFilterList().items).toHaveCount(2);
    await expect(firstHeaderFilterItem.element).toHaveText('Test1');
    await firstHeaderFilterItem.expectSelected();
  });

  test('The item\'s selection state should be correct after search', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      headerFilter: {
        visible: true,
        search: {
          enabled: true,
        },
      },
    });

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await cardView.getHeaderPanel().getHeaderItem(0).getFilterIcon().click();

    const headerFilterList = cardView.getHeaderFilterList();

    // assert
    await expect(headerFilterList.items).toHaveCount(4);

    const firstHeaderFilterItem = headerFilterList.getItem(0);

    // act
    await firstHeaderFilterItem.element.click();

    // assert
    await firstHeaderFilterItem.expectSelected();

    // act
    await typeText(headerFilterList.searchInput, '1');

    // assert
    await expect(headerFilterList.items).toHaveCount(1);
    await headerFilterList.getItem(0).expectSelected();
  });

  test('The item\'s selection state should be correct after resetting the search', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      headerFilter: {
        visible: true,
        search: {
          enabled: true,
        },
      },
    });

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await cardView.getHeaderPanel().getHeaderItem(0).getFilterIcon().click();

    const headerFilterList = cardView.getHeaderFilterList();

    // assert
    await expect(headerFilterList.items).toHaveCount(4);

    // act
    await typeText(headerFilterList.searchInput, '1');

    // assert
    await expect(headerFilterList.items).toHaveCount(1);

    const firstHeaderFilterItem = headerFilterList.getItem(0);

    // act
    await firstHeaderFilterItem.element.click();

    // assert
    await firstHeaderFilterItem.expectSelected();

    // act
    await headerFilterList.searchInput.click();
    await headerFilterList.searchInput.selectText();
    await page.keyboard.press('Backspace');

    // assert
    await expect(headerFilterList.items).toHaveCount(4);
    await headerFilterList.getItem(0).expectSelected();
  });

  test('FilterBuilder should work with custom headerFilter data source', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      columns: [
        {
          dataField: 'id',
          headerFilter: {
            dataSource: [
              { value: 1, text: '1' },
              { value: 2, text: '2' },
              { value: 3, text: '3' },
            ],
          },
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
      filterPanel: { visible: true },
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const IS_ANY_OPERATION_ITEM_INDEX = 9;
    const ADD_CONDITION_ITEM_INDEX = 0;

    await cardView.getHeaderPanel().getHeaderItem(0).getFilterIcon().click();

    await expect(cardView.getHeaderFilterList().items).toHaveCount(3);
    await cardView.getHeaderFilterPopup().getOkButton().element.click();

    const filterBuilderPopup = await cardView.getFilterPanel().openFilterBuilderPopup();
    const filterBuilder = filterBuilderPopup.getFilterBuilder();

    await filterBuilder.getAddButton().click();
    await expect(FilterBuilder.getPopupTreeView(page)).toBeVisible();
    await FilterBuilder.getPopupTreeViewNode(page, ADD_CONDITION_ITEM_INDEX).click();
    await filterBuilder.getField(0, 'itemOperation').element.click();
    await FilterBuilder.getPopupTreeViewNode(page, IS_ANY_OPERATION_ITEM_INDEX).click();
    await filterBuilder.getField(0, 'itemValue').element.click();
    await cardView.getHeaderFilterList().getItem(1).element.click();
    await cardView.getHeaderFilterList().getItem(2).element.click();
    await cardView.getHeaderFilterPopup().getOkButton().element.click();
    await filterBuilderPopup.asPopup().getOkButton().element.click();

    await expect(cardView.getCards()).toHaveCount(2);
    await expect(cardView.getCard(0).getFieldValueCell('Id')).toHaveText('2');
    await expect(cardView.getCard(1).getFieldValueCell('Id')).toHaveText('3');
  });

  test('Filtering should work when a custom data source is specified as an array of filter expressions', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      remoteOperations: true, // NOTE: for more easy match of selector. If local, selector is func
      columns: [
        {
          dataField: 'id',
          headerFilter: {
            dataSource: [
              { value: ['id', '=', 1], text: '1' },
              { value: ['id', '=', 2], text: '2' },
            ],
          },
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

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await cardView.getHeaderPanel().getHeaderItem(0).getFilterIcon().click();

    // assert
    await expect(cardView.getHeaderFilterList().items).toHaveCount(2);

    // act
    await cardView.getHeaderFilterList().getItem(0).element.click();
    await cardView.getHeaderFilterPopup().getOkButton().element.click();

    // assert
    await expect(cardView.getCards()).toHaveCount(1);
    await expect.poll(() => cardView.apiGetCombinedFilter()).toEqual(['id', '=', 1]);
  });

  test('Filtering should work with computed column', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        { id: 0 }, { id: 1 }, { id: 2 }, { id: 3 },
      ],
      keyExpr: 'id',
      headerFilter: { visible: true },
      columns: [
        {
          caption: 'Computed',
          allowFiltering: true,
          calculateFieldValue: ({ id }) => `str_${id}`,
        },
      ],
    }));

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await cardView.getHeaderPanel().getHeaderItem(0).getFilterIcon().click();

    await expect(cardView.getHeaderFilterList().items).toHaveCount(4);

    await cardView.getHeaderFilterList().getItem(0).element.click();
    await cardView.getHeaderFilterPopup().getOkButton().element.click();

    await expect(cardView.getCards()).toHaveCount(1);
    await expect(cardView.getCard(0).getFieldValueCell('Computed')).toHaveText('str_0');

    await cardView.getHeaderPanel().getHeaderItem(0).getFilterIcon().click();
    await cardView.getHeaderFilterList().getItem(2).element.click();
    await cardView.getHeaderFilterPopup().getOkButton().element.click();

    await expect(cardView.getCards()).toHaveCount(2);
    await expect(cardView.getCard(0).getFieldValueCell('Computed')).toHaveText('str_0');
    await expect(cardView.getCard(1).getFieldValueCell('Computed')).toHaveText('str_2');
  });

  test('The item\'s selection state should be correct when a custom data source is specified as an array of filter expressions', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      ...baseConfig,
      remoteOperations: true, // NOTE: for more easy match of selector. If local, selector is func
      columns: [
        {
          dataField: 'id',
          filterValues: [['id', '=', 1]],
          headerFilter: {
            dataSource: [
              { value: ['id', '=', 1], text: '1' },
              { value: ['id', '=', 2], text: '2' },
            ],
          },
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

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);

    // assert
    await expect(cardView.getCards()).toHaveCount(1);
    await expect.poll(() => cardView.apiGetCombinedFilter()).toEqual(['id', '=', 1]);

    // act
    await cardView.getHeaderPanel().getHeaderItem(0).getFilterIcon().click();

    const firstHeaderFilterItem = cardView.getHeaderFilterList().getItem(0);

    // assert
    await expect(cardView.getHeaderFilterList().items).toHaveCount(2);
    await expect(firstHeaderFilterItem.element).toHaveText('1');
    await firstHeaderFilterItem.expectSelected();
  });
});
