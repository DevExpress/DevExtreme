import $ from 'jquery';
import executeAsyncMock from '../../helpers/executeAsyncMock.js';
import keyboardMock from '../../helpers/keyboardMock.js';
import { getActiveElement, getRootNode } from '../../helpers/shadowDom.js';
import localization from 'localization';
import * as clientExporter from 'exporter';
import { Deferred } from 'core/utils/deferred';
import { stubSeam } from '../../helpers/moduleSeam.js';
import dxChart from 'viz/chart';
import dxPieChart from 'viz/pie_chart';
import dxPolarChart from 'viz/polar_chart';

const LIVE_REGION_SELECTOR = '.dxc-live-region';
const FOCUS_RING_SELECTOR = '.dxc-focus-ring';
const TOOLTIP_SELECTOR = '.dxc-tooltip';
const LEGEND_SELECTOR = '.dxc-legend';
const LEGEND_ITEM_SELECTOR = '.dxc-legend [role="button"]';
const EXPORT_BUTTON_SELECTOR = '.dx-export-menu-button';
const EXPORT_MENU_ITEM_SELECTOR = '.dx-export-menu-list-item';
const EXPORT_FOCUS_RING_SELECTOR = '.dx-export-menu-focus-ring';
const PRINT_IMAGE_SRC = '/packages/devextreme/testing/content/exporterTestsContent/test-image.png';
const FOCUS_RING_LINE_DISTANCE = 3;
const EDGE_SEARCH_STEP = 0.25;
const EDGE_SEARCH_LIMIT = 200;
const EDGE_TOLERANCE = 0.5;
const RIGHT = { x: 1, y: 0 };
const DOWN = { x: 0, y: 1 };
const LEFT = { x: -1, y: 0 };
const DOWN_RIGHT = { x: Math.SQRT1_2, y: Math.SQRT1_2 };
const ROOM_AROUND_PIE = { top: 20, bottom: 20, left: 20, right: 20 };

const CHART_INSTRUCTIONS = 'Use arrow keys to move between points and series, Home and End to jump to the first and last point, Enter to click a point, Escape to clear.';

const MONTHLY_DATA = [
    { month: 'Jan', sales: 1, costs: 4 },
    { month: 'Feb', sales: 2, costs: 5 },
    { month: 'Mar', sales: 3, costs: 6 },
];

const HALF_YEAR_DATA = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].map((month, index) => ({ month, sales: index + 1 }));
const RAISED_HALF_YEAR_DATA = HALF_YEAR_DATA.map(({ month, sales }) => ({ month, sales: sales * 10 }));
const SCROLL_BAR_SELECTOR = '.dxc-scroll-bar rect';
const SCROLL_BAR_ATTRIBUTES = ['tabindex', 'role', 'aria-orientation', 'aria-label', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext'];

const SALES_SERIES = { valueField: 'sales', name: 'Sales' };
const COSTS_SERIES = { valueField: 'costs', name: 'Costs' };

QUnit.testStart(function() {
    $('#qunit-fixture').html('<div id="chartContainer"></div>');
    $('#chartContainer').css({
        width: '600px',
        height: '400px'
    });
});

const moduleSetup = {
    beforeEach: function() {
        this.$container = $('#chartContainer');
        executeAsyncMock.setup();
    },
    afterEach: function() {
        executeAsyncMock.teardown();
    },
    createChart: function(options) {
        return new dxChart(this.$container, $.extend({
            dataSource: MONTHLY_DATA,
            commonSeriesSettings: { argumentField: 'month' },
            series: [SALES_SERIES],
            animation: { enabled: false }
        }, options));
    },
    createPieChart: function(options) {
        return new dxPieChart(this.$container, $.extend({
            dataSource: MONTHLY_DATA,
            series: { argumentField: 'month', valueField: 'sales' },
            animation: { enabled: false }
        }, options));
    },
    createPolarChart: function(options) {
        return new dxPolarChart(this.$container, $.extend({
            animation: { enabled: false }
        }, options));
    },
    createScrollableChart: function(options) {
        return this.createChart($.extend({
            dataSource: HALF_YEAR_DATA,
            scrollBar: { visible: true },
            zoomAndPan: { argumentAxis: 'pan' },
            argumentAxis: { visualRange: ['Jan', 'Feb'] }
        }, options));
    },
    getScrollBar: function() {
        return this.$container.find(SCROLL_BAR_SELECTOR).get(0);
    },
    getArgumentRange: function(chart) {
        const { startValue, endValue } = chart.getArgumentAxis().visualRange();
        return { startValue, endValue };
    },
    getAttributes: function(element, names) {
        return names.reduce((attributes, name) => $.extend(attributes, { [name]: element.getAttribute(name) }), {});
    },
    findKeyboardEvent: function(event) {
        let current = event;
        while(current && !(current instanceof KeyboardEvent)) {
            current = current.originalEvent;
        }
        return current;
    },
    getChartElement: function() {
        return this.$container.get(0);
    },
    focusChart: function() {
        this.getChartElement().focus();
    },
    pressKey: function(key, options) {
        keyboardMock(getActiveElement()).keyDown(key, options);
    },
    pressKeys: function(keys) {
        return keys.map((key) => {
            this.pressKey(key);
            return this.getAnnouncement();
        });
    },
    dispatchKeyDown: function(key, modifiers) {
        const event = new KeyboardEvent('keydown', $.extend({ key, bubbles: true, cancelable: true }, modifiers));
        getActiveElement().dispatchEvent(event);
        return event;
    },
    getRaisingKeyNames: function(spy, keyEvents) {
        return spy.getCalls().map((call) => Object.keys(keyEvents).find((name) => keyEvents[name] === call.args[0].event.originalEvent));
    },
    getAnnouncement: function() {
        return this.$container.find(LIVE_REGION_SELECTOR).text();
    },
    getLegendItems: function() {
        return this.$container.find(LEGEND_ITEM_SELECTOR).toArray();
    },
    getCenter: function(element) {
        const rect = element.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    },
    centerInViewport: function(point) {
        const offset = { x: window.innerWidth / 2 - point.x, y: window.innerHeight / 2 - point.y };
        const shift = this.viewportShift ?? { x: 0, y: 0 };
        this.viewportShift = { x: shift.x + offset.x, y: shift.y + offset.y };
        this.$container.css('transform', `translate(${this.viewportShift.x}px, ${this.viewportShift.y}px)`);
        return { x: point.x + offset.x, y: point.y + offset.y };
    },
    findVisibleEdge: function(element, from, direction) {
        const start = this.centerInViewport(from);
        let edge = null;
        for(let distance = 0; distance < EDGE_SEARCH_LIMIT; distance += EDGE_SEARCH_STEP) {
            const point = { x: start.x + direction.x * distance, y: start.y + direction.y * distance };
            if(!getRootNode().elementsFromPoint(point.x, point.y).includes(element)) {
                break;
            }
            edge = point;
        }
        return edge;
    },
    shiftPoint: function(point, direction, distance) {
        return { x: point.x + direction.x * distance, y: point.y + direction.y * distance };
    },
    isInStroke: function(shape, point) {
        const localPoint = new DOMPoint(point.x, point.y).matrixTransform(shape.getScreenCTM().inverse());
        return shape.isPointInStroke(localPoint);
    },
    getStrokedShapes: function(ringSelector) {
        return this.$container.find(ringSelector).find('rect, circle, path').toArray()
            .filter((shape) => shape.getAttribute('stroke') && shape.getAttribute('stroke') !== 'none');
    },
    checkRingAroundEdge: function(assert, ringSelector, edge, direction, lineColor) {
        const shapes = this.getStrokedShapes(ringSelector);
        const line = shapes.find((shape) => getComputedStyle(shape).stroke === lineColor);
        assert.ok(edge, 'the element edge is found');
        assert.ok(line, 'the ring has a line in the expected color');
        const pointInsideEdge = this.shiftPoint(edge, direction, -EDGE_SEARCH_STEP);
        assert.deepEqual(
            shapes.filter((shape) => this.isInStroke(shape, pointInsideEdge)),
            [],
            'the ring leaves the element edge uncovered'
        );
        assert.ok(
            this.isInStroke(line, this.shiftPoint(edge, direction, FOCUS_RING_LINE_DISTANCE)),
            'the ring line runs 3px away from the element edge'
        );
    }
};

QUnit.module('Chart element', moduleSetup);

QUnit.test('chart element is a focusable application with instructions', function(assert) {
    this.createChart();
    const element = this.getChartElement();

    assert.strictEqual(element.getAttribute('tabindex'), '0', 'tabindex');
    assert.strictEqual(element.getAttribute('role'), 'application', 'role');
    assert.strictEqual(element.getAttribute('aria-roledescription'), 'chart', 'role description');
    assert.strictEqual(element.getAttribute('aria-description'), CHART_INSTRUCTIONS, 'instructions');
});

QUnit.test('turning keyboardNavigation.enabled off at runtime removes the keyboard attributes, turning it on restores them', function(assert) {
    const chart = this.createChart();
    const element = this.getChartElement();
    assert.strictEqual(element.getAttribute('tabindex'), '0', 'focusable while enabled');

    chart.option('keyboardNavigation.enabled', false);

    assert.strictEqual(element.getAttribute('tabindex'), null, 'tabindex removed');
    assert.strictEqual(element.getAttribute('role'), null, 'role removed');
    assert.strictEqual(element.getAttribute('aria-label'), null, 'label removed');
    assert.strictEqual(this.$container.find(LIVE_REGION_SELECTOR).length, 0, 'live region removed');

    chart.option('keyboardNavigation.enabled', true);

    assert.strictEqual(element.getAttribute('tabindex'), '0', 'focusable again');
    assert.strictEqual(this.$container.find(LIVE_REGION_SELECTOR).length, 1, 'live region restored');
});

QUnit.test('chart created with keyboardNavigation.enabled false ignores arrow keys until the option is turned on', function(assert) {
    const chart = this.createChart({ keyboardNavigation: { enabled: false } });
    const element = this.getChartElement();
    element.setAttribute('tabindex', '-1');
    element.focus();
    assert.strictEqual(getActiveElement(), element, 'key events reach the chart element');

    this.pressKey('right');

    assert.strictEqual(element.getAttribute('role'), null, 'no role while disabled');
    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 0, 'no focus ring while disabled');

    chart.option('keyboardNavigation.enabled', true);
    this.pressKey('right');

    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 1, 'focus ring once enabled');
    assert.strictEqual(this.getAnnouncement(), 'Sales, Jan, 1, 1 of 3', 'announcement once enabled');
});

QUnit.test('disabled chart is removed from the tab order and comes back when enabled', function(assert) {
    const chart = this.createChart();
    const element = this.getChartElement();
    assert.strictEqual(element.getAttribute('tabindex'), '0', 'focusable before disabling');

    chart.option('disabled', true);
    assert.strictEqual(element.getAttribute('tabindex'), null, 'not focusable while disabled');

    chart.option('disabled', false);
    assert.strictEqual(element.getAttribute('tabindex'), '0', 'focusable after enabling');
});

