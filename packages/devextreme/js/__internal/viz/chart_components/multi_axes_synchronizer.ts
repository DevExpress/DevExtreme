/* eslint-disable @typescript-eslint/prefer-optional-chain */

import { debug } from '@ts/core/utils/console';
import { each } from '@ts/core/utils/iterator';
import { adjust } from '@ts/core/utils/math';
import { isDefined, isNumeric } from '@ts/core/utils/type';
import type { AxisInstance } from '@ts/viz/axes/base_axis';
import { getLogExt, raiseToExt } from '@ts/viz/core/utils';
import type { RangeInstance } from '@ts/viz/translators/range';

type TickValues = number[] & { tickInterval?: number };

interface AxisInfo {
  axis: AxisInstance;
  isLogarithmic: boolean;
  logarithmicBase?: number;
  tickValues: TickValues;
  minorValues: number[];
  minorTickInterval?: number;
  minValue: number;
  oldMinValue: number;
  maxValue: number;
  oldMaxValue: number;
  inverted?: boolean;
  tickInterval: number;
  synchronizedValue?: number;
  baseTickValue?: number;
  invertedBaseTickValue?: number;
}

interface Paddings {
  start: number;
  end: number;
}

interface Converter {
  transform: (v: number, b: number) => number;
  getTicks: (this: Converter, interval: number, tickValues: number[], base: number) => TickValues;
}

function getValueAxesPerPanes(valueAxes: AxisInstance[]): Record<string, AxisInstance[]> {
  const result: Record<string, AxisInstance[]> = {};

  valueAxes.forEach((axis) => {
    const pane = String(axis.pane);
    if (!result[pane]) {
      result[pane] = [];
    }
    result[pane].push(axis);
  });

  return result;
}

const linearConverter = (br: RangeInstance): Converter => ({
  transform(v, b): number {
    return adjust(getLogExt(v, b, br.allowNegatives, br.linearThreshold));
  },
  getTicks(this: Converter, interval, tickValues, base): TickValues {
    const ticks: TickValues = [];
    let tick = this.transform(tickValues[0], base);

    while (ticks.length < tickValues.length) {
      ticks.push(tick);
      tick = adjust(tick + interval);
    }

    return ticks;
  },
});

const logConverter = (br: RangeInstance): Converter => ({
  transform(v, b): number {
    return adjust(raiseToExt(v, b, br.allowNegatives, br.linearThreshold));
  },
  getTicks(this: Converter, interval, tickValues, base): TickValues {
    const ticks: TickValues = [];
    for (const tickValue of tickValues) {
      const tick: number = this.transform(tickValue, base);
      ticks.push(tick);
    }
    return ticks;
  },
});

function convertAxisInfo(axisInfo: AxisInfo, converter: Converter): void {
  if (!axisInfo.isLogarithmic) {
    return;
  }
  const base = Number(axisInfo.logarithmicBase);
  const { tickValues } = axisInfo;

  axisInfo.minValue = converter.transform(axisInfo.minValue, base);
  axisInfo.oldMinValue = converter.transform(axisInfo.oldMinValue, base);
  axisInfo.maxValue = converter.transform(axisInfo.maxValue, base);
  axisInfo.oldMaxValue = converter.transform(axisInfo.oldMaxValue, base);
  axisInfo.tickInterval = Math.round(axisInfo.tickInterval);

  if (axisInfo.tickInterval < 1) {
    axisInfo.tickInterval = 1;
  }

  const ticks = converter.getTicks(axisInfo.tickInterval, tickValues, base);

  ticks.tickInterval = axisInfo.tickInterval;
  axisInfo.tickValues = ticks;
}

