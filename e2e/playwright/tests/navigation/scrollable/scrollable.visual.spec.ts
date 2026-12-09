import type { Page } from '@playwright/test';
import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo } from '../../../helpers/domUtils';
import { testScreenshot } from '../../../helpers/screenshots';
import Scrollable from '../../../models/scrollable';
import type { ScrollableDirection, ScrollOffset } from '../../../models/scrollable';

interface Position {
  initialScrollOffset: ScrollOffset;
  position: string;
}

const appendScrollableMatrix = async (
  page: Page,
  direction: ScrollableDirection,
  positions: Position[],
  contentStyle: Record<string, string>,
  elementStyle: Record<string, string>,
): Promise<void> => {
  let index = 0;

  for (const useNative of [true, false]) {
    for (const rtlEnabled of [true, false]) {
      for (const { initialScrollOffset } of positions) {
        const id = `scrollable${index}`;

        index += 1;

        await appendElementTo(page, DEFAULT_SELECTOR, 'div', id, {
          border: '1px solid black',
          display: 'inline-block',
        });

        await appendElementTo(page, `#${id}`, 'div', `${id}scrollableContent`, contentStyle);

        await appendElementTo(page, `#${id}scrollableContent`, 'div', `${id}element`, elementStyle);

        await createWidget(page, 'dxScrollable', {
          width: 100,
          height: 100,
          useNative,
          direction,
          rtlEnabled,
          showScrollbar: 'always',
        }, `#${id}`);

        const scrollable = new Scrollable(page, `#${id}`, { useNative, direction });

        await scrollable.scrollTo(initialScrollOffset);
        await scrollable.scrollToElement(`#${id}element`);
      }
    }
  }
};

