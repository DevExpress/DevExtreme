import type { ChatTypes } from 'devextreme-react/chat';

export const ALERT_TIMEOUT = 1000 * 60;

export const user: ChatTypes.User = {
  id: 'user',
};

export const assistant: ChatTypes.User = {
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
