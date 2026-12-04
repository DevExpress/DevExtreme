/* eslint-disable max-classes-per-file -- the controller and its animations */
/* eslint-disable func-names */

import { cancelAnimationFrame, requestAnimationFrame } from '@ts/common/core/animation/frame';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';

type EasingFunction = (pos: number, start: number, end: number) => number;

type AnimationParams = Record<string, ThemeValue>;

interface AnimatedElement {
  attr: (attrs: AnimationParams) => unknown;
  animation?: Animation;
}

type AnimationStep = (
  element: AnimatedElement,
  params: ThemeValue,
  progress: number,
  easing: EasingFunction,
  currentParams: AnimationParams,
  attributeName: string,
) => void;

interface AnimationSteps {
  [attributeName: string]: AnimationStep | undefined;
  base: AnimationStep;
  complete?: (element: AnimatedElement, currentParams: AnimationParams) => void;
}

export interface AnimationOptions {
  duration: number;
  partitionDuration?: number;
  delay?: number;
  easing?: string;
  animateStep?: AnimationSteps;
  unstoppable?: boolean;
  step?: (easedProgress: number, progress: number) => void;
  complete?: () => void;
}

type AnimationTick = (this: Animation, now: number) => unknown;

export const noop = function (): void { };
export const easingFunctions: Record<string, EasingFunction> = {
  easeOutCubic(pos, startValue, end) {
    return pos === 1 ? end : (1 - (1 - pos) ** 3) * (end - startValue) + +startValue;
  },
  linear(pos, startValue, end) {
    return pos === 1 ? end : pos * (end - startValue) + +startValue;
  },
};

export const animationSvgStep: AnimationSteps = {
  segments(elem, params, progress, easing, currentParams) {
    const { from } = params;
    const { to } = params;
    const segments: ThemeValue[][] = [];

    for (let i = 0; i < from.length; i += 1) {
      const curSeg = from[i];
      const seg = [curSeg[0]];
      if (curSeg.length > 1) {
        for (let j = 1; j < curSeg.length; j += 1) {
          seg.push(easing(progress, curSeg[j], to[i][j]));
        }
      }
      segments.push(seg);
    }
    currentParams.segments = params.end && progress === 1 ? params.end : segments;
    elem.attr({ segments });
  },

  arc(elem, params, progress, easing) {
    const { from } = params;
    const { to } = params;
    const current = {};
    for (const i of Object.keys(from)) {
      current[i] = easing(progress, from[i], to[i]);
    }
    elem.attr(current);
  },

  transform(elem, params, progress, easing, currentParams) {
    const { from } = params;
    const { to } = params;
    const current = {};
    for (const i of Object.keys(from)) {
      currentParams[i] = easing(progress, from[i], to[i]);
      current[i] = currentParams[i];
    }
    elem.attr(current);
  },

  base(elem, params, progress, easing, currentParams, attributeName) {
    const obj = {};
    currentParams[attributeName] = easing(progress, params.from, params.to);
    obj[attributeName] = currentParams[attributeName];
    elem.attr(obj);
  },

  _: noop,

  complete(element, currentSettings) {
    element.attr(currentSettings);
  },
};

function step(this: Animation, now: number): unknown {
  const animateStep = this._animateStep;
  this._progress = this._calcProgress(now);

  for (const attrName of Object.keys(this.params)) {
    const anim = animateStep[attrName] || animateStep.base;
    anim(
      this.element,
      this.params[attrName],
      this._progress,
      this._easing,
      this._currentParams,
      attrName,
    );
  }

  if (this.options.step) {
    this.options.step(this._easing(this._progress, 0, 1), this._progress);
  }

  if (this._progress === 1) return this.stop();

  return true;
}

function delayTick(this: Animation, now: number): boolean {
  if (now - this._startTime >= this.delay) {
    this.tick = step;
  }
  return true;
}

function start(this: Animation, now: number): boolean {
  this._startTime = now;
  this.tick = this.delay ? delayTick : step;
  return true;
}

export class Animation {
  declare _progress: number;

  declare element: AnimatedElement;

  declare params: AnimationParams;

  declare options: AnimationOptions;

  declare duration: number;

  declare delay: number;

  declare _animateStep: AnimationSteps;

  declare _easing: EasingFunction;

  declare _currentParams: AnimationParams;

  declare _startTime: number;

  declare tick: AnimationTick;

