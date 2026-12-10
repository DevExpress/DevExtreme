import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo } from '../../../helpers/domUtils';
import Scrollable from '../../../models/scrollable';
import type { ScrollableDirection } from '../../../models/scrollable';

const createHorizontalScrollable = async (
  page: Page,
  useNative: boolean,
  useSimulatedScrollbar: boolean,
): Promise<void> => {
  await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'scrollable');
  await appendElementTo(page, '#scrollable', 'div', 'content', {
    width: '100px', height: '100px', backgroundColor: 'skyblue',
  });

  await createWidget(page, 'dxScrollable', {
    width: 50,
    height: 50,
    useNative,
    rtlEnabled: true,
    useSimulatedScrollbar,
    direction: 'horizontal',
    showScrollbar: 'always',
  }, '#scrollable');
};

const expectScrollTranslateWithin = async (
  scrollable: Scrollable,
  min: number,
  max: number,
): Promise<void> => {
  if (!scrollable.hScrollbar) {
    return;
  }

  const { top, left } = await scrollable.hScrollbar.getScrollTranslate();

  expect(top).toBe(0);
  expect(left).toBeGreaterThanOrEqual(min);
  expect(left).toBeLessThanOrEqual(max);
};

const expectNoScrollTranslate = async (scrollable: Scrollable): Promise<void> => {
  if (!scrollable.hScrollbar) {
    return;
  }

  const { top, left } = await scrollable.hScrollbar.getScrollTranslate();

  expect(top).toBe(0);
  expect(left).toBe(0);
};

const expectLeftOffsetWithin = async (
  scrollable: Scrollable,
  expected: number,
  delta: number,
): Promise<void> => {
  const { left, top } = await scrollable.scrollOffset();

  expect(left).toBeGreaterThanOrEqual(expected - delta);
  expect(left).toBeLessThanOrEqual(expected + delta);
  expect(top).toBe(0);
};

test.describe('Scrollable_ScrollToElement', () => {
  (['horizontal'] as ScrollableDirection[]).forEach((direction) => {
    [false, true].forEach((useNative) => {
      [false, true].forEach((useSimulatedScrollbar) => {
        test(`Scroll offset after resize, rtlEnabled: true, useNative: '${useNative}', useSimulatedScrollbar: '${useSimulatedScrollbar}, container.width = 75 -> 50 -> 75 -> 100 -> 75`, async ({ page }) => {
          await createHorizontalScrollable(page, useNative, useSimulatedScrollbar);

          const scrollable = new Scrollable(page, '#scrollable', { direction, useNative, useSimulatedScrollbar });

          await scrollable.setContainerCssWidth(75);

          expect(await scrollable.scrollOffset()).toEqual({ left: 25, top: 0 });
          await expectScrollTranslateWithin(scrollable, 18, 20);

          await scrollable.setContainerCssWidth(50);

          expect(await scrollable.scrollOffset()).toEqual({ left: 50, top: 0 });
          await expectScrollTranslateWithin(scrollable, 24, 26);

          await scrollable.setContainerCssWidth(75);

          expect(await scrollable.scrollOffset()).toEqual({ left: 25, top: 0 });
          await expectScrollTranslateWithin(scrollable, 18, 20);

          await scrollable.setContainerCssWidth(100);

          expect(await scrollable.scrollOffset()).toEqual({ left: 0, top: 0 });
          await expectNoScrollTranslate(scrollable);

          await scrollable.setContainerCssWidth(75);

          expect(await scrollable.scrollOffset()).toEqual({ left: 25, top: 0 });
          await expectScrollTranslateWithin(scrollable, 18, 20);
        });

        [1, 10, 20].forEach((scrollOffset) => {
          test(`Scroll offset after resize, rtlEnabled: true, useNative: '${useNative}', useSimulatedScrollbar: '${useSimulatedScrollbar}, scrollTo(Right - ${scrollOffset}), container.width = 75 -> 50 -> 100 -> 75 -> 50`, async ({ page }) => {
            await createHorizontalScrollable(page, useNative, useSimulatedScrollbar);

            const scrollable = new Scrollable(page, '#scrollable', { direction, useNative, useSimulatedScrollbar });

            await scrollable.scrollTo({ left: 50 - scrollOffset });
            await scrollable.update();

            await scrollable.setContainerCssWidth(75);

            let expectedScrollOffset = (await scrollable.getMaxScrollOffset()).horizontal
              - scrollOffset;
            await expectLeftOffsetWithin(scrollable, expectedScrollOffset, 1);
            await expectScrollTranslateWithin(
              scrollable,
              expectedScrollOffset * 0.75 - 1,
              expectedScrollOffset * 0.75 + 1,
            );

            await scrollable.setContainerCssWidth(50);

            expectedScrollOffset = (await scrollable.getMaxScrollOffset()).horizontal
              - scrollOffset;
            await expectLeftOffsetWithin(scrollable, expectedScrollOffset, 1);
            await expectScrollTranslateWithin(
              scrollable,
              expectedScrollOffset * 0.5 - 1,
              expectedScrollOffset * 0.5 + 1,
            );

            await scrollable.setContainerCssWidth(100);

            expect(await scrollable.scrollOffset()).toEqual({ left: 0, top: 0 });
            await expectNoScrollTranslate(scrollable);

            await scrollable.setContainerCssWidth(75);

            expect(await scrollable.scrollOffset()).toEqual({ left: 25, top: 0 });
            await expectScrollTranslateWithin(scrollable, 18, 20);

            await scrollable.setContainerCssWidth(50);

            expect(await scrollable.scrollOffset()).toEqual({ left: 50, top: 0 });
            await expectScrollTranslateWithin(scrollable, 24, 26);
          });
        });

        [30, 40, 50].forEach((scrollOffset) => {
          test(`Scroll offset after resize, rtlEnabled: true, useNative: '${useNative}', useSimulatedScrollbar: '${useSimulatedScrollbar}, scrollTo(${scrollOffset}), container.width = 75 -> 50 -> 100 -> 75 -> 50`, async ({ page }) => {
            await createHorizontalScrollable(page, useNative, useSimulatedScrollbar);

            const scrollable = new Scrollable(page, '#scrollable', { direction, useNative, useSimulatedScrollbar });

            await scrollable.scrollTo({ left: scrollOffset });
            await scrollable.update();

            await scrollable.setContainerCssWidth(75);

            const expectedScrollOffset = scrollOffset - 25;
            await expectLeftOffsetWithin(scrollable, expectedScrollOffset, 0.5);
            await expectScrollTranslateWithin(
              scrollable,
              expectedScrollOffset * 0.75 - 0.5,
              expectedScrollOffset * 0.75 + 0.5,
            );

            await scrollable.setContainerCssWidth(50);

            expect(await scrollable.scrollOffset()).toEqual({ left: scrollOffset, top: 0 });
            await expectScrollTranslateWithin(
              scrollable,
              scrollOffset * 0.5 - 0.5,
              scrollOffset * 0.5 + 0.5,
            );

            await scrollable.setContainerCssWidth(100);

            expect(await scrollable.scrollOffset()).toEqual({ left: 0, top: 0 });
            await expectNoScrollTranslate(scrollable);

            await scrollable.setContainerCssWidth(75);

            expect(await scrollable.scrollOffset()).toEqual({ left: 25, top: 0 });
            await expectScrollTranslateWithin(scrollable, 18, 20);

            await scrollable.setContainerCssWidth(50);

            expect(await scrollable.scrollOffset()).toEqual({ left: 50, top: 0 });
            await expectScrollTranslateWithin(scrollable, 24, 26);
          });
        });
      });
    });
  });
});
