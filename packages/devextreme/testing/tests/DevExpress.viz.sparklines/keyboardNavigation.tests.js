import $ from 'jquery';
import keyboardMock from '../../helpers/keyboardMock.js';
import { getActiveElement, getRootNode } from '../../helpers/shadowDom.js';
import dxSparkline from 'viz/sparkline';
import dxBullet from 'viz/bullet';

const SPARKLINE_LIVE_REGION_SELECTOR = '.dxsl-live-region';
const SPARKLINE_FOCUS_RING_SELECTOR = '.dxsl-focus-ring';
const FOCUS_RING_LINE_DISTANCE = 3;
const EDGE_SEARCH_STEP = 0.25;
const EDGE_SEARCH_LIMIT = 200;
const UP = { x: 0, y: -1 };

const SPARKLINE_INSTRUCTIONS = 'Use arrow keys to move between points, Home and End to jump to the first and last point, Escape to clear.';

const MONTHLY_SALES = [
    { month: 'Jan', sales: 5 },
    { month: 'Feb', sales: 9 },
    { month: 'Mar', sales: 2 },
    { month: 'Apr', sales: 7 }
];

QUnit.testStart(function() {
    $('#qunit-fixture').html('<div id="sparklineContainer"></div>');
    $('#sparklineContainer').css({
        width: '200px',
        height: '40px'
    });
});

const moduleSetup = {
    beforeEach: function() {
        this.$container = $('#sparklineContainer');
    },
    createSparkline: function(options) {
        return new dxSparkline(this.$container, $.extend({
            dataSource: MONTHLY_SALES,
            argumentField: 'month',
            valueField: 'sales'
        }, options));
    },
    createBullet: function(options) {
        return new dxBullet(this.$container, $.extend({
            value: 75,
            target: 80,
            startScaleValue: 0,
            endScaleValue: 100
        }, options));
    },
    getElement: function() {
        return this.$container.get(0);
    },
    focusElement: function() {
        this.getElement().focus();
    },
    pressKey: function(key, options) {
        keyboardMock(getActiveElement()).keyDown(key, options);
    },
    dispatchKeyDown: function(key) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        getActiveElement().dispatchEvent(event);
        return event;
    },
    pressKeys: function(keys) {
        return keys.map((key) => {
            this.pressKey(key);
            return this.getAnnouncement();
        });
    },
    getAnnouncement: function() {
        return this.$container.find(SPARKLINE_LIVE_REGION_SELECTOR).text();
    },
    getCenter: function(element) {
        const rect = element.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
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
    getStrokedShapes: function() {
        return this.$container.find(SPARKLINE_FOCUS_RING_SELECTOR).find('rect, circle, path').toArray()
            .filter((shape) => shape.getAttribute('stroke') && shape.getAttribute('stroke') !== 'none');
    },
    checkRingAroundEdge: function(assert, edge, direction) {
        const shapes = this.getStrokedShapes();
        assert.ok(edge, 'the element edge is found');
        const pointInsideEdge = this.shiftPoint(edge, direction, -EDGE_SEARCH_STEP);
        assert.deepEqual(
            shapes.filter((shape) => this.isInStroke(shape, pointInsideEdge)),
            [],
            'the ring leaves the element edge uncovered'
        );
        assert.ok(
            shapes.some((shape) => this.isInStroke(shape, this.shiftPoint(edge, direction, FOCUS_RING_LINE_DISTANCE))),
            'the ring line runs 3px away from the element edge'
        );
    }
};

QUnit.module('Sparkline element', moduleSetup);

QUnit.test('sparkline element is a focusable application with instructions', function(assert) {
    this.createSparkline();
    const element = this.getElement();

    assert.strictEqual(element.getAttribute('tabindex'), '0', 'tabindex');
    assert.strictEqual(element.getAttribute('role'), 'application', 'role');
    assert.strictEqual(element.getAttribute('aria-roledescription'), 'sparkline', 'role description');
    assert.strictEqual(element.getAttribute('aria-description'), SPARKLINE_INSTRUCTIONS, 'instructions');
});

QUnit.test('label is the default name until the sparkline is focused, then the type, the point count and the extremes', function(assert) {
    this.createSparkline();
    const element = this.getElement();
    assert.strictEqual(element.getAttribute('aria-label'), 'Sparkline', 'label before focus');

    this.focusElement();

    assert.strictEqual(element.getAttribute('aria-label'), 'Type: line. Points: 4. Minimum 2, maximum 9. First 5, last 7', 'label after focus');
});

QUnit.test('win-loss sparkline summary names its type and the original values', function(assert) {
    this.createSparkline({ type: 'winloss', winlossThreshold: 6 });

    this.focusElement();

    assert.strictEqual(this.getElement().getAttribute('aria-label'), 'Type: win-loss. Points: 4. Minimum 2, maximum 9. First 5, last 7');
});

