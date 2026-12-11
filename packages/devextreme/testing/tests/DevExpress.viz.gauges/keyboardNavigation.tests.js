import $ from 'jquery';
import keyboardMock from '../../helpers/keyboardMock.js';
import { getActiveElement, getRootNode } from '../../helpers/shadowDom.js';
import localization from 'localization';
import dxCircularGauge from 'viz/circular_gauge';
import dxLinearGauge from 'viz/linear_gauge';
import dxBarGauge from 'viz/bar_gauge';

const LIVE_REGION_SELECTOR = '.dxg-live-region';
const FOCUS_RING_SELECTOR = '.dxg-focus-ring';
const FOCUS_RING_LINE_DISTANCE = 3;
const EDGE_SEARCH_STEP = 0.25;
const EDGE_SEARCH_LIMIT = 200;
const UP = { x: 0, y: -1 };
const UP_LEFT = { x: -Math.SQRT1_2, y: -Math.SQRT1_2 };

const GAUGE_INSTRUCTIONS = 'Use arrow keys to move between value indicators, Home and End to jump to the first and last indicator, Escape to clear.';
const BAR_GAUGE_INSTRUCTIONS = 'Use arrow keys to move between bars, Home and End to jump to the first and last bar, Escape to clear.';

const SPEED_GAUGE = {
    title: 'Speed',
    scale: { startValue: 0, endValue: 100 },
    value: 75,
    subvalues: [40, 90],
    animation: { enabled: false }
};

const SALES_BAR_GAUGE = {
    title: 'Sales',
    startValue: 0,
    endValue: 100,
    values: [20, 75, 50],
    animation: { enabled: false }
};

QUnit.testStart(function() {
    $('#qunit-fixture').html('<div id="gaugeContainer"></div>');
    $('#gaugeContainer').css({
        width: '400px',
        height: '300px'
    });
});

