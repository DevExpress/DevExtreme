import { expect, test } from '../../fixtures';
import { DEFAULT_SELECTOR } from '../../helpers/const';
import { createWidget } from '../../helpers/createWidget';
import CardView from '../../models/cardView';

test.describe('CardView - Card Header', () => {
  test('cardHeader item with a named template should render the template content (T1328152)', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        { id: 1 },
      ],
      keyExpr: 'id',
      cardHeader: {
        visible: true,
        items: [
          { template: 'myTemplate' },
        ],
      },
      templatesRenderAsynchronously: true,
      integrationOptions: {
        templates: {
          myTemplate: {
            render(e: { container: Element; onRendered?: () => void }) {
              // eslint-disable-next-line no-restricted-syntax -- the template is asynchronous
              setTimeout(() => {
                $('<div>').text('custom_content').appendTo(e.container);
                e.onRendered?.();
              }, 100);
            },
          },
        },
      },
    }));

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await expect.poll(() => cardView.isReady()).toBe(true);

    await expect(cardView.getCard(0).getToolbarItemContent(0)).toHaveText('custom_content');
  });
});
