const FONT_FAMILY = '\'segoe ui\', -apple-system, BlinkMacSystemFont, \'avenir next\', avenir, \'segoe ui\', \'helvetica neue\', helvetica, Cantarell, Ubuntu, roboto, noto, arial, sans-serif';

const VIZ_BG = '--dx-viz-bg';
const VIZ_BG_ACTIVE = '--dx-viz-bg-active';
const VIZ_BG_HIGHER = '--dx-viz-bg-higher';
const VIZ_BG_HOVERED = '--dx-viz-bg-hovered';
const VIZ_BORDER = '--dx-viz-border';
const VIZ_BORDER_ACTIVE = '--dx-viz-border-active';
const VIZ_BORDER_HOVERED = '--dx-viz-border-hovered';
const VIZ_CONTENT = '--dx-viz-content';
const VIZ_CONTENT_ON_COLOR = '--dx-viz-content-on-color';
const VIZ_CONTENT_ORANGE = '--dx-viz-content-orange';
const VIZ_CONTENT_SUBTLE = '--dx-viz-content-subtle';
const VIZ_CONTENT_SUBTLER = '--dx-viz-content-subtler';
const VIZ_CROSSHAIR = '--dx-viz-crosshair';
const VIZ_GRAY_SUBTLE = '--dx-viz-gray-subtle';
const VIZ_GRID = '--dx-viz-grid';
const VIZ_PURPLE_SUBTLE = '--dx-viz-purple-subtle';
const VIZ_TOOLTIP_BG = '--dx-viz-tooltip-bg';
const VIZ_TOOLTIP_CONTENT = '--dx-viz-tooltip-content';
const VIZ_FONT_FAMILY = '--dx-viz-font-family';
const VIZ_EXPORT_FONT_WEIGHT = '--dx-viz-export-font-weight';
const VIZ_FONT_WEIGHT = '--dx-viz-font-weight';
const VIZ_LABEL_FONT_WEIGHT = '--dx-viz-label-font-weight';
const VIZ_LEGEND_TITLE_FONT_WEIGHT = '--dx-viz-legend-title-font-weight';
const VIZ_TITLE_FONT_WEIGHT = '--dx-viz-title-font-weight';

const VIZ_PRIMARY = '--dx-viz-primary';

const VIZ_DANGER = '--dx-viz-danger';

const VIZ_BLUE = '--dx-viz-blue';
const VIZ_GRAY = '--dx-viz-gray';
const VIZ_ORANGE = '--dx-viz-orange';
const VIZ_PURPLE = '--dx-viz-purple';
const VIZ_RED = '--dx-viz-red';
const VIZ_SUCCESS = '--dx-viz-success';
const VIZ_WARNING = '--dx-viz-warning';
const VIZ_YELLOW = '--dx-viz-yellow';

const VIZ_TILE_BORDER = '--dx-viz-tile-border';

