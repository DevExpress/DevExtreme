import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';

// TODO: Write integration test with filtering after filtering will be implemented
test.describe('HeaderFilter.LocalDataSource.Functional', () => {
  test('list should contain all column values', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      columns: ['A', 'B', 'C'],
      dataSource: [
        { A: 'A_0', B: 'B_0', C: 'C_0' },
        { A: 'A_1', B: 'B_1', C: 'C_1' },
        { A: 'A_2', B: 'B_2', C: 'C_2' },
        { A: 'A_3', B: 'B_3', C: 'C_3' },
        { A: 'A_4', B: 'B_4', C: 'C_4' },
      ],
      headerFilter: {
        visible: true,
      },
      height: 600,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const list = cardView.getHeaderFilterList();

    await expect(list.items).toHaveCount(5);

    for (let idx = 0; idx < 5; idx += 1) {
      await expect(list.getItem(idx).element).toHaveText(`A_${idx}`);
    }

    await cardView.element.click();
  });

  test('list should contain all column values from all pages', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      columns: ['A', 'B', 'C'],
      dataSource: [
        { A: 'A_0', B: 'B_0', C: 'C_0' },
        { A: 'A_1', B: 'B_1', C: 'C_1' },
        { A: 'A_2', B: 'B_2', C: 'C_2' },
        { A: 'A_3', B: 'B_3', C: 'C_3' },
        { A: 'A_4', B: 'B_4', C: 'C_4' },
      ],
      headerFilter: {
        visible: true,
      },
      paging: {
        pageSize: 1,
        pageIndex: 0,
      },
      height: 600,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const list = cardView.getHeaderFilterList();

    await expect(list.items).toHaveCount(5);

    for (let idx = 0; idx < 5; idx += 1) {
      await expect(list.getItem(idx).element).toHaveText(`A_${idx}`);
    }

    await cardView.element.click();
  });

  test('list should contain all values from computed column', async ({ page }) => {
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
          caption: 'Computed',
          allowFiltering: true,
          calculateFieldValue: (data: { A: string; B: string }) => `${data.A}_${data.B}`,
        },
      ],
      headerFilter: {
        visible: true,
      },
      height: 600,
    }));

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const list = cardView.getHeaderFilterList();

    await expect(list.items).toHaveCount(5);

    for (let idx = 0; idx < 3; idx += 1) {
      await expect(list.getItem(idx).element).toHaveText(`A_${idx}_B_${idx}`);
    }

    await cardView.element.click();
  });

  test('should support custom dataSource', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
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
          headerFilter: {
            dataSource: [
              { text: 'CUSTOM_0', value: 0 },
              { text: 'CUSTOM_1', value: 1 },
              { text: 'CUSTOM_2', value: 2 },
            ],
          },
        },
        'B',
        'C',
      ],
      headerFilter: {
        visible: true,
      },
      height: 600,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const list = cardView.getHeaderFilterList();

    await expect(list.items).toHaveCount(3);

    for (let idx = 0; idx < 3; idx += 1) {
      await expect(list.getItem(idx).element).toHaveText(`CUSTOM_${idx}`);
    }

    await cardView.element.click();
  });

  test('should update column options with filterType and values (regular selection)', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      columns: ['A', 'B', 'C'],
      dataSource: [
        { A: 'A_0', B: 'B_0', C: 'C_0' },
        { A: 'A_1', B: 'B_1', C: 'C_1' },
        { A: 'A_2', B: 'B_2', C: 'C_2' },
        { A: 'A_3', B: 'B_3', C: 'C_3' },
        { A: 'A_4', B: 'B_4', C: 'C_4' },
      ],
      headerFilter: {
        visible: true,
      },
      height: 600,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const popup = cardView.getHeaderFilterPopup();
    const list = cardView.getHeaderFilterList();

    const okBtn = popup.getButton(0);
    const firstItem = list.getItem(0);
    const secondItem = list.getItem(1);

    await firstItem.element.click();
    await secondItem.element.click();
    await okBtn.element.click();

    await expect.poll(() => cardView.apiColumnOption('A', 'filterType')).toEqual(undefined);
    await expect.poll(() => cardView.apiColumnOption('A', 'filterValues')).toEqual(['A_0', 'A_1']);

    await cardView.element.click();
  });

  test('should update column options with filterType and values (selectAll case #0)', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      columns: ['A', 'B', 'C'],
      dataSource: [
        { A: 'A_0', B: 'B_0', C: 'C_0' },
        { A: 'A_1', B: 'B_1', C: 'C_1' },
        { A: 'A_2', B: 'B_2', C: 'C_2' },
        { A: 'A_3', B: 'B_3', C: 'C_3' },
        { A: 'A_4', B: 'B_4', C: 'C_4' },
      ],
      headerFilter: {
        visible: true,
      },
      height: 600,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const popup = cardView.getHeaderFilterPopup();
    const list = cardView.getHeaderFilterList();

    const okBtn = popup.getButton(0);
    const selectAllCheckbox = list.selectAll.element;

    await selectAllCheckbox.click();
    await okBtn.element.click();

    await expect.poll(() => cardView.apiColumnOption('A', 'filterType')).toEqual('exclude');
    await expect.poll(() => cardView.apiColumnOption('A', 'filterValues')).toEqual(null);

    await cardView.element.click();
  });

  test('should update column options with filterType and values (selectAll case #1)', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      columns: ['A', 'B', 'C'],
      dataSource: [
        { A: 'A_0', B: 'B_0', C: 'C_0' },
        { A: 'A_1', B: 'B_1', C: 'C_1' },
        { A: 'A_2', B: 'B_2', C: 'C_2' },
        { A: 'A_3', B: 'B_3', C: 'C_3' },
        { A: 'A_4', B: 'B_4', C: 'C_4' },
      ],
      headerFilter: {
        visible: true,
      },
      height: 600,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const popup = cardView.getHeaderFilterPopup();
    const list = cardView.getHeaderFilterList();

    const okBtn = popup.getButton(0);
    const selectAllCheckbox = list.selectAll.element;
    const firstItem = list.getItem(2);
    const secondItem = list.getItem(3);

    await selectAllCheckbox.click();
    await firstItem.element.click();
    await secondItem.element.click();
    await okBtn.element.click();

    await expect.poll(() => cardView.apiColumnOption('A', 'filterType')).toEqual('exclude');
    await expect.poll(() => cardView.apiColumnOption('A', 'filterValues')).toEqual(['A_2', 'A_3']);

    await cardView.element.click();
  });

  test('should apply filter from options (type: "include" by default)', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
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
          filterValues: ['A_0', 'A_1'],
        },
        'B',
        'C',
      ],
      headerFilter: {
        visible: true,
      },
      height: 600,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const list = cardView.getHeaderFilterList();

    const firstItem = list.getItem(0);
    const secondItem = list.getItem(1);
    const thirdItem = list.getItem(2);

    await firstItem.checkBox.expectChecked();
    await secondItem.checkBox.expectChecked();
    await thirdItem.checkBox.expectChecked(false);

    await cardView.element.click();
  });

  test('should apply filter from options (type: "include")', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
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
          filterValues: ['A_0', 'A_1'],
          filterType: 'include',
        },
        'B',
        'C',
      ],
      headerFilter: {
        visible: true,
      },
      height: 600,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const list = cardView.getHeaderFilterList();

    const firstItem = list.getItem(0);
    const secondItem = list.getItem(1);
    const thirdItem = list.getItem(2);

    await firstItem.checkBox.expectChecked();
    await secondItem.checkBox.expectChecked();
    await thirdItem.checkBox.expectChecked(false);

    await cardView.element.click();
  });

  test('should apply filter from options (type: "exclude")', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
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
          filterValues: ['A_2', 'A_3', 'A_4'],
          filterType: 'exclude',
        },
        'B',
        'C',
      ],
      headerFilter: {
        visible: true,
      },
      height: 600,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await expect(cardView.getHeaderFilterPopup().element).not.toBeVisible();

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const list = cardView.getHeaderFilterList();

    const firstItem = list.getItem(0);
    const secondItem = list.getItem(1);
    const thirdItem = list.getItem(2);

    await firstItem.checkBox.expectChecked();
    await secondItem.checkBox.expectChecked();
    await thirdItem.checkBox.expectChecked(false);

    await cardView.element.click();
  });

  test('should process groupInterval option', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [
        { id: 0, A: 'A_0' },
        { id: 1, A: 'A_1' },
        { id: 2, A: 'A_2' },
        { id: 3, A: 'A_3' },
        { id: 4, A: 'A_4' },
        { id: 5, A: 'A_4' },
        { id: 6, A: 'A_4' },
        { id: 7, A: 'A_4' },
        { id: 8, A: 'A_4' },
        { id: 9, A: 'A_4' },
      ],
      columns: [
        {
          dataField: 'id',
          dataType: 'number',
          headerFilter: {
            groupInterval: 5,
          },
        },
        'A',
      ],
      headerFilter: {
        visible: true,
      },
      height: 600,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const expectedTexts = [
      '0 - 5',
      '5 - 10',
    ];

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const list = cardView.getHeaderFilterList();

    await expect(list.items).toHaveCount(expectedTexts.length);

    for (let idx = 0; idx < expectedTexts.length; idx += 1) {
      await expect(list.getItem(idx).element).toHaveText(expectedTexts[idx]);
    }

    await cardView.element.click();
  });

  test('should not update column options if popup cancel btn clicked', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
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
          filterValues: ['A_4'],
        },
        'B',
        'C',
      ],
      headerFilter: {
        visible: true,
      },
      height: 600,
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();
    await filterIcon.click();

    const popup = cardView.getHeaderFilterPopup();
    const list = cardView.getHeaderFilterList();

    const cancelBtn = popup.getButton(1);
    const firstItem = list.getItem(0);
    const secondItem = list.getItem(1);

    await firstItem.element.click();
    await secondItem.element.click();
    await cancelBtn.element.click();

    await expect.poll(() => cardView.apiColumnOption('A', 'filterType')).toEqual(undefined);
    await expect.poll(() => cardView.apiColumnOption('A', 'filterValues')).toEqual(['A_4']);

    await cardView.element.click();
  });
});
