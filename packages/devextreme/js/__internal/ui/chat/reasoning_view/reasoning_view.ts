import messageLocalization from '@js/common/core/localization/message';
import Guid from '@js/core/guid';
import type { dxElementWrapper } from '@js/core/renderer';
import $ from '@js/core/renderer';
import { ICON_CLASS } from '@ts/core/utils/icon';
import type { DOMComponentProperties } from '@ts/core/widget/dom_component';
import DOMComponent from '@ts/core/widget/dom_component';
import type { OptionChanged } from '@ts/core/widget/types';
import { parseReasoningSteps, type ReasoningStep } from '@ts/ui/chat/reasoning_view/parse_reasoning_steps';

export interface ReasoningViewProperties extends DOMComponentProperties<ReasoningView> {
  text?: string;
  duration?: number;
  isActive?: boolean;
}

export const CHAT_REASONING_CLASSES = {
  view: 'dx-chat-reasoning-view',
  active: 'dx-chat-reasoning-active',
  expanded: 'dx-chat-reasoning-expanded',
  toggle: 'dx-chat-reasoning-toggle',
  title: 'dx-chat-reasoning-title',
  icon: 'dx-chat-reasoning-icon',
  chevron: 'dx-chat-reasoning-chevron',
  steps: 'dx-chat-reasoning-steps',
  step: 'dx-chat-reasoning-step',
  stepTitle: 'dx-chat-reasoning-step-title',
  stepText: 'dx-chat-reasoning-step-text',
};

const MILLISECONDS_IN_SECOND = 1000;
const MIN_DURATION = 1;

const updateText = ($element: dxElementWrapper, text: string): void => {
  if ($element.text() !== text) {
    $element.text(text);
  }
};

class ReasoningView extends DOMComponent<ReasoningView, ReasoningViewProperties> {
  _$toggle!: dxElementWrapper;

  _$title!: dxElementWrapper;

  _$steps!: dxElementWrapper;

  _isExpanded!: boolean;

  _startTime?: number;

  _measuredDuration?: number;

  _getDefaultOptions(): ReasoningViewProperties {
    return {
      ...super._getDefaultOptions(),
      text: '',
      duration: undefined,
      isActive: false,
    };
  }

  _init(): void {
    super._init();

    this._isExpanded = false;
  }

  _initMarkup(): void {
    this.$element().addClass(CHAT_REASONING_CLASSES.view);

    super._initMarkup();

    this._renderToggle();
    this._renderStepsContainer();
    this._updateExpanded();
    this._update();
  }

  _renderToggle(): void {
    this._$title = $('<span>').addClass(CHAT_REASONING_CLASSES.title);
    this._$toggle = $('<button>')
      .attr('type', 'button')
      .addClass(CHAT_REASONING_CLASSES.toggle)
      .append(this._createIcon('tips', CHAT_REASONING_CLASSES.icon))
      .append(this._$title)
      .append(this._createIcon('chevrondown', CHAT_REASONING_CLASSES.chevron))
      .appendTo(this.$element());

    this._$toggle.get(0).addEventListener('click', () => {
      this._isExpanded = !this._isExpanded;
      this._updateExpanded();
    });
  }

  _createIcon(name: string, className: string): dxElementWrapper {
    return $('<span>')
      .addClass(ICON_CLASS)
      .addClass(`${ICON_CLASS}-${name}`)
      .addClass(className);
  }

  _renderStepsContainer(): void {
    const id = `dx-${new Guid()}`;

    this._$steps = $('<div>')
      .attr({ id, 'aria-live': 'off' })
      .addClass(CHAT_REASONING_CLASSES.steps)
      .appendTo(this.$element());
    this._$toggle.attr('aria-controls', id);
  }

  _updateExpanded(): void {
    this.$element().toggleClass(CHAT_REASONING_CLASSES.expanded, this._isExpanded);
    this._$toggle.attr('aria-expanded', String(this._isExpanded));
  }

  _update(): void {
    const { text = '', isActive, disabled } = this.option();
    const steps = parseReasoningSteps(text);

    this._measureDuration();

    this.$element().toggleClass(CHAT_REASONING_CLASSES.active, !!isActive);
    this._$toggle.prop('disabled', !steps.length || !!disabled);
    updateText(this._$title, this._getTitle());
    this._updateSteps(steps);
  }

  _measureDuration(): void {
    const { isActive } = this.option();

    if (isActive) {
      this._startTime ??= Date.now();
      this._measuredDuration = undefined;
    } else if (this._startTime !== undefined && this._measuredDuration === undefined) {
      this._measuredDuration = Math.round((Date.now() - this._startTime) / MILLISECONDS_IN_SECOND);
    }
  }

  _getTitle(): string {
    const { isActive, duration = this._measuredDuration } = this.option();

    if (isActive) {
      return messageLocalization.format('dxChat-reasoningActiveTitle');
    }

    return duration === undefined
      ? messageLocalization.format('dxChat-reasoningTitle')
      : messageLocalization.format('dxChat-reasoningDurationTitle', Math.max(MIN_DURATION, Math.round(duration)));
  }

  _updateSteps(steps: ReasoningStep[]): void {
    this._$steps.children().slice(steps.length).remove();

    steps.forEach((step, index) => {
      const $step = index < this._$steps.children().length
        ? this._$steps.children().eq(index)
        : this._renderStep();

      updateText($step.children(`.${CHAT_REASONING_CLASSES.stepTitle}`), step.title);
      updateText($step.children(`.${CHAT_REASONING_CLASSES.stepText}`), step.text);
    });
  }

  _renderStep(): dxElementWrapper {
    return $('<div>')
      .addClass(CHAT_REASONING_CLASSES.step)
      .append($('<div>').attr('dir', 'auto').addClass(CHAT_REASONING_CLASSES.stepTitle))
      .append($('<div>').attr('dir', 'auto').addClass(CHAT_REASONING_CLASSES.stepText))
      .appendTo(this._$steps);
  }

  _clean(): void {
    this.$element().empty();

    super._clean();
  }

  _optionChanged(args: OptionChanged<ReasoningViewProperties>): void {
    const { name } = args;

    switch (name) {
      case 'text':
      case 'duration':
      case 'isActive':
        this._update();
        break;
      case 'disabled':
        super._optionChanged(args);
        this._update();
        break;
      default:
        super._optionChanged(args);
    }
  }
}

export default ReasoningView;
