export interface ReasoningStep {
  title: string;
  text: string;
}

const PARAGRAPH_SEPARATOR = /\n{2,}/;
const STEP_TITLE = /^\*\*([^*]+)\*\*$/;
const GLUED_STEP_TITLE = /([.!?])[ \t]*(\*\*[^*\n]+\*\*)(?=\n\n)/g;

export const parseReasoningSteps = (reasoning: string): ReasoningStep[] => {
  const steps: ReasoningStep[] = [];

  const paragraphs = reasoning
    .replace(GLUED_STEP_TITLE, '$1\n\n$2')
    .trim()
    .split(PARAGRAPH_SEPARATOR);

  paragraphs.forEach((paragraph) => {
    const title = STEP_TITLE.exec(paragraph.trim())?.[1];
    const lastStep = steps[steps.length - 1];

    if (title) {
      steps.push({ title, text: '' });
    } else if (lastStep) {
      lastStep.text = lastStep.text ? `${lastStep.text}\n\n${paragraph}` : paragraph;
    } else if (paragraph) {
      steps.push({ title: '', text: paragraph });
    }
  });

  return steps;
};
