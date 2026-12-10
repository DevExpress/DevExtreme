import $ from 'jquery';
import keyboardMock from '../../helpers/keyboardMock.js';
import { getActiveElement, getRootNode } from '../../helpers/shadowDom.js';
import dxFunnel from 'viz/funnel';

const LIVE_REGION_SELECTOR = '.dxf-live-region';
const FOCUS_RING_SELECTOR = '.dxf-focus-ring';
const FOCUS_RING_LINE_DISTANCE = 3;
const FOCUS_RING_WIDTH = 2;
const EDGE_SEARCH_STEP = 0.25;
const EDGE_SEARCH_LIMIT = 300;
const UP = { x: 0, y: -1 };
const LEFT = { x: -1, y: 0 };

const FUNNEL_INSTRUCTIONS = 'Use arrow keys to move between items, Home and End to jump to the first and last item, Enter to click an item, Escape to clear.';

const PIPELINE = [
    { stage: 'Visits', count: 100 },
    { stage: 'Signups', count: 50 },
    { stage: 'Trials', count: 25 },
    { stage: 'Sales', count: 10 }
];

QUnit.testStart(function() {
    $('#qunit-fixture').html('<div id="funnelContainer"></div>');
    $('#funnelContainer').css({
        width: '400px',
        height: '300px'
    });
});