QUnit.test('empty sparkline summary names its type and no points', function(assert) {
    this.createSparkline({ dataSource: [] });

    this.focusElement();

    assert.strictEqual(this.getElement().getAttribute('aria-label'), 'Type: line. Points: 0');
});

QUnit.test('keyboardNavigation.enabled false leaves the sparkline out of the tab order', function(assert) {
    const sparkline = this.createSparkline({ keyboardNavigation: { enabled: false } });
    assert.strictEqual(this.getElement().getAttribute('tabindex'), null, 'not focusable while turned off');

    sparkline.option('keyboardNavigation.enabled', true);

    assert.strictEqual(this.getElement().getAttribute('tabindex'), '0', 'focusable once turned on');
});

QUnit.module('Sparkline point navigation', moduleSetup);

QUnit.test('ArrowRight announces the points with their marks; the last point stays put', function(assert) {
    this.createSparkline();
    this.focusElement();

    assert.deepEqual(this.pressKeys(['right', 'right', 'right', 'right', 'right']), [
        'Jan, 5, first, 1 of 4',
        'Feb, 9, maximum, 2 of 4',
        'Mar, 2, minimum, 3 of 4',
        'Apr, 7, last, 4 of 4',
        'Apr, 7, last, 4 of 4 '
    ]);
});

QUnit.test('Home and End move to the first and the last point, ArrowLeft goes back', function(assert) {
    this.createSparkline();
    this.focusElement();

    assert.deepEqual(this.pressKeys(['right', 'end', 'left', 'home']), [
        'Jan, 5, first, 1 of 4',
        'Apr, 7, last, 4 of 4',
        'Mar, 2, minimum, 3 of 4',
        'Jan, 5, first, 1 of 4'
    ]);
});

QUnit.test('sparkline of plain numbers announces values without the generated arguments', function(assert) {
    this.createSparkline({ dataSource: [3, 1, 4], argumentField: undefined, valueField: undefined });
    this.focusElement();

    assert.deepEqual(this.pressKeys(['right', 'right']), ['3, first, 1 of 3', '1, minimum, 2 of 3']);
});

QUnit.test('win-loss point announces its original value, not the win or loss bar height', function(assert) {
    this.createSparkline({ type: 'winloss', winlossThreshold: 6 });
    this.focusElement();

    assert.deepEqual(this.pressKeys(['right', 'right']), ['Jan, 5, first, 1 of 4', 'Feb, 9, maximum, 2 of 4']);
});

QUnit.test('values use the tooltip format', function(assert) {
    this.createSparkline({ tooltip: { format: { type: 'fixedPoint', precision: 1 } } });
    this.focusElement();

    assert.deepEqual(this.pressKeys(['right']), ['Jan, 5.0, first, 1 of 4']);
});

