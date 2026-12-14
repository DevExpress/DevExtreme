import type { Page } from '@playwright/test';
import { expect, test } from '../../fixtures';
import { DEFAULT_SELECTOR } from '../../helpers/const';
import { createWidget, disposeWidget } from '../../helpers/createWidget';
import CardView from '../../models/cardView';

// The handlers live in the page, so a check reads the first recorded event back as plain data with
// the same shape the assertions look at.
interface EventInfo {
  card?: { index: number };
  cardElement: boolean;
  field?: { index: number; card: { index: number } };
  fieldCaptionElement: boolean;
  fieldValueElement: boolean;
}

interface TestModel {
  eventName: string;

  action: (page: Page, cardView: CardView) => Promise<void>;

  additionalAssert?: (event: EventInfo) => boolean;

  eventCount?: number;
}

const createCardView = (page: Page): Promise<void> => createWidget(page, 'dxCardView', () => {
  const record = (eventName: string, e: unknown): void => {
    const testEvents = (window as any).dxCardViewEventTest ?? {};

    (window as any).dxCardViewEventTest = testEvents;
    testEvents[eventName] ??= [];
    testEvents[eventName].push(e);
  };

  return {
    dataSource: [
      { caption1: 'value11', caption2: 'value21', caption3: 'value31' },
      { caption1: 'value12', caption2: 'value22', caption3: 'value32' },
      { caption1: 'value13', caption2: 'value23', caption3: 'value33' },
      { caption1: 'value14', caption2: 'value24', caption3: 'value34' },
      { caption1: 'value15', caption2: 'value25', caption3: 'value35' },
    ],
    onCardClick(e) { record('onCardClick', e); },
    onCardDblClick(e) { record('onCardDblClick', e); },
    onCardPrepared(e) { record('onCardPrepared', e); },
    onFieldCaptionClick(e) { record('onFieldCaptionClick', e); },
    onFieldCaptionDblClick(e) { record('onFieldCaptionDblClick', e); },
    onFieldCaptionPrepared(e) { record('onFieldCaptionPrepared', e); },
    onFieldValueClick(e) { record('onFieldValueClick', e); },
    onFieldValueDblClick(e) { record('onFieldValueDblClick', e); },
    onFieldValuePrepared(e) { record('onFieldValuePrepared', e); },
    onCardHoverChanged(e) { record('onCardHoverChanged', e); },
    onDisposing() {
      delete (window as any).dxCardViewEventTest;
    },
  };
});

const getEventCount = (page: Page, eventName: string): Promise<number> => page.evaluate(
  (name) => (window as any).dxCardViewEventTest[name].length,
  eventName,
);

const getFirstEvent = (page: Page, eventName: string): Promise<EventInfo> => page.evaluate(
  (name) => {
    const event = (window as any).dxCardViewEventTest[name][0];

    return {
      card: event.card && { index: event.card.index },
      cardElement: !!event.cardElement,
      field: event.field && { index: event.field.index, card: { index: event.field.card.index } },
      fieldCaptionElement: !!event.fieldCaptionElement,
      fieldValueElement: !!event.fieldValueElement,
    };
  },
  eventName,
);

function testFactory(target: string, testModels: TestModel[]): void {
  test(`${target} events`, async ({ page }) => {
    const cardView = new CardView(page, DEFAULT_SELECTOR);

    for (const {
      eventName,
      action,
      additionalAssert,
      eventCount = 1,
    } of testModels) {
      await test.step(eventName, async () => {
        await disposeWidget(page);
        await createCardView(page);

        await action(page, cardView);

        await expect.poll(() => getEventCount(page, eventName)).toBe(eventCount);

        if (additionalAssert) {
          const result = additionalAssert(await getFirstEvent(page, eventName));

          expect(result).toBe(true);
        }
      });
    }
  });
}

function assertCardInfo(event: EventInfo): boolean {
  if (event.card?.index !== 0) {
    return false;
  }

  if (!event.cardElement) {
    return false;
  }

  return true;
}

function assertFieldCaptionInfo(event: EventInfo): boolean {
  if (event.field?.index !== 0) {
    return false;
  }

  if (event.field.card.index !== 0) {
    return false;
  }

  if (!event.fieldCaptionElement) {
    return false;
  }

  return true;
}

function assertFieldValueInfo(event: EventInfo): boolean {
  if (event.field?.index !== 0) {
    return false;
  }

  if (event.field.card.index !== 0) {
    return false;
  }

  if (!event.fieldValueElement) {
    return false;
  }

  return true;
}

test.describe('CardView - ContentView - events', () => {
  testFactory('card', [
    {
      eventName: 'onCardClick',
      async action(_, cardView) {
        await cardView.getCard(0).element.click();
      },
      additionalAssert: assertCardInfo,
    },
    {
      eventName: 'onCardDblClick',
      async action(_, cardView) {
        await cardView.getCard(0).element.dblclick();
      },
      additionalAssert: assertCardInfo,
    },
    {
      eventName: 'onCardPrepared',
      async action() {
        // pass (we just need render)
      },
      additionalAssert: assertCardInfo,
      eventCount: 5,
    },
  ]);

  testFactory('field caption', [
    {
      eventName: 'onFieldCaptionClick',
      async action(_, cardView) {
        await cardView.getCard(0).getFieldCaptionCell('Caption 1').click();
      },
      additionalAssert: assertFieldCaptionInfo,
    },
    {
      eventName: 'onFieldCaptionDblClick',
      async action(_, cardView) {
        await cardView.getCard(0).getFieldCaptionCell('Caption 1').dblclick();
      },
      additionalAssert: assertFieldCaptionInfo,
    },
    {
      eventName: 'onFieldCaptionPrepared',
      async action() {
        // pass (we just need render)
      },
      additionalAssert: assertFieldCaptionInfo,
      eventCount: 15,
    },
  ]);

  testFactory('field value', [
    {
      eventName: 'onFieldValueClick',
      async action(_, cardView) {
        await cardView.getCard(0).getFieldValueCell('Caption 1').click();
      },
      additionalAssert: assertFieldValueInfo,
    },
    {
      eventName: 'onFieldValueDblClick',
      async action(_, cardView) {
        await cardView.getCard(0).getFieldValueCell('Caption 1').dblclick();
      },
      additionalAssert: assertFieldValueInfo,
    },
    {
      eventName: 'onFieldValuePrepared',
      async action() {
        // pass (we just need render)
      },
      additionalAssert: assertFieldValueInfo,
      eventCount: 15,
    },
  ]);
});
