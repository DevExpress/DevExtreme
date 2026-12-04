/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/prefer-optional-chain */

import type { DeferredObj } from '@js/core/utils/deferred';
import { Deferred, when } from '@ts/core/utils/deferred';
import { extend } from '@ts/core/utils/extend';
import { isDefined } from '@ts/core/utils/type';
import type { AxisGridOptions, AxisInstance, AxisTickOptions } from '@ts/viz/axes/base_axis';
import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type {
  RendererInstance, SvgAttributes, SvgElementInstance, TextSvgElementInstance,
} from '@ts/viz/core/renderers/renderer';
import type { BBox, Coords } from '@ts/viz/core/types';
import type { RangeInstance } from '@ts/viz/translators/range';

export interface TickCoords extends Coords {
  angle?: number;
}

export interface Tick {
  [key: string]: ThemeValue;
  value: ThemeValue;
  coords: TickCoords;
  labelCoords: TickCoords;
  labelBBox: BBox;
  mark?: SvgElementInstance;
  grid?: SvgElementInstance | null;
  label?: TextSvgElementInstance | null;
  templateContainer?: SvgElementInstance | null;
  _templateDef?: DeferredObj<unknown> | null;
  _storedCoords?: TickCoords;
  _storedLabelsCoords?: SvgAttributes;
  _lastStoredCoordinates?: { coords?: TickCoords; labelCoords?: SvgAttributes };
  updateValue: (newValue: ThemeValue) => void;
  initCoords: () => void;
  saveCoords: () => void;
  resetCoordinates: () => void;
  drawMark: (options?: AxisTickOptions) => void;
  setSkippedCategory: (category: ThemeValue) => void;
  _updateLine: (
    lineElement: SvgElementInstance | null | undefined,
    settings: SvgAttributes,
    storedSettings: SvgAttributes | undefined,
    animate?: boolean,
    isGridLine?: boolean,
  ) => void;
  updateTickPosition: (options?: AxisTickOptions, animate?: boolean) => void;
  drawLabel: (range?: RangeInstance, template?: ThemeValue) => void;
  getTemplateDeferred: () => DeferredObj<unknown> | null | undefined;
  getContentContainer: () => SvgElementInstance | null | undefined;
  fadeOutElements: () => void;
  _fadeInLabel: () => void;
  _fadeOutLabel: () => void;
  _getTemplateCoords: () => SvgAttributes;
  updateLabelPosition: (animate?: boolean) => void;
  updateMultilineTextAlignment: () => void;
  drawGrid: (drawLine: (tick: Tick, gridStyle: SvgAttributes) => ThemeValue) => void;
  updateGridPosition: (animate?: boolean) => void;
  removeLabel: () => void;
}

function getPathStyle(options: AxisTickOptions | AxisGridOptions): SvgAttributes {
  return {
    stroke: options.color, 'stroke-width': options.width, 'stroke-opacity': options.opacity, opacity: 1,
  };
}

