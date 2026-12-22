import { CHAT_REASONING_CLASSES } from '@ts/ui/chat/reasoning_view/reasoning_view';

interface ReasoningStep {
  title: string;
  text: string;
}

export class ReasoningModel {
  constructor(protected readonly root: HTMLElement) {}

  public getElement(): HTMLElement {
    return this.root;
  }

  public getToggle(): HTMLButtonElement {
    return this.root.querySelector(`.${CHAT_REASONING_CLASSES.toggle}`) as HTMLButtonElement;
  }

  public getTitle(): string {
    return this.root.querySelector(`.${CHAT_REASONING_CLASSES.title}`)?.textContent ?? '';
  }

  public getStepsElement(): HTMLElement {
    return this.root.querySelector(`.${CHAT_REASONING_CLASSES.steps}`) as HTMLElement;
  }

  public getStepElements(): HTMLElement[] {
    return Array.from(this.root.querySelectorAll(`.${CHAT_REASONING_CLASSES.step}`));
  }

  public getSteps(): ReasoningStep[] {
    return this.getStepElements().map((step) => ({
      title: step.querySelector(`.${CHAT_REASONING_CLASSES.stepTitle}`)?.textContent ?? '',
      text: step.querySelector(`.${CHAT_REASONING_CLASSES.stepText}`)?.textContent ?? '',
    }));
  }

  public isActive(): boolean {
    return this.root.classList.contains(CHAT_REASONING_CLASSES.active);
  }

  public isExpanded(): boolean {
    return this.root.classList.contains(CHAT_REASONING_CLASSES.expanded);
  }

  public toggle(): void {
    this.getToggle().click();
  }
}