const LIGHT = {
  [VIZ_BG]: '#ffffff',
  [VIZ_BG_ACTIVE]: '#e1e1e1',
  [VIZ_BG_HIGHER]: '#ebebeb',
  [VIZ_BG_HOVERED]: '#f5f5f5',
  [VIZ_BORDER]: '#cbcbcb',
  [VIZ_BORDER_ACTIVE]: '#b6b6b6',
  [VIZ_BORDER_HOVERED]: '#c0c0c0',
  [VIZ_CONTENT]: '#161616',
  [VIZ_CONTENT_ON_COLOR]: '#ffffff',
  [VIZ_CONTENT_ORANGE]: '#ad4100',
  [VIZ_CONTENT_SUBTLE]: '#444444',
  [VIZ_CONTENT_SUBTLER]: '#656565',
  [VIZ_CROSSHAIR]: '#b33133',
  [VIZ_GRAY_SUBTLE]: '#cfcfcf',
  [VIZ_GRID]: '#e1e1e1',
  [VIZ_PURPLE_SUBTLE]: '#d5c7f0',
  [VIZ_TOOLTIP_BG]: '#242424',
  [VIZ_TOOLTIP_CONTENT]: '#ffffff',
  [VIZ_FONT_FAMILY]: FONT_FAMILY,
  [VIZ_EXPORT_FONT_WEIGHT]: '400',
  [VIZ_FONT_WEIGHT]: '400',
  [VIZ_LABEL_FONT_WEIGHT]: '600',
  [VIZ_LEGEND_TITLE_FONT_WEIGHT]: '200',
  [VIZ_TITLE_FONT_WEIGHT]: '600',

  [VIZ_PRIMARY]: '#0f6cbd',

  [VIZ_DANGER]: '#c50f1f',

  [VIZ_BLUE]: '#0c69b7',
  [VIZ_GRAY]: '#676767',
  [VIZ_ORANGE]: '#f7630c',
  [VIZ_PURPLE]: '#865cbf',
  [VIZ_RED]: '#c83d3d',
  [VIZ_SUCCESS]: '#107c10',
  [VIZ_WARNING]: '#f7630c',
  [VIZ_YELLOW]: '#eaa300',

  [VIZ_TILE_BORDER]: '#ffffff',
};

type PublishedName = keyof typeof LIGHT;