function createTick(
  axis: AxisInstance,
  renderer: RendererInstance,
  tickOptions: ThemeValue,
  gridOptions: ThemeValue,
  skippedCategory?: ThemeValue,
  skipLabels?: boolean,
  offset?: number,
): (value: ThemeValue) => Tick {
  let currentSkippedCategory = skippedCategory;
  const tickOffset = offset || axis._tickOffset;
  const lineGroup = axis._axisLineGroup;
  const elementsGroup = axis._axisElementsGroup;
  const tickStyle = getPathStyle(tickOptions);
  const gridStyle = getPathStyle(gridOptions);
  const emptyStrRegExp = /^\s+$/;

  const axisOptions = axis.getOptions();
  const labelOptions = axisOptions.label;
  const labelStyle = axis._textOptions;

  function getLabelFontStyle(tick: Tick): SvgAttributes {
    let fontStyle: SvgAttributes = axis._textFontStyles;
    const { customizeColor } = labelOptions;

    if (customizeColor && customizeColor.call) {
      fontStyle = extend({}, axis._textFontStyles, { fill: customizeColor.call(tick, tick) });
    }

    return fontStyle;
  }

  function createLabelHint(tick: Tick, range?: RangeInstance): void {
    const labelHint = axis.formatHint(tick.value, labelOptions, range);
    if (isDefined(labelHint) && labelHint !== '') {
      (tick.getContentContainer() as SvgElementInstance).setTitle(labelHint);
    }
  }

  return function (value: ThemeValue): Tick {
    let currentValue = value;
    const tick: Tick = {
      value: currentValue,

      updateValue(this: Tick, newValue: ThemeValue): void {
        this.value = newValue;
        currentValue = newValue;
      },

      initCoords(this: Tick): void {
        this.coords = axis._getTranslatedValue(currentValue, tickOffset);
        this.labelCoords = axis._getTranslatedValue(currentValue);
      },
      saveCoords(this: Tick): void {
        when(this._templateDef).done(() => {
          this._lastStoredCoordinates = {
            coords: this._storedCoords,
            labelCoords: this._storedLabelsCoords,
          };
          this._storedCoords = this.coords;
          this._storedLabelsCoords = this.templateContainer
            ? this._getTemplateCoords()
            : this.labelCoords;
        });
      },
      resetCoordinates(this: Tick): void {
        if (this._lastStoredCoordinates) {
          this._storedCoords = this._lastStoredCoordinates.coords;
          this._storedLabelsCoords = this._lastStoredCoordinates.labelCoords;
        }
      },
      drawMark(this: Tick, options?: AxisTickOptions): void {
        if (!tickOptions.visible || currentSkippedCategory === currentValue) {
          return;
        }

        if (axis.areCoordsOutsideAxis(this.coords)) {
          return;
        }

        if (this.mark) {
          this.mark.append(lineGroup);
          axis.sharp(this.mark, axis.getSharpDirectionByCoords(this.coords));
          this.updateTickPosition(options);
        } else {
          this.mark = axis
            ._createPathElement([], tickStyle, axis.getSharpDirectionByCoords(this.coords))
            .append(lineGroup);
          this.updateTickPosition(options);
        }
      },

      setSkippedCategory(category: ThemeValue): void {
        currentSkippedCategory = category;
      },

      _updateLine(
        this: Tick,
        lineElement: SvgElementInstance | null | undefined,
        settings: SvgAttributes,
        storedSettings: SvgAttributes | undefined,
        animate?: boolean,
        isGridLine?: boolean,
      ): void {
        if (!lineElement) {
          return;
        }
        if (settings.points === null || settings.r === null) {
          lineElement.remove();
          return;
        }
        if (animate && storedSettings && storedSettings.points !== null) {
          settings.opacity = 1;
          lineElement.attr(storedSettings);
          lineElement.animate(settings);
        } else {
          settings.opacity = animate ? 0 : 1;

          lineElement.attr(settings);

          if (animate) {
            lineElement.animate({
              opacity: 1,
            }, {
              delay: 0.5,
              partitionDuration: 0.5,
            });
          }
        }

        if (this.coords.angle) {
          axis._rotateTick(lineElement, this.coords, isGridLine);
        }
      },

      updateTickPosition(this: Tick, options?: AxisTickOptions, animate?: boolean): void {
        this._updateLine(
          this.mark,
          { points: axis._getTickMarkPoints(tick.coords, tickOptions.length, options) },
          this._storedCoords && {
            points: axis._getTickMarkPoints(tick._storedCoords, tickOptions.length, options),
          },
          animate,
          false,
        );
      },
      drawLabel(this: Tick, range?: RangeInstance, template?: ThemeValue): void {
        if (this.templateContainer && axis.isRendered()) {
          this.updateLabelPosition();
          return;
        }
        const labelIsVisible = labelOptions.visible
                    && !skipLabels
                    && !axis.getTranslator().getBusinessRange().isEmpty()
                    && !axis.areCoordsOutsideAxis(this.labelCoords);

        if (!labelIsVisible) {
          if (this.label) {
            this.removeLabel();
          }
          return;
        }

        const templateOption = labelOptions.template;
        const text = axis.formatLabel(currentValue, labelOptions, range);

        if (this.label) {
          this.label.attr({ text, rotate: 0 }).append(elementsGroup);
          createLabelHint(this, range);
          this.updateLabelPosition();
          return;
        }

        if (templateOption) {
          this.templateContainer = renderer.g().append(elementsGroup);
          if (this._templateDef) {
            this._templateDef.reject();
          }
          this._templateDef = Deferred();
          template.render({
            model: {
              valueText: text,
              value: this.value,
              labelFontStyle: getLabelFontStyle(this),
              labelStyle,
            },
            container: this.templateContainer.element,
            onRendered: () => {
              this.updateLabelPosition();
              if (this._templateDef) {
                this._templateDef.resolve();
              }
            },
          });
        } else if (isDefined(text) && text !== '' && !emptyStrRegExp.test(text)) {
          this.label = renderer
            .text(text)
            .css(getLabelFontStyle(this))
            .attr(labelStyle)

            .append(elementsGroup);

          this.updateLabelPosition();

          createLabelHint(this, range);
        }
        const containerForData = this.getContentContainer();
        if (containerForData) {
          containerForData.data('chart-data-argument', this.value);
        }
        if (this.templateContainer) {
          createLabelHint(this, range);
        }
      },

      getTemplateDeferred(this: Tick): DeferredObj<unknown> | null | undefined {
        return this._templateDef;
      },

      getContentContainer(this: Tick): SvgElementInstance | null | undefined {
        return this.templateContainer || this.label;
      },

      fadeOutElements(this: Tick): void {
        const startSettings = { opacity: 1 };
        const endSettings = { opacity: 0 };
        const animationSettings = {
          partitionDuration: 0.5,
        };

        if (this.getContentContainer()) {
          this._fadeOutLabel();
        }
        if (this.grid) {
          this.grid
            .append(axis._axisGridGroup)
            .attr(startSettings)
            .animate(endSettings, animationSettings);
        }
        if (this.mark) {
          this.mark
            .append(axis._axisLineGroup)
            .attr(startSettings)
            .animate(endSettings, animationSettings);
        }
      },

      _fadeInLabel(this: Tick): void {
        const group = axis._renderer.g().attr({
          opacity: 0,
        }).append(axis._axisElementsGroup)
          .animate({ opacity: 1 }, {
            delay: 0.5,
            partitionDuration: 0.5,
          });

        (this.getContentContainer() as SvgElementInstance).append(group);
      },

      _fadeOutLabel(this: Tick): void {
        const group = axis._renderer.g().attr({
          opacity: 1,
        }).animate({ opacity: 0 }, {
          partitionDuration: 0.5,
        }).append(axis._axisElementsGroup)
          .toBackground();

        (this.getContentContainer() as SvgElementInstance).append(group);
      },

      _getTemplateCoords(this: Tick): SvgAttributes {
        return axis._getLabelAdjustedCoord(
          this,
          (axis._constantLabelOffset || 0) + (tick.labelOffset || 0),
        );
      },

      updateLabelPosition(this: Tick, animate?: boolean): void {
        const { templateContainer } = this;
        if (!this.getContentContainer()) {
          return;
        }
        if (animate && this._storedLabelsCoords) {
          if (templateContainer) {
            templateContainer.attr(this._storedLabelsCoords);
            const lCoords = this._getTemplateCoords();
            templateContainer.animate(lCoords);
          } else {
            (this.label as TextSvgElementInstance).attr({
              x: this._storedLabelsCoords.x,
              y: this._storedLabelsCoords.y,
            });

            (this.label as TextSvgElementInstance).animate({
              x: this.labelCoords.x,
              y: this.labelCoords.y,
            });
          }
        } else {
          if (templateContainer) {
            const lCoords = this._getTemplateCoords();
            templateContainer.attr(lCoords);
          } else {
            (this.label as TextSvgElementInstance).attr({
              x: this.labelCoords.x,
              y: this.labelCoords.y,
            });
          }

          if (animate) {
            this._fadeInLabel();
          }
        }
      },

      updateMultilineTextAlignment(this: Tick): void {
        if (labelOptions.template || !this.label) {
          return;
        }
        this.label.attr({
          textsAlignment: this.labelAlignment || axis.getOptions().label.alignment,
        });
      },

      drawGrid(this: Tick, drawLine: (tick: Tick, gridStyle: SvgAttributes) => ThemeValue): void {
        if (gridOptions.visible && currentSkippedCategory !== this.value) {
          if (this.grid) {
            this.grid.append(axis._axisGridGroup);
            axis.sharp(this.grid, axis.getSharpDirectionByCoords(this.coords));
            this.updateGridPosition();
          } else {
            this.grid = drawLine(this, gridStyle);
            if (this.grid) {
              this.grid.append(axis._axisGridGroup);
            }
          }
        }
      },

      updateGridPosition(this: Tick, animate?: boolean): void {
        this._updateLine(
          this.grid,
          axis._getGridPoints(tick.coords),
          this._storedCoords && axis._getGridPoints(this._storedCoords),
          animate,
          true,
        );
      },

      removeLabel(this: Tick): void {
        const contentContainer = this.getContentContainer();
        if (contentContainer) {
          contentContainer.remove();
        }
        if (this._templateDef) {
          this._templateDef.reject();
        }
        this._templateDef = null;
        this.templateContainer = null;
        this.label = null;
      },
    } as Tick;

    return tick;
  };
}

export { createTick as tick };