function populateAxesInfo(axes: AxisInstance[]): AxisInfo[] {
  return axes.reduce<AxisInfo[]>((result, axis) => {
    const ticksValues = axis.getTicksValues();
    const majorTicks = ticksValues.majorTicksValues;
    const options = axis.getOptions();
    const businessRange = axis.getTranslator().getBusinessRange();
    const visibleArea = axis.getVisibleArea();

    let tickInterval = axis._tickInterval;
    const { synchronizedValue } = options;
    const { action } = axis.getViewport();

    if (majorTicks && majorTicks.length > 0
            && isNumeric(majorTicks[0])
            && options.type !== 'discrete'
            && !businessRange.isEmpty()
            && !(businessRange.breaks && businessRange.breaks.length)
            && action !== 'zoom' && action !== 'pan'
    ) {
      axis.applyMargins();

      const startValue = axis.getTranslator().from(visibleArea[0]);
      const endValue = axis.getTranslator().from(visibleArea[1]);
      let minValue = startValue < endValue ? startValue : endValue;
      let maxValue = startValue < endValue ? endValue : startValue;

      if (minValue === maxValue && isDefined(synchronizedValue)) {
        tickInterval = Math.abs(majorTicks[0] - synchronizedValue) || 1;
        minValue = majorTicks[0] - tickInterval;
        maxValue = majorTicks[0] + tickInterval;
      }

      const axisInfo: AxisInfo = {
        axis,
        isLogarithmic: options.type === 'logarithmic',
        logarithmicBase: businessRange.base,
        tickValues: majorTicks,
        minorValues: ticksValues.minorTicksValues,
        minorTickInterval: axis._minorTickInterval,
        minValue,
        oldMinValue: minValue,
        maxValue,
        oldMaxValue: maxValue,
        inverted: businessRange.invert,
        tickInterval,
        synchronizedValue,
      };

      convertAxisInfo(axisInfo, linearConverter(axis.getTranslator().getBusinessRange()));

      result.push(axisInfo);

      /// #DEBUG
      debug.assert((axisInfo.minValue === axisInfo.maxValue && (!isDefined(axisInfo.tickInterval) || isDefined(options.tickInterval))) || isDefined(axisInfo.tickInterval), 'tickInterval was not provided');
      /// #ENDDEBUG
    }
    return result;
  }, []);
}

function updateTickValues(axesInfo: AxisInfo[]): void {
  const maxTicksCount = axesInfo.reduce(
    (max, axisInfo) => Math.max(max, axisInfo.tickValues.length),
    0,
  );

  axesInfo.forEach((axisInfo) => {
    let additionalStartTicksCount = 0;
    const { synchronizedValue, tickValues, tickInterval } = axisInfo;

    if (isDefined(synchronizedValue)) {
      axisInfo.baseTickValue = synchronizedValue;
      axisInfo.invertedBaseTickValue = synchronizedValue;
      axisInfo.tickValues = [axisInfo.baseTickValue];
    } else {
      if (tickValues.length > 1 && tickInterval) {
        const ticksMultiplier: number = Math.floor((maxTicksCount + 1) / tickValues.length);
        const ticksCount: number = ticksMultiplier > 1
          ? Math.floor((maxTicksCount + 1) / ticksMultiplier)
          : maxTicksCount;
        additionalStartTicksCount = Math.floor((ticksCount - tickValues.length) / 2);

        while (additionalStartTicksCount > 0 && (tickValues[0] !== 0)) {
          tickValues.unshift(adjust(tickValues[0] - tickInterval));
          additionalStartTicksCount -= 1;
        }
        while (tickValues.length < ticksCount) {
          tickValues.push(adjust(tickValues[tickValues.length - 1] + tickInterval));
        }
        axisInfo.tickInterval = tickInterval / ticksMultiplier;
      }
      [axisInfo.baseTickValue] = tickValues;
      axisInfo.invertedBaseTickValue = tickValues[tickValues.length - 1];
    }
  });
}

function getAxisRange(axisInfo: AxisInfo): number {
  return (axisInfo.maxValue - axisInfo.minValue) || 1; // T153054
}

