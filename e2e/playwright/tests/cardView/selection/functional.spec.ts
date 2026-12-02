import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import CardView from '../../../models/cardView';
import { triggerHold } from '../helpers/triggerHold';

test.describe('Selection.Functional', () => {
  test('Single mode: select a first card -> select a second card -> deselect a second card', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selection: {
        mode: 'single',
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(0);
    const secondCard = cardView.getCard(1);

    // act
    await firstCard.element.click();

    // assert
    await firstCard.expectSelected();

    // act
    await secondCard.element.click();

    // assert
    await firstCard.expectSelected(false);
    await secondCard.expectSelected();

    // act
    await secondCard.element.click({ modifiers: ['Control'] });

    // assert
    await firstCard.expectSelected(false);
    await secondCard.expectSelected(false);
  });

  test('Multiple mode with showCheckBoxesMode=\'always\': select a first card -> select a second card -> deselect a first card -> deselect a second card', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selection: {
        mode: 'multiple',
        showCheckBoxesMode: 'always',
        allowSelectAll: true,
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(0);
    const firstSelectCheckbox = firstCard.getSelectCheckbox();
    const secondCard = cardView.getCard(1);
    const secondSelectCheckbox = secondCard.getSelectCheckbox();

    // act
    await firstSelectCheckbox.click();

    // assert
    await firstCard.expectSelected();

    // act
    await secondSelectCheckbox.click();

    // assert
    await firstCard.expectSelected();
    await secondCard.expectSelected();

    // act
    await firstSelectCheckbox.click();

    // assert
    await firstCard.expectSelected(false);
    await secondCard.expectSelected();

    // act
    await secondSelectCheckbox.click();

    // assert
    await firstCard.expectSelected(false);
    await secondCard.expectSelected(false);
  });

  test('Multiple mode with showCheckBoxesMode=\'always\': select a several cards with shift -> unselect a several cards with shift', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selection: {
        mode: 'multiple',
        showCheckBoxesMode: 'always',
        allowSelectAll: true,
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(0);
    const secondCard = cardView.getCard(1);
    const thirdCard = cardView.getCard(2);
    const firstSelectCheckbox = firstCard.getSelectCheckbox();
    const thirdSelectCheckbox = thirdCard.getSelectCheckbox();

    // act
    await firstSelectCheckbox.click();

    // assert
    await firstCard.expectSelected();

    // act
    await thirdSelectCheckbox.click({ modifiers: ['Shift'] });

    // assert
    await firstCard.expectSelected();
    await secondCard.expectSelected();
    await thirdCard.expectSelected();

    // act
    await firstSelectCheckbox.click({ modifiers: ['Shift'] });

    // assert
    await firstCard.expectSelected();
    await secondCard.expectSelected(false);
    await thirdCard.expectSelected(false);
  });

  test('Multiple mode with showCheckBoxesMode=\'onClick\': select a first card by clicking a checkbox -> deselect a first card by clicking a checkbox', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selection: {
        mode: 'multiple',
        showCheckBoxesMode: 'onClick',
        allowSelectAll: true,
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(0);
    const firstSelectCheckbox = firstCard.getSelectCheckbox();
    const firstSelectCheckboxItemContent = firstCard.getToolbarItemContent(0);

    // act
    await firstSelectCheckboxItemContent.hover();

    // assert
    await expect(firstSelectCheckbox).toBeVisible();

    // act
    await firstSelectCheckbox.click();

    // assert
    await firstCard.expectSelected();
    await cardView.expectCheckBoxesHidden(false);

    // act
    await firstSelectCheckbox.click();

    // assert
    await firstCard.expectSelected(false);
    await cardView.expectCheckBoxesHidden();
  });

  test('Multiple mode with showCheckBoxesMode=\'onClick\': select a first card by clicking a card -> deselect a first card by clicking a card', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selection: {
        mode: 'multiple',
        showCheckBoxesMode: 'onClick',
        allowSelectAll: true,
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(0);

    // act
    await firstCard.element.click();

    // assert
    await firstCard.expectSelected();
    await cardView.expectCheckBoxesHidden();

    // act
    await firstCard.element.click({ modifiers: ['Control'] });

    // assert
    await firstCard.expectSelected(false);
    await cardView.expectCheckBoxesHidden();
  });

  test('Multiple mode with showCheckBoxesMode=\'onClick\': select a first card -> select a second card (first card selection state is reset) -> select a first card with ctrl', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selection: {
        mode: 'multiple',
        showCheckBoxesMode: 'onClick',
        allowSelectAll: true,
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(0);
    const secondCard = cardView.getCard(1);

    // act
    await firstCard.element.click();

    // assert
    await firstCard.expectSelected();
    await cardView.expectCheckBoxesHidden();

    // act
    await secondCard.element.click();

    // assert
    await firstCard.expectSelected(false);
    await secondCard.expectSelected();
    await cardView.expectCheckBoxesHidden();

    // act
    await firstCard.element.click({ modifiers: ['Control'] });

    // assert
    await firstCard.expectSelected();
    await secondCard.expectSelected();
    await cardView.expectCheckBoxesHidden(false);
  });

  test('Multiple mode with showCheckBoxesMode=\'onClick\': select a first card by card hold -> deselect a first card by card hold', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selection: {
        mode: 'multiple',
        showCheckBoxesMode: 'onClick',
        allowSelectAll: true,
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(0);

    // act
    await triggerHold(firstCard);

    // assert
    await firstCard.expectSelected();
    await cardView.expectCheckBoxesHidden(false);

    // act
    await triggerHold(firstCard);

    // assert
    await firstCard.expectSelected(false);
    await cardView.expectCheckBoxesHidden();
  });

  test('Multiple mode with showCheckBoxesMode=\'onLongTap\': select a several cards', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selection: {
        mode: 'multiple',
        showCheckBoxesMode: 'onLongTap',
        allowSelectAll: true,
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(0);
    const secondCard = cardView.getCard(1);

    // act
    await triggerHold(firstCard);

    // assert
    await firstCard.expectSelected(false);
    await cardView.expectCheckBoxesHidden(false);

    // act
    await firstCard.element.click();

    // assert
    await firstCard.expectSelected();

    await secondCard.element.click();

    // assert
    await secondCard.expectSelected();
  });

  test('Select all when selectAllMode = \'allPages\'', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selection: {
        mode: 'multiple',
        showCheckBoxesMode: 'always',
        allowSelectAll: true,
        selectAllMode: 'allPages',
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const toolbar = cardView.getToolbar();
    const selectAllButton = toolbar.getSelectAllButton();

    // act
    await selectAllButton.element.click();

    // assert
    await toolbar.getSelectAllButton().expectDisabled();
    await toolbar.getClearSelectionButton().expectDisabled(false);
    await expect.poll(() => cardView.getSelectedCardKeys()).toEqual([0, 1, 2, 3, 4]);
  });

  test('Deselect all when selectAllMode = \'allPages\'', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selectedCardKeys: [0, 1, 2, 3, 4],
      selection: {
        mode: 'multiple',
        showCheckBoxesMode: 'always',
        allowSelectAll: true,
        selectAllMode: 'allPages',
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const toolbar = cardView.getToolbar();
    const clearSelectionButton = toolbar.getClearSelectionButton();

    // assert
    await toolbar.getSelectAllButton().expectDisabled();
    await toolbar.getClearSelectionButton().expectDisabled(false);

    // act
    await clearSelectionButton.element.click();

    // assert
    await toolbar.getSelectAllButton().expectDisabled(false);
    await toolbar.getClearSelectionButton().expectDisabled();
    await expect.poll(() => cardView.getSelectedCardKeys()).toEqual([]);
  });

  test('Select all when selectAllMode = \'page\'', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      paging: {
        pageSize: 3,
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selection: {
        mode: 'multiple',
        showCheckBoxesMode: 'always',
        allowSelectAll: true,
        selectAllMode: 'page',
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const toolbar = cardView.getToolbar();
    const selectAllButton = toolbar.getSelectAllButton();

    // act
    await selectAllButton.element.click();

    // assert
    await toolbar.getSelectAllButton().expectDisabled();
    await toolbar.getClearSelectionButton().expectDisabled(false);
    await expect.poll(() => cardView.getSelectedCardKeys()).toEqual([0, 1, 2]);
  });

  test('Deselect all when selectAllMode = \'page\'', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      paging: {
        pageSize: 3,
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selectedCardKeys: [0, 1, 2],
      selection: {
        mode: 'multiple',
        showCheckBoxesMode: 'always',
        allowSelectAll: true,
        selectAllMode: 'page',
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const toolbar = cardView.getToolbar();
    const clearSelectionButton = toolbar.getClearSelectionButton();

    // assert
    await toolbar.getSelectAllButton().expectDisabled();
    await toolbar.getClearSelectionButton().expectDisabled(false);

    // act
    await clearSelectionButton.element.click();

    // assert
    await toolbar.getSelectAllButton().expectDisabled(false);
    await toolbar.getClearSelectionButton().expectDisabled();
    await expect.poll(() => cardView.getSelectedCardKeys()).toEqual([]);
  });

  test('The states of the Select All and Clear selection buttons should update correctly after changing the page when selectAllMode = \'allPages\'', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      paging: {
        pageSize: 3,
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selectedCardKeys: [0, 1, 2, 3, 4],
      selection: {
        mode: 'multiple',
        showCheckBoxesMode: 'always',
        allowSelectAll: true,
        selectAllMode: 'allPages',
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const toolbar = cardView.getToolbar();

    // assert
    await toolbar.getSelectAllButton().expectDisabled();
    await toolbar.getClearSelectionButton().expectDisabled(false);

    // act
    await cardView.apiPageIndex(1);

    // assert
    await toolbar.getSelectAllButton().expectDisabled();
    await toolbar.getClearSelectionButton().expectDisabled(false);
  });

  test('The states of the Select All and Clear selection buttons should update correctly after changing the page when selectAllMode = \'page\'', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      paging: {
        pageSize: 3,
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selectedCardKeys: [0, 1, 2],
      selection: {
        mode: 'multiple',
        showCheckBoxesMode: 'always',
        allowSelectAll: true,
        selectAllMode: 'page',
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const toolbar = cardView.getToolbar();

    // assert
    await toolbar.getSelectAllButton().expectDisabled();
    await toolbar.getClearSelectionButton().expectDisabled(false);

    // act
    await cardView.apiPageIndex(1);

    // assert
    await toolbar.getSelectAllButton().expectDisabled(false);
    await toolbar.getClearSelectionButton().expectDisabled();
    await expect.poll(() => cardView.getSelectedCardKeys()).toEqual([0, 1, 2]);
  });

  test('Switching the showCheckBoxesMode option from onClick to always at runtime should work correctly', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selection: {
        mode: 'multiple',
        showCheckBoxesMode: 'onClick',
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(0);

    // assert
    await cardView.expectCheckBoxesHidden();

    // act
    await cardView.apiOption('selection.showCheckBoxesMode', 'always');

    // assert
    await cardView.expectCheckBoxesHidden(false);

    // act
    await firstCard.element.click();

    // assert
    await firstCard.expectSelected(false);
    await expect.poll(() => cardView.getSelectedCardKeys()).toEqual([]);
  });

  test('Switching the showCheckBoxesMode option from always to onClick at runtime should work correctly', async ({ page }) => {
    await createWidget(page, 'dxCardView', () => ({
      dataSource: [
        {
          id: 0, title: 'header1', A: 'A_0', B: 'B_0', C: 'C_0',
        },
        {
          id: 1, title: 'header2', A: 'A_1', B: 'B_1', C: 'C_1',
        },
        {
          id: 2, title: 'header3', A: 'A_2', B: 'B_2', C: 'C_2',
        },
        {
          id: 3, title: 'header4', A: 'A_3', B: 'B_3', C: 'C_3',
        },
        {
          id: 4, title: 'header5', A: 'A_4', B: 'B_4', C: 'C_4',
        },
      ],
      cardHeader: {
        captionExpr: () => 'title',
      },
      columns: ['A', 'B', 'C'],
      keyExpr: 'id',
      height: 700,
      selection: {
        mode: 'multiple',
        showCheckBoxesMode: 'always',
      },
    }));

    // arrange
    const cardView = new CardView(page, DEFAULT_SELECTOR);
    const firstCard = cardView.getCard(0);

    // assert
    await cardView.expectCheckBoxesHidden(false);

    // act
    await cardView.apiOption('selection.showCheckBoxesMode', 'onClick');

    // assert
    await cardView.expectCheckBoxesHidden();

    // act
    await firstCard.element.click();

    // assert
    await firstCard.expectSelected();
    await expect.poll(() => cardView.getSelectedCardKeys()).toEqual([0]);
  });

  test('"Deselect all" should work after changing showCheckboxMode', async ({ page }) => {
    await createWidget(page, 'dxCardView', {
      dataSource: [
        { a: 1 }, { a: 2 }, { a: 3 }, { a: 4 }, { a: 5 }, { a: 6 },
      ],
      keyExpr: 'a',
      selection: {
        mode: 'multiple',
      },
      selectedCardKeys: [1, 2],
    });

    const cardView = new CardView(page, DEFAULT_SELECTOR);

    await cardView.option('selection.showCheckBoxesMode', 'onClick');

    await cardView.getToolbar().getClearSelectionButton().element.click();

    await cardView.getToolbar().getClearSelectionButton().expectDisabled();

    for (let i = 0; i < 6; i += 1) {
      await cardView.getCard(i).expectSelected(false);
    }
  });
});
