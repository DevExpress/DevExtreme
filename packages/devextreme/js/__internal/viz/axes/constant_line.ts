import { isDefined } from '@ts/core/utils/type';
import type { AxisInstance } from '@ts/viz/axes/base_axis';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type { BBox } from '@ts/viz/core/types';

interface ConstantLineMembers {
  options: ThemeValue;
  labelOptions: ThemeValue;
  labelPosition: string;
  line: SvgElementInstance | null;
  labelBBox: BBox;
  getParsedValue: () => ThemeValue;
  draw: () => ConstantLine;
  getContentContainer: () => SvgElementInstance | null;
  removeLabel: () => void;
  updatePosition: (animate?: boolean) => void;
  saveCoords: () => void;
  resetCoordinates: () => void;
}

export type ConstantLine = ConstantLineMembers & (
  { label: SvgElementInstance; coord: number }
  | { label: null; coord?: number | null }
);

export default function createConstantLine(axis: AxisInstance, options: ThemeValue): ConstantLine {
  const labelOptions = options.label || {};
  const labelPosition: string = labelOptions.position || 'inside';

  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
  let parsedValue: ThemeValue;
  let valueIsParsed = false;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
  let lastStoredCoordinates: number | null | undefined;

  axis._checkAlignmentConstantLineLabels(labelOptions);

  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
  let storedCoord: number | null | undefined;

  return {
    options,

    labelOptions,

    labelPosition,

    label: null,

    line: null,

    getParsedValue(): ThemeValue {
      if (!valueIsParsed) {
        parsedValue = axis.validateUnit(options.value, 'E2105', 'constantLine');
        valueIsParsed = true;
        return parsedValue;
      }
      return parsedValue;
    },

    draw(this: ConstantLine): ConstantLine {
      if (!isDefined(options.value) || axis._translator.getBusinessRange().isEmpty()) {
        return this;
      }
      const canvas = axis._getCanvasStartEnd();
      const lineValue = this.getParsedValue();

      this.coord = axis._getConstantLinePos(lineValue, canvas.start, canvas.end);

      const rootGroup = options.displayBehindSeries
        ? axis._axisConstantLineGroups.under
        : axis._axisConstantLineGroups.above;
      let group = rootGroup[labelPosition];

      if (!group) {
        const side = axis._isHorizontal
          ? labelOptions.verticalAlignment
          : labelOptions.horizontalAlignment;
        group = rootGroup[side];
      }

      if (!isDefined(this.coord)) {
        return this;
      }

      const path = axis._createConstantLine(this.coord, {
        stroke: options.color,
        'stroke-width': options.width,
        dashStyle: options.dashStyle,
      });

      this.line = path.append(rootGroup.inside);
      this.label = labelOptions.visible
        ? axis._drawConstantLineLabels(lineValue, labelOptions, this.coord, group)
        : null;

      this.updatePosition();

      return this;
    },

    getContentContainer(this: ConstantLine): SvgElementInstance | null {
      return this.label;
    },

    removeLabel(this: ConstantLine): void {
      if (this.label) {
        this.label.remove();
      }
    },

    updatePosition(this: ConstantLine, animate?: boolean): void {
      const canvas = axis._getCanvasStartEnd();

      const coord = axis._getConstantLinePos(this.getParsedValue(), canvas.start, canvas.end);

      if (!isDefined(coord)) {
        return;
      }

      this.coord = coord;
      if (animate && storedCoord) {
        if (this.label) {
          this.label.attr(axis._getConstantLineLabelsCoords(storedCoord, this.labelOptions));
        }
        if (this.line) {
          this.line.attr(axis._getConstantLineGraphicAttributes(storedCoord));
        }

        if (this.label) {
          this.label.animate(axis._getConstantLineLabelsCoords(this.coord, this.labelOptions));
        }
        if (this.line) {
          this.line.animate(axis._getConstantLineGraphicAttributes(this.coord));
        }
      } else {
        if (this.label) {
          this.label.attr(axis._getConstantLineLabelsCoords(this.coord, this.labelOptions));
        }
        if (this.line) {
          this.line.attr(axis._getConstantLineGraphicAttributes(this.coord));
        }
        axis._rotateConstantLine(this.line, this.coord);
      }
    },

    saveCoords(this: ConstantLine): void {
      lastStoredCoordinates = storedCoord;
      storedCoord = this.coord;
    },

    resetCoordinates(): void {
      storedCoord = lastStoredCoordinates;
    },
  } as ConstantLine;
}