QUnit.test('data source change keeps the focused point by its place', function(assert) {
    const sparkline = this.createSparkline();
    this.focusElement();
    this.pressKeys(['right', 'right']);

    sparkline.option('dataSource', [{ month: 'Jan', sales: 1 }, { month: 'Feb', sales: 3 }, { month: 'Mar', sales: 2 }]);
    this.pressKey('right');

    assert.strictEqual(this.getAnnouncement(), 'Mar, 2, last, 3 of 3');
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

QUnit.module('Sparkline tooltip', visibleFixtureSetup);

QUnit.test('focused point shows the sparkline tooltip, Escape hides it', function(assert) {
    let shownCount = 0;
    let hiddenCount = 0;
    this.createSparkline({
        onTooltipShown: () => { shownCount += 1; },
        onTooltipHidden: () => { hiddenCount += 1; }
    });
    this.focusElement();

    this.pressKeys(['right', 'right']);
    assert.strictEqual(shownCount, 1, 'the tooltip is shown once for the whole sparkline');

    this.pressKey('escape');
    assert.strictEqual(hiddenCount, 1, 'the tooltip is hidden after Escape');
    assert.strictEqual(this.$container.find(SPARKLINE_FOCUS_RING_SELECTOR).length, 0, 'the ring is removed after Escape');
});

QUnit.module('Sparkline focus ring', visibleFixtureSetup);

QUnit.test('ring of a line point without a marker is a dot in the line color inside a circle', function(assert) {
    this.createSparkline({ showMinMax: false, showFirstLast: false, lineColor: '#123456' });
    this.focusElement();
    this.pressKeys(['right', 'right']);
    const circles = this.$container.find(SPARKLINE_FOCUS_RING_SELECTOR).find('circle').toArray();
    const dot = circles.find((circle) => circle.getAttribute('fill') === '#123456');

    assert.ok(dot, 'a dot in the line color');
    assert.deepEqual(
        circles.map((circle) => [circle.getAttribute('cx'), circle.getAttribute('cy')]),
        circles.map(() => [dot.getAttribute('cx'), dot.getAttribute('cy')]),
        'the ring is centered on the dot'
    );
});

QUnit.test('ring of a bar is a rectangle 3px outside the bar', function(assert) {
    const sparkline = this.createSparkline({ type: 'bar' });
    this.focusElement();
    this.pressKeys(['right', 'right']);
    const bar = sparkline._series.getPoints()[1].graphic.element;

    this.checkRingAroundEdge(assert, this.findVisibleEdge(bar, this.getCenter(bar), UP), UP);
});

QUnit.module('Bullet', moduleSetup);

QUnit.test('bullet element is a focusable image named by its value, target and scale', function(assert) {
    this.createBullet();
    const element = this.getElement();

    assert.strictEqual(element.getAttribute('tabindex'), '0', 'tabindex');
    assert.strictEqual(element.getAttribute('role'), 'img', 'role');
    assert.strictEqual(element.getAttribute('aria-roledescription'), 'bullet chart', 'role description');
    assert.strictEqual(element.getAttribute('aria-label'), 'Value: 75. Target: 80. Scale from 0 to 100', 'label');
});

QUnit.test('bullet label follows the value and the tooltip format', function(assert) {
    const bullet = this.createBullet({ tooltip: { format: { type: 'fixedPoint', precision: 1 } } });

    bullet.option('value', 60);

    assert.strictEqual(this.getElement().getAttribute('aria-label'), 'Value: 60.0. Target: 80.0. Scale from 0.0 to 100.0');
});

QUnit.test('accessibility.description follows the bullet label', function(assert) {
    this.createBullet({ accessibility: { description: 'Sales against the plan' } });

    assert.strictEqual(this.getElement().getAttribute('aria-label'), 'Value: 75. Target: 80. Scale from 0 to 100. Sales against the plan');
});

QUnit.test('disabled bullet is removed from the tab order', function(assert) {
    const bullet = this.createBullet();

    bullet.option('disabled', true);

    assert.strictEqual(this.getElement().getAttribute('tabindex'), null, 'not focusable while disabled');
    assert.strictEqual(this.getElement().getAttribute('role'), null, 'no role while disabled');
});

QUnit.module('Bullet tooltip', visibleFixtureSetup);

QUnit.test('focus shows the bullet tooltip, Escape hides it, leaving keeps it hidden', function(assert) {
    let shownCount = 0;
    let hiddenCount = 0;
    this.createBullet({
        onTooltipShown: () => { shownCount += 1; },
        onTooltipHidden: () => { hiddenCount += 1; }
    });

    this.focusElement();
    assert.strictEqual(shownCount, 1, 'shown on focus');

    this.pressKey('escape');
    assert.strictEqual(hiddenCount, 1, 'hidden after Escape');

    this.getElement().blur();
    assert.strictEqual(hiddenCount, 1, 'not hidden twice');
});

QUnit.test('leaving the bullet hides its tooltip', function(assert) {
    let hiddenCount = 0;
    this.createBullet({ onTooltipHidden: () => { hiddenCount += 1; } });
    this.focusElement();

    this.getElement().blur();

    assert.strictEqual(hiddenCount, 1);
});

QUnit.test('turning keyboard navigation off hides the tooltip shown by focus', function(assert) {
    let hiddenCount = 0;
    const bullet = this.createBullet({ onTooltipHidden: () => { hiddenCount += 1; } });
    this.focusElement();

    bullet.option('keyboardNavigation.enabled', false);

    assert.strictEqual(hiddenCount, 1);
});

QUnit.test('Escape hides the shown tooltip and is left to the page once the tooltip is hidden', function(assert) {
    this.createBullet();
    this.focusElement();

    assert.strictEqual(this.dispatchKeyDown('Escape').defaultPrevented, true, 'Escape that hides the tooltip');
    assert.strictEqual(this.dispatchKeyDown('Escape').defaultPrevented, false, 'Escape with nothing to hide');
});

QUnit.test('disposing a focused bullet with its tooltip shown removes its keyboard attributes', function(assert) {
    let shownCount = 0;
    const bullet = this.createBullet({ onTooltipShown: () => { shownCount += 1; } });
    this.focusElement();
    assert.strictEqual(shownCount, 1, 'the tooltip is shown');

    bullet.dispose();

    assert.strictEqual(this.getElement().getAttribute('role'), null, 'role removed');
    assert.strictEqual(this.getElement().getAttribute('tabindex'), null, 'tabindex removed');
});
