import { extend } from '@ts/core/utils/extend';
import { isDefined } from '@ts/core/utils/type';
import type { AxisInstance } from '@ts/viz/axes/base_axis';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import type { BBox, Coords } from '@ts/viz/core/types';
import { patchFontOptions } from '@ts/viz/core/utils';

type StripPosition = ReturnType<AxisInstance['_getStripPos']>;

interface StripMembers {
  options: ThemeValue;
  rect: SvgElementInstance | null;
  labelBBox: BBox;
  labelCoords?: ThemeValue;
  _getCoord: () => StripPosition;
  _drawLabel: (coords: Coords) => SvgElementInstance;
  draw: () => void;
  getContentContainer: () => SvgElementInstance | null;
  removeLabel: () => void;
  updatePosition: (animate?: boolean) => void;
  saveCoords: () => void;
  resetCoordinates: () => void;
}

export type Strip = StripMembers & ({ label: SvgElementInstance } | { label: null });

export type LabeledStrip = Extract<Strip, { label: SvgElementInstance }>;

export default function createStrip(axis: AxisInstance, options: ThemeValue): Strip {
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
  let storedCoord: StripPosition | undefined;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in a nested function
  let lastStoredCoordinates: StripPosition | undefined;

  const labelOptions = options.label || {};

  return {
    options,

    label: null,

    rect: null,

    _getCoord(): StripPosition {
      const canvas = axis._getCanvasStartEnd();
      const range = axis._translator.getBusinessRange();
      return axis._getStripPos(
        options.startValue,
        options.endValue,
        canvas.start,
        canvas.end,
        range,
      );
    },

    _drawLabel(coords: Coords): SvgElementInstance {
      return axis._renderer
        .text(labelOptions.text, coords.x, coords.y)
        .css(patchFontOptions(extend({}, axis.getOptions().label.font, labelOptions.font)))
        .attr({ align: 'center', class: labelOptions.cssClass })
        .append(axis._axisStripLabelGroup);
    },

    draw(this: Strip): void {
      if (axis._translator.getBusinessRange().isEmpty()) {
        return;
      }

      if (
        (isDefined(options.startValue) || isDefined(options.endValue))
        && isDefined(options.color)
      ) {
        const stripPos = this._getCoord();

        this.labelCoords = labelOptions.text
          ? axis._getStripLabelCoords(stripPos.from, stripPos.to, labelOptions)
          : null;

        if (stripPos.outOfCanvas || !isDefined(stripPos.to) || !isDefined(stripPos.from)) {
          return;
        }

        this.rect = axis
          ._createStrip(axis._getStripGraphicAttributes(stripPos.from, stripPos.to))
          .attr({ fill: options.color })
          .append(axis._axisStripGroup);

        this.label = labelOptions.text ? this._drawLabel(this.labelCoords) : null;
      }
    },

    getContentContainer(this: Strip): SvgElementInstance | null {
      return this.label;
    },

    removeLabel(): void {
    },

    updatePosition(this: Strip, animate?: boolean): void {
      const stripPos = this._getCoord();

      if (animate && storedCoord) {
        if (this.label) {
          this.label.attr(
            axis._getStripLabelCoords(storedCoord.from, storedCoord.to, options.label),
          );
        }
        if (this.rect) {
          this.rect.attr(axis._getStripGraphicAttributes(storedCoord.from, storedCoord.to));
        }

        if (this.label) {
          this.label.animate(
            axis._getStripLabelCoords(stripPos.from, stripPos.to, options.label),
          );
        }
        if (this.rect) {
          this.rect.animate(axis._getStripGraphicAttributes(stripPos.from, stripPos.to));
        }
      } else {
        if (this.label) {
          this.label.attr(axis._getStripLabelCoords(stripPos.from, stripPos.to, options.label));
        }
        if (this.rect) {
          this.rect.attr(axis._getStripGraphicAttributes(stripPos.from, stripPos.to));
        }
      }
    },

    saveCoords(this: Strip): void {
      lastStoredCoordinates = storedCoord;
      storedCoord = this._getCoord();
    },

    resetCoordinates(): void {
      storedCoord = lastStoredCoordinates;
    },
  } as Strip;
}