QUnit.test('label is the title and the chart type until the chart is focused, then the generated summary', function(assert) {
    this.createChart({
        title: 'Sales report',
        valueAxis: { visualRange: [0, 10] }
    });
    const element = this.getChartElement();
    assert.strictEqual(element.getAttribute('aria-label'), 'Sales report. Type: line', 'label before focus');

    this.focusChart();

    assert.strictEqual(
        element.getAttribute('aria-label'),
        'Sales report. Type: line. Series (1): Sales. Argument axis, from Jan to Mar. Categories: 3. Value axis, from 0 to 10. Sales: starts at 1, lowest 1 at Jan, highest 3 at Mar, ends at 3, change +2 (+200%)',
        'label after focus'
    );
});

QUnit.test('summary names every value axis with its title and range', function(assert) {
    this.createChart({
        series: [SALES_SERIES, $.extend({ axis: 'costs' }, COSTS_SERIES)],
        valueAxis: [
            { title: 'Units', visualRange: [0, 10] },
            { name: 'costs', position: 'right', title: 'Dollars', visualRange: [0, 100] }
        ]
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: line. Series (2): Sales, Costs. Argument axis, from Jan to Mar. Categories: 3. Value axis Units, from 0 to 10. Value axis Dollars, from 0 to 100. Sales: starts at 1, lowest 1 at Jan, highest 3 at Mar, ends at 3, change +2 (+200%). Costs: starts at 4, lowest 4 at Jan, highest 6 at Mar, ends at 6, change +2 (+50%)'
    );
});

QUnit.test('summary keeps the point values that bound a value range fitted to the visible points', function(assert) {
    this.createChart({
        dataSource: [1.1, 7.37, 3.9, 12.2, 5.05, 9.4].map((sales, index) => ({ month: HALF_YEAR_DATA[index].month, sales })),
        argumentAxis: { visualRange: ['Feb', 'Apr'] }
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: line. Series (1): Sales. Argument axis, from Feb to Apr. Categories: 6. Value axis, from 3.9 to 12.2. Sales: starts at 1.1, lowest 1.1 at Jan, highest 12.2 at Apr, ends at 9.4, change +8.3 (+755%)'
    );
});

QUnit.test('summary of a numeric chart with a single point reads its argument and value as the axis ranges', function(assert) {
    this.createChart({ dataSource: [{ month: 5, sales: 3 }] });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: line. Series (1): Sales. Argument axis, from 5 to 5. Value axis, from 3 to 3. Sales: starts at 3, lowest 3 at 5, highest 3 at 5, ends at 3'
    );
});

QUnit.test('summary reads the range bounds set in code when they are as precise as one digit finer than the label step', function(assert) {
    this.createChart({
        dataSource: Array.from({ length: 30 }, (_, index) => ({ month: index / 100, sales: index })),
        argumentAxis: { visualRange: [0.031, 0.177] }
    });

    this.focusChart();

    const summary = this.getChartElement().getAttribute('aria-label');
    assert.ok(summary.includes('. Argument axis, from 0.031 to 0.177.'), summary);
});

QUnit.test('summary of a logarithmic value axis reads the range bounds unrounded', function(assert) {
    this.createChart({
        dataSource: [0.001, 0.1, 10, 1000].map((sales, index) => ({ month: HALF_YEAR_DATA[index].month, sales })),
        valueAxis: { type: 'logarithmic', visualRange: [0.002, 500] }
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: line. Series (1): Sales. Argument axis, from Jan to Apr. Categories: 4. Value axis, from 0.002 to 500. Sales: starts at 0.001, lowest 0.001 at Jan, highest 1000 at Apr, ends at 1000, change +999.999 (+99,999,900%)'
    );
});

QUnit.test('summary of a chart with two panes names the value axis of each pane', function(assert) {
    this.createChart({
        panes: [{ name: 'top' }, { name: 'bottom' }],
        series: [$.extend({ pane: 'top' }, SALES_SERIES), $.extend({ pane: 'bottom' }, COSTS_SERIES)],
        valueAxis: [
            { pane: 'top', title: 'Units', visualRange: [0, 10], label: { format: { type: 'fixedPoint', precision: 0 } } },
            { pane: 'bottom', title: 'Dollars', visualRange: [0, 100], label: { format: { type: 'fixedPoint', precision: 0 } } }
        ]
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: line. Series (2): Sales, Costs. Argument axis, from Jan to Mar. Categories: 3. Value axis Units, from 0 to 10. Value axis Dollars, from 0 to 100. Sales: starts at 1, lowest 1 at Jan, highest 3 at Mar, ends at 3, change +2 (+200%). Costs: starts at 4, lowest 4 at Jan, highest 6 at Mar, ends at 6, change +2 (+50%)'
    );
});

QUnit.test('summary of a line series gives its first and last value, its lowest and highest value with the argument and the arguments without a value', function(assert) {
    this.createChart({
        dataSource: [
            { month: 'Jan', sales: 990 },
            { month: 'Feb', sales: 652 },
            { month: 'Mar', sales: null },
            { month: 'Apr', sales: 10089 },
            { month: 'May', sales: 1299 }
        ],
        valueAxis: { visualRange: [0, 12000] }
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: line. Series (1): Sales. Argument axis, from Jan to May. Categories: 5. Value axis, from 0 to 12K. Sales: starts at 990, lowest 652 at Feb, highest 10089 at Apr, ends at 1299, change +309 (+31%), no value at Mar'
    );
});

QUnit.test('summary lists up to three arguments without a value and counts them when there are more', function(assert) {
    const createSeriesWithGaps = (sales) => this.createChart({
        dataSource: sales.map((value, index) => ({ month: index, sales: value })),
        valueAxis: { visualRange: [0, 10] }
    });

    createSeriesWithGaps([1, null, null, 4, null, 7]);
    this.focusChart();
    const threeGaps = this.getChartElement().getAttribute('aria-label');

    createSeriesWithGaps([1, null, null, 4, null, null, 7]);
    this.focusChart();
    const fourGaps = this.getChartElement().getAttribute('aria-label');

    assert.strictEqual(
        threeGaps,
        'Chart. Type: line. Series (1): Sales. Argument axis, from 0 to 5. Value axis, from 0 to 10. Sales: starts at 1, lowest 1 at 0, highest 7 at 5, ends at 7, change +6 (+600%), no value at 1, 2, 4',
        'three gaps are listed'
    );
    assert.strictEqual(
        fourGaps,
        'Chart. Type: line. Series (1): Sales. Argument axis, from 0 to 6. Value axis, from 0 to 10. Sales: starts at 1, lowest 1 at 0, highest 7 at 6, ends at 7, change +6 (+600%), 4 points without a value',
        'four gaps are counted'
    );
});

QUnit.test('summary starts and ends a series on its smallest and largest argument when the data is left unsorted', function(assert) {
    this.createChart({
        dataSource: [{ month: 3, sales: 30 }, { month: 1, sales: 10 }, { month: 2, sales: 20 }],
        dataPrepareSettings: { sortingMethod: false },
        argumentAxis: { visualRange: [0, 4] },
        valueAxis: { visualRange: [0, 40] }
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: line. Series (1): Sales. Argument axis, from 0 to 4. Value axis, from 0 to 40. Sales: starts at 10, lowest 10 at 1, highest 30 at 3, ends at 30, change +20 (+200%)'
    );
});

QUnit.test('summary follows the order of categories on the axis when a series lists its arguments in another order', function(assert) {
    this.createChart({
        dataSource: [{ year: 2025, sales: 25, quarter: 2024, costs: 24 }, { year: 2024, sales: 24, quarter: 2025, costs: 25 }],
        dataPrepareSettings: { sortingMethod: false },
        argumentAxis: { type: 'discrete' },
        series: [
            { argumentField: 'year', valueField: 'sales', name: 'Sales' },
            { argumentField: 'quarter', valueField: 'costs', name: 'Costs' }
        ],
        valueAxis: { visualRange: [0, 30] }
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: line. Series (2): Sales, Costs. Argument axis, from 2025 to 2024. Categories: 2. Value axis, from 0 to 30. Sales: starts at 25, lowest 24 at 2024, highest 25 at 2025, ends at 24, change -1 (-4%). Costs: starts at 25, lowest 24 at 2024, highest 25 at 2025, ends at 24, change -1 (-4%)'
    );
});

QUnit.test('summary gives the change of a series from its first to its last value, with no percent when the first value is zero', function(assert) {
    this.createChart({
        dataSource: [{ month: 'Jan', sales: 0, costs: 8 }, { month: 'Feb', sales: 5, costs: 4 }, { month: 'Mar', sales: 3, costs: 2 }],
        series: [SALES_SERIES, COSTS_SERIES]
    });

    this.focusChart();

    const summary = this.getChartElement().getAttribute('aria-label');
    assert.ok(summary.includes('. Sales: starts at 0, lowest 0 at Jan, highest 5 at Feb, ends at 3, change +3. '), summary);
    assert.ok(summary.endsWith('. Costs: starts at 8, lowest 2 at Mar, highest 8 at Jan, ends at 2, change -6 (-75%)'), summary);
});

QUnit.test('summary of a bar chart counts the categories and gives the lowest and highest bar of each series, without the first and last', function(assert) {
    this.createChart({
        dataSource: [
            { month: 'North', sales: 10, costs: 0 },
            { month: 'South', sales: 30, costs: 20 },
            { month: 'East', sales: null, costs: 5 }
        ],
        commonSeriesSettings: { argumentField: 'month', type: 'bar' },
        series: [SALES_SERIES, COSTS_SERIES],
        valueAxis: { visualRange: [0, 40] }
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: bar. Series (2): Sales, Costs. Argument axis, from North to East. Categories: 3. Value axis, from 0 to 40. Sales: lowest 10 at North, highest 30 at South, no value at East. Costs: lowest 0 at North, highest 20 at South'
    );
});

QUnit.test('summary of a stacked bar chart gives the share of each series, the sum of the stacks, the lowest and highest stack total and the largest segment', function(assert) {
    this.createChart({
        dataSource: [{ month: 'North', sales: 10, costs: 5 }, { month: 'South', sales: 30, costs: 20 }],
        commonSeriesSettings: { argumentField: 'month', type: 'stackedbar' },
        series: [SALES_SERIES, COSTS_SERIES],
        valueAxis: { visualRange: [0, 60] }
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: bar. Series (2): Sales, Costs. Argument axis, from North to South. Categories: 2. Value axis, from 0 to 60. Sales: lowest 10 at North, highest 30 at South, 62% of the total. Costs: lowest 5 at North, highest 20 at South, 38% of the total. Stack totals: total 65, lowest 15 at North, highest 50 at South. Largest segment: Sales at South, 30'
    );
});

QUnit.test('summary of a chart with two stacks gives the totals of each stack under the names of its series', function(assert) {
    this.createChart({
        dataSource: [{ month: 'North', a1: 10, a2: 5, b1: 7, b2: 3 }, { month: 'South', a1: 30, a2: 20, b1: 1, b2: 2 }],
        commonSeriesSettings: { argumentField: 'month', type: 'stackedbar' },
        series: [
            { valueField: 'a1', name: 'A1', stack: 'first' },
            { valueField: 'a2', name: 'A2', stack: 'first' },
            { valueField: 'b1', name: 'B1', stack: 'second' },
            { valueField: 'b2', name: 'B2', stack: 'second' }
        ]
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: bar. Series (4): A1, A2, B1, B2. Argument axis, from North to South. Categories: 2. Value axis, from 0 to 50. A1: lowest 10 at North, highest 30 at South, 51% of the total. A2: lowest 5 at North, highest 20 at South, 32% of the total. B1: lowest 1 at South, highest 7 at North, 10% of the total. B2: lowest 2 at South, highest 3 at North, 6% of the total. Stack totals of A1, A2: total 65, lowest 15 at North, highest 50 at South. Stack totals of B1, B2: total 13, lowest 3 at South, highest 10 at North. Largest segment: A1 at South, 30'
    );
});

QUnit.test('share of a stacked series with negative values is taken from the absolute values, the stack totals keep their sign', function(assert) {
    this.createChart({
        dataSource: [{ month: 'Jan', sales: 30, costs: -10 }, { month: 'Feb', sales: 10, costs: -30 }],
        commonSeriesSettings: { argumentField: 'month', type: 'stackedbar' },
        series: [SALES_SERIES, COSTS_SERIES],
        valueAxis: { visualRange: [-40, 40] }
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: bar. Series (2): Sales, Costs. Argument axis, from Jan to Feb. Categories: 2. Value axis, from -40 to 40. Sales: lowest 10 at Feb, highest 30 at Jan, 50% of the total. Costs: lowest -30 at Feb, highest -10 at Jan, 50% of the total. Stack totals: total 0, lowest -20 at Feb, highest 20 at Jan. Largest segment: Sales at Jan, 30'
    );
});

QUnit.test('summary of a full-stacked chart gives the share of each series and no stack totals', function(assert) {
    this.createChart({
        dataSource: [{ month: 'North', sales: 10, costs: 30 }, { month: 'South', sales: 30, costs: 10 }],
        commonSeriesSettings: { argumentField: 'month', type: 'fullstackedbar' },
        series: [SALES_SERIES, COSTS_SERIES]
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: bar. Series (2): Sales, Costs. Argument axis, from North to South. Categories: 2. Value axis, from 0% to 100%. Sales: lowest 10 at North, highest 30 at South, 50% of the total. Costs: lowest 10 at South, highest 30 at North, 50% of the total'
    );
});

QUnit.test('summary of a stacked area chart gives the share of each layer and the stack totals', function(assert) {
    this.createChart({
        dataSource: [{ month: 'Jan', sales: 3, costs: 2 }, { month: 'Feb', sales: 5, costs: 1 }],
        commonSeriesSettings: { argumentField: 'month', type: 'stackedarea' },
        series: [SALES_SERIES, COSTS_SERIES],
        valueAxis: { visualRange: [0, 10] }
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: area. Series (2): Sales, Costs. Argument axis, from Jan to Feb. Categories: 2. Value axis, from 0 to 10. Sales: starts at 3, lowest 3 at Jan, highest 5 at Feb, ends at 5, change +2 (+67%), 73% of the total. Costs: starts at 2, lowest 1 at Feb, highest 2 at Jan, ends at 1, change -1 (-50%), 27% of the total. Stack totals: total 11, lowest 5 at Jan, highest 6 at Feb. Largest segment: Sales at Feb, 5'
    );
});

QUnit.test('summary of a bubble series names the fields of X, Y and the size and the smallest and largest bubble with their position', function(assert) {
    this.createChart({
        dataSource: [{ gdp: 5, life: 10, population: 3 }, { gdp: 1, life: 2, population: 1 }, { gdp: 3, life: 7, population: 5 }],
        series: { type: 'bubble', argumentField: 'gdp', valueField: 'life', sizeField: 'population', name: 'Countries' },
        argumentAxis: { title: 'GDP', visualRange: [0, 6] },
        valueAxis: { title: 'Life expectancy', visualRange: [0, 12] }
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: bubble. Series (1): Countries. Argument axis GDP, from 0 to 6. Value axis Life expectancy, from 0 to 12. Countries: X by gdp, Y by life, size by population, smallest 1 at (1, 2), largest 5 at (3, 7)'
    );
});

QUnit.test('summary of a bubble series counts the bubbles without a size', function(assert) {
    this.createChart({
        dataSource: [{ gdp: 5, life: 10, population: 3 }, { gdp: 1, life: 2 }, { gdp: 3, life: 7, population: 5 }, { gdp: 4, life: 9, population: null }],
        series: { type: 'bubble', argumentField: 'gdp', valueField: 'life', sizeField: 'population', name: 'Countries' }
    });

    this.focusChart();

    const summary = this.getChartElement().getAttribute('aria-label');
    assert.ok(summary.endsWith('. Countries: X by gdp, Y by life, size by population, smallest 3 at (5, 10), largest 5 at (3, 7), bubbles without a size: 2'), summary);
});

QUnit.test('summary of a financial series keeps to the series list and the axes', function(assert) {
    this.createChart({
        dataSource: [{ day: 1, open: 1, high: 3, low: 0, close: 2 }, { day: 2, open: 2, high: 4, low: 1, close: 3 }],
        series: { type: 'stock', argumentField: 'day', openValueField: 'open', highValueField: 'high', lowValueField: 'low', closeValueField: 'close', name: 'Shares' },
        argumentAxis: { visualRange: [0, 3] },
        valueAxis: { visualRange: [0, 5] }
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: stock. Series (1): Shares. Argument axis, from 0 to 3.0. Value axis, from 0 to 5'
    );
});

QUnit.test('summary names a break of the value axis with the bounds set in its options, not the ones moved to the axis ticks', function(assert) {
    this.createChart({
        size: { width: 600, height: 320 },
        dataSource: [{ month: 1, sales: 10 }, { month: 2, sales: 20 }, { month: 3, sales: 1000 }],
        valueAxis: { breaks: [{ startValue: 30, endValue: 900 }] }
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: line. Series (1): Sales. Argument axis, from 1.0 to 3.0. Value axis, from 10 to 1,000, break from 30 to 900. Sales: starts at 10, lowest 10 at 1, highest 1000 at 3, ends at 1000, change +990 (+9,900%)'
    );
});

QUnit.test('label of a chart without a title is the default chart name and the chart type', function(assert) {
    this.createChart();

    assert.strictEqual(this.getChartElement().getAttribute('aria-label'), 'Chart. Type: line');
});

QUnit.test('accessibility.description follows the title and the type before focus and the generated summary after it', function(assert) {
    this.createChart({ title: 'Sales report', accessibility: { description: 'Monthly sales, growing' } });
    const element = this.getChartElement();
    assert.strictEqual(element.getAttribute('aria-label'), 'Sales report. Type: line. Monthly sales, growing', 'label before focus');

    this.focusChart();

    assert.ok(element.getAttribute('aria-label').endsWith(', change +2 (+200%). Monthly sales, growing'), element.getAttribute('aria-label'));
});

QUnit.test('accessibility.description changed at runtime updates the label', function(assert) {
    const chart = this.createChart({ title: 'Sales report' });
    const element = this.getChartElement();
    assert.strictEqual(element.getAttribute('aria-label'), 'Sales report. Type: line', 'label before the change');

    chart.option('accessibility.description', 'Monthly sales, growing');

    assert.strictEqual(element.getAttribute('aria-label'), 'Sales report. Type: line. Monthly sales, growing', 'label after the change');
});

QUnit.test('shown loading indicator puts its text into the live region', function(assert) {
    const chart = this.createChart({ loadingIndicator: { text: 'Fetching monthly sales' } });

    chart.showLoadingIndicator();

    assert.strictEqual(this.getAnnouncement(), 'Fetching monthly sales');
});

QUnit.module('Point navigation', moduleSetup);

QUnit.test('ArrowRight announces the first point, then the next ones; the last point stays put', function(assert) {
    this.createChart();
    this.focusChart();

    assert.deepEqual(this.pressKeys(['right', 'right', 'right', 'right']), [
        'Sales, Jan, 1, 1 of 3',
        'Sales, Feb, 2, 2 of 3',
        'Sales, Mar, 3, 3 of 3',
        'Sales, Mar, 3, 3 of 3 ',
    ]);
});

QUnit.test('Home and End move to the first and the last point', function(assert) {
    this.createChart();
    this.focusChart();

    assert.deepEqual(this.pressKeys(['right', 'end', 'home']), [
        'Sales, Jan, 1, 1 of 3',
        'Sales, Mar, 3, 3 of 3',
        'Sales, Jan, 1, 1 of 3',
    ]);
});

QUnit.test('ArrowDown and ArrowUp move between series at the same argument', function(assert) {
    this.createChart({ series: [SALES_SERIES, COSTS_SERIES] });
    this.focusChart();

    assert.deepEqual(this.pressKeys(['right', 'right', 'down', 'up']), [
        'Sales, Jan, 1, 1 of 3',
        'Sales, Feb, 2, 2 of 3',
        'Costs, Feb, 5, 2 of 3',
        'Sales, Feb, 2, 2 of 3',
    ]);
});

QUnit.test('points without a value are skipped and not counted', function(assert) {
    this.createChart({ dataSource: [{ month: 'Jan', sales: 1 }, { month: 'Feb', sales: null }, { month: 'Mar', sales: 3 }] });
    this.focusChart();

    assert.deepEqual(this.pressKeys(['right', 'right', 'left']), [
        'Sales, Jan, 1, 1 of 2',
        'Sales, Mar, 3, 2 of 2',
        'Sales, Jan, 1, 1 of 2',
    ]);
});

QUnit.test('ArrowDown and ArrowUp skip a hidden series', function(assert) {
    this.createChart({
        dataSource: MONTHLY_DATA.map((item) => $.extend({ profit: item.costs - item.sales }, item)),
        series: [SALES_SERIES, $.extend({ visible: false }, COSTS_SERIES), { valueField: 'profit', name: 'Profit' }]
    });
    this.focusChart();

    assert.deepEqual(this.pressKeys(['right', 'down', 'up']), [
        'Sales, Jan, 1, 1 of 3',
        'Profit, Jan, 3, 1 of 3',
        'Sales, Jan, 1, 1 of 3',
    ]);
});

QUnit.test('ArrowDown skips a series hidden after the chart was drawn', function(assert) {
    const chart = this.createChart({
        dataSource: MONTHLY_DATA.map((item) => $.extend({ profit: item.costs - item.sales }, item)),
        series: [SALES_SERIES, COSTS_SERIES, { valueField: 'profit', name: 'Profit' }]
    });
    chart.getAllSeries()[1].hide();
    this.focusChart();

    assert.deepEqual(this.pressKeys(['right', 'down']), [
        'Sales, Jan, 1, 1 of 3',
        'Profit, Jan, 3, 1 of 3',
    ]);
});

QUnit.test('rotated chart: ArrowDown moves along the argument axis, ArrowRight moves between series', function(assert) {
    this.createChart({ rotated: true, series: [SALES_SERIES, COSTS_SERIES] });
    this.focusChart();

    const announcements = this.pressKeys(['down', 'down', 'right']);

    assert.deepEqual(announcements.slice(0, 2).map((text) => text.split(', ')[0]), ['Sales', 'Sales'], 'ArrowDown stays in the series');
    assert.notStrictEqual(announcements[0], announcements[1], 'ArrowDown moves to another point');
    assert.strictEqual(announcements[2].split(', ')[0], 'Costs', 'ArrowRight moves to the next series');
});

QUnit.test('inverted argument axis: arrows follow the points on the screen, starting from the left one', function(assert) {
    this.createChart({ argumentAxis: { inverted: true } });
    this.focusChart();
    const getRingLeft = () => this.$container.find(FOCUS_RING_SELECTOR).get(0).getBoundingClientRect().left;

    const firstAnnouncement = this.pressKeys(['right'])[0];
    const firstLeft = getRingLeft();
    const secondAnnouncement = this.pressKeys(['right'])[0];

    assert.strictEqual(firstAnnouncement, 'Sales, Mar, 3, 1 of 3', 'the leftmost point comes first');
    assert.strictEqual(secondAnnouncement, 'Sales, Feb, 2, 2 of 3', 'ArrowRight moves to the next point on the right');
    assert.ok(getRingLeft() > firstLeft, 'the ring moved right');
});

QUnit.test('right-to-left chart: ArrowRight moves the focus to the right, as the axis is drawn', function(assert) {
    this.createChart({ rtlEnabled: true });
    this.focusChart();
    const getRingLeft = () => this.$container.find(FOCUS_RING_SELECTOR).get(0).getBoundingClientRect().left;

    this.pressKey('right');
    const firstLeft = getRingLeft();
    this.pressKey('right');
    const secondLeft = getRingLeft();
    this.pressKey('left');

    assert.ok(secondLeft > firstLeft, 'ArrowRight moved the ring right');
    assert.strictEqual(getRingLeft(), firstLeft, 'ArrowLeft moved it back');
});

QUnit.test('Space raises onPointClick like Enter, and a point selected there is announced as selected', function(assert) {
    const onPointClick = sinon.spy((e) => e.target.select());
    this.createChart({ onPointClick });
    this.focusChart();

    const announcements = this.pressKeys(['right', 'space', 'right', 'left']);

    assert.strictEqual(onPointClick.callCount, 1, 'one click');
    assert.strictEqual(onPointClick.lastCall.args[0].target.argument, 'Jan', 'clicked point');
    assert.deepEqual(announcements, [
        'Sales, Jan, 1, 1 of 3',
        'Sales, Jan, 1, selected, 1 of 3',
        'Sales, Feb, 2, 2 of 3',
        'Sales, Jan, 1, selected, 1 of 3',
    ]);
});

QUnit.test('Escape removes the focus ring, the next arrow key shows it again', function(assert) {
    this.createChart();
    this.focusChart();

    this.pressKey('right');
    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 1, 'ring after ArrowRight');

    this.pressKey('esc');
    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 0, 'no ring after Escape');

    this.pressKey('right');
    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 1, 'ring after the next arrow key');
    assert.strictEqual(this.getAnnouncement(), 'Sales, Jan, 1, 1 of 3 ', 'the same point is announced again');
});

QUnit.test('Enter raises onPointClick for the focused point', function(assert) {
    const onPointClick = sinon.spy();
    this.createChart({ onPointClick });
    this.focusChart();

    this.pressKeys(['right', 'right', 'enter']);

    assert.strictEqual(onPointClick.callCount, 1, 'one click');
    assert.strictEqual(onPointClick.lastCall.args[0].target.argument, 'Feb', 'clicked point');
});

QUnit.test('Shift+Enter raises onArgumentAxisClick, Ctrl+Enter raises onSeriesClick', function(assert) {
    const onArgumentAxisClick = sinon.spy();
    const onSeriesClick = sinon.spy();
    const onPointClick = sinon.spy();
    this.createChart({ onArgumentAxisClick, onSeriesClick, onPointClick });
    this.focusChart();

    this.pressKey('right');
    this.pressKey('enter', { shiftKey: true });
    this.pressKey('enter', { ctrlKey: true });

    assert.strictEqual(onArgumentAxisClick.callCount, 1, 'argument axis click');
    assert.strictEqual(onArgumentAxisClick.lastCall.args[0].argument, 'Jan', 'clicked argument');
    assert.strictEqual(onSeriesClick.callCount, 1, 'series click');
    assert.strictEqual(onSeriesClick.lastCall.args[0].target.name, 'Sales', 'clicked series');
    assert.strictEqual(onPointClick.callCount, 0, 'no point click');
});

QUnit.test('stacked point announces the stack total without floating point noise', function(assert) {
    this.createChart({
        dataSource: [{ month: 'Jan', sales: 0.1, costs: 0.2 }],
        commonSeriesSettings: { argumentField: 'month', type: 'stackedbar' },
        series: [SALES_SERIES, COSTS_SERIES]
    });
    this.focusChart();

    assert.deepEqual(this.pressKeys(['right', 'down']), [
        'Sales, Jan, 0.1, total 0.3, 1 of 1',
        'Costs, Jan, 0.2, total 0.3, 1 of 1',
    ]);
});

QUnit.test('full-stacked point announces its percent', function(assert) {
    this.createChart({
        commonSeriesSettings: { argumentField: 'month', type: 'fullstackedbar' },
        series: [SALES_SERIES, COSTS_SERIES]
    });
    this.focusChart();

    assert.deepEqual(this.pressKeys(['right']), ['Sales, Jan, 1, 20%, 1 of 3']);
});

QUnit.test('customizePointDescription replaces the point text, the position stays', function(assert) {
    this.createChart({
        accessibility: {
            customizePointDescription: (pointInfo) => `${pointInfo.argumentText} brought ${pointInfo.valueText}`
        }
    });
    this.focusChart();

    assert.deepEqual(this.pressKeys(['right']), ['Jan brought 1, 1 of 3']);
});

QUnit.test('customizePointDescription returning an empty string keeps the default text', function(assert) {
    const customizePointDescription = sinon.stub().returns('');
    this.createChart({ accessibility: { customizePointDescription } });
    this.focusChart();

    assert.deepEqual(this.pressKeys(['right']), ['Sales, Jan, 1, 1 of 3']);
    assert.strictEqual(customizePointDescription.lastCall.args[0].argumentText, 'Jan', 'callback gets the point texts');
});

QUnit.test('customizeSeriesDescription is announced when focus enters a series, not on the next points of the same series', function(assert) {
    this.createChart({
        series: [SALES_SERIES, COSTS_SERIES],
        accessibility: {
            customizeSeriesDescription: (seriesInfo) => `${seriesInfo.seriesName} for the first quarter`
        }
    });
    this.focusChart();

    assert.deepEqual(this.pressKeys(['right', 'right', 'down', 'up']), [
        'Sales for the first quarter. Sales, Jan, 1, 1 of 3',
        'Sales, Feb, 2, 2 of 3',
        'Costs for the first quarter. Costs, Feb, 5, 2 of 3',
        'Sales for the first quarter. Sales, Feb, 2, 2 of 3',
    ]);
});

QUnit.test('customizeSeriesDescription is announced again after Escape cleared the point', function(assert) {
    this.createChart({
        accessibility: { customizeSeriesDescription: () => 'Monthly sales' }
    });
    this.focusChart();

    assert.deepEqual(this.pressKeys(['right', 'escape', 'right']), [
        'Monthly sales. Sales, Jan, 1, 1 of 3',
        'Monthly sales. Sales, Jan, 1, 1 of 3',
        'Monthly sales. Sales, Jan, 1, 1 of 3 ',
    ]);
});

QUnit.test('customizeSeriesDescription gets the series name, index and color', function(assert) {
    const customizeSeriesDescription = sinon.stub().returns('');
    this.createChart({
        series: [SALES_SERIES, $.extend({ color: '#123456' }, COSTS_SERIES)],
        accessibility: { customizeSeriesDescription }
    });
    this.focusChart();

    this.pressKeys(['right', 'down']);

    assert.deepEqual(
        customizeSeriesDescription.lastCall.args[0],
        { seriesName: 'Costs', seriesIndex: 1, seriesColor: '#123456' }
    );
    assert.strictEqual(customizeSeriesDescription.lastCall.thisValue, customizeSeriesDescription.lastCall.args[0], 'the series info is also this');
    assert.strictEqual(this.getAnnouncement(), 'Costs, Jan, 4, 1 of 3', 'an empty description adds nothing');
});

QUnit.test('announcements are taken from the localization dictionary', function(assert) {
    const locale = localization.locale();
    localization.loadMessages({ it: { 'vizChart-pointPosition': 'punto {0} di {1}' } });
    localization.locale('it');
    try {
        this.createChart();
        this.focusChart();

        assert.deepEqual(this.pressKeys(['right']), ['Sales, Jan, 1, punto 1 di 3']);
    } finally {
        localization.locale(locale);
    }
});

QUnit.module('Pie and polar order', moduleSetup);

QUnit.test('pie: ArrowRight goes clockwise and wraps around', function(assert) {
    this.createPieChart();
    this.focusChart();

    const arguments_ = this.pressKeys(['right', 'right', 'right', 'right']).map((text) => text.split(':')[0]);

    assert.deepEqual(arguments_, ['Jan', 'Feb', 'Mar', 'Jan']);
});

QUnit.test('pie: slices without a value are skipped and not counted', function(assert) {
    this.createPieChart({ dataSource: [{ month: 'Jan', sales: 1 }, { month: 'Feb', sales: null }, { month: 'Mar', sales: 3 }] });
    this.focusChart();

    const announcements = this.pressKeys(['right', 'right', 'right']);

    assert.deepEqual(announcements.map((text) => text.split(':')[0]), ['Jan', 'Mar', 'Jan'], 'Feb is skipped');
    assert.ok(announcements[1].endsWith('2 of 2'), announcements[1]);
});

QUnit.test('pie with segmentsDirection anticlockwise: ArrowRight still goes clockwise', function(assert) {
    this.createPieChart({ segmentsDirection: 'anticlockwise' });
    this.focusChart();

    const arguments_ = this.pressKeys(['right', 'right', 'right']).map((text) => text.split(':')[0]);

    assert.deepEqual(arguments_, ['Jan', 'Mar', 'Feb']);
});

QUnit.test('pie: summary on focus names the slices and their total', function(assert) {
    this.createPieChart();

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: pie. Slices: 3, total 6, largest Mar 50%, smallest Jan 17%'
    );
});

QUnit.test('pie: slices of zero are named together and left out of the largest and the smallest share', function(assert) {
    this.createPieChart({
        dataSource: [{ month: 'Jan', sales: 1 }, { month: 'Feb', sales: 0 }, { month: 'Mar', sales: 3 }, { month: 'Apr', sales: 0 }]
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: pie. Slices: 4, total 4, largest Mar 75%, smallest Jan 25%, zero: Feb, Apr'
    );
});

QUnit.test('doughnut: slices of zero are named in each ring', function(assert) {
    this.createPieChart({
        type: 'doughnut',
        dataSource: [{ month: 'Jan', sales: 1, costs: 0 }, { month: 'Feb', sales: 0, costs: 2 }, { month: 'Mar', sales: 3, costs: 6 }],
        series: [
            { argumentField: 'month', valueField: 'sales', name: 'Sales' },
            { argumentField: 'month', valueField: 'costs', name: 'Costs' }
        ]
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: doughnut. Series (2): Sales, Costs. Sales: total 4, largest Mar 75%, smallest Jan 25%, zero: Feb. Costs: total 8, largest Mar 75%, smallest Feb 25%, zero: Jan'
    );
});

QUnit.test('doughnut with two series: summary gives the total, the largest and the smallest share of each ring', function(assert) {
    this.createPieChart({
        type: 'doughnut',
        series: [
            { argumentField: 'month', valueField: 'sales', name: 'Sales' },
            { argumentField: 'month', valueField: 'costs', name: 'Costs' }
        ]
    });

    this.focusChart();

    assert.strictEqual(
        this.getChartElement().getAttribute('aria-label'),
        'Chart. Type: doughnut. Series (2): Sales, Costs. Sales: total 6, largest Mar 50%, smallest Jan 17%. Costs: total 15, largest Mar 40%, smallest Jan 27%'
    );
});

QUnit.test('polar chart visits the points by angle starting at the top', function(assert) {
    this.createPolarChart({
        dataSource: [
            { direction: 'N', speed: 1 },
            { direction: 'E', speed: 2 },
            { direction: 'S', speed: 3 },
            { direction: 'W', speed: 4 },
        ],
        series: { argumentField: 'direction', valueField: 'speed', name: 'Wind' }
    });
    this.focusChart();

    assert.deepEqual(this.pressKeys(['right', 'right', 'right', 'right']), [
        'Wind, N, 1, 1 of 4',
        'Wind, E, 2, 2 of 4',
        'Wind, S, 3, 3 of 4',
        'Wind, W, 4, 4 of 4',
    ]);
});

QUnit.module('Legend', moduleSetup);

QUnit.test('legend items are buttons named after the series, only the first one is in the tab order', function(assert) {
    this.createChart({ series: [SALES_SERIES, COSTS_SERIES] });
    const items = this.getLegendItems();

    assert.strictEqual(this.$container.find(LEGEND_SELECTOR).attr('role'), 'group', 'legend role');
    assert.strictEqual(this.$container.find(LEGEND_SELECTOR).attr('aria-label'), 'Legend', 'legend label');
    assert.deepEqual(items.map((item) => item.getAttribute('aria-label')), ['Sales', 'Costs'], 'item names');
    assert.deepEqual(items.map((item) => item.getAttribute('tabindex')), ['0', '-1'], 'item tab order');
});

QUnit.test('turning keyboardNavigation.enabled off takes the legend items out of the tab order', function(assert) {
    const chart = this.createChart({ series: [SALES_SERIES, COSTS_SERIES] });
    assert.strictEqual(this.getLegendItems().length, 2, 'legend buttons while enabled');

    chart.option('keyboardNavigation.enabled', false);

    assert.strictEqual(this.$container.find(LEGEND_SELECTOR).find('[tabindex], [role]').length, 0, 'no focusable or button items');
    assert.strictEqual(this.$container.find(LEGEND_SELECTOR).attr('role'), undefined, 'no legend group role');
});

QUnit.test('ArrowRight on a legend item moves focus to the next item', function(assert) {
    this.createChart({ series: [SALES_SERIES, COSTS_SERIES] });
    const items = this.getLegendItems();
    items[0].focus();

    this.pressKey('right');

    assert.strictEqual(getActiveElement(), items[1], 'focused item');
    assert.deepEqual(items.map((item) => item.getAttribute('tabindex')), ['-1', '0'], 'item tab order');
    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 1, 'focus ring');
});

QUnit.test('Enter on a legend item raises onLegendClick for its series', function(assert) {
    const onLegendClick = sinon.spy();
    this.createChart({ series: [SALES_SERIES, COSTS_SERIES], onLegendClick });
    this.getLegendItems()[1].focus();

    this.pressKey('enter');

    assert.strictEqual(onLegendClick.callCount, 1, 'one click');
    assert.strictEqual(onLegendClick.lastCall.args[0].target.name, 'Costs', 'clicked series');
});

QUnit.test('legend item of a hidden series is described as hidden', function(assert) {
    this.createChart({ series: [SALES_SERIES, $.extend({ visible: false }, COSTS_SERIES)] });
    const items = this.getLegendItems();

    assert.deepEqual(items.map((item) => item.getAttribute('aria-description')), [null, 'hidden']);
});

QUnit.test('legend item loses the description when customizeSeriesDescription is removed at runtime', function(assert) {
    const chart = this.createChart({
        series: [SALES_SERIES, COSTS_SERIES],
        accessibility: { customizeSeriesDescription: (seriesInfo) => `${seriesInfo.seriesName} for the first quarter` }
    });
    assert.strictEqual(this.getLegendItems()[1].getAttribute('aria-description'), 'Costs for the first quarter', 'description at first');

    chart.option('accessibility.customizeSeriesDescription', undefined);

    assert.strictEqual(this.getLegendItems()[1].getAttribute('aria-description'), null);
});

QUnit.test('focused legend item keeps the focus when new data redraws the chart', function(assert) {
    const chart = this.createChart({ dataSource: HALF_YEAR_DATA, series: [SALES_SERIES, COSTS_SERIES] });
    this.getLegendItems()[1].focus();

    chart.option('dataSource', RAISED_HALF_YEAR_DATA);

    assert.strictEqual(getActiveElement(), this.getLegendItems()[1]);
});

QUnit.test('legend item the user left is not focused again by a later redraw', function(assert) {
    const chart = this.createChart({ dataSource: HALF_YEAR_DATA, series: [SALES_SERIES, COSTS_SERIES] });
    const item = this.getLegendItems()[1];
    item.focus();
    item.blur();

    chart.option('dataSource', RAISED_HALF_YEAR_DATA);

    assert.strictEqual(document.activeElement, document.body);
});

QUnit.test('legend redraw does not take back the focus that onDrawn moved elsewhere, neither then nor on a later redraw', function(assert) {
    const chart = this.createChart({ dataSource: HALF_YEAR_DATA, series: [SALES_SERIES, COSTS_SERIES] });
    const button = $('<button>').appendTo('#qunit-fixture').get(0);
    this.getLegendItems()[1].focus();
    chart.option('onDrawn', () => button.focus());

    chart.option('dataSource', RAISED_HALF_YEAR_DATA);
    assert.strictEqual(getActiveElement(), button, 'focus moved by onDrawn');

    button.blur();
    chart.option('onDrawn', null);
    chart.option('dataSource', HALF_YEAR_DATA);
    assert.strictEqual(document.activeElement, document.body, 'focus after a later redraw');
});

QUnit.test('legend item gets the customizeSeriesDescription of its series as the description', function(assert) {
    this.createChart({
        series: [SALES_SERIES, $.extend({ visible: false }, COSTS_SERIES)],
        accessibility: { customizeSeriesDescription: (seriesInfo) => `${seriesInfo.seriesName} for the first quarter` }
    });
    const items = this.getLegendItems();

    assert.deepEqual(items.map((item) => item.getAttribute('aria-description')), [
        'Sales for the first quarter',
        'Costs for the first quarter, hidden',
    ]);
});

QUnit.test('focus stays on the legend item when its click hides the series and redraws the legend', function(assert) {
    this.createChart({
        series: [SALES_SERIES, COSTS_SERIES],
        onLegendClick: (e) => e.target.hide()
    });
    this.getLegendItems()[1].focus();

    this.pressKey('enter');

    const items = this.getLegendItems();
    assert.strictEqual(getActiveElement(), items[1], 'focused item');
    assert.strictEqual(items[1].getAttribute('aria-description'), 'hidden', 'item state');
});

QUnit.test('legend click handler that moves the focus elsewhere keeps it there', function(assert) {
    const button = $('<button>').appendTo('#qunit-fixture').get(0);
    this.createChart({ series: [SALES_SERIES, COSTS_SERIES], onLegendClick: () => button.focus() });
    this.getLegendItems()[1].focus();

    this.pressKey('enter');

    assert.strictEqual(getActiveElement(), button);
});

QUnit.module('Click events from the keyboard', moduleSetup);

QUnit.test('chart: onPointClick, onArgumentAxisClick, onSeriesClick and onLegendClick get the keydown event that raised them', function(assert) {
    const onPointClick = sinon.spy();
    const onArgumentAxisClick = sinon.spy();
    const onSeriesClick = sinon.spy();
    const onLegendClick = sinon.spy();
    this.createChart({ series: [SALES_SERIES, COSTS_SERIES], onPointClick, onArgumentAxisClick, onSeriesClick, onLegendClick });
    this.focusChart();
    this.pressKey('right');

    const keyEvents = {
        enter: this.dispatchKeyDown('Enter'),
        shiftEnter: this.dispatchKeyDown('Enter', { shiftKey: true }),
        ctrlEnter: this.dispatchKeyDown('Enter', { ctrlKey: true }),
    };
    this.getLegendItems()[1].focus();
    keyEvents.legendEnter = this.dispatchKeyDown('Enter');

    assert.deepEqual(this.getRaisingKeyNames(onPointClick, keyEvents), ['enter'], 'point click');
    assert.deepEqual(this.getRaisingKeyNames(onArgumentAxisClick, keyEvents), ['shiftEnter'], 'argument axis click');
    assert.deepEqual(this.getRaisingKeyNames(onSeriesClick, keyEvents), ['enter', 'ctrlEnter', 'legendEnter'], 'series click, also after the point and legend clicks');
    assert.deepEqual(this.getRaisingKeyNames(onLegendClick, keyEvents), ['legendEnter'], 'legend click');
});

QUnit.test('pie: onPointClick and onLegendClick get the keydown event that raised them', function(assert) {
    const onPointClick = sinon.spy();
    const onLegendClick = sinon.spy();
    this.createPieChart({ onPointClick, onLegendClick });
    this.focusChart();
    this.pressKey('right');

    const keyEvents = { enter: this.dispatchKeyDown('Enter') };
    this.getLegendItems()[1].focus();
    keyEvents.legendEnter = this.dispatchKeyDown('Enter');

    assert.deepEqual(this.getRaisingKeyNames(onPointClick, keyEvents), ['enter'], 'point click');
    assert.deepEqual(this.getRaisingKeyNames(onLegendClick, keyEvents), ['legendEnter'], 'legend click');
});

QUnit.test('polar chart: onPointClick, onArgumentAxisClick, onSeriesClick and onLegendClick get the keydown event that raised them', function(assert) {
    const onPointClick = sinon.spy();
    const onArgumentAxisClick = sinon.spy();
    const onSeriesClick = sinon.spy();
    const onLegendClick = sinon.spy();
    this.createPolarChart({
        dataSource: MONTHLY_DATA,
        commonSeriesSettings: { argumentField: 'month' },
        series: [SALES_SERIES, COSTS_SERIES],
        onPointClick,
        onArgumentAxisClick,
        onSeriesClick,
        onLegendClick
    });
    this.focusChart();
    this.pressKey('right');

    const keyEvents = {
        enter: this.dispatchKeyDown('Enter'),
        shiftEnter: this.dispatchKeyDown('Enter', { shiftKey: true }),
        ctrlEnter: this.dispatchKeyDown('Enter', { ctrlKey: true }),
    };
    this.getLegendItems()[1].focus();
    keyEvents.legendEnter = this.dispatchKeyDown('Enter');

    assert.deepEqual(this.getRaisingKeyNames(onPointClick, keyEvents), ['enter'], 'point click');
    assert.deepEqual(this.getRaisingKeyNames(onArgumentAxisClick, keyEvents), ['shiftEnter'], 'argument axis click');
    assert.deepEqual(this.getRaisingKeyNames(onSeriesClick, keyEvents), ['enter', 'ctrlEnter', 'legendEnter'], 'series click, also after the point and legend clicks');
    assert.deepEqual(this.getRaisingKeyNames(onLegendClick, keyEvents), ['legendEnter'], 'legend click');
});

QUnit.module('Scroll bar', moduleSetup);

QUnit.test('scroll bar of a chart panned along the argument axis is a horizontal scroll bar in the tab order, named after the axis', function(assert) {
    this.createScrollableChart({ argumentAxis: { visualRange: ['Jan', 'Feb'], title: 'Month' } });

    assert.deepEqual(this.getAttributes(this.getScrollBar(), SCROLL_BAR_ATTRIBUTES), {
        tabindex: '0',
        role: 'scrollbar',
        'aria-orientation': 'horizontal',
        'aria-label': 'Argument axis Month',
        'aria-valuemin': '0',
        'aria-valuemax': '100',
        'aria-valuenow': '0',
        'aria-valuetext': 'Jan to Feb',
    });
});

QUnit.test('scroll bar joins the tab order only while the argument axis can be panned and keyboard navigation is on', function(assert) {
    const chart = this.createScrollableChart({ zoomAndPan: { argumentAxis: 'zoom' } });
    assert.strictEqual(this.getScrollBar().getAttribute('tabindex'), null, 'not focusable without panning');

    chart.option('zoomAndPan.argumentAxis', 'both');
    assert.strictEqual(this.getScrollBar().getAttribute('tabindex'), '0', 'focusable once panning is on');

    chart.option('keyboardNavigation.enabled', false);
    assert.deepEqual(
        this.getAttributes(this.getScrollBar(), SCROLL_BAR_ATTRIBUTES),
        SCROLL_BAR_ATTRIBUTES.reduce((attributes, name) => $.extend(attributes, { [name]: null }), {}),
        'all attributes removed with keyboard navigation off'
    );
});

QUnit.test('ArrowRight and ArrowLeft move the visible range by one category, the thumb moves the same way and keeps the focus', function(assert) {
    const chart = this.createScrollableChart();
    const scrollBar = this.getScrollBar();
    scrollBar.focus();
    const startLeft = scrollBar.getBoundingClientRect().left;

    this.pressKey('right');

    assert.deepEqual(this.getArgumentRange(chart), { startValue: 'Feb', endValue: 'Mar' }, 'range after ArrowRight');
    assert.strictEqual(scrollBar.getAttribute('aria-valuetext'), 'Feb to Mar', 'value text after ArrowRight');
    assert.ok(scrollBar.getBoundingClientRect().left > startLeft, 'the thumb moved right');
    assert.strictEqual(getActiveElement(), scrollBar, 'the scroll bar keeps the focus');

    this.pressKey('down');
    assert.deepEqual(this.getArgumentRange(chart), { startValue: 'Feb', endValue: 'Mar' }, 'ArrowDown across a horizontal scroll bar changes nothing');

    this.pressKey('left');
    assert.deepEqual(this.getArgumentRange(chart), { startValue: 'Jan', endValue: 'Feb' }, 'range after ArrowLeft');
});

QUnit.test('End, Home, PageDown and PageUp move to the last range, the first range, the next page and the previous page', function(assert) {
    const chart = this.createScrollableChart();
    const scrollBar = this.getScrollBar();
    scrollBar.focus();

    const steps = ['end', 'home', 'pagedown', 'pageup'].map((key) => {
        this.pressKey(key);
        const range = this.getArgumentRange(chart);
        return [key, range.startValue, range.endValue, scrollBar.getAttribute('aria-valuenow')];
    });

    assert.deepEqual(steps, [
        ['end', 'May', 'Jun', '100'],
        ['home', 'Jan', 'Feb', '0'],
        ['pagedown', 'Mar', 'Apr', '50'],
        ['pageup', 'Jan', 'Feb', '0'],
    ]);
});

QUnit.test('keys that would move past the first range keep it, raise no zoom events and do not scroll the page', function(assert) {
    const onZoomStart = sinon.spy();
    const chart = this.createScrollableChart({ onZoomStart });
    this.getScrollBar().focus();

    const keyEvents = ['Home', 'ArrowLeft', 'PageUp'].map((key) => this.dispatchKeyDown(key));

    assert.deepEqual(this.getArgumentRange(chart), { startValue: 'Jan', endValue: 'Feb' }, 'range');
    assert.strictEqual(onZoomStart.callCount, 0, 'no zoom events');
    assert.deepEqual(keyEvents.map((event) => event.defaultPrevented), [true, true, true], 'the page does not scroll');
});

QUnit.test('keys the scroll bar does not use are left to the browser', function(assert) {
    const onZoomStart = sinon.spy();
    this.createScrollableChart({ onZoomStart });
    this.getScrollBar().focus();

    const keyEvents = ['ArrowDown', 'Tab', 'a'].map((key) => this.dispatchKeyDown(key));

    assert.strictEqual(onZoomStart.callCount, 0, 'no zoom events');
    assert.deepEqual(keyEvents.map((event) => event.defaultPrevented), [false, false, false], 'default actions kept');
});

QUnit.test('on a numeric axis with points farther apart than the visible range, ArrowRight moves the range by a tenth of its length', function(assert) {
    const chart = this.createScrollableChart({
        dataSource: [0, 50, 100].map((month) => ({ month, sales: month })),
        argumentAxis: { visualRange: [0, 20] }
    });
    this.getScrollBar().focus();

    this.pressKey('right');

    const { startValue, endValue } = this.getArgumentRange(chart);
    assert.deepEqual([startValue, endValue].map((value) => Math.round(value)), [2, 22]);
});

QUnit.test('on a numeric axis the value text and the summary read the range bounds one digit finer than the label step', function(assert) {
    const chart = this.createScrollableChart({
        dataSource: [0, 50, 100].map((month) => ({ month, sales: month })),
        legend: { visible: false },
        valueAxis: { label: { visible: false } },
        argumentAxis: { visualRange: [0.3, 20.3] }
    });
    const scrollBar = this.getScrollBar();
    scrollBar.focus();

    this.pressKey('right');

    const { startValue, endValue } = this.getArgumentRange(chart);
    assert.ok(startValue > 2.3 && startValue < 2.35, `the range starts just past 2.3: ${startValue}`);
    assert.ok(endValue > 22.35 && endValue < 22.4, `the range ends just before 22.4: ${endValue}`);
    assert.strictEqual(scrollBar.getAttribute('aria-valuetext'), '2.3 to 22.4', 'value text');

    this.focusChart();

    const summary = this.getChartElement().getAttribute('aria-label');
    assert.ok(summary.includes('. Argument axis, from 2.3 to 22.4.'), summary);
});

QUnit.test('rotated chart has a vertical scroll bar: ArrowDown moves the thumb down, ArrowRight changes nothing', function(assert) {
    const chart = this.createScrollableChart({ rotated: true, argumentAxis: { visualRange: ['Mar', 'Apr'] } });
    const scrollBar = this.getScrollBar();
    scrollBar.focus();
    const startTop = scrollBar.getBoundingClientRect().top;
    assert.strictEqual(scrollBar.getAttribute('aria-orientation'), 'vertical', 'orientation');

    this.pressKey('right');
    assert.deepEqual(this.getArgumentRange(chart), { startValue: 'Mar', endValue: 'Apr' }, 'ArrowRight changes nothing');

    this.pressKey('down');
    assert.ok(scrollBar.getBoundingClientRect().top > startTop, 'the thumb moved down');
    assert.notDeepEqual(this.getArgumentRange(chart), { startValue: 'Mar', endValue: 'Apr' }, 'the range changed');
});

QUnit.test('scrolling from the keyboard raises onZoomStart and onZoomEnd once, with the key event and the new range', function(assert) {
    const onZoomStart = sinon.spy();
    const onZoomEnd = sinon.spy();
    this.createScrollableChart({ onZoomStart, onZoomEnd });
    this.getScrollBar().focus();

    const keyEvent = this.dispatchKeyDown('ArrowRight');

    assert.strictEqual(onZoomStart.callCount, 1, 'onZoomStart is raised once');
    assert.strictEqual(onZoomEnd.callCount, 1, 'onZoomEnd is raised once');
    assert.strictEqual(this.findKeyboardEvent(onZoomStart.lastCall.args[0].event), keyEvent, 'onZoomStart gets the key event');
    assert.strictEqual(this.findKeyboardEvent(onZoomEnd.lastCall.args[0].event), keyEvent, 'onZoomEnd gets the key event');
    assert.strictEqual(onZoomEnd.lastCall.args[0].actionType, 'pan', 'action type');
    const { startValue, endValue } = onZoomEnd.lastCall.args[0].range;
    assert.deepEqual({ startValue, endValue }, { startValue: 'Feb', endValue: 'Mar' }, 'new range');
    assert.ok(keyEvent.defaultPrevented, 'the page does not scroll');
});

QUnit.test('focused scroll bar keeps the focus when new data or a visual range set from code redraws the chart', function(assert) {
    const chart = this.createScrollableChart();
    const scrollBar = this.getScrollBar();
    scrollBar.focus();

    chart.option('dataSource', RAISED_HALF_YEAR_DATA);
    assert.strictEqual(getActiveElement(), scrollBar, 'focus after new data');

    chart.getArgumentAxis().visualRange(['Mar', 'Apr']);
    assert.strictEqual(getActiveElement(), scrollBar, 'focus after the visual range change');
    assert.strictEqual(scrollBar.getAttribute('aria-valuetext'), 'Mar to Apr', 'value text');
});

QUnit.test('scroll bar the user left is not focused again by a later redraw', function(assert) {
    const chart = this.createScrollableChart();
    const scrollBar = this.getScrollBar();
    scrollBar.focus();
    scrollBar.blur();

    chart.option('dataSource', RAISED_HALF_YEAR_DATA);

    assert.strictEqual(document.activeElement, document.body);
});

QUnit.test('redraw does not take back the focus that onDrawn moved elsewhere, neither then nor on a later redraw', function(assert) {
    const chart = this.createScrollableChart();
    const button = $('<button>').appendTo('#qunit-fixture').get(0);
    this.getScrollBar().focus();
    chart.option('onDrawn', () => button.focus());

    chart.option('dataSource', RAISED_HALF_YEAR_DATA);
    assert.strictEqual(getActiveElement(), button, 'focus moved by onDrawn');

    button.blur();
    chart.option('onDrawn', null);
    chart.option('dataSource', HALF_YEAR_DATA);
    assert.strictEqual(document.activeElement, document.body, 'focus after a later redraw');
});

QUnit.test('onZoomStart that cancels the scroll keeps the visible range', function(assert) {
    const chart = this.createScrollableChart({ onZoomStart: (e) => { e.cancel = true; } });
    this.getScrollBar().focus();

    this.pressKey('right');

    assert.deepEqual(this.getArgumentRange(chart), { startValue: 'Jan', endValue: 'Feb' });
});

QUnit.module('Focus ring', $.extend({}, moduleSetup, {
    beforeEach: function() {
        moduleSetup.beforeEach.call(this);
        $('#qunit-fixture').addClass('qunit-fixture-visible');
    },
    afterEach: function() {
        $('#qunit-fixture').removeClass('qunit-fixture-visible');
        moduleSetup.afterEach.call(this);
    }
}));

QUnit.test('focused point shows its hover style and tooltip; Escape hides both and keeps the point selected', function(assert) {
    const chart = this.createChart({ tooltip: { enabled: true }, onPointClick: (e) => e.target.select() });
    const focusedPoint = chart.getAllSeries()[0].getPointsByArg('Feb')[0];
    this.focusChart();

    this.pressKeys(['right', 'right', 'enter']);

    assert.ok(focusedPoint.isHovered(), 'the focused point is hovered');
    assert.strictEqual($(TOOLTIP_SELECTOR).text().trim(), '2', 'its tooltip is shown');
    assert.ok(focusedPoint.isSelected(), 'Enter selected it');

    this.pressKey('esc');

    assert.notOk(focusedPoint.isHovered(), 'not hovered after Escape');
    assert.strictEqual($(TOOLTIP_SELECTOR).length, 0, 'no tooltip after Escape');
    assert.ok(focusedPoint.isSelected(), 'still selected after Escape');
});

QUnit.test('after new data the tooltip moves to the new point at the focused argument, and Escape hides it', function(assert) {
    const chart = this.createChart({ tooltip: { enabled: true } });
    this.focusChart();
    this.pressKeys(['right', 'right']);

    chart.option('dataSource', RAISED_HALF_YEAR_DATA.slice(0, 3));
    const tooltipText = $(TOOLTIP_SELECTOR).text().trim();
    this.pressKey('esc');

    assert.strictEqual(tooltipText, '20', 'the tooltip shows the new value at Feb');
    assert.strictEqual($(TOOLTIP_SELECTOR).length, 0, 'no tooltip after Escape');
});

QUnit.test('when new data drops the focused argument, the first point takes the focus with its hover style and tooltip', function(assert) {
    const chart = this.createChart({ tooltip: { enabled: true } });
    this.focusChart();
    this.pressKeys(['right', 'right', 'right']);

    chart.option('dataSource', RAISED_HALF_YEAR_DATA.slice(0, 1));

    const firstPoint = chart.getAllSeries()[0].getAllPoints()[0];
    assert.ok(firstPoint.isHovered(), 'the first point is hovered');
    assert.strictEqual($(TOOLTIP_SELECTOR).text().trim(), '10', 'its tooltip is shown');
});

QUnit.test('ring of a point marker is a circle 3px outside the hovered marker, in the title color over the chart background', function(assert) {
    const chart = this.createChart({ title: 'Sales', theme: 'generic.dark', containerBackgroundColor: '#123456' });
    this.focusChart();
    this.pressKey('right');
    const marker = chart.getAllSeries()[0].getAllPoints()[0].graphic.element;
    const titleColor = getComputedStyle(this.$container.find('.dxc-title text').get(0)).fill;
    const edge = this.findVisibleEdge(marker, this.getCenter(marker), DOWN_RIGHT);

    this.checkRingAroundEdge(assert, FOCUS_RING_SELECTOR, edge, DOWN_RIGHT, titleColor);
    assert.deepEqual(
        this.getStrokedShapes(FOCUS_RING_SELECTOR).map((shape) => getComputedStyle(shape).stroke),
        ['rgb(18, 52, 86)', titleColor],
        'the line lies on a band of the chart background'
    );
});

QUnit.test('ring of a bar is a rectangle 3px outside the bar', function(assert) {
    const chart = this.createChart({ title: 'Sales', commonSeriesSettings: { argumentField: 'month', type: 'bar' } });
    this.focusChart();
    this.pressKey('right');
    const bar = chart.getAllSeries()[0].getAllPoints()[0].graphic.element;
    const titleColor = getComputedStyle(this.$container.find('.dxc-title text').get(0)).fill;
    const center = this.getCenter(bar);

    this.checkRingAroundEdge(assert, FOCUS_RING_SELECTOR, this.findVisibleEdge(bar, center, RIGHT), RIGHT, titleColor);
});

QUnit.test('ring of a point without a marker is a dot in the series color inside a circle', function(assert) {
    const chart = this.createChart({ commonSeriesSettings: { argumentField: 'month', type: 'spline', point: { visible: false } } });
    this.focusChart();
    this.pressKey('right');
    const circles = this.$container.find(FOCUS_RING_SELECTOR).find('circle').toArray();
    const dot = circles.find((circle) => circle.getAttribute('fill') === chart.getAllSeries()[0].getColor());

    assert.ok(dot, 'a dot in the series color');
    assert.deepEqual(
        circles.map((circle) => [circle.getAttribute('cx'), circle.getAttribute('cy')]),
        circles.map(() => [dot.getAttribute('cx'), dot.getAttribute('cy')]),
        'the ring is centered on the dot'
    );
    this.$container.find(FOCUS_RING_SELECTOR).attr('pointer-events', 'visiblePainted');
    this.checkRingAroundEdge(
        assert,
        FOCUS_RING_SELECTOR,
        this.findVisibleEdge(dot, this.getCenter(dot), DOWN_RIGHT),
        DOWN_RIGHT,
        getComputedStyle(circles.find((circle) => circle.getAttribute('stroke-width') === '2')).stroke
    );
});

QUnit.test('ring of a pie slice with room around it follows its outer arc 3px outside', function(assert) {
    const chart = this.createPieChart({ title: 'Sales', dataSource: [{ month: 'Jan', sales: 1 }], margin: ROOM_AROUND_PIE });
    this.focusChart();
    this.pressKey('right');
    const slice = chart.getAllSeries()[0].getAllPoints()[0].graphic.element;
    const titleColor = getComputedStyle(this.$container.find('.dxc-title text').get(0)).fill;
    const edge = this.findVisibleEdge(slice, this.getCenter(slice), DOWN_RIGHT);

    this.checkRingAroundEdge(assert, FOCUS_RING_SELECTOR, edge, DOWN_RIGHT, titleColor);
});

QUnit.test('ring of a pie slice that reaches the chart edge moves its arc inward to stay inside the chart', function(assert) {
    const chart = this.createPieChart({ title: 'Sales', dataSource: [{ month: 'Jan', sales: 1 }] });
    this.focusChart();
    this.pressKey('right');
    const slice = chart.getAllSeries()[0].getAllPoints()[0].graphic.element;
    const titleColor = getComputedStyle(this.$container.find('.dxc-title text').get(0)).fill;
    const line = this.getStrokedShapes(FOCUS_RING_SELECTOR).find((shape) => getComputedStyle(shape).stroke === titleColor);
    const chartBottom = this.$container.find('svg').get(0).getBoundingClientRect().bottom;
    const lineOuterBottom = line.getBoundingClientRect().bottom + Number(line.getAttribute('stroke-width')) / 2;

    assert.ok(chartBottom - slice.getBoundingClientRect().bottom < FOCUS_RING_LINE_DISTANCE, 'the slice leaves less room below it than the ring needs');
    assert.roughEqual(lineOuterBottom, chartBottom, EDGE_TOLERANCE, 'the outer edge of the ring line meets the bottom edge of the chart');
});

QUnit.test('ring of a doughnut slice follows its inner arc 3px inside the hole', function(assert) {
    const chart = this.createPieChart({ title: 'Sales', type: 'doughnut', dataSource: [{ month: 'Jan', sales: 1 }] });
    this.focusChart();
    this.pressKey('right');
    const slice = chart.getAllSeries()[0].getAllPoints()[0].graphic.element;
    const titleColor = getComputedStyle(this.$container.find('.dxc-title text').get(0)).fill;
    const rect = slice.getBoundingClientRect();
    const pointInBand = { x: rect.right - 2, y: rect.top + rect.height / 2 };
    const innerEdge = this.findVisibleEdge(slice, pointInBand, LEFT);

    this.checkRingAroundEdge(assert, FOCUS_RING_SELECTOR, innerEdge, LEFT, titleColor);
});

QUnit.test('ring of a legend item leaves the item text uncovered and replaces the browser outline', function(assert) {
    this.createChart({ title: 'Sales', series: [SALES_SERIES, COSTS_SERIES] });
    const item = this.getLegendItems()[0];
    const text = item.querySelector('text');
    const titleColor = getComputedStyle(this.$container.find('.dxc-title text').get(0)).fill;
    item.focus();

    this.checkRingAroundEdge(assert, FOCUS_RING_SELECTOR, this.findVisibleEdge(text, this.getCenter(text), RIGHT), RIGHT, titleColor);
    assert.strictEqual(getComputedStyle(item).outlineStyle, 'none', 'no browser outline');
});

QUnit.test('ring of the focused scroll bar runs 3px outside the thumb, follows it and goes away with the focus', function(assert) {
    this.createScrollableChart({ title: 'Sales' });
    const scrollBar = this.getScrollBar();
    const titleColor = getComputedStyle(this.$container.find('.dxc-title text').get(0)).fill;
    scrollBar.focus();

    this.checkRingAroundEdge(assert, FOCUS_RING_SELECTOR, this.findVisibleEdge(scrollBar, this.getCenter(scrollBar), DOWN), DOWN, titleColor);
    assert.strictEqual(getComputedStyle(scrollBar).outlineStyle, 'none', 'no browser outline');

    this.pressKey('end');

    this.checkRingAroundEdge(assert, FOCUS_RING_SELECTOR, this.findVisibleEdge(scrollBar, this.getCenter(scrollBar), LEFT), LEFT, titleColor);

    this.focusChart();
    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 0, 'no ring after the focus left the scroll bar');
});

QUnit.test('ring of a scroll bar at the top edge of the chart stays inside the chart', function(assert) {
    this.createScrollableChart({ legend: { visible: false }, scrollBar: { visible: true, position: 'top', offset: 0 } });
    const scrollBar = this.getScrollBar();
    const chartTop = this.getChartElement().getBoundingClientRect().top;
    assert.strictEqual(scrollBar.getBoundingClientRect().top, chartTop, 'the thumb touches the chart top');

    scrollBar.focus();

    const ringTops = this.getStrokedShapes(FOCUS_RING_SELECTOR).map((shape) => shape.getBoundingClientRect().top);
    assert.ok(ringTops.length > 0, 'the ring is drawn');
    assert.ok(ringTops.every((top) => top >= chartTop), 'no ring line above the chart');
});

QUnit.test('ring of the scroll bar comes back with the focus after new data redraws the chart', function(assert) {
    const chart = this.createScrollableChart({ title: 'Sales' });
    const scrollBar = this.getScrollBar();
    const titleColor = getComputedStyle(this.$container.find('.dxc-title text').get(0)).fill;
    scrollBar.focus();

    chart.option('dataSource', RAISED_HALF_YEAR_DATA);

    this.checkRingAroundEdge(assert, FOCUS_RING_SELECTOR, this.findVisibleEdge(scrollBar, this.getCenter(scrollBar), DOWN), DOWN, titleColor);
});

QUnit.test('export button focused from the keyboard gets a ring 3px outside the button over the export background color', function(assert) {
    this.createChart({ export: { enabled: true, backgroundColor: '#123456' } });
    const button = this.$container.find(EXPORT_BUTTON_SELECTOR).get(0);
    const buttonShape = button.querySelector('rect');
    button.focus();
    this.pressKey('enter');
    const menuTextColor = getComputedStyle(getActiveElement().querySelector('text')).fill;
    this.pressKey('esc');

    this.checkRingAroundEdge(
        assert,
        EXPORT_FOCUS_RING_SELECTOR,
        this.findVisibleEdge(buttonShape, this.getCenter(buttonShape), RIGHT),
        RIGHT,
        menuTextColor
    );
    assert.deepEqual(
        this.getStrokedShapes(EXPORT_FOCUS_RING_SELECTOR).map((shape) => getComputedStyle(shape).stroke),
        ['rgb(18, 52, 86)', menuTextColor],
        'the line lies on a band of the export background color'
    );
    assert.strictEqual(getComputedStyle(button).outlineStyle, 'none', 'no browser outline');
});

QUnit.test('focused menu item gets a ring 3px inside the item in its text color, only one item has it', function(assert) {
    this.createChart({ export: { enabled: true, formats: ['PNG', 'PDF'] } });
    this.$container.find(EXPORT_BUTTON_SELECTOR).get(0).focus();
    this.pressKeys(['enter', 'down']);
    const item = getActiveElement();
    const itemShape = item.querySelector('rect');
    const edge = this.findVisibleEdge(itemShape, this.getCenter(itemShape), RIGHT);
    const rings = this.$container.find(EXPORT_FOCUS_RING_SELECTOR).toArray();

    assert.strictEqual(item.getAttribute('aria-label'), 'PNG file', 'focused item');
    assert.deepEqual(rings.map((ring) => ring.parentNode), [item], 'the ring belongs to the focused item only');
    assert.strictEqual(getComputedStyle(rings[0]).stroke, getComputedStyle(item.querySelector('text')).fill, 'ring color');
    assert.ok(this.isInStroke(rings[0], this.shiftPoint(edge, LEFT, FOCUS_RING_LINE_DISTANCE)), 'the ring runs 3px inside the item edge');
    assert.notOk(this.isInStroke(rings[0], this.shiftPoint(edge, RIGHT, -EDGE_SEARCH_STEP)), 'the ring leaves the item edge');
    assert.strictEqual(getComputedStyle(item).outlineStyle, 'none', 'no browser outline');
});

QUnit.test('ring of a focused point is left out of the exported SVG file and stays on the chart', function(assert) {
    const done = assert.async();
    const savedFiles = [];
    const chart = this.createChart({
        onFileSaving: (e) => {
            e.cancel = true;
            savedFiles.push(e.data);
        }
    });
    this.focusChart();
    this.pressKey('right');
    const ring = this.$container.find(FOCUS_RING_SELECTOR).get(0);

    chart.exportTo('chart', 'SVG').done(() => {
        assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).get(0), ring, 'the same ring stays in the chart');
        savedFiles[0].text().then((markup) => {
            const exportedSvg = new DOMParser().parseFromString(markup, 'image/svg+xml');
            assert.ok(exportedSvg.querySelector('.dxc-series path'), 'the file has the series line');
            assert.strictEqual(exportedSvg.querySelector(FOCUS_RING_SELECTOR), null, 'the file has no focus ring');
            done();
        });
    });
});

QUnit.module('Export menu', $.extend({}, moduleSetup, {
    beforeEach: function() {
        moduleSetup.beforeEach.call(this);
        this.exporter = stubSeam(clientExporter, 'export').returns(new Deferred());
    },
    afterEach: function() {
        this.exporter.restore();
        moduleSetup.afterEach.call(this);
    }
}));

QUnit.test('export button is a collapsed menu button in the tab order', function(assert) {
    this.createChart({ export: { enabled: true } });
    const button = this.$container.find(EXPORT_BUTTON_SELECTOR).get(0);

    assert.strictEqual(button.getAttribute('role'), 'button', 'role');
    assert.strictEqual(button.getAttribute('tabindex'), '0', 'tabindex');
    assert.strictEqual(button.getAttribute('aria-haspopup'), 'menu', 'popup');
    assert.strictEqual(button.getAttribute('aria-expanded'), 'false', 'collapsed');
    assert.strictEqual(button.getAttribute('aria-label'), 'Exporting/Printing', 'name');
});

QUnit.test('Enter on the export button opens the menu and focuses its first item, arrows move through the items', function(assert) {
    this.createChart({ export: { enabled: true, formats: ['PNG', 'PDF'] } });
    const button = this.$container.find(EXPORT_BUTTON_SELECTOR).get(0);
    button.focus();

    this.pressKey('enter');

    assert.strictEqual(button.getAttribute('aria-expanded'), 'true', 'expanded');
    const focusedNames = [getActiveElement().getAttribute('aria-label')];
    ['down', 'down', 'down', 'up'].forEach((key) => {
        this.pressKey(key);
        focusedNames.push(getActiveElement().getAttribute('aria-label'));
    });
    assert.deepEqual(focusedNames, ['Print', 'PNG file', 'PDF file', 'Print', 'PDF file'], 'focused items');
    assert.deepEqual(
        this.$container.find(EXPORT_MENU_ITEM_SELECTOR).toArray().map((item) => item.getAttribute('role')),
        ['menuitem', 'menuitem', 'menuitem'],
        'item roles'
    );
});

QUnit.test('Enter on a format item exports in that format and returns focus to the export button', function(assert) {
    const chart = this.createChart({ export: { enabled: true, formats: ['PNG', 'PDF'] } });
    const exportTo = sinon.spy(chart, 'exportTo');
    const button = this.$container.find(EXPORT_BUTTON_SELECTOR).get(0);
    button.focus();

    this.pressKeys(['enter', 'end', 'enter']);

    assert.strictEqual(exportTo.callCount, 1, 'exported once');
    assert.deepEqual(exportTo.lastCall.args, [undefined, 'PDF'], 'format');
    assert.strictEqual(this.exporter.callCount, 1, 'exporter reached');
    assert.strictEqual(getActiveElement(), button, 'focus returned');
    assert.strictEqual(button.getAttribute('aria-expanded'), 'false', 'collapsed');
});

QUnit.test('Enter on the print item prints and returns focus to the export button', function(assert) {
    const chart = this.createChart({ export: { enabled: true, formats: ['PNG'] } });
    const print = sinon.spy(chart, 'print');
    const exportTo = sinon.spy(chart, 'exportTo');
    const button = this.$container.find(EXPORT_BUTTON_SELECTOR).get(0);
    button.focus();

    this.pressKeys(['enter', 'enter']);

    assert.strictEqual(print.callCount, 1, 'printed');
    assert.strictEqual(exportTo.callCount, 0, 'not exported');
    assert.strictEqual(this.exporter.callCount, 1, 'exporter reached');
    assert.strictEqual(getActiveElement(), button, 'focus returned');
});

QUnit.test('focus taken by the print frame returns to the export button when the frame is removed', function(assert) {
    const done = assert.async();
    const printed = new Deferred();
    const printWindow = {
        focus: () => window.frames[0].focus(),
        print: function() {
            this.afterPrintHandler();
        },
        addEventListener: function(name, handler) {
            this.afterPrintHandler = handler;
        }
    };
    this.createChart({
        export: {
            enabled: true,
            formats: ['PNG'],
            __test: {
                deferred: printed,
                imageSrc: PRINT_IMAGE_SRC,
                mockWindow: printWindow,
                checkAssertions: () => {
                    assert.strictEqual(document.activeElement, window.frames[0].frameElement, 'the print frame takes the focus while printing');
                }
            }
        }
    });
    const button = this.$container.find(EXPORT_BUTTON_SELECTOR).get(0);
    button.focus();
    this.pressKeys(['enter', 'enter']);

    this.exporter.lastCall.args[1].fileSavingAction({ data: 'imageData' });

    printed.done(() => {
        assert.strictEqual(getActiveElement(), button, 'focus is back on the export button');
        done();
    });
});

QUnit.test('Escape closes the export menu and returns focus to the export button', function(assert) {
    this.createChart({ export: { enabled: true } });
    const button = this.$container.find(EXPORT_BUTTON_SELECTOR).get(0);
    button.focus();
    this.pressKey('enter');
    assert.notStrictEqual(getActiveElement(), button, 'focus is in the menu');

    this.pressKey('esc');

    assert.strictEqual(getActiveElement(), button, 'focus returned');
    assert.strictEqual(button.getAttribute('aria-expanded'), 'false', 'collapsed');
});
