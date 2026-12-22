const deployment = 'demo-mini';
const apiVersion = '2025-04-01-preview';
const endpoint = 'https://public-api.devexpress.com/demo-openai';
const apiKey = 'DEMO';
const ALERT_TIMEOUT = 1000 * 60;
const SYSTEM_PROMPT = `
Answer in a few short sentences or a short list.
Use simple Markdown without LaTeX, formulas, or tables.
`;
const user = {
  id: 'user',
};
const assistant = {
  id: 'assistant',
  name: 'AI Assistant',
};
const suggestionCards = [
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