const moduleSetup = {
    beforeEach: function() {
        this.$container = $('#funnelContainer');
    },
    createFunnel: function(options) {
        return new dxFunnel(this.$container, $.extend({
            dataSource: PIPELINE,
            argumentField: 'stage',
            valueField: 'count'
        }, options));
    },
    getElement: function() {
        return this.$container.get(0);
    },
    focusElement: function() {
        this.getElement().focus();
    },
    pressKey: function(key) {
        keyboardMock(getActiveElement()).keyDown(key);
    },
    pressKeys: function(keys) {
        return keys.map((key) => {
            this.pressKey(key);
            return this.getAnnouncement();
        });
    },
    dispatchKeyDown: function(key) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        getActiveElement().dispatchEvent(event);
        return event;
    },
    getAnnouncement: function() {
        return this.$container.find(LIVE_REGION_SELECTOR).text();
    },
    getItemElement: function(funnel, argument) {
        return funnel.getAllItems().find((item) => item.argument === argument).element.element;
    },
    getLegendItems: function() {
        return this.$container.find('[role="button"]').toArray();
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
        return this.$container.find(FOCUS_RING_SELECTOR).find('path, rect').toArray()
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

QUnit.module('Funnel element', moduleSetup);

QUnit.test('funnel element is a focusable application with instructions', function(assert) {
    this.createFunnel();
    const element = this.getElement();

    assert.strictEqual(element.getAttribute('tabindex'), '0', 'tabindex');
    assert.strictEqual(element.getAttribute('role'), 'application', 'role');
    assert.strictEqual(element.getAttribute('aria-roledescription'), 'funnel chart', 'role description');
    assert.strictEqual(element.getAttribute('aria-description'), FUNNEL_INSTRUCTIONS, 'instructions');
});

QUnit.test('label is the title until the funnel is focused, then the title and the item count', function(assert) {
    this.createFunnel({ title: 'Sales pipeline' });
    const element = this.getElement();
    assert.strictEqual(element.getAttribute('aria-label'), 'Sales pipeline', 'label before focus');

    this.focusElement();

    assert.strictEqual(element.getAttribute('aria-label'), 'Sales pipeline. Items: 4', 'label after focus');
});

QUnit.test('keyboardNavigation.enabled false leaves the funnel out of the tab order', function(assert) {
    const funnel = this.createFunnel({ keyboardNavigation: { enabled: false } });
    assert.strictEqual(this.getElement().getAttribute('tabindex'), null, 'not focusable while turned off');

    funnel.option('keyboardNavigation.enabled', true);

    assert.strictEqual(this.getElement().getAttribute('tabindex'), '0', 'focusable once turned on');
});

QUnit.module('Funnel item navigation', moduleSetup);

QUnit.test('ArrowDown announces the items with their values and percents; the last item stays put', function(assert) {
    this.createFunnel();
    this.focusElement();

    assert.deepEqual(this.pressKeys(['down', 'down', 'down', 'down', 'down']), [
        'Visits: 100, 100%, 1 of 4',
        'Signups: 50, 50%, 2 of 4',
        'Trials: 25, 25%, 3 of 4',
        'Sales: 10, 10%, 4 of 4',
        'Sales: 10, 10%, 4 of 4 '
    ]);
});

QUnit.test('Home and End move to the first and the last item, ArrowUp goes back', function(assert) {
    this.createFunnel();
    this.focusElement();

    assert.deepEqual(this.pressKeys(['down', 'end', 'up', 'home']), [
        'Visits: 100, 100%, 1 of 4',
        'Sales: 10, 10%, 4 of 4',
        'Trials: 25, 25%, 3 of 4',
        'Visits: 100, 100%, 1 of 4'
    ]);
});

QUnit.test('inverted funnel is walked from the top item down', function(assert) {
    const funnel = this.createFunnel({ inverted: true });
    this.focusElement();

    assert.deepEqual(this.pressKeys(['down', 'down']), [
        'Sales: 10, 10%, 1 of 4',
        'Trials: 25, 25%, 2 of 4'
    ]);
    assert.ok(
        this.getItemElement(funnel, 'Sales').getBoundingClientRect().top < this.getItemElement(funnel, 'Trials').getBoundingClientRect().top,
        'the first announced item is drawn above the second one'
    );
});

QUnit.test('values use the tooltip format, percents its percent precision', function(assert) {
    this.createFunnel({ tooltip: { format: { type: 'fixedPoint', precision: 1, percentPrecision: 1 } } });
    this.focusElement();

    assert.deepEqual(this.pressKeys(['down']), ['Visits: 100.0, 100.0%, 1 of 4']);
});

QUnit.test('Enter raises onItemClick with the focused item and the keyboard event, and announces the new selection', function(assert) {
    const itemClick = sinon.spy((e) => e.item.select(true));
    this.createFunnel({ onItemClick: itemClick });
    this.focusElement();
    this.pressKeys(['down', 'down']);

    const event = this.dispatchKeyDown('Enter');

    assert.strictEqual(itemClick.callCount, 1, 'raised once');
    assert.strictEqual(itemClick.lastCall.args[0].item.argument, 'Signups', 'the focused item');
    assert.strictEqual(itemClick.lastCall.args[0].event.originalEvent, event, 'the keyboard event');
    assert.strictEqual(this.getAnnouncement(), 'Signups: 50, 50%, selected, 2 of 4', 'the selection is announced');
});

QUnit.test('Space raises onItemClick too', function(assert) {
    const itemClick = sinon.spy();
    this.createFunnel({ onItemClick: itemClick });
    this.focusElement();
    this.pressKeys(['down']);

    this.dispatchKeyDown(' ');

    assert.strictEqual(itemClick.callCount, 1);
});

QUnit.test('data source change keeps the focused item by its place', function(assert) {
    const funnel = this.createFunnel();
    this.focusElement();
    this.pressKeys(['down', 'down', 'down']);

    funnel.option('dataSource', [{ stage: 'Leads', count: 40 }, { stage: 'Deals', count: 20 }]);
    this.pressKey('up');

    assert.strictEqual(this.getAnnouncement(), 'Leads: 40, 100%, 1 of 2');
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

QUnit.module('Funnel tooltip and hover', visibleFixtureSetup);

QUnit.test('focused item is hovered and shows its tooltip, Escape clears both', function(assert) {
    const tooltipShown = sinon.spy();
    const tooltipHidden = sinon.spy();
    const funnel = this.createFunnel({ tooltip: { enabled: true }, onTooltipShown: tooltipShown, onTooltipHidden: tooltipHidden });
    this.focusElement();

    this.pressKeys(['down', 'down']);
    assert.deepEqual(funnel.getAllItems().map((item) => item.isHovered()), [false, true, false, false], 'the focused item is hovered');
    assert.strictEqual(tooltipShown.lastCall.args[0].item.argument, 'Signups', 'the tooltip of the focused item');
    const hiddenBeforeEscape = tooltipHidden.callCount;

    this.pressKey('esc');
    assert.deepEqual(funnel.getAllItems().map((item) => item.isHovered()), [false, false, false, false], 'no item is hovered');
    assert.strictEqual(tooltipHidden.callCount, hiddenBeforeEscape + 1, 'Escape hides the tooltip');
    assert.strictEqual(tooltipHidden.lastCall.args[0].item.argument, 'Signups', 'the hidden tooltip is of the focused item');
    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 0, 'the ring is removed');
});

QUnit.module('Funnel focus ring', visibleFixtureSetup);

QUnit.test('ring follows the slanted side of the item 3px outside it', function(assert) {
    const funnel = this.createFunnel();
    this.focusElement();
    this.pressKeys(['down', 'down']);
    const item = this.getItemElement(funnel, 'Signups');

    this.checkRingAroundEdge(assert, this.findVisibleEdge(item, this.getCenter(item), LEFT), LEFT);
});

QUnit.test('ring runs 3px above the top side of the item', function(assert) {
    const funnel = this.createFunnel();
    this.focusElement();
    this.pressKeys(['down', 'down']);
    const item = this.getItemElement(funnel, 'Signups');

    this.checkRingAroundEdge(assert, this.findVisibleEdge(item, this.getCenter(item), UP), UP);
});

QUnit.test('ring runs 3px outside the item border', function(assert) {
    const funnel = this.createFunnel({ item: { border: { visible: true, width: 6 } } });
    this.focusElement();
    this.pressKeys(['down', 'down']);
    const item = this.getItemElement(funnel, 'Signups');

    this.checkRingAroundEdge(assert, this.findVisibleEdge(item, this.getCenter(item), UP), UP);
});

QUnit.test('ring cuts a sharp corner of the item instead of running far past it', function(assert) {
    this.$container.css({ width: '100px', height: '300px' });
    const funnel = this.createFunnel({
        algorithm: 'dynamicHeight',
        dataSource: [{ stage: 'All', count: 1 }],
        margin: { top: 20, bottom: 20, left: 20, right: 20 }
    });
    this.focusElement();
    this.pressKeys(['down']);
    const cornerBottom = this.getItemElement(funnel, 'All').getBoundingClientRect().bottom;
    const ringBottom = Math.max(...this.getStrokedShapes().map((shape) => shape.getBoundingClientRect().bottom));

    assert.ok(ringBottom >= cornerBottom, 'the ring goes around the corner');
    assert.ok(ringBottom - cornerBottom < FOCUS_RING_LINE_DISTANCE, 'the ring stays near the corner');
});

QUnit.test('ring of an item at the canvas edge is drawn inside the canvas', function(assert) {
    const funnel = this.createFunnel({ title: { text: 'Pipeline', verticalAlignment: 'bottom' } });
    this.focusElement();
    this.pressKeys(['down']);
    const canvasTop = this.$container.find('svg').get(0).getBoundingClientRect().top;
    const item = this.getItemElement(funnel, 'Visits');
    const titleColor = getComputedStyle(this.$container.find('.dxf-title text').get(0)).fill;
    const ringLine = this.getStrokedShapes().find((shape) => getComputedStyle(shape).stroke === titleColor);

    assert.strictEqual(item.getBoundingClientRect().top, canvasTop, 'the item touches the top of the canvas');
    assert.ok(
        this.isInStroke(ringLine, { x: this.getCenter(item).x, y: canvasTop + FOCUS_RING_WIDTH / 2 }),
        'the ring line runs along the top of the canvas'
    );
});

QUnit.module('Funnel legend', visibleFixtureSetup);

QUnit.test('legend items are buttons, the first one is in the tab order', function(assert) {
    this.createFunnel({ legend: { visible: true } });

    assert.deepEqual(
        this.getLegendItems().map((item) => `${item.getAttribute('aria-label')}|${item.getAttribute('tabindex')}`),
        ['Visits|0', 'Signups|-1', 'Trials|-1', 'Sales|-1']
    );
});

QUnit.test('Enter on a legend item raises onLegendClick with its funnel item and the keyboard event', function(assert) {
    const legendClick = sinon.spy();
    const itemClick = sinon.spy();
    this.createFunnel({ legend: { visible: true }, onLegendClick: legendClick, onItemClick: itemClick });
    this.getLegendItems()[0].focus();
    this.pressKey('down');

    const event = this.dispatchKeyDown('Enter');

    assert.strictEqual(legendClick.callCount, 1, 'onLegendClick raised once');
    assert.strictEqual(legendClick.lastCall.args[0].item.argument, 'Signups', 'the funnel item of the legend item');
    assert.strictEqual(legendClick.lastCall.args[0].event.originalEvent, event, 'the keyboard event');
    assert.strictEqual(itemClick.callCount, 0, 'onItemClick is not raised');
});

QUnit.test('focused legend item hovers its funnel item, leaving the legend clears the hover', function(assert) {
    const funnel = this.createFunnel({ legend: { visible: true } });
    this.getLegendItems()[0].focus();
    this.pressKey('down');
    assert.deepEqual(funnel.getAllItems().map((item) => item.isHovered()), [false, true, false, false], 'the funnel item is hovered');

    getActiveElement().blur();

    assert.deepEqual(funnel.getAllItems().map((item) => item.isHovered()), [false, false, false, false], 'no item is hovered');
});