test.describe('Scrollable_ScrollToElement', () => {
  (['both'] as ScrollableDirection[]).forEach((direction) => {
    test(`ScrollToElement, element less container,direction=${direction}`, async ({ page }) => {
      const positions: Position[] = [
        { initialScrollOffset: { top: 80, left: 80 }, position: 'elementInsideContainer' },
        { initialScrollOffset: { top: 0, left: 0 }, position: 'fromTopLCorner' },
        { initialScrollOffset: { top: 0, left: 80 }, position: 'fromTop' },
        { initialScrollOffset: { top: 0, left: 160 }, position: 'fromTopRCorner' },
        { initialScrollOffset: { top: 80, left: 160 }, position: 'fromR' },
        { initialScrollOffset: { top: 160, left: 160 }, position: 'fromBRCorner' },
        { initialScrollOffset: { top: 160, left: 80 }, position: 'fromB' },
        { initialScrollOffset: { top: 160, left: 0 }, position: 'fromBLCorner' },
        { initialScrollOffset: { top: 80, left: 0 }, position: 'fromL' },
        // part
        { initialScrollOffset: { top: 125, left: 125 }, position: 'part-fromTopLCorner' },
        { initialScrollOffset: { top: 125, left: 80 }, position: 'part-fromTop' },
        { initialScrollOffset: { top: 125, left: 45 }, position: 'part-fromTopRCorner' },
        { initialScrollOffset: { top: 80, left: 45 }, position: 'part-fromR' },
        { initialScrollOffset: { top: 45, left: 45 }, position: 'part-fromBRCorner' },
        { initialScrollOffset: { top: 45, left: 80 }, position: 'part-fromB' },
        { initialScrollOffset: { top: 45, left: 125 }, position: 'part-fromBLCorner' },
        { initialScrollOffset: { top: 80, left: 125 }, position: 'part-fromL' },
      ];

      await appendScrollableMatrix(page, direction, positions, {
        width: '250px',
        height: '250px',
        border: '1px solid #0b837a',
        backgroundColor: 'lightskyblue',
      }, {
        position: 'absolute',
        boxSizing: 'border-box',
        left: '100px',
        top: '100px',
        height: '50px',
        width: '50px',
        backgroundColor: '#2bb97f',
        border: '5px solid red',
        margin: '5px',
      });

      await testScreenshot(page, `ScrollToElement, element less container direction=${direction}.png`);
    });

    test(`ScrollToElement, element more container,direction=${direction}`, async ({ page }) => {
      const positions: Position[] = [
        { initialScrollOffset: { top: 0, left: 0 }, position: 'fromTLCorner' },
        { initialScrollOffset: { top: 0, left: 40 }, position: 'fromTLPart' },
        { initialScrollOffset: { top: 0, left: 120 }, position: 'fromTRPart' },
        { initialScrollOffset: { top: 0, left: 160 }, position: 'fromTRCorner' },

        { initialScrollOffset: { top: 40, left: 160 }, position: 'fromRTPart' },
        { initialScrollOffset: { top: 120, left: 160 }, position: 'fromRBPart' },

        { initialScrollOffset: { top: 160, left: 160 }, position: 'fromBRCorner' },
        { initialScrollOffset: { top: 160, left: 120 }, position: 'fromBRPart' },
        { initialScrollOffset: { top: 160, left: 40 }, position: 'fromBLPart' },
        { initialScrollOffset: { top: 160, left: 0 }, position: 'fromBLCorner' },

        { initialScrollOffset: { top: 120, left: 0 }, position: 'fromLBPart' },
        { initialScrollOffset: { top: 40, left: 0 }, position: 'fromLTPart' },

        // from inside

        { initialScrollOffset: { top: 40, left: 60 }, position: 'fromInsideTL' },
        { initialScrollOffset: { top: 40, left: 100 }, position: 'fromInsideTR' },
        { initialScrollOffset: { top: 60, left: 120 }, position: 'fromInsideRT' },
        { initialScrollOffset: { top: 100, left: 120 }, position: 'fromInsideRB' },
        { initialScrollOffset: { top: 120, left: 100 }, position: 'fromInsideBR' },
        { initialScrollOffset: { top: 120, left: 60 }, position: 'fromInsideBL' },
        { initialScrollOffset: { top: 100, left: 40 }, position: 'fromInsideLB' },
        { initialScrollOffset: { top: 60, left: 40 }, position: 'fromInsideLT' },
      ];

      await appendScrollableMatrix(page, direction, positions, {
        width: '250px',
        height: '250px',
        border: '1px solid #0b837a',
        backgroundColor: 'lightskyblue',
      }, {
        position: 'absolute',
        boxSizing: 'border-box',
        left: '20px',
        top: '20px',
        height: '200px',
        width: '200px',
        backgroundColor: '#2bb97f',
        border: '5px solid red',
        margin: '5px',
      });

      await testScreenshot(page, `ScrollToElement, element more container direction=${direction}.png`);
    });

    test(`ScrollToElement with scaling scale(1.5),direction=${direction}`, async ({ page }) => {
      const positions: Position[] = [
        { initialScrollOffset: { top: 0, left: 0 }, position: 'fromTLCorner' },
        { initialScrollOffset: { top: 0, left: 290 }, position: 'fromTRCorner' },
        { initialScrollOffset: { top: 290, left: 290 }, position: 'fromBRCorner' },
        { initialScrollOffset: { top: 290, left: 0 }, position: 'fromBLCorner' },

        { initialScrollOffset: { top: 0, left: 160 }, position: 'fromT' },
        { initialScrollOffset: { top: 160, left: 290 }, position: 'fromR' },
        { initialScrollOffset: { top: 290, left: 160 }, position: 'fromB' },
        { initialScrollOffset: { top: 160, left: 0 }, position: 'fromL' },

        // from inside

        { initialScrollOffset: { top: 165, left: 175 }, position: 'fromInsideTLPart' },
        { initialScrollOffset: { top: 140, left: 140 }, position: 'fromInsideRBPart' },
      ];

      await appendScrollableMatrix(page, direction, positions, {
        width: '250px',
        height: '250px',
        border: '1px solid #0b837a',
        backgroundColor: 'lightskyblue',
        transform: 'scale(1.5)',
        transformOrigin: '0 0',
      }, {
        position: 'absolute',
        boxSizing: 'border-box',
        left: '20px',
        top: '20px',
        height: '200px',
        width: '200px',
        backgroundColor: '#2bb97f',
        border: '5px solid red',
        margin: '5px',
      });

      await testScreenshot(page, `ScrollToElement with scaling scale(1.5),direction=${direction}.png`);
    });
  });
});
