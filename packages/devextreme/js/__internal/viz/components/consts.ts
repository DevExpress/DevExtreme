export default {
  events: {
    // eslint-disable-next-line spellcheck/spell-checker -- a DOM event name
    mouseover: 'mouseover',
    // eslint-disable-next-line spellcheck/spell-checker -- a DOM event name
    mouseout: 'mouseout',
    // eslint-disable-next-line spellcheck/spell-checker -- a DOM event name
    mousemove: 'mousemove',
    // eslint-disable-next-line spellcheck/spell-checker -- a DOM event name
    touchstart: 'touchstart',
    // eslint-disable-next-line spellcheck/spell-checker -- a DOM event name
    touchmove: 'touchmove',
    // eslint-disable-next-line spellcheck/spell-checker -- a DOM event name
    touchend: 'touchend',
    // eslint-disable-next-line spellcheck/spell-checker -- a DOM event name
    mousedown: 'mousedown',
    // eslint-disable-next-line spellcheck/spell-checker -- a DOM event name
    mouseup: 'mouseup',

    click: 'click',
    selectSeries: 'selectseries',
    deselectSeries: 'deselectseries',
    selectPoint: 'selectpoint',
    deselectPoint: 'deselectpoint',
    showPointTooltip: 'showpointtooltip',
    hidePointTooltip: 'hidepointtooltip',
  },
  states: {
    hover: 'hover',
    normal: 'normal',
    selection: 'selection',
    normalMark: 0,
    hoverMark: 1,
    selectedMark: 2,
    applyHover: 'applyHover',
    applySelected: 'applySelected',
    resetItem: 'resetItem',
  },
  radialLabelIndent: 30,
  pieLabelSpacing: 10,
  pieSeriesSpacing: 4,
} as const;