function correctMinMaxValues(axesInfo: AxisInfo[]): void {
  const mainAxisInfo = axesInfo[0];
  const mainAxisRange = getAxisRange(mainAxisInfo);

  axesInfo.forEach((axisInfo) => {
    if (axisInfo !== mainAxisInfo) {
      if (mainAxisInfo.tickInterval && axisInfo.tickInterval) {
        const tickIntervalScale = axisInfo.tickInterval / mainAxisInfo.tickInterval;

        axisInfo.maxValue = axisInfo.minValue + tickIntervalScale * mainAxisRange;
      }

      // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the branches below
      let mainAxisBaseValueOffset: number;

      if (!!mainAxisInfo.inverted !== !!axisInfo.inverted) {
        mainAxisBaseValueOffset = mainAxisInfo.maxValue
          - Number(mainAxisInfo.invertedBaseTickValue);
      } else {
        mainAxisBaseValueOffset = Number(mainAxisInfo.baseTickValue) - mainAxisInfo.minValue;
      }

      const axisBaseValueOffset = Number(axisInfo.baseTickValue) - axisInfo.minValue;
      const scaledMainAxisBaseValueOffset = (mainAxisBaseValueOffset * getAxisRange(axisInfo))
        / mainAxisRange;
      const move = scaledMainAxisBaseValueOffset - axisBaseValueOffset;

      axisInfo.minValue -= move;
      axisInfo.maxValue -= move;
    }
  });
}

function calculatePaddings(axesInfo: AxisInfo[]): Paddings {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
  let minPadding: number;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
  let maxPadding: number;
  let startPadding = 0;
  let endPadding = 0;

  axesInfo.forEach((axisInfo) => {
    const { inverted } = axisInfo;
    minPadding = axisInfo.minValue > axisInfo.oldMinValue
      ? (axisInfo.minValue - axisInfo.oldMinValue) / getAxisRange(axisInfo)
      : 0;
    maxPadding = axisInfo.maxValue < axisInfo.oldMaxValue
      ? (axisInfo.oldMaxValue - axisInfo.maxValue) / getAxisRange(axisInfo)
      : 0;

    startPadding = Math.max(startPadding, inverted ? maxPadding : minPadding);
    endPadding = Math.max(endPadding, inverted ? minPadding : maxPadding);
  });
  return {
    start: startPadding,
    end: endPadding,
  };
}

function correctMinMaxValuesByPaddings(axesInfo: AxisInfo[], paddings: Paddings): void {
  axesInfo.forEach((info) => {
    const range = getAxisRange(info);
    const { inverted } = info;

    info.minValue = adjust(info.minValue - paddings[inverted ? 'end' : 'start'] * range);
    info.maxValue = adjust(info.maxValue + paddings[inverted ? 'start' : 'end'] * range);
  });
}

function updateTickValuesIfSynchronizedValueUsed(axesInfo: AxisInfo[]): void {
  let hasSynchronizedValue = false;

  axesInfo.forEach((info) => {
    hasSynchronizedValue = hasSynchronizedValue || isDefined(info.synchronizedValue);
  });

  axesInfo.forEach((info) => {
    const {
      tickInterval, tickValues, maxValue, minValue,
    } = info;

    if (hasSynchronizedValue && tickInterval) {
      let tick: number = adjust(tickValues[0] - tickInterval);
      while (tick >= minValue) {
        tickValues.unshift(tick);
        tick = adjust(tickValues[0] - tickInterval);
      }
      tick = tickValues[tickValues.length - 1];
      tick = adjust(tick + tickInterval);
      while (tick <= maxValue) {
        tickValues.push(tick);
        tick = adjust(tick + tickInterval);
      }
    }
    while (tickValues[0] + tickInterval / 10 < minValue) {
      tickValues.shift();
    }
    while (tickValues[tickValues.length - 1] - tickInterval / 10 > maxValue) {
      tickValues.pop();
    }
  });
}

function applyMinMaxValues(axesInfo: AxisInfo[]): void {
  axesInfo.forEach((info) => {
    const { axis } = info;
    const range = axis.getTranslator().getBusinessRange();

    if (range.min === range.minVisible) {
      range.min = info.minValue;
    }
    if (range.max === range.maxVisible) {
      range.max = info.maxValue;
    }
    range.minVisible = info.minValue;
    range.maxVisible = info.maxValue;

    if (range.min > range.minVisible) {
      range.min = range.minVisible;
    }
    if (range.max < range.maxVisible) {
      range.max = range.maxVisible;
    }

    axis.getTranslator().updateBusinessRange(range);
    axis.setTicks({ majorTicks: info.tickValues, minorTicks: info.minorValues });
  });
}

