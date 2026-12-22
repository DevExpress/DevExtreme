import type { Page } from '@playwright/test';
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import Chat from '../../../models/chat';

test.use({ browserSize: [700, 900] });

const REASONING_VIEW = '.dx-chat-reasoning-view';
const REASONING_TOGGLE = '.dx-chat-reasoning-toggle';
const REASONING_TITLE = '.dx-chat-reasoning-title';
const REASONING_CHEVRON = '.dx-chat-reasoning-chevron';
const REASONING_STEPS = '.dx-chat-reasoning-steps';

const START = Date.UTC(2026, 0, 1, 10, 0, 0);
const USER = { id: 'user' };
const ASSISTANT = { id: 'assistant', name: 'AI Assistant' };
const ENGLISH_TEXTS = {
  question: 'What is the probability that both balls are the same color?',
  answer: 'The probability is 13/28.',
  tool: 'calculate',
  reasoning: [
    '**Analyzing the bag**',
    'The bag holds 3 red balls and 5 blue balls, so there are 28 ways to draw two balls.',
    '**Counting the matching pairs**',
    'There are 3 red pairs and 10 blue pairs. That gives 13 pairs of the same color.',
  ].join('\n\n'),
};
const ARABIC_TEXTS = {
  question: 'ما احتمال أن تكون الكرتان من اللون نفسه؟',
  answer: 'الاحتمال هو 13/28.',
  tool: 'حساب_الاحتمال',
  reasoning: [
    '**تحليل محتوى الكيس**',
    'يحتوي الكيس على 3 كرات حمراء و5 كرات زرقاء، لذلك توجد 28 طريقة لسحب كرتين من الكيس.',
    '**حساب الأزواج المتطابقة**',
    'هناك 3 أزواج حمراء و10 أزواج زرقاء، أي 13 زوجا من اللون نفسه.',
  ].join('\n\n'),
};
const ARABIC_MESSAGES = {
  'dxChat-reasoningDurationTitle': 'فكّر لمدة {0} ثوانٍ',
};

interface ChatCase {
  isActive?: boolean;
  hasToolCall?: boolean;
  rtlEnabled?: boolean;
  texts?: typeof ENGLISH_TEXTS;
}

const createChat = async (
  page: Page,
  {
    isActive = false, hasToolCall = false, rtlEnabled = false, texts = ENGLISH_TEXTS,
  }: ChatCase = {},
): Promise<void> => {
  await createWidget(page, 'dxChat', {
    user: USER,
    width: 560,
    height: 480,
    showAvatar: false,
    showDayHeaders: false,
    rtlEnabled,
    items: [
      {
        id: 1,
        author: USER,
        timestamp: START,
        text: texts.question,
      },
      {
        id: 2,
        author: ASSISTANT,
        timestamp: START + 60000,
        text: isActive ? '' : texts.answer,
        reasoning: { text: texts.reasoning, duration: 9 },
        toolCalls: hasToolCall ? [{ name: texts.tool }] : [],
      },
    ],
  });

  await expect(page.locator(REASONING_VIEW)).toBeVisible();
};

const expandReasoning = async (page: Page): Promise<void> => {
  await page.locator(REASONING_TOGGLE).click();
  await expect(page.locator(REASONING_STEPS)).toBeVisible();
  await page.mouse.move(0, 0);
};

test('Chat reasoning: collapsed', async ({ page }) => {
  await createChat(page);

  await testScreenshot(page, 'Chat reasoning collapsed.png', { element: DEFAULT_SELECTOR });
});

test('Chat reasoning: expanded', async ({ page }) => {
  await createChat(page);
  await expandReasoning(page);

  await testScreenshot(page, 'Chat reasoning expanded.png', { element: DEFAULT_SELECTOR });
});

test('Chat reasoning: active', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await createChat(page, { isActive: true });
  await expandReasoning(page);

  await testScreenshot(page, 'Chat reasoning active.png', { element: DEFAULT_SELECTOR });
});

test('Chat reasoning: active with tool calls in a disabled chat', async ({ page }) => {
  await createChat(page, { isActive: true, hasToolCall: true });
  await expandReasoning(page);
  await new Chat(page, DEFAULT_SELECTOR).option('disabled', true);

  await expect(page.locator(REASONING_TITLE)).toHaveCSS('animation-name', 'none');
  await expect(page.locator(REASONING_CHEVRON)).toBeVisible();

  await testScreenshot(page, 'Chat reasoning disabled.png', { element: DEFAULT_SELECTOR });
});

test('Chat reasoning: expanded with tool calls in an Arabic right-to-left chat', async ({ page }) => {
  await page.evaluate((messages) => {
    const { localization } = (window as any).DevExpress;

    localization.loadMessages({ ar: messages });
    localization.locale('ar');
  }, ARABIC_MESSAGES);

  await createChat(page, { hasToolCall: true, rtlEnabled: true, texts: ARABIC_TEXTS });
  await expandReasoning(page);

  await testScreenshot(page, 'Chat reasoning with tool calls rtl.png', { element: DEFAULT_SELECTOR });
});
