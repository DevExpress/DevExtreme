import type { InitNewCardEvent, Properties } from 'devextreme/ui/card_view';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';

interface Task {
  id: number;
  status: string;
  title: string;
}

test.describe('CardView - Editing', () => {
  test('should show default values in popup fields after onInitNewCard', async ({ page }) => {
    await createWidget(page, 'dxCardView', (): Properties<Task> => ({
      columns: [
        { dataField: 'id', caption: 'ID' },
        { dataField: 'title', caption: 'Task Title' },
        { dataField: 'status', caption: 'Status' },
      ],
      dataSource: [],
      keyExpr: 'id',
      editing: {
        allowAdding: true,
        form: {
          // @ts-expect-error item by name
          items: ['id', 'title', 'status'],
        },
      },
      onInitNewCard(e: InitNewCardEvent<Task>) {
        e.data.id = 10;
        e.data.status = 'Not Started';
        e.data.title = 'New Task';
      },
    }));

    const cardView = new CardView(page, DEFAULT_SELECTOR);
    await expect.poll(() => cardView.isReady()).toBe(true);

    await cardView.getToolbar().getAddButton().element.click();
    await expect.poll(() => cardView.isReady()).toBe(true);

    const popup = cardView.getEditingPopup();

    const idInput = popup.locator('input[name="id"]');
    const titleInput = popup.locator('input[name="title"]');
    const statusInput = popup.locator('input[name="status"]');

    await expect(idInput).toHaveValue('10');
    await expect(titleInput).toHaveValue('New Task');
    await expect(statusInput).toHaveValue('Not Started');
  });
});
