import { expect, test } from '../../../fixtures';
import { mockApi } from '../../../helpers/apiMock';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget, disposeWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';
import { typeText } from '../../../helpers/typeText';
import { remoteApiIdGroupMock, remoteApiMock, remoteData } from '../helpers/remoteApiMock';

const REMOTE_OPERATIONS = ['auto', true, false] as const;

test.describe('HeaderFilter.RemoteDataSource.Functional', () => {
  test('list should contain loaded items', async ({ page }) => {
    await mockApi(page, remoteApiMock);

    for (const remoteOperations of REMOTE_OPERATIONS) {
      await test.step(`remote operations: ${remoteOperations}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', (operations) => ({
          dataSource: {
            store: (window as any).DevExpress.data.AspNet.createStore({
              key: 'id',
              loadUrl: 'https://api/data',
            }),
          },
          columns: ['A', 'B', 'C'],
          remoteOperations: operations,
          headerFilter: {
            visible: true,
          },
          height: 600,
        }), DEFAULT_SELECTOR, { arg: remoteOperations });

        const cardView = new CardView(page, DEFAULT_SELECTOR);

        const filterIcon = cardView
          .getHeaderPanel()
          .getHeaderItem()
          .getFilterIcon();
        await filterIcon.click();

        const list = cardView.getHeaderFilterList();

        await expect(list.items).toHaveCount(remoteData.length);

        for (let idx = 0; idx < remoteData.length; idx += 1) {
          await expect(list.getItem(idx).element).toHaveText(remoteData[idx].A);
        }

        await cardView.element.click();
      });
    }
  });

  test('should support custom dataSource', async ({ page }) => {
    await mockApi(page, remoteApiMock);

    for (const remoteOperations of REMOTE_OPERATIONS) {
      await test.step(`remote operations: ${remoteOperations}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', (operations) => ({
          dataSource: {
            store: (window as any).DevExpress.data.AspNet.createStore({
              key: 'id',
              loadUrl: 'https://api/data',
            }),
          },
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
          remoteOperations: operations,
          headerFilter: {
            visible: true,
          },
          height: 600,
        }), DEFAULT_SELECTOR, { arg: remoteOperations });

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
    }
  });

  test('should update column options with filterType and values (regular selection)', async ({ page }) => {
    await mockApi(page, remoteApiMock);

    for (const remoteOperations of REMOTE_OPERATIONS) {
      await test.step(`remote operations: ${remoteOperations}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', (operations) => ({
          dataSource: {
            store: (window as any).DevExpress.data.AspNet.createStore({
              key: 'id',
              loadUrl: 'https://api/data',
            }),
          },
          columns: ['A', 'B', 'C'],
          remoteOperations: operations,
          headerFilter: {
            visible: true,
          },
          height: 600,
        }), DEFAULT_SELECTOR, { arg: remoteOperations });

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
    }
  });

  test('should update column options with filterType and values (selectAll case #0)', async ({ page }) => {
    await mockApi(page, remoteApiMock);

    for (const remoteOperations of REMOTE_OPERATIONS) {
      await test.step(`remote operations: ${remoteOperations}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', (operations) => ({
          dataSource: {
            store: (window as any).DevExpress.data.AspNet.createStore({
              key: 'id',
              loadUrl: 'https://api/data',
            }),
          },
          columns: ['A', 'B', 'C'],
          remoteOperations: operations,
          headerFilter: {
            visible: true,
          },
          height: 600,
        }), DEFAULT_SELECTOR, { arg: remoteOperations });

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
    }
  });

  test('should update column options with filterType and values (selectAll case #1)', async ({ page }) => {
    await mockApi(page, remoteApiMock);

    for (const remoteOperations of REMOTE_OPERATIONS) {
      await test.step(`remote operations: ${remoteOperations}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', (operations) => ({
          dataSource: {
            store: (window as any).DevExpress.data.AspNet.createStore({
              key: 'id',
              loadUrl: 'https://api/data',
            }),
          },
          columns: ['A', 'B', 'C'],
          remoteOperations: operations,
          headerFilter: {
            visible: true,
          },
          height: 600,
        }), DEFAULT_SELECTOR, { arg: remoteOperations });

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
    }
  });

  test('should apply filter from options (type: "include" by default)', async ({ page }) => {
    await mockApi(page, remoteApiMock);

    for (const remoteOperations of REMOTE_OPERATIONS) {
      await test.step(`remote operations: ${remoteOperations}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', (operations) => ({
          dataSource: {
            store: (window as any).DevExpress.data.AspNet.createStore({
              key: 'id',
              loadUrl: 'https://api/data',
            }),
          },
          columns: [
            {
              dataField: 'A',
              filterValues: ['A_0', 'A_1'],
            },
            'B',
            'C',
          ],
          remoteOperations: operations,
          headerFilter: {
            visible: true,
          },
          height: 600,
        }), DEFAULT_SELECTOR, { arg: remoteOperations });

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
    }
  });

  test('should apply filter from options (type: "include")', async ({ page }) => {
    await mockApi(page, remoteApiMock);

    for (const remoteOperations of REMOTE_OPERATIONS) {
      await test.step(`remote operations: ${remoteOperations}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', (operations) => ({
          dataSource: {
            store: (window as any).DevExpress.data.AspNet.createStore({
              key: 'id',
              loadUrl: 'https://api/data',
            }),
          },
          columns: [
            {
              dataField: 'A',
              filterValues: ['A_0', 'A_1'],
              filterType: 'include',
            },
            'B',
            'C',
          ],
          remoteOperations: operations,
          headerFilter: {
            visible: true,
          },
          height: 600,
        }), DEFAULT_SELECTOR, { arg: remoteOperations });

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
    }
  });

  test('should apply filter from options (type: "exclude")', async ({ page }) => {
    await mockApi(page, remoteApiMock);

    for (const remoteOperations of REMOTE_OPERATIONS) {
      await test.step(`remote operations: ${remoteOperations}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', (operations) => ({
          dataSource: {
            store: (window as any).DevExpress.data.AspNet.createStore({
              key: 'id',
              loadUrl: 'https://api/data',
            }),
          },
          columns: [
            {
              dataField: 'A',
              filterValues: ['A_2', 'A_3', 'A_4'],
              filterType: 'exclude',
            },
            'B',
            'C',
          ],
          remoteOperations: operations,
          headerFilter: {
            visible: true,
          },
          height: 600,
        }), DEFAULT_SELECTOR, { arg: remoteOperations });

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
    }
  });

  test('should process groupInterval option', async ({ page }) => {
    await mockApi(page, remoteApiIdGroupMock);

    for (const remoteOperations of REMOTE_OPERATIONS) {
      await test.step(`remote operations: ${remoteOperations}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', (operations) => ({
          dataSource: {
            store: (window as any).DevExpress.data.AspNet.createStore({
              key: 'id',
              loadUrl: 'https://api/data',
            }),
          },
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
          remoteOperations: operations,
          headerFilter: {
            visible: true,
          },
          height: 600,
        }), DEFAULT_SELECTOR, { arg: remoteOperations });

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
    }
  });

  test('should not update column options if popup cancel btn clicked', async ({ page }) => {
    await mockApi(page, remoteApiMock);

    for (const remoteOperations of REMOTE_OPERATIONS) {
      await test.step(`remote operations: ${remoteOperations}`, async () => {
        await disposeWidget(page);
        await createWidget(page, 'dxCardView', (operations) => ({
          dataSource: {
            store: (window as any).DevExpress.data.AspNet.createStore({
              key: 'id',
              loadUrl: 'https://api/data',
            }),
          },
          columns: [
            {
              dataField: 'A',
              filterValues: ['A_4'],
            },
            'B',
            'C',
          ],
          remoteOperations: operations,
          headerFilter: {
            visible: true,
          },
          height: 600,
        }), DEFAULT_SELECTOR, { arg: remoteOperations });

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
    }
  });

  test('remote operations: true -> should load data for each search value in header filter', async ({ page }) => {
    await mockApi(page, remoteApiMock);
    await createWidget(page, 'dxCardView', () => ({
      dataSource: {
        store: (window as any).DevExpress.data.AspNet.createStore({
          key: 'id',
          loadUrl: 'https://api/data',
        }),
      },
      columns: ['A'],
      remoteOperations: true,
      headerFilter: {
        visible: true,
        search: {
          enabled: true,
        },
      },
      height: 600,
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const filterIcon = cardView
      .getHeaderPanel()
      .getHeaderItem()
      .getFilterIcon();

    // act
    await filterIcon.click();

    // assert
    const list = cardView.getHeaderFilterList();
    await expect(list.items).toHaveCount(10);

    // act
    await typeText(list.searchInput, 'A_1');

    // assert
    await expect(list.items).toHaveCount(1);
    await expect(list.getItem(0).element).toHaveText('A_1');

    // act
    await typeText(list.searchInput, '1');

    // assert
    await expect(list.items).toHaveCount(0);
  });
});