function correctAfterSynchronize(axesInfo: AxisInfo[]): void {
  const invalidAxisInfo: AxisInfo[] = [];
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
  let correctValue: number | undefined;

  axesInfo.forEach((info) => {
    if (info.oldMaxValue - info.oldMinValue === 0) {
      invalidAxisInfo.push(info);
    } else if (!isDefined(correctValue) && !isDefined(info.synchronizedValue)) {
      correctValue = Math.abs(
        (info.maxValue - info.minValue)
          / (
            info.tickValues[Math.floor(info.tickValues.length / 2)] - info.minValue
            || info.maxValue
          ),
      );
    }
  });

  if (!isDefined(correctValue)) {
    return;
  }
  invalidAxisInfo.forEach((info) => {
    const firstTick = info.tickValues[0];
    const correctedTick = firstTick * Number(correctValue);

    if (firstTick > 0) {
      info.maxValue = correctedTick;
      info.minValue = 0;
    } else if (firstTick < 0) {
      info.minValue = correctedTick;
      info.maxValue = 0;
    }
  });
}

function updateMinorTicks(axesInfo: AxisInfo[]): void {
  axesInfo.forEach((axisInfo) => {
    if (!axisInfo.minorTickInterval) {
      return;
    }

    const ticks: number[] = [];

    const interval = axisInfo.minorTickInterval;
    const tickCount = axisInfo.tickInterval / interval - 1;

    for (let i = 1; i < axisInfo.tickValues.length; i += 1) {
      let tick = axisInfo.tickValues[i - 1];
      for (let j = 0; j < tickCount; j += 1) {
        tick += interval;
        ticks.push(tick);
      }
    }

    axisInfo.minorValues = ticks;
  });
}

function allAxesValuesOnSameSideFromZero(axesInfo: AxisInfo[]): boolean {
  const allPositive = axesInfo.every(
    ({ oldMinValue, oldMaxValue }) => oldMinValue >= 0 && oldMaxValue >= 0,
  );
  const allNegative = axesInfo.every(
    ({ oldMinValue, oldMaxValue }) => oldMinValue <= 0 && oldMaxValue <= 0,
  );

  return allPositive || allNegative;
}

function correctPaddings(axesInfo: AxisInfo[], paddings: Paddings): Paddings {
  if (!allAxesValuesOnSameSideFromZero(axesInfo)) {
    return paddings;
  }

  return axesInfo.reduce((prev, info) => {
    const { inverted, minValue, maxValue } = info;
    const { start, end } = info.axis.getCorrectedValuesToZero(minValue, maxValue);

    if (isDefined(start) || isDefined(end)) {
      return inverted ? {
        start: prev.start,
        end: Math.min(prev.end, Number(end)),
      } : {
        start: Math.min(prev.start, Number(start)),
        end: prev.end,
      };
    }

    return prev;
  }, paddings);
}

const multiAxesSynchronizer = {
  synchronize(valueAxes: AxisInstance[]): void {
    each(getValueAxesPerPanes(valueAxes), (_, axes) => {
      if (axes.length <= 1) {
        return;
      }

      const axesInfo = populateAxesInfo(axes);

      if (axesInfo.length < 2) {
        return;
      }

      updateTickValues(axesInfo);

      correctMinMaxValues(axesInfo);

      let paddings = calculatePaddings(axesInfo);
      paddings = correctPaddings(axesInfo, paddings);

      correctMinMaxValuesByPaddings(axesInfo, paddings);

      correctAfterSynchronize(axesInfo);

      updateTickValuesIfSynchronizedValueUsed(axesInfo);

      updateMinorTicks(axesInfo);

      axesInfo.forEach((info) => {
        convertAxisInfo(info, logConverter(info.axis.getTranslator().getBusinessRange()));
      });

      applyMinMaxValues(axesInfo);
    });
  },
};

export default multiAxesSynchronizer;