const DARK: Record<PublishedName, string> = {
  ...LIGHT,
  [VIZ_BG]: '#242424',
  [VIZ_BG_ACTIVE]: '#1d1d1d',
  [VIZ_BG_HIGHER]: '#333333',
  [VIZ_BG_HOVERED]: '#3b3b3b',
  [VIZ_BORDER]: '#767676',
  [VIZ_BORDER_ACTIVE]: '#656565',
  [VIZ_BORDER_HOVERED]: '#ababab',
  [VIZ_CONTENT]: '#ffffff',
  [VIZ_CONTENT_ON_COLOR]: '#ffffff',
  [VIZ_CONTENT_ORANGE]: '#f57d48',
  [VIZ_CONTENT_SUBTLE]: '#cbcbcb',
  [VIZ_CONTENT_SUBTLER]: '#a1a1a1',
  [VIZ_CROSSHAIR]: '#e87e78',
  [VIZ_GRAY_SUBTLE]: '#4a4a4a',
  [VIZ_GRID]: '#4c4c4c',
  [VIZ_PURPLE_SUBTLE]: '#563780',
  [VIZ_TOOLTIP_BG]: '#ffffff',
  [VIZ_TOOLTIP_CONTENT]: '#161616',

  [VIZ_PRIMARY]: '#015fab',

  [VIZ_DANGER]: '#b20017',

  [VIZ_ORANGE]: '#d25101',
  [VIZ_PURPLE]: '#7650ab',
  [VIZ_SUCCESS]: '#066f07',
  [VIZ_WARNING]: '#d25100',
  [VIZ_YELLOW]: '#cd8e00',
};

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- theme option tree
function buildTheme(name: string, fallback: Record<PublishedName, string>): any {
  const paint = (published: PublishedName): string => `var(${published}, ${fallback[published]})`;

  return {
    name,
    defaultPalette: 'Fluent Next',
    font: {
      family: paint(VIZ_FONT_FAMILY),
      weight: paint(VIZ_FONT_WEIGHT),
      color: paint(VIZ_CONTENT_SUBTLER),
    },
    title: {
      font: {
        family: paint(VIZ_FONT_FAMILY),
        weight: paint(VIZ_TITLE_FONT_WEIGHT),
      },
    },
    backgroundColor: paint(VIZ_BG),
    primaryTitleColor: paint(VIZ_CONTENT),
    secondaryTitleColor: paint(VIZ_CONTENT_SUBTLER),
    axisColor: paint(VIZ_CONTENT_SUBTLER),
    gridColor: paint(VIZ_GRID),
    tooltip: {
      color: paint(VIZ_TOOLTIP_BG),
      border: {
        color: paint(VIZ_BORDER),
      },
      font: {
        color: paint(VIZ_TOOLTIP_CONTENT),
      },
    },
    export: {
      backgroundColor: paint(VIZ_BG),
      font: {
        color: paint(VIZ_CONTENT),
        weight: paint(VIZ_EXPORT_FONT_WEIGHT),
      },
      button: {
        default: {
          backgroundColor: paint(VIZ_BG),
          borderColor: paint(VIZ_BORDER),
          color: paint(VIZ_CONTENT),
        },
        hover: {
          backgroundColor: paint(VIZ_BG_HOVERED),
          borderColor: paint(VIZ_BORDER_HOVERED),
          color: paint(VIZ_CONTENT),
        },
        focus: {
          backgroundColor: paint(VIZ_BG_ACTIVE),
          borderColor: paint(VIZ_BORDER_ACTIVE),
          color: paint(VIZ_CONTENT),
        },
        active: {
          backgroundColor: paint(VIZ_BG_ACTIVE),
          borderColor: paint(VIZ_BORDER_ACTIVE),
          color: paint(VIZ_CONTENT),
        },
      },
    },
    legend: {
      title: {
        font: {
          weight: paint(VIZ_LEGEND_TITLE_FONT_WEIGHT),
        },
      },
    },
    'chart:common': {
      commonSeriesSettings: {
        label: {
          border: {
            color: paint(VIZ_BORDER),
          },
        },
        valueErrorBar: {
          color: paint(VIZ_CONTENT),
        },
      },
    },
    'chart:common:axis': {
      constantLineStyle: {
        color: paint(VIZ_CONTENT),
      },
      breakStyle: {
        color: paint(VIZ_BORDER),
      },
    },
    'chart:common:annotation': {
      color: paint(VIZ_TOOLTIP_BG),
      border: {
        color: paint(VIZ_TOOLTIP_BG),
      },
      font: {
        color: paint(VIZ_TOOLTIP_CONTENT),
      },
    },
    chart: {
      commonPaneSettings: {
        border: {
          color: paint(VIZ_BORDER),
        },
      },
      commonSeriesSettings: {
        candlestick: {
          reduction: {
            color: paint(VIZ_RED),
          },
        },
        stock: {
          reduction: {
            color: paint(VIZ_RED),
          },
        },
      },
      crosshair: {
        color: paint(VIZ_CROSSHAIR),
        label: {
          font: {
            color: paint(VIZ_BG),
          },
        },
      },
      scrollBar: {
        color: paint(VIZ_BORDER),
      },
      zoomAndPan: {
        dragBoxStyle: {
          color: paint(VIZ_CONTENT),
        },
      },
    },
    gauge: {
      rangeContainer: {
        backgroundColor: paint(VIZ_BORDER),
      },
      valueIndicators: {
        _default: {
          color: paint(VIZ_CONTENT_SUBTLE),
        },
        rangebar: {
          color: paint(VIZ_BLUE),
        },
        // eslint-disable-next-line spellcheck/spell-checker -- a gauge indicator type
        trianglemarker: {
          color: paint(VIZ_BLUE),
        },
        // eslint-disable-next-line spellcheck/spell-checker -- a gauge indicator type
        twocolorneedle: {
          secondColor: paint(VIZ_RED),
        },
        // eslint-disable-next-line spellcheck/spell-checker -- a gauge indicator type
        textcloud: {
          color: paint(VIZ_BLUE),
        },
      },
    },
    barGauge: {
      backgroundColor: paint(VIZ_BG_HIGHER),
    },
    bullet: {
      color: paint(VIZ_BLUE),
      targetColor: paint(VIZ_CONTENT),
    },
    sankey: {
      label: {
        font: {
          color: paint(VIZ_CONTENT),
          weight: paint(VIZ_LABEL_FONT_WEIGHT),
        },
      },
      link: {
        color: paint(VIZ_GRAY),
      },
    },
    treeMap: {
      group: {
        color: paint(VIZ_BG_HOVERED),
        label: {
          font: {
            color: paint(VIZ_CONTENT_SUBTLE),
            weight: paint(VIZ_LABEL_FONT_WEIGHT),
          },
        },
      },
      tile: {
        border: {
          color: paint(VIZ_TILE_BORDER),
        },
        color: paint(VIZ_BLUE),
        label: {
          font: {
            weight: paint(VIZ_LABEL_FONT_WEIGHT),
          },
        },
      },
    },
    rangeSelector: {
      background: {
        color: paint(VIZ_PURPLE_SUBTLE),
      },
      selectedRangeColor: paint(VIZ_PRIMARY),
      sliderMarker: {
        color: paint(VIZ_PRIMARY),
        font: {
          color: paint(VIZ_CONTENT_ON_COLOR),
        },
        invalidRangeColor: paint(VIZ_DANGER),
      },
      sliderHandle: {
        color: paint(VIZ_PRIMARY),
      },
      shutter: {
        color: paint(VIZ_BG),
        opacity: 0.75,
      },
      scale: {
        tick: {
          color: paint(VIZ_CONTENT),
        },
        minorTick: {
          color: paint(VIZ_CONTENT),
        },
        breakStyle: {
          color: paint(VIZ_BORDER),
        },
      },
    },
    map: {
      layer: {
        label: {
          stroke: paint(VIZ_BG),
          font: {
            color: paint(VIZ_CONTENT),
          },
        },
      },
      'layer:area': {
        color: paint(VIZ_GRAY_SUBTLE),
        borderColor: paint(VIZ_BG),
        hoveredBorderColor: paint(VIZ_CONTENT),
        selectedBorderColor: paint(VIZ_CONTENT),
      },
      'layer:line': {
        color: paint(VIZ_ORANGE),
        hoveredColor: paint(VIZ_CONTENT_ORANGE),
        selectedColor: paint(VIZ_CONTENT),
      },
      'layer:marker:dot': {
        color: paint(VIZ_BLUE),
        borderColor: paint(VIZ_BG),
        backColor: paint(VIZ_BG),
      },
      'layer:marker:bubble': {
        color: paint(VIZ_BLUE),
        hoveredBorderColor: paint(VIZ_CONTENT),
        selectedBorderColor: paint(VIZ_CONTENT),
      },
      'layer:marker:pie': {
        hoveredBorderColor: paint(VIZ_CONTENT),
        selectedBorderColor: paint(VIZ_CONTENT),
      },
      legend: {
        markerColor: paint(VIZ_BLUE),
      },
      background: {
        borderColor: paint(VIZ_BORDER),
      },
      controlBar: {
        color: paint(VIZ_BG),
        borderColor: paint(VIZ_CONTENT_SUBTLE),
      },
    },
    sparkline: {
      barNegativeColor: paint(VIZ_GRAY_SUBTLE),
      barPositiveColor: paint(VIZ_GRAY),
      firstLastColor: paint(VIZ_BLUE),
      lineColor: paint(VIZ_BLUE),
      lossColor: paint(VIZ_GRAY_SUBTLE),
      maxColor: paint(VIZ_RED),
      minColor: paint(VIZ_YELLOW),
      pointColor: paint(VIZ_BG),
      winColor: paint(VIZ_GRAY),
    },
    funnel: {
      item: {
        border: {
          color: paint(VIZ_BG),
        },
      },
    },
  };
}

const themes = [
  {
    baseThemeName: 'fluent.blue.light',
    theme: buildTheme('fluent-next.blue.light', LIGHT),
  },
  {
    baseThemeName: 'fluent-next.blue.light',
    theme: {
      name: 'fluent-next.blue.light.compact',
    },
  },
  {
    baseThemeName: 'fluent.blue.dark',
    theme: buildTheme('fluent-next.blue.dark', DARK),
  },
  {
    baseThemeName: 'fluent-next.blue.dark',
    theme: {
      name: 'fluent-next.blue.dark.compact',
    },
  },
];

export default themes;
