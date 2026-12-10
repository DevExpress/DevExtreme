import $ from 'jquery';
import keyboardMock from '../../helpers/keyboardMock.js';
import { getActiveElement, getRootNode } from '../../helpers/shadowDom.js';
import dxRangeSelector from 'viz/range_selector';

const FOCUS_RING_SELECTOR = '.dxrs-focus-ring';
const THUMB_SELECTOR = '[role="slider"]';
const FOCUS_RING_LINE_DISTANCE = 3;
const EDGE_SEARCH_STEP = 0.25;
const EDGE_SEARCH_LIMIT = 200;
const UP = { x: 0, y: -1 };
const LEFT = { x: -1, y: 0 };
const RIGHT = { x: 1, y: 0 };
const SLIDER_ANIMATION_WAIT = 600;

QUnit.testStart(function() {
    $('#qunit-fixture').html('<div id="rangeSelectorContainer"></div>');
    $('#rangeSelectorContainer').css({
        width: '400px',
        height: '160px'
    });
});

const moduleSetup = {
    beforeEach: function() {
        this.$container = $('#rangeSelectorContainer');
    },
    createRangeSelector: function(options) {
        return new dxRangeSelector(this.$container, $.extend({
            scale: { startValue: 0, endValue: 100 },
            behavior: { animationEnabled: false }
        }, options));
    },
    getElement: function() {
        return this.$container.get(0);
    },
    getThumbs: function() {
        return this.$container.find(THUMB_SELECTOR).toArray();
    },
    getThumbState: function(thumb) {
        return ['aria-label', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext']
            .map((name) => thumb.getAttribute(name))
            .join(' | ');
    },
    getThumbStates: function() {
        return this.getThumbs().map((thumb) => this.getThumbState(thumb));
    },
    focusThumb: function(index) {
        this.getThumbs()[index].focus();
    },
    pressKey: function(key) {
        keyboardMock(getActiveElement()).keyDown(key);
    },
    pressKeys: function(rangeSelector, keys) {
        return keys.map((key) => {
            this.pressKey(key);
            return rangeSelector.getValue().map((value) => value.valueOf());
        });
    },
    dispatchKeyDown: function(key) {
        const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
        getActiveElement().dispatchEvent(event);
        return event;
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
        return this.$container.find(FOCUS_RING_SELECTOR).find('rect').toArray()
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
    },
    getMarkerArea: function(rangeSelector, index) {
        return rangeSelector._slidersController.getTrackerTargets().sliders[index]._marker._area.element;
    }
};

QUnit.module('Range selector group', moduleSetup);

QUnit.test('range selector element is a group named by the default label and the selected range, and is not a tab stop itself', function(assert) {
    this.createRangeSelector({ value: [20, 60] });
    const element = this.getElement();

    assert.strictEqual(element.getAttribute('role'), 'group', 'role');
    assert.strictEqual(element.getAttribute('aria-label'), 'Range selector. Selected range from 20 to 60', 'label');
    assert.strictEqual(element.getAttribute('tabindex'), null, 'the element itself is not a tab stop');
});

QUnit.test('title names the group', function(assert) {
    this.createRangeSelector({ title: 'Price', value: [20, 60] });

    assert.strictEqual(this.getElement().getAttribute('aria-label'), 'Price. Selected range from 20 to 60');
});

QUnit.test('accessibility.description follows the group label', function(assert) {
    this.createRangeSelector({ value: [20, 60], accessibility: { description: 'Price filter' } });

    assert.strictEqual(this.getElement().getAttribute('aria-label'), 'Range selector. Selected range from 20 to 60. Price filter');
});

QUnit.test('group label follows the value set through the API', function(assert) {
    const rangeSelector = this.createRangeSelector();

    rangeSelector.setValue([35, 45]);

    assert.strictEqual(this.getElement().getAttribute('aria-label'), 'Range selector. Selected range from 35 to 45');
});

QUnit.test('range selector without a scale names the group without a range and has no thumbs', function(assert) {
    this.createRangeSelector({ scale: {} });

    assert.strictEqual(this.getElement().getAttribute('aria-label'), 'Range selector', 'label');
    assert.strictEqual(this.getThumbs().length, 0, 'no thumbs');
});

QUnit.module('Range selector thumbs', moduleSetup);

QUnit.test('two thumbs are sliders in the tab order, each limited by the other one', function(assert) {
    this.createRangeSelector({ value: [20, 60] });
    const thumbs = this.getThumbs();

    assert.deepEqual(thumbs.map((thumb) => thumb.getAttribute('tabindex')), ['0', '0'], 'both thumbs are tab stops');
    assert.deepEqual(this.getThumbStates(), [
        'Start | 0 | 60 | 20 | 20',
        'End | 20 | 100 | 60 | 60'
    ]);
});

QUnit.test('thumbs follow the value set through the API', function(assert) {
    const rangeSelector = this.createRangeSelector();

    rangeSelector.setValue([35, 45]);

    assert.deepEqual(this.getThumbStates(), [
        'Start | 0 | 45 | 35 | 35',
        'End | 35 | 100 | 45 | 45'
    ]);
});

QUnit.test('thumb value text uses the slider marker format and customizeText', function(assert) {
    this.createRangeSelector({
        value: [20, 60],
        sliderMarker: {
            format: { type: 'fixedPoint', precision: 1 },
            customizeText: (info) => `USD ${info.valueText}`
        }
    });

    assert.deepEqual(this.getThumbs().map((thumb) => thumb.getAttribute('aria-valuetext')), ['USD 20.0', 'USD 60.0']);
});

QUnit.test('date thumb names the month that the slider marker leaves to the scale markers', function(assert) {
    this.createRangeSelector({
        scale: { startValue: new Date(2024, 0, 1), endValue: new Date(2024, 11, 31) }
    });
    const markerTexts = this.$container.find('.slider-marker text').toArray().map((text) => text.textContent);

    assert.deepEqual(markerTexts, ['1', '31'], 'the slider markers show the day only');
    assert.deepEqual(this.getThumbStates(), [
        `Start | ${new Date(2024, 0, 1).getTime()} | ${new Date(2024, 11, 31).getTime()} | ${new Date(2024, 0, 1).getTime()} | January 1`,
        `End | ${new Date(2024, 0, 1).getTime()} | ${new Date(2024, 11, 31).getTime()} | ${new Date(2024, 11, 31).getTime()} | December 31`
    ]);
    assert.strictEqual(this.getElement().getAttribute('aria-label'), 'Range selector. Selected range from January 1 to December 31', 'group label');
});

QUnit.test('date thumb keeps the slider marker format set by the user', function(assert) {
    this.createRangeSelector({
        scale: { startValue: new Date(2024, 0, 1), endValue: new Date(2024, 11, 31) },
        sliderMarker: { format: 'shortDate' }
    });

    assert.deepEqual(this.getThumbs().map((thumb) => thumb.getAttribute('aria-valuetext')), ['1/1/2024', '12/31/2024']);
});

QUnit.test('discrete thumb reports the category position as its value', function(assert) {
    this.createRangeSelector({
        scale: { type: 'discrete', categories: ['A', 'B', 'C', 'D', 'E'] },
        value: ['B', 'D']
    });

    assert.deepEqual(this.getThumbStates(), [
        'Start | 0 | 3 | 1 | B',
        'End | 1 | 4 | 3 | D'
    ]);
});

QUnit.test('keyboardNavigation.enabled false leaves the thumbs out of the tab order', function(assert) {
    const rangeSelector = this.createRangeSelector({ keyboardNavigation: { enabled: false } });
    assert.strictEqual(this.getThumbs().length, 0, 'no sliders while turned off');
    assert.strictEqual(this.getElement().getAttribute('role'), null, 'no group while turned off');

    rangeSelector.option('keyboardNavigation.enabled', true);

    assert.strictEqual(this.getThumbs().length, 2, 'sliders once turned on');
});

QUnit.test('disabling the range selector takes the thumbs out of the tab order', function(assert) {
    const rangeSelector = this.createRangeSelector();

    rangeSelector.option('disabled', true);

    assert.strictEqual(this.getThumbs().length, 0, 'no sliders');
    assert.strictEqual(this.$container.find('[tabindex]').length, 0, 'no tab stops');
});

QUnit.module('Range selector keys', moduleSetup);

QUnit.test('arrows move the start thumb one scale tick, minor ticks included', function(assert) {
    const rangeSelector = this.createRangeSelector({ value: [20, 60] });
    this.focusThumb(0);

    assert.deepEqual(this.pressKeys(rangeSelector, ['right', 'up', 'left', 'down', 'down']), [
        [25, 60],
        [30, 60],
        [25, 60],
        [20, 60],
        [15, 60]
    ]);
});

QUnit.test('arrows move the end thumb one scale tick', function(assert) {
    const rangeSelector = this.createRangeSelector({ value: [20, 60] });
    this.focusThumb(1);

    assert.deepEqual(this.pressKeys(rangeSelector, ['right', 'left', 'left']), [
        [20, 65],
        [20, 60],
        [20, 55]
    ]);
});

QUnit.test('arrow from a value between ticks goes to the nearest tick in that direction', function(assert) {
    const rangeSelector = this.createRangeSelector({ value: [22, 60] });
    this.focusThumb(0);

    assert.deepEqual(this.pressKeys(rangeSelector, ['right']), [[25, 60]]);
});

QUnit.test('PageUp and PageDown move the thumb to the next major tick', function(assert) {
    const rangeSelector = this.createRangeSelector({ value: [25, 60] });
    this.focusThumb(0);

    assert.deepEqual(this.pressKeys(rangeSelector, ['pageup', 'pageup', 'pagedown', 'pagedown', 'pagedown']), [
        [30, 60],
        [40, 60],
        [30, 60],
        [20, 60],
        [10, 60]
    ]);
});

QUnit.test('Home and End move the thumb to its limits: the scale edge and the other thumb', function(assert) {
    const rangeSelector = this.createRangeSelector({ value: [20, 60] });
    this.focusThumb(0);
    const startThumbValues = this.pressKeys(rangeSelector, ['end', 'right', 'home']);
    this.focusThumb(1);

    assert.deepEqual(startThumbValues, [[60, 60], [60, 60], [0, 60]], 'start thumb');
    assert.deepEqual(this.pressKeys(rangeSelector, ['home', 'left', 'end']), [[0, 0], [0, 0], [0, 100]], 'end thumb');
});

QUnit.test('scale.minRange keeps the thumbs apart', function(assert) {
    const rangeSelector = this.createRangeSelector({ value: [20, 60], scale: { startValue: 0, endValue: 100, minRange: 30 } });
    this.focusThumb(0);

    assert.deepEqual(this.pressKeys(rangeSelector, ['end', 'right']), [[30, 60], [30, 60]]);
    assert.strictEqual(this.getThumbState(this.getThumbs()[0]), 'Start | 0 | 30 | 30 | 30', 'the start thumb maximum');
});

QUnit.test('scale.maxRange keeps the thumbs close', function(assert) {
    const rangeSelector = this.createRangeSelector({ value: [40, 60], scale: { startValue: 0, endValue: 100, maxRange: 30 } });
    this.focusThumb(1);

    assert.deepEqual(this.pressKeys(rangeSelector, ['end', 'right']), [[40, 70], [40, 70]]);
    assert.strictEqual(this.getThumbState(this.getThumbs()[1]), 'End | 40 | 70 | 70 | 70', 'the end thumb maximum');
});

QUnit.test('arrows move a discrete thumb to the next category', function(assert) {
    const rangeSelector = this.createRangeSelector({
        scale: { type: 'discrete', categories: ['A', 'B', 'C', 'D', 'E'] },
        value: ['B', 'D']
    });
    this.focusThumb(0);

    assert.deepEqual(this.pressKeys(rangeSelector, ['right', 'right', 'right', 'home']), [
        ['C', 'D'],
        ['D', 'D'],
        ['D', 'D'],
        ['A', 'D']
    ]);
});

QUnit.test('arrows move a date thumb one scale tick', function(assert) {
    const rangeSelector = this.createRangeSelector({
        scale: { startValue: new Date(2024, 0, 1), endValue: new Date(2024, 11, 31) }
    });
    this.focusThumb(0);

    assert.deepEqual(this.pressKeys(rangeSelector, ['right', 'pageup']), [
        [new Date(2024, 0, 15).getTime(), new Date(2024, 11, 31).getTime()],
        [new Date(2024, 2, 1).getTime(), new Date(2024, 11, 31).getTime()]
    ]);
    assert.strictEqual(this.getThumbs()[0].getAttribute('aria-valuetext'), 'March 1', 'value text');
});

QUnit.test('onValueChanged receives the keyboard event that moved the thumb', function(assert) {
    const valueChanged = sinon.spy();
    this.createRangeSelector({ value: [20, 60], onValueChanged: valueChanged });
    this.focusThumb(1);

    const event = this.dispatchKeyDown('ArrowLeft');

    assert.strictEqual(valueChanged.callCount, 1, 'raised once');
    assert.strictEqual(valueChanged.lastCall.args[0].event.originalEvent, event, 'the keyboard event');
    assert.deepEqual(valueChanged.lastCall.args[0].value, [20, 55], 'the new value');
    assert.deepEqual(valueChanged.lastCall.args[0].previousValue, [20, 60], 'the previous value');
});

QUnit.test('handled keys are taken from the page, other keys are left to it', function(assert) {
    this.createRangeSelector({ value: [20, 60] });
    this.focusThumb(0);

    assert.strictEqual(this.dispatchKeyDown('ArrowRight').defaultPrevented, true, 'ArrowRight');
    assert.strictEqual(this.dispatchKeyDown('PageDown').defaultPrevented, true, 'PageDown');
    assert.strictEqual(this.dispatchKeyDown('Tab').defaultPrevented, false, 'Tab');
    assert.strictEqual(this.dispatchKeyDown('Enter').defaultPrevented, false, 'Enter');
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

QUnit.module('Range selector focus ring', visibleFixtureSetup);

QUnit.test('focused thumb gets a ring 3px outside its slider marker', function(assert) {
    const rangeSelector = this.createRangeSelector({ value: [20, 60] });
    this.focusThumb(1);
    const marker = this.getMarkerArea(rangeSelector, 1);

    this.checkRingAroundEdge(assert, this.findVisibleEdge(marker, this.getCenter(marker), UP), UP);
});

QUnit.test('ring follows the thumb moved by a key after the move animation', function(assert) {
    const done = assert.async();
    const rangeSelector = this.createRangeSelector({ value: [20, 60], behavior: { animationEnabled: true } });
    const marker = this.getMarkerArea(rangeSelector, 0);

    setTimeout(() => {
        this.focusThumb(0);
        const markerLeftBeforeMove = marker.getBoundingClientRect().left;
        this.pressKey('pageup');

        setTimeout(() => {
            assert.ok(marker.getBoundingClientRect().left > markerLeftBeforeMove, 'the thumb has moved right');
            this.checkRingAroundEdge(assert, this.findVisibleEdge(marker, this.getCenter(marker), LEFT), LEFT);
            done();
        }, SLIDER_ANIMATION_WAIT);
    }, SLIDER_ANIMATION_WAIT);
});

QUnit.test('ring grows with the marker of the focused thumb when a value set through the API has more digits', function(assert) {
    const rangeSelector = this.createRangeSelector({ scale: { startValue: 0, endValue: 1000 }, value: [20, 60] });
    this.focusThumb(1);
    const marker = this.getMarkerArea(rangeSelector, 1);
    const markerWidthBefore = marker.getBoundingClientRect().width;

    rangeSelector.setValue([20, 600]);

    assert.ok(marker.getBoundingClientRect().width > markerWidthBefore, 'the marker is wider');
    this.checkRingAroundEdge(assert, this.findVisibleEdge(marker, this.getCenter(marker), RIGHT), RIGHT);
});

QUnit.test('leaving the thumb removes the ring', function(assert) {
    this.createRangeSelector();
    this.focusThumb(0);
    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 1, 'the ring is shown');

    this.getThumbs()[0].blur();

    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 0, 'the ring is removed');
});
