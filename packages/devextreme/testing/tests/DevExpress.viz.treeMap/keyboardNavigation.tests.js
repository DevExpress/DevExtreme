import $ from 'jquery';
import keyboardMock from '../../helpers/keyboardMock.js';
import { getActiveElement, getRootNode } from '../../helpers/shadowDom.js';
import dxTreeMap from 'viz/tree_map';

const LIVE_REGION_SELECTOR = '.dxtm-live-region';
const FOCUS_RING_SELECTOR = '.dxtm-focus-ring';
const FOCUS_RING_LINE_DISTANCE = 3;
const FOCUS_RING_WIDTH = 2;
const EDGE_SEARCH_STEP = 0.25;
const EDGE_SEARCH_LIMIT = 300;
const RIGHT = { x: 1, y: 0 };

const TREE_MAP_INSTRUCTIONS = 'Use Up and Down Arrow keys to move between tiles of one level, Right Arrow to go to the first nested tile, Left Arrow to go to the parent tile, Home and End to jump to the first and last tile of the level, Enter to click a tile, Escape to clear.';

const REGIONS = [
    { name: 'Europe', items: [{ name: 'Spain', value: 40 }, { name: 'France', value: 30 }, { name: 'Italy', value: 20 }] },
    { name: 'Asia', items: [{ name: 'Japan', value: 50 }, { name: 'India', value: 25 }] },
    { name: 'Chile', value: 10 }
];

QUnit.testStart(function() {
    $('#qunit-fixture').html('<div id="treeMapContainer"></div>');
    $('#treeMapContainer').css({
        width: '400px',
        height: '300px'
    });
});