const moduleSetup = {
    beforeEach: function() {
        this.$container = $('#gaugeContainer');
    },
    createCircularGauge: function(options) {
        return new dxCircularGauge(this.$container, $.extend({}, SPEED_GAUGE, options));
    },
    createLinearGauge: function(options) {
        return new dxLinearGauge(this.$container, $.extend({}, SPEED_GAUGE, options));
    },
    createBarGauge: function(options) {
        return new dxBarGauge(this.$container, $.extend({}, SALES_BAR_GAUGE, options));
    },
    getGaugeElement: function() {
        return this.$container.get(0);
    },
    focusGauge: function() {
        this.getGaugeElement().focus();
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
    getAnnouncement: function() {
        return this.$container.find(LIVE_REGION_SELECTOR).text();
    },
    getCenter: function(element) {
        const rect = element.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    },
    getArcThroughLeftAndTop: function(arcElement) {
        const box = arcElement.getBoundingClientRect();
        const centerX = this.getCenter(this.$container.find('svg').get(0)).x;
        const radius = centerX - box.left;
        return { center: { x: centerX, y: box.top + radius }, radius };
    },
    checkRingAroundArc: function(assert, arcElement) {
        const { center, radius } = this.getArcThroughLeftAndTop(arcElement);
        const top = { x: center.x, y: center.y - radius + 1 };
        assert.ok(getRootNode().elementsFromPoint(top.x, top.y).includes(arcElement), 'the arc passes the top of the gauge');
        const pointInsideArc = this.shiftPoint(center, UP_LEFT, radius - 1);
        assert.ok(getRootNode().elementsFromPoint(pointInsideArc.x, pointInsideArc.y).includes(arcElement), 'the arc passes the upper left diagonal');

        this.checkRingAroundEdge(assert, FOCUS_RING_SELECTOR, this.findVisibleEdge(arcElement, pointInsideArc, UP_LEFT), UP_LEFT);
    },
    findVisibleEdge: function(element, from, direction) {
        let edge = null;
        for(let distance = 0; distance < EDGE_SEARCH_LIMIT; distance += EDGE_SEARCH_STEP) {
            const point = { x: from.x + direction.x * distance, y: from.y + direction.y * distance };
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
    getRingLine: function(ringSelector) {
        const titleColor = getComputedStyle(this.$container.find('.dxg-title text').get(0)).fill;
        return this.getStrokedShapes(ringSelector).find((shape) => getComputedStyle(shape).stroke === titleColor);
    },
    checkRingAroundEdge: function(assert, ringSelector, edge, direction) {
        const shapes = this.getStrokedShapes(ringSelector);
        const line = this.getRingLine(ringSelector);
        assert.ok(edge, 'the element edge is found');
        assert.ok(line, 'the ring has a line in the title color');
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
    },
    checkRingAroundBox: function(assert, ringSelector, element) {
        const box = element.getBoundingClientRect();
        const center = this.getCenter(element);
        const line = this.getRingLine(ringSelector);
        assert.ok(line, 'the ring has a line in the title color');
        assert.ok(this.isInStroke(line, { x: center.x, y: box.top - FOCUS_RING_LINE_DISTANCE }), 'the ring line runs 3px above the element box');
        assert.ok(this.isInStroke(line, { x: box.left - FOCUS_RING_LINE_DISTANCE, y: center.y }), 'the ring line runs 3px left of the element box');
        assert.notOk(this.isInStroke(line, center), 'the ring leaves the element uncovered');
    }
};

QUnit.module('Gauge element', moduleSetup);

QUnit.test('circular gauge element is a focusable application with instructions', function(assert) {
    this.createCircularGauge();
    const element = this.getGaugeElement();

    assert.strictEqual(element.getAttribute('tabindex'), '0', 'tabindex');
    assert.strictEqual(element.getAttribute('role'), 'application', 'role');
    assert.strictEqual(element.getAttribute('aria-roledescription'), 'gauge', 'role description');
    assert.strictEqual(element.getAttribute('aria-description'), GAUGE_INSTRUCTIONS, 'instructions');
});

QUnit.test('linear gauge element is a focusable application with instructions', function(assert) {
    this.createLinearGauge();
    const element = this.getGaugeElement();

    assert.strictEqual(element.getAttribute('tabindex'), '0', 'tabindex');
    assert.strictEqual(element.getAttribute('aria-roledescription'), 'gauge', 'role description');
});

QUnit.test('bar gauge element is a focusable application with instructions', function(assert) {
    this.createBarGauge();
    const element = this.getGaugeElement();

    assert.strictEqual(element.getAttribute('tabindex'), '0', 'tabindex');
    assert.strictEqual(element.getAttribute('role'), 'application', 'role');
    assert.strictEqual(element.getAttribute('aria-roledescription'), 'bar gauge', 'role description');
    assert.strictEqual(element.getAttribute('aria-description'), BAR_GAUGE_INSTRUCTIONS, 'instructions');
});

QUnit.test('keyboardNavigation.enabled false leaves the gauge out of the tab order, turning it on at runtime brings it back', function(assert) {
    const gauge = this.createCircularGauge({ keyboardNavigation: { enabled: false } });
    const element = this.getGaugeElement();
    assert.strictEqual(element.getAttribute('tabindex'), null, 'not focusable while turned off');
    assert.strictEqual(this.$container.find(LIVE_REGION_SELECTOR).length, 0, 'no live region while turned off');

    gauge.option('keyboardNavigation.enabled', true);

    assert.strictEqual(element.getAttribute('tabindex'), '0', 'focusable once turned on');
    assert.strictEqual(this.$container.find(LIVE_REGION_SELECTOR).length, 1, 'live region once turned on');
});

QUnit.test('disabled bar gauge is removed from the tab order and comes back when enabled', function(assert) {
    const gauge = this.createBarGauge();
    const element = this.getGaugeElement();

    gauge.option('disabled', true);
    assert.strictEqual(element.getAttribute('tabindex'), null, 'not focusable while disabled');

    gauge.option('disabled', false);
    assert.strictEqual(element.getAttribute('tabindex'), '0', 'focusable after enabling');
});

QUnit.test('label is the title until the gauge is focused, then the scale and the values', function(assert) {
    this.createCircularGauge();
    const element = this.getGaugeElement();
    assert.strictEqual(element.getAttribute('aria-label'), 'Speed', 'label before focus');

    this.focusGauge();

    assert.strictEqual(element.getAttribute('aria-label'), 'Speed. Scale from 0 to 100. Value: 75. Subvalues: 40, 90', 'label after focus');
});

QUnit.test('label of a gauge without a title is the default gauge name', function(assert) {
    this.createCircularGauge({ title: '' });

    assert.strictEqual(this.getGaugeElement().getAttribute('aria-label'), 'Gauge');
});

QUnit.test('scale bounds in the summary use the scale label format', function(assert) {
    this.createLinearGauge({ scale: { startValue: 0, endValue: 1, label: { format: 'percent' } }, value: 0.5, subvalues: [] });

    this.focusGauge();

    assert.strictEqual(this.getGaugeElement().getAttribute('aria-label'), 'Speed. Scale from 0% to 100%. Value: 0.5');
});

QUnit.test('bar gauge summary names the scale and the number of bars', function(assert) {
    this.createBarGauge();

    this.focusGauge();

    assert.strictEqual(this.getGaugeElement().getAttribute('aria-label'), 'Sales. Scale from 0 to 100. Bars: 3');
});

QUnit.test('accessibility.description follows the title before focus and the generated label after it', function(assert) {
    this.createBarGauge({ accessibility: { description: 'Sales by region' } });
    assert.strictEqual(this.getGaugeElement().getAttribute('aria-label'), 'Sales. Sales by region', 'label before focus');

    this.focusGauge();

    assert.strictEqual(this.getGaugeElement().getAttribute('aria-label'), 'Sales. Scale from 0 to 100. Bars: 3. Sales by region', 'label after focus');
});

QUnit.module('Indicator navigation', moduleSetup);

QUnit.test('ArrowRight announces the value, then the subvalues; the last one stays put', function(assert) {
    this.createCircularGauge();
    this.focusGauge();

    assert.deepEqual(this.pressKeys(['right', 'right', 'right', 'right']), [
        'Value: 75, 1 of 3',
        'Subvalue: 40, 2 of 3',
        'Subvalue: 90, 3 of 3',
        'Subvalue: 90, 3 of 3 '
    ]);
});

QUnit.test('Home and End move to the first and the last indicator, ArrowLeft goes back', function(assert) {
    this.createLinearGauge();
    this.focusGauge();

    assert.deepEqual(this.pressKeys(['right', 'end', 'left', 'home']), [
        'Value: 75, 1 of 3',
        'Subvalue: 90, 3 of 3',
        'Subvalue: 40, 2 of 3',
        'Value: 75, 1 of 3'
    ]);
});

QUnit.test('gauge without subvalues has the value as its only item', function(assert) {
    this.createCircularGauge({ subvalues: [] });
    this.focusGauge();

    assert.deepEqual(this.pressKeys(['right', 'right']), ['Value: 75, 1 of 1', 'Value: 75, 1 of 1 ']);
});

QUnit.test('Escape removes the focus ring, the next arrow key shows it again on the same indicator', function(assert) {
    this.createCircularGauge();
    this.focusGauge();
    this.pressKeys(['right', 'right']);
    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 1, 'ring while an indicator is focused');

    this.pressKey('escape');
    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 0, 'no ring after Escape');

    this.pressKey('right');
    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 1, 'ring again');
    assert.strictEqual(this.getAnnouncement(), 'Subvalue: 40, 2 of 3 ', 'the same indicator');
});

