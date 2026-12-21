import type { Page } from '@playwright/test';
import type { ValueChangedEvent } from 'devextreme/ui/text_box';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo, getDocumentScrollTop, setStyleAttribute } from '../../../helpers/domUtils';
import TextBox from '../../../models/textBox';

const SWIPE_STEP_PX = 20;
const SWIPE_STEP_COUNT = 10;

test.use({ hasTouch: true });

const createTextBox = async (page: Page): Promise<TextBox> => {
  await setStyleAttribute(page, DEFAULT_SELECTOR, 'margin-top: 400px;');
  await appendElementTo(page, 'body', 'div', 'pageFiller', { height: '3000px' });
  await createWidget(page, 'dxTextBox', () => ({
    value: 'text',
    showClearButton: true,
    onValueChanged: ({ value }: ValueChangedEvent) => {
      (window as any).changedValues = [...(window as any).changedValues ?? [], value];
    },
  }));

  return new TextBox(page, DEFAULT_SELECTOR);
};

const getChangedValues = async (page: Page): Promise<string[]> => page.evaluate(
  () => (window as any).changedValues ?? [],
);

const swipeUpFrom = async (page: Page, x: number, startY: number): Promise<void> => {
  const devTools = await page.context().newCDPSession(page);

  await devTools.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: startY }] });

  for (let step = 1; step <= SWIPE_STEP_COUNT; step += 1) {
    await devTools.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: startY - step * SWIPE_STEP_PX }],
    });
  }

  await devTools.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
};

test('A touch scroll that starts on the clear button scrolls the page and keeps the value (T1339553)', async ({ page }) => {
  const textBox = await createTextBox(page);
  const box = await textBox.getClearButton().boundingBox();

  if (!box) {
    throw new Error('The clear button has no box to swipe from');
  }

  await swipeUpFrom(page, Math.round(box.x + box.width / 2), Math.round(box.y + box.height / 2));

  await expect.poll(() => getDocumentScrollTop(page)).toBeGreaterThan(0);
  expect(await getChangedValues(page)).toEqual([]);
  expect(await textBox.option('value')).toBe('text');
});

test('A tap on the clear button clears the typed text with one value change and keeps the focus (T812448)', async ({ page }) => {
  const textBox = await createTextBox(page);

  await textBox.input.tap();
  await page.keyboard.type('abc');
  await textBox.getClearButton().tap();

  await expect(textBox.input).toHaveValue('');
  await expect(textBox.input).toBeFocused();
  expect(await getChangedValues(page)).toEqual(['']);
});