const moduleSetup = {
    beforeEach: function() {
        this.$container = $('#treeMapContainer');
    },
    createTreeMap: function(options) {
        return new dxTreeMap(this.$container, $.extend({
            dataSource: REGIONS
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
    findNode: function(treeMap, label) {
        return treeMap.getRootNode().getAllNodes().find((node) => node.label() === label);
    },
    getHoveredLabels: function(treeMap) {
        return treeMap.getRootNode().getAllNodes().filter((node) => node.isHovered()).map((node) => node.label());
    },
    getTileElement: function(label) {
        const text = this.$container.find('text').toArray().find((element) => element.textContent === label);
        const center = this.getCenter(text);
        return getRootNode().elementsFromPoint(center.x, center.y)
            .find((element) => element.tagName === 'rect' && element.closest(FOCUS_RING_SELECTOR) === null);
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
    getRingShapes: function() {
        return this.$container.find(FOCUS_RING_SELECTOR).find('rect').toArray();
    },
    getRingLine: function() {
        return this.getRingShapes().find((shape) => Number(shape.getAttribute('stroke-width')) === FOCUS_RING_WIDTH);
    },
    checkRingAroundEdge: function(assert, edge, direction) {
        assert.ok(edge, 'the tile edge is found');
        assert.deepEqual(
            this.getRingShapes().filter((shape) => this.isInStroke(shape, this.shiftPoint(edge, direction, -EDGE_SEARCH_STEP))),
            [],
            'the ring leaves the tile edge uncovered'
        );
        assert.ok(
            this.isInStroke(this.getRingLine(), this.shiftPoint(edge, direction, FOCUS_RING_LINE_DISTANCE)),
            'the ring line runs 3px away from the tile edge'
        );
    }
};

QUnit.module('Tree map element', moduleSetup);

QUnit.test('tree map element is a focusable application with instructions', function(assert) {
    this.createTreeMap();
    const element = this.getElement();

    assert.strictEqual(element.getAttribute('tabindex'), '0', 'tabindex');
    assert.strictEqual(element.getAttribute('role'), 'application', 'role');
    assert.strictEqual(element.getAttribute('aria-roledescription'), 'tree map', 'role description');
    assert.strictEqual(element.getAttribute('aria-description'), TREE_MAP_INSTRUCTIONS, 'instructions');
});

QUnit.test('label is the title until the tree map is focused, then the title and the number of top-level tiles', function(assert) {
    this.createTreeMap({ title: 'Population' });
    const element = this.getElement();
    assert.strictEqual(element.getAttribute('aria-label'), 'Population', 'label before focus');

    this.focusElement();

    assert.strictEqual(element.getAttribute('aria-label'), 'Population. Tiles: 3', 'label after focus');
});

QUnit.test('keyboardNavigation.enabled false leaves the tree map out of the tab order', function(assert) {
    const treeMap = this.createTreeMap({ keyboardNavigation: { enabled: false } });
    assert.strictEqual(this.getElement().getAttribute('tabindex'), null, 'not focusable while turned off');

    treeMap.option('keyboardNavigation.enabled', true);

    assert.strictEqual(this.getElement().getAttribute('tabindex'), '0', 'focusable once turned on');
});

QUnit.module('Tree map navigation', moduleSetup);

QUnit.test('ArrowDown walks the top-level tiles with their values and group sizes; the last tile stays put', function(assert) {
    this.createTreeMap();
    this.focusElement();

    assert.deepEqual(this.pressKeys(['down', 'down', 'down', 'down', 'up']), [
        'Europe, 90, group of 3, 1 of 3',
        'Asia, 75, group of 2, 2 of 3',
        'Chile, 10, 3 of 3',
        'Chile, 10, 3 of 3 ',
        'Asia, 75, group of 2, 2 of 3'
    ]);
});

QUnit.test('ArrowRight goes into a group, ArrowLeft back to it; Home and End stay within the level', function(assert) {
    this.createTreeMap();
    this.focusElement();

    assert.deepEqual(this.pressKeys(['down', 'right', 'end', 'home', 'down', 'left', 'end']), [
        'Europe, 90, group of 3, 1 of 3',
        'Spain, 40, 1 of 3',
        'Italy, 20, 3 of 3',
        'Spain, 40, 1 of 3',
        'France, 30, 2 of 3',
        'Europe, 90, group of 3, 1 of 3',
        'Chile, 10, 3 of 3'
    ]);
});

QUnit.test('ArrowRight on a tile without nested tiles and ArrowLeft on a top-level tile stay put', function(assert) {
    this.createTreeMap();
    this.focusElement();

    assert.deepEqual(this.pressKeys(['down', 'left', 'end', 'right']), [
        'Europe, 90, group of 3, 1 of 3',
        'Europe, 90, group of 3, 1 of 3 ',
        'Chile, 10, 3 of 3',
        'Chile, 10, 3 of 3 '
    ]);
});

QUnit.test('interactWithGroup keeps the focus on a group, its tiles are not reached', function(assert) {
    this.createTreeMap({ interactWithGroup: true });
    this.focusElement();

    assert.deepEqual(this.pressKeys(['down', 'right']), [
        'Europe, 90, group of 3, 1 of 3',
        'Europe, 90, group of 3, 1 of 3 '
    ]);
});

QUnit.test('maxDepth 1 draws groups as plain tiles, ArrowRight does not go into them', function(assert) {
    this.createTreeMap({ maxDepth: 1 });
    this.focusElement();

    assert.deepEqual(this.pressKeys(['down', 'right']), [
        'Europe, 90, 1 of 3',
        'Europe, 90, 1 of 3 '
    ]);
});

QUnit.test('values use the tooltip format', function(assert) {
    this.createTreeMap({ tooltip: { format: { type: 'fixedPoint', precision: 1 } } });
    this.focusElement();

    assert.deepEqual(this.pressKeys(['down', 'right']), ['Europe, 90.0, group of 3, 1 of 3', 'Spain, 40.0, 1 of 3']);
});

QUnit.test('Enter raises onClick with the focused tile and the keyboard event, and announces the new selection', function(assert) {
    const click = sinon.spy((e) => e.node.select(true));
    this.createTreeMap({ onClick: click });
    this.focusElement();
    this.pressKeys(['down', 'right', 'down']);

    const event = this.dispatchKeyDown('Enter');

    assert.strictEqual(click.callCount, 1, 'raised once');
    assert.strictEqual(click.lastCall.args[0].node.label(), 'France', 'the focused tile');
    assert.strictEqual(click.lastCall.args[0].event.originalEvent, event, 'the keyboard event');
    assert.strictEqual(this.getAnnouncement(), 'France, 30, selected, 2 of 3', 'the selection is announced');
});

QUnit.test('Space raises onClick too', function(assert) {
    const click = sinon.spy();
    this.createTreeMap({ onClick: click });
    this.focusElement();
    this.pressKeys(['down']);

    this.dispatchKeyDown(' ');

    assert.strictEqual(click.callCount, 1);
});

QUnit.test('drilling into the focused group moves the focus to its first tile', function(assert) {
    this.createTreeMap({ onClick: (e) => e.node.drillDown() });
    this.focusElement();
    this.pressKeys(['down']);

    this.dispatchKeyDown('Enter');

    assert.strictEqual(this.getElement().getAttribute('aria-label'), 'Tree map. Tiles: 3', 'the label counts the tiles of the group');
    assert.deepEqual(this.pressKeys(['down', 'left']), ['France, 30, 2 of 3', 'France, 30, 2 of 3 ']);
});

QUnit.test('drilling up keeps the focus on the same tile', function(assert) {
    const treeMap = this.createTreeMap({ onClick: (e) => e.node.drillDown() });
    this.focusElement();
    this.pressKeys(['down']);
    this.dispatchKeyDown('Enter');
    this.pressKeys(['down']);

    treeMap.drillUp();

    assert.deepEqual(this.pressKeys(['down', 'left']), ['Italy, 20, 3 of 3', 'Europe, 90, group of 3, 1 of 3']);
});

QUnit.test('data source change keeps the focused tile by its place', function(assert) {
    const treeMap = this.createTreeMap();
    this.focusElement();
    this.pressKeys(['down', 'down', 'right', 'down']);

    treeMap.option('dataSource', [
        { name: 'North', items: [{ name: 'Oslo', value: 3 }, { name: 'Riga', value: 2 }] },
        { name: 'South', items: [{ name: 'Rome', value: 6 }, { name: 'Nice', value: 5 }, { name: 'Bari', value: 4 }] }
    ]);
    this.pressKey('down');

    assert.strictEqual(this.getAnnouncement(), 'Bari, 4, 3 of 3');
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

QUnit.module('Tree map tooltip and hover', visibleFixtureSetup);

QUnit.test('focused tile is hovered and shows its tooltip, Escape clears both', function(assert) {
    const tooltipShown = sinon.spy();
    const tooltipHidden = sinon.spy();
    const treeMap = this.createTreeMap({ tooltip: { enabled: true }, onTooltipShown: tooltipShown, onTooltipHidden: tooltipHidden });
    this.focusElement();

    this.pressKeys(['down', 'right', 'down']);
    assert.deepEqual(this.getHoveredLabels(treeMap), ['France'], 'the focused tile is hovered');
    assert.strictEqual(tooltipShown.lastCall.args[0].node.label(), 'France', 'the tooltip of the focused tile');
    const hiddenBeforeEscape = tooltipHidden.callCount;

    this.pressKey('esc');
    assert.deepEqual(this.getHoveredLabels(treeMap), [], 'no tile is hovered');
    assert.strictEqual(tooltipHidden.callCount, hiddenBeforeEscape + 1, 'Escape hides the tooltip');
    assert.strictEqual(tooltipHidden.lastCall.args[0].node.label(), 'France', 'the hidden tooltip is of the focused tile');
    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 0, 'the ring is removed');
});

QUnit.module('Tree map focus ring', visibleFixtureSetup);

QUnit.test('ring runs 3px outside a tile inside the map', function(assert) {
    this.createTreeMap();
    this.focusElement();
    this.pressKeys(['down', 'right']);
    const tile = this.getTileElement('Spain');

    this.checkRingAroundEdge(assert, this.findVisibleEdge(tile, this.getCenter(tile), RIGHT), RIGHT);
});

QUnit.test('ring of a group surrounds the whole group, not only its header', function(assert) {
    const treeMap = this.createTreeMap();
    this.focusElement();
    this.pressKeys(['down']);
    const nestedTile = this.getTileElement('Spain');
    const nestedBox = nestedTile.getBoundingClientRect();
    const groupFrame = this.$container.find('rect').toArray().find((rect) => {
        const box = rect.getBoundingClientRect();
        return rect !== nestedTile && rect.closest(FOCUS_RING_SELECTOR) === null
            && box.left <= nestedBox.left && box.top <= nestedBox.top && box.right >= nestedBox.right && box.bottom >= nestedBox.bottom;
    });
    const frameRight = groupFrame.getBoundingClientRect().right + Number(groupFrame.getAttribute('stroke-width')) / 2;

    assert.ok(this.findNode(treeMap, 'Europe').isHovered(), 'the group is focused');
    this.checkRingAroundEdge(assert, { x: frameRight, y: this.getCenter(nestedTile).y }, RIGHT);
});

QUnit.test('ring of a tile filling the map is drawn inside the canvas on every side', function(assert) {
    this.createTreeMap({ dataSource: [{ name: 'World', value: 1 }] });
    this.focusElement();
    this.pressKeys(['down']);
    const canvas = this.$container.find('svg').get(0).getBoundingClientRect();
    const tile = this.getTileElement('World').getBoundingClientRect();
    const center = { x: canvas.left + canvas.width / 2, y: canvas.top + canvas.height / 2 };
    const insideEdge = FOCUS_RING_WIDTH / 2;

    assert.deepEqual(
        [tile.left - canvas.left, tile.top - canvas.top, canvas.right - tile.right, canvas.bottom - tile.bottom].map((gap) => gap < 1),
        [true, true, true, true],
        'the tile reaches every side of the canvas'
    );
    assert.deepEqual([
        { x: canvas.left + insideEdge, y: center.y },
        { x: center.x, y: canvas.top + insideEdge },
        { x: canvas.right - insideEdge, y: center.y },
        { x: center.x, y: canvas.bottom - insideEdge }
    ].map((point) => this.isInStroke(this.getRingLine(), point)), [true, true, true, true], 'the ring line runs along the left, top, right and bottom of the canvas');
});

QUnit.test('leaving the tree map removes the ring and the hover', function(assert) {
    const treeMap = this.createTreeMap();
    this.focusElement();
    this.pressKeys(['down']);
    assert.strictEqual(this.getRingShapes().length, 2, 'the ring is drawn');

    getActiveElement().blur();

    assert.strictEqual(this.getRingShapes().length, 0, 'the ring is removed');
    assert.deepEqual(this.getHoveredLabels(treeMap), [], 'no tile is hovered');
});