QUnit.test('bar gauge: arrows move between bars and announce the legend text with the value', function(assert) {
    this.createBarGauge({ legend: { visible: true, customizeText: (arg) => `Region ${arg.item.index + 1}` } });
    this.focusGauge();

    assert.deepEqual(this.pressKeys(['right', 'right', 'end', 'home']), [
        'Region 1, 20, 1 of 3',
        'Region 2, 75, 2 of 3',
        'Region 3, 50, 3 of 3',
        'Region 1, 20, 1 of 3'
    ]);
});

QUnit.test('bar gauge without a legend announces the value only', function(assert) {
    this.createBarGauge();
    this.focusGauge();

    assert.deepEqual(this.pressKeys(['right', 'right']), ['20, 1 of 3', '75, 2 of 3']);
});

QUnit.test('bar gauge legend with the default text adds nothing to the value', function(assert) {
    this.createBarGauge({ legend: { visible: true } });
    this.focusGauge();

    assert.deepEqual(this.pressKeys(['right']), ['20, 1 of 3']);
});

QUnit.test('bar gauge with more bars than it can draw leaves the undrawn bars out of navigation and the summary', function(assert) {
    const BAR_COUNT = 150;
    this.createBarGauge({ values: Array(BAR_COUNT).fill(10) });
    const drawnBarCount = this.$container.find('.dxg-tracker path').length;
    this.focusGauge();

    assert.ok(drawnBarCount > 0 && drawnBarCount < BAR_COUNT, 'only some of the bars fit');
    assert.strictEqual(this.getGaugeElement().getAttribute('aria-label'), `Sales. Scale from 0 to 100. Bars: ${drawnBarCount}`, 'summary');
    assert.deepEqual(this.pressKeys(['right', 'end']), ['10, 1 of ' + drawnBarCount, `10, ${drawnBarCount} of ${drawnBarCount}`], 'navigation');
});