  constructor(element: AnimatedElement, params: AnimationParams, options: AnimationOptions) {
    this._progress = 0;
    this.element = element;
    this.params = params;
    this.options = options;
    this.duration = options.partitionDuration
      ? options.duration * options.partitionDuration
      : options.duration;
    this.delay = (options.delay && options.duration * options.delay) || 0;
    this._animateStep = options.animateStep || animationSvgStep;
    this._easing = easingFunctions[String(options.easing)] || easingFunctions.easeOutCubic;
    this._currentParams = {};
    this.tick = start;
  }

  _calcProgress(now: number): number {
    return Math.min(1, (now - this.delay - this._startTime) / this.duration);
  }

  stop(disableComplete?: boolean): void {
    const { options } = this;
    const animateStep = this._animateStep;

    this.stop = noop;
    this.tick = noop;

    if (animateStep.complete) {
      animateStep.complete(this.element, this._currentParams);
    }
    if (options.complete && !disableComplete) {
      options.complete();
    }
  }
}

// eslint-disable-next-line import/no-mutable-exports -- seam for tests
export let AnimationController = class AnimationController {
  declare _animationCount: number;

  declare _timerId: number | null;

  declare _animations: Record<number, Animation>;

  declare element: Element | null;

  declare _startDelay?: ReturnType<typeof setTimeout>;

  declare _endAnimation?: (() => void) | null;

  declare _endAnimationTimer?: ReturnType<typeof setTimeout> | null;

  constructor(element: Element) {
    this._animationCount = 0;
    this._timerId = null;
    this._animations = {};
    this.element = element;
  }

  _loop(): void {
    const animations = this._animations;
    let activeAnimation = 0;
    const now = new Date().getTime();
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
    let an;
    const endAnimation = this._endAnimation;

    /* eslint-disable-next-line no-restricted-syntax, guard-for-in --
       a callback of a finished animation can stop the others */
    for (an in animations) {
      if (!animations[an].tick(now)) {
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- tests read it as object
        delete animations[an];
      }
      activeAnimation += 1;
    }
    if (activeAnimation === 0) {
      this.stop();
      // eslint-disable-next-line no-restricted-globals -- ends unless an animation starts now
      this._endAnimationTimer = endAnimation && setTimeout(() => {
        if (this._animationCount === 0) {
          endAnimation();
          this._endAnimation = null;
        }
      });
      return;
    }
    this._timerId = requestAnimationFrame.call(null, () => {
      this._loop();
    }, this.element);
  }

  addAnimation(animation: Animation): void {
    this._animations[this._animationCount] = animation;
    this._animationCount += 1;
    clearTimeout(this._endAnimationTimer ?? undefined);
    if (!this._timerId) {
      clearTimeout(this._startDelay);
      // eslint-disable-next-line no-restricted-globals -- starts after all animations are added
      this._startDelay = setTimeout(() => {
        this._timerId = 1;
        this._loop();
      }, 0);
    }
  }

  animateElement(elem: AnimatedElement, params: AnimationParams, options: AnimationOptions): void {
    if (elem && params && options) {
      if (elem.animation) {
        elem.animation.stop();
      }
      this.addAnimation(elem.animation = new Animation(elem, params, options));
    }
  }

  onEndAnimation(endAnimation: () => void): void {
    if (this._animationCount) {
      this._endAnimation = endAnimation;
    } else {
      endAnimation();
    }
  }

  dispose(): void {
    this.stop();
    this.element = null;
  }

  stop(): void {
    this._animations = {};
    this._animationCount = 0;
    // @ts-expect-error the timer handle is null when no frame is requested,
    // cancelAnimationFrame(null) is a no-op
    cancelAnimationFrame(this._timerId);
    clearTimeout(this._startDelay);
    clearTimeout(this._endAnimationTimer ?? undefined);
    this._timerId = null;
  }

  lock(): void {
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
    let an;
    const animations = this._animations;
    // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
    let hasUnstoppableInAnimations;

    /* eslint-disable-next-line no-restricted-syntax, guard-for-in --
       a callback of a finished animation can stop the others */
    for (an in animations) {
      const { unstoppable } = animations[an].options; // T261694
      hasUnstoppableInAnimations = hasUnstoppableInAnimations || unstoppable;
      if (!unstoppable) {
        animations[an].stop(true);
        // eslint-disable-next-line @typescript-eslint/no-dynamic-delete -- tests read it as object
        delete animations[an];
      }
    }
    if (!hasUnstoppableInAnimations) {
      this.stop();
    }
  }
};

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- seam setter for tests stubs
export function DEBUG_set_AnimationController(value: typeof AnimationController): void {
  AnimationController = value;
}
/// #ENDDEBUG
