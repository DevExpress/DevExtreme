import { CustomStore, DataSource } from 'devextreme-vue/common/data';
import { type DxChatTypes } from 'devextreme-vue/chat';
import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import rehypeStringify from 'rehype-stringify';
import rehypeMinifyWhitespace from 'rehype-minify-whitespace';

export const dictionary = {
  en: {
    'dxChat-emptyListMessage': 'Chat is Empty',
    'dxChat-emptyListPrompt': 'Click a tile below or ask a question that requires reasoning.',
    'dxChat-textareaPlaceholder': 'Ask AI Assistant...',
  },
};

export const ALERT_TIMEOUT = 1000 * 60;

export const user: DxChatTypes.User = {
  id: 'user',
};

export const assistant: DxChatTypes.User = {
  id: 'assistant',
  name: 'AI Assistant',
};

export const suggestionCards = [
  {
    title: 'Water Jugs',
    description: 'Measure 4 liters with a 3-liter jug and a 5-liter jug.',
    prompt: 'What is the fewest number of steps to measure exactly 4 liters with a 3-liter jug, a 5-liter jug and a tap?',
  },
  {
    title: 'Matching Colors',
    description: 'Draw two balls from a bag. Find the chance that their colors match.',
    prompt: 'A bag has 3 red and 5 blue balls. I draw two. How likely are they to match?',
  },
  {
    title: 'Lighter Coin',
    description: 'Find the lighter coin among nine in two weighings.',
    prompt: 'I have 9 identical coins, but one is lighter. How do I find it in two weighings on a balance scale?',
  },
];

const store: DxChatTypes.Message[] = [];

const customStore = new CustomStore<DxChatTypes.Message>({
  key: 'id',
  load: () => new Promise((resolve) => {
    setTimeout(() => {
      resolve([...store]);
    }, 0);
  }),
  insert: (message: DxChatTypes.Message) => new Promise((resolve) => {
    setTimeout(() => {
      store.push(message);
      resolve(message);
    });
  }),
});

export const dataSource = new DataSource({
  store: customStore,
  paginate: false,
});

export function clearStore() {
  store.length = 0;
  dataSource.reload();
}

export function convertToHtml(value: string): string {
  return unified()
    .use(remarkParse)
    .use(remarkRehype)
    .use(rehypeMinifyWhitespace)
    .use(rehypeStringify)
    .processSync(value)
    .toString();
}