QUnit.test('bar gauge value change keeps the focused bar and moves its ring', function(assert) {
    const gauge = this.createBarGauge();
    this.focusGauge();
    this.pressKeys(['right', 'right']);
    const ringBefore = this.getRingLine(FOCUS_RING_SELECTOR).getAttribute('d');

    gauge.values([20, 95, 50]);

    const ringAfter = this.getRingLine(FOCUS_RING_SELECTOR);
    assert.ok(ringAfter, 'the ring is still drawn');
    assert.notStrictEqual(ringAfter.getAttribute('d'), ringBefore, 'the ring follows the new bar length');
    this.pressKey('right');
    assert.strictEqual(this.getAnnouncement(), '50, 3 of 3', 'navigation goes on from the same bar');
});

QUnit.test('announcements are taken from the localization dictionary', function(assert) {
    const locale = localization.locale();
    localization.loadMessages({ xx: { 'vizGauge-value': 'Wert {0}', 'vizChart-pointPosition': '{0} von {1}' } });
    localization.locale('xx');
    try {
        this.createCircularGauge({ subvalues: [] });
        this.focusGauge();
        this.pressKey('right');

        assert.strictEqual(this.getAnnouncement(), 'Wert 75, 1 von 1');
    } finally {
        localization.locale(locale);
    }
});

const visibleFixtureSetup = $.extend({}, moduleSetup, {
    beforeEach: function() {
        moduleSetup.beforeEach.call(this);
        $('#qunit-fixture').addClass('qunit-fixture-visible');
    },
    afterEach: function() {
        $('#qunit-fixture').removeClass('qunit-fixture-visible');
    }
});

QUnit.module('Tooltip', visibleFixtureSetup);

QUnit.test('focused indicator shows its gauge tooltip, Escape hides it', function(assert) {
    const shownTargets = [];
    let hiddenCount = 0;
    this.createCircularGauge({
        tooltip: { enabled: true },
        onTooltipShown: (e) => shownTargets.push(`${e.target.type} ${e.target.index}`),
        onTooltipHidden: () => { hiddenCount += 1; }
    });
    this.focusGauge();

    this.pressKey('right');
    assert.deepEqual(shownTargets, ['value-indicator undefined'], 'tooltip of the value');
    assert.strictEqual($('.dxg-tooltip').text(), '75', 'tooltip text of the value');

    this.pressKey('right');
    assert.deepEqual(shownTargets, ['value-indicator undefined', 'subvalue-indicator 0'], 'tooltip of the first subvalue');
    assert.strictEqual($('.dxg-tooltip').text(), '40', 'tooltip text of the first subvalue');

    this.pressKey('escape');
    assert.strictEqual(hiddenCount, 2, 'hidden once for the value and once after Escape');
});

QUnit.test('turning keyboard navigation off hides the tooltip of the focused indicator', function(assert) {
    let hiddenCount = 0;
    const gauge = this.createCircularGauge({ tooltip: { enabled: true }, onTooltipHidden: () => { hiddenCount += 1; } });
    this.focusGauge();
    this.pressKey('right');

    gauge.option('keyboardNavigation.enabled', false);

    assert.strictEqual(hiddenCount, 1);
});

QUnit.test('bar gauge: focused bar shows its tooltip', function(assert) {
    const shownIndexes = [];
    this.createBarGauge({ tooltip: { enabled: true }, onTooltipShown: (e) => shownIndexes.push(e.target.index) });
    this.focusGauge();

    this.pressKeys(['right', 'end']);

    assert.deepEqual(shownIndexes, [0, 2], 'tooltips of the first and the last bar');
    assert.strictEqual($('.dxg-tooltip').text(), '50', 'tooltip text of the last bar');
});

QUnit.module('Focus ring', visibleFixtureSetup);

QUnit.test('ring of a needle is a rectangle 3px outside the needle box', function(assert) {
    this.createCircularGauge({ subvalues: [] });
    this.focusGauge();
    this.pressKey('right');

    this.checkRingAroundBox(assert, FOCUS_RING_SELECTOR, this.$container.find('.dxg-value-indicator').get(0));
});

QUnit.test('ring of a circular range bar follows its outer arc 3px outside', function(assert) {
    this.createCircularGauge({ subvalues: [], valueIndicator: { type: 'rangeBar' } });
    this.focusGauge();
    this.pressKey('right');

    this.checkRingAroundArc(assert, this.$container.find('.dxg-value-indicator .dxg-main-bar').get(0));
});

QUnit.test('ring of a linear range bar surrounds the value part of the bar, not its background and text', function(assert) {
    this.createLinearGauge({ subvalues: [], valueIndicator: { type: 'rangeBar', backgroundColor: '#cccccc', text: { indent: 10 } } });
    this.focusGauge();
    this.pressKey('right');
    const bar = this.$container.find('.dxg-value-indicator .dxg-main-bar').get(0);
    const indicatorBox = this.$container.find('.dxg-value-indicator').get(0).getBoundingClientRect();
    const barBox = bar.getBoundingClientRect();
    assert.ok(indicatorBox.width > barBox.width, 'the background and the text make the indicator wider than the value part');

    this.checkRingAroundEdge(assert, FOCUS_RING_SELECTOR, this.findVisibleEdge(bar, this.getCenter(bar), UP), UP);
    const rightEdge = this.findVisibleEdge(bar, this.getCenter(bar), { x: 1, y: 0 });
    assert.ok(this.isInStroke(this.getRingLine(FOCUS_RING_SELECTOR), this.shiftPoint(rightEdge, { x: 1, y: 0 }, FOCUS_RING_LINE_DISTANCE)), 'the ring line runs 3px right of the value part');
});

QUnit.test('ring of a bar gauge bar follows its outer arc 3px outside', function(assert) {
    this.createBarGauge({ values: [75] });
    this.focusGauge();
    this.pressKey('right');

    this.checkRingAroundArc(assert, this.$container.find('.dxbg-bars path').get(1));
});
