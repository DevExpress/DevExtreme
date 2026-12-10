import $ from 'jquery';
import keyboardMock from '../../helpers/keyboardMock.js';
import { getActiveElement, getRootNode } from '../../helpers/shadowDom.js';
import dxSankey from 'viz/sankey';

const LIVE_REGION_SELECTOR = '.dxs-live-region';
const FOCUS_RING_SELECTOR = '.dxs-focus-ring';
const FOCUS_RING_LINE_DISTANCE = 3;
const FOCUS_RING_WIDTH = 2;
const EDGE_SEARCH_STEP = 0.25;
const EDGE_SEARCH_LIMIT = 300;
const UP = { x: 0, y: -1 };
const DOWN = { x: 0, y: 1 };

const SANKEY_INSTRUCTIONS = 'Use Left and Right Arrow keys to move between nodes or between links, Down Arrow to go from a node to its link, Up Arrow to go from a link to its source node, Home and End to jump to the first and last item, Enter to click an item, Escape to clear.';

const FLOWS = [
    { source: 'Brazil', target: 'Spain', weight: 4 },
    { source: 'Brazil', target: 'Portugal', weight: 5 },
    { source: 'Canada', target: 'Portugal', weight: 2 },
    { source: 'Spain', target: 'Morocco', weight: 3 }
];

QUnit.testStart(function() {
    $('#qunit-fixture').html('<div id="sankeyContainer"></div>');
    $('#sankeyContainer').css({
        width: '400px',
        height: '300px'
    });
});

const moduleSetup = {
    beforeEach: function() {
        this.$container = $('#sankeyContainer');
    },
    createSankey: function(options) {
        return new dxSankey(this.$container, $.extend({
            dataSource: FLOWS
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
    findLink: function(sankey, source, target) {
        return sankey.getAllLinks().find((link) => link.connection.source === source && link.connection.target === target);
    },
    getHoveredItems: function(sankey) {
        return sankey.getAllNodes().concat(sankey.getAllLinks())
            .filter((item) => item.isHovered())
            .map((item) => item.label ?? `${item.connection.source}>${item.connection.target}`);
    },
    getVisibleTooltipText: function() {
        return $('.dxs-tooltip').filter(':visible').text();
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
    getRingShapes: function() {
        return this.$container.find(FOCUS_RING_SELECTOR).find('path, rect').toArray();
    },
    getRingLine: function() {
        const titleColor = getComputedStyle(this.$container.find('.dxs-title text').get(0)).fill;
        return this.getRingShapes().find((shape) => getComputedStyle(shape).stroke === titleColor);
    },
    getPaintedRingShapeAt: function(point) {
        this.$container.find(FOCUS_RING_SELECTOR).attr('pointer-events', 'visibleStroke');
        const ringShapes = this.getRingShapes();
        return getRootNode().elementsFromPoint(point.x, point.y).find((element) => ringShapes.includes(element)) ?? null;
    },
    checkRingAroundEdge: function(assert, edge, direction) {
        const line = this.getRingLine();
        assert.ok(edge, 'the element edge is found');
        assert.ok(line, 'the ring has a line in the title color');
        assert.strictEqual(
            this.getPaintedRingShapeAt(this.shiftPoint(edge, direction, -EDGE_SEARCH_STEP)),
            null,
            'the ring leaves the element edge uncovered'
        );
        assert.strictEqual(
            this.getPaintedRingShapeAt(this.shiftPoint(edge, direction, FOCUS_RING_LINE_DISTANCE)),
            line,
            'the ring line is painted 3px away from the element edge'
        );
    }
};

QUnit.module('Sankey element', moduleSetup);

QUnit.test('sankey element is a focusable application with instructions', function(assert) {
    this.createSankey();
    const element = this.getElement();

    assert.strictEqual(element.getAttribute('tabindex'), '0', 'tabindex');
    assert.strictEqual(element.getAttribute('role'), 'application', 'role');
    assert.strictEqual(element.getAttribute('aria-roledescription'), 'sankey diagram', 'role description');
    assert.strictEqual(element.getAttribute('aria-description'), SANKEY_INSTRUCTIONS, 'instructions');
});

QUnit.test('label is the default name until the sankey is focused, then the node and link counts', function(assert) {
    this.createSankey();
    const element = this.getElement();
    assert.strictEqual(element.getAttribute('aria-label'), 'Sankey diagram', 'label before focus');

    this.focusElement();

    assert.strictEqual(element.getAttribute('aria-label'), 'Sankey diagram. Nodes: 5, links: 4', 'label after focus');
});

QUnit.test('keyboardNavigation.enabled false leaves the sankey out of the tab order', function(assert) {
    const sankey = this.createSankey({ keyboardNavigation: { enabled: false } });
    assert.strictEqual(this.getElement().getAttribute('tabindex'), null, 'not focusable while turned off');

    sankey.option('keyboardNavigation.enabled', true);

    assert.strictEqual(this.getElement().getAttribute('tabindex'), '0', 'focusable once turned on');
});

QUnit.module('Sankey navigation', moduleSetup);

QUnit.test('ArrowRight walks the nodes with their incoming and outgoing weights; the last node stays put', function(assert) {
    this.createSankey();
    this.focusElement();

    assert.deepEqual(this.pressKeys(['right', 'right', 'right', 'right', 'right', 'right']), [
        'Brazil, outgoing 9, 1 of 5',
        'Canada, outgoing 2, 2 of 5',
        'Spain, incoming 4, outgoing 3, 3 of 5',
        'Portugal, incoming 7, 4 of 5',
        'Morocco, incoming 3, 5 of 5',
        'Morocco, incoming 3, 5 of 5 '
    ]);
});

QUnit.test('ArrowDown goes from a node to its first outgoing link, ArrowUp from a link to its source node', function(assert) {
    this.createSankey();
    this.focusElement();

    assert.deepEqual(this.pressKeys(['right', 'right', 'right', 'down', 'up']), [
        'Brazil, outgoing 9, 1 of 5',
        'Canada, outgoing 2, 2 of 5',
        'Spain, incoming 4, outgoing 3, 3 of 5',
        'Spain to Morocco, weight 3, 4 of 4',
        'Spain, incoming 4, outgoing 3, 3 of 5'
    ]);
});

QUnit.test('ArrowDown from a node without outgoing links goes to its incoming link', function(assert) {
    this.createSankey();
    this.focusElement();

    assert.deepEqual(this.pressKeys(['right', 'end', 'down']), [
        'Brazil, outgoing 9, 1 of 5',
        'Morocco, incoming 3, 5 of 5',
        'Spain to Morocco, weight 3, 4 of 4'
    ]);
});

QUnit.test('ArrowLeft, ArrowRight, Home and End stay within the links', function(assert) {
    this.createSankey();
    this.focusElement();
    this.pressKeys(['right', 'down']);

    assert.deepEqual(this.pressKeys(['right', 'end', 'left', 'home', 'down']), [
        'Brazil to Portugal, weight 5, 2 of 4',
        'Spain to Morocco, weight 3, 4 of 4',
        'Canada to Portugal, weight 2, 3 of 4',
        'Brazil to Spain, weight 4, 1 of 4',
        'Brazil to Spain, weight 4, 1 of 4 '
    ]);
});

QUnit.test('weights use the tooltip format', function(assert) {
    this.createSankey({ tooltip: { format: { type: 'fixedPoint', precision: 1 } } });
    this.focusElement();

    assert.deepEqual(this.pressKeys(['right', 'down']), ['Brazil, outgoing 9.0, 1 of 5', 'Brazil to Spain, weight 4.0, 1 of 4']);
});

QUnit.test('Enter raises onNodeClick on a node and onLinkClick on a link, with the keyboard event', function(assert) {
    const nodeClick = sinon.spy();
    const linkClick = sinon.spy();
    this.createSankey({ onNodeClick: nodeClick, onLinkClick: linkClick });
    this.focusElement();
    this.pressKeys(['right', 'right']);

    const nodeEvent = this.dispatchKeyDown('Enter');
    this.pressKey('down');
    const linkEvent = this.dispatchKeyDown(' ');

    assert.strictEqual(nodeClick.callCount, 1, 'onNodeClick raised once');
    assert.strictEqual(nodeClick.lastCall.args[0].target.label, 'Canada', 'the focused node');
    assert.strictEqual(nodeClick.lastCall.args[0].event.originalEvent, nodeEvent, 'the node keyboard event');
    assert.strictEqual(linkClick.callCount, 1, 'onLinkClick raised once');
    assert.deepEqual(linkClick.lastCall.args[0].target.connection, { source: 'Canada', target: 'Portugal', weight: 2 }, 'the focused link');
    assert.strictEqual(linkClick.lastCall.args[0].event.originalEvent, linkEvent, 'the link keyboard event');
});

QUnit.test('data source change keeps the focused node by its place', function(assert) {
    const sankey = this.createSankey();
    this.focusElement();
    this.pressKeys(['right', 'right']);

    sankey.option('dataSource', [{ source: 'Chile', target: 'Peru', weight: 1 }]);
    this.pressKey('left');

    assert.strictEqual(this.getAnnouncement(), 'Chile, outgoing 1, 1 of 2');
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

QUnit.module('Sankey tooltip and hover', visibleFixtureSetup);

QUnit.test('focused node and link are hovered and show their tooltips, Escape clears both', function(assert) {
    const sankey = this.createSankey();
    this.focusElement();

    this.pressKeys(['right', 'right']);
    assert.deepEqual(this.getHoveredItems(sankey), ['Canada'], 'the focused node is hovered');
    assert.ok(this.getVisibleTooltipText().includes('Canada'), 'the tooltip of the focused node is shown');

    this.pressKey('down');
    assert.deepEqual(this.getHoveredItems(sankey), ['Canada>Portugal'], 'the focused link is hovered');
    assert.ok(this.getVisibleTooltipText().includes('Portugal'), 'the tooltip of the focused link is shown');

    this.pressKey('esc');
    assert.deepEqual(this.getHoveredItems(sankey), [], 'nothing is hovered');
    assert.strictEqual(this.getVisibleTooltipText(), '', 'the tooltip is hidden');
    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 0, 'the ring is removed');
});

QUnit.module('Sankey focus ring', visibleFixtureSetup);

QUnit.test('ring of a node runs 3px above the node', function(assert) {
    const sankey = this.createSankey({ title: 'Flows' });
    this.focusElement();
    this.pressKeys(['right', 'right', 'right']);
    const node = sankey.getAllNodes()[2].element.element;

    this.checkRingAroundEdge(assert, this.findVisibleEdge(node, this.getCenter(node), UP), UP);
});

QUnit.test('ring of a node at the canvas edge is drawn inside the canvas', function(assert) {
    const sankey = this.createSankey({ title: 'Flows' });
    this.focusElement();
    this.pressKeys(['right']);
    const canvasLeft = this.$container.find('svg').get(0).getBoundingClientRect().left;
    const node = sankey.getAllNodes()[0].element.element;

    assert.strictEqual(node.getBoundingClientRect().left, canvasLeft, 'the node touches the left side of the canvas');
    assert.strictEqual(
        this.getPaintedRingShapeAt({ x: canvasLeft + FOCUS_RING_WIDTH / 2, y: this.getCenter(node).y }),
        this.getRingLine(),
        'the ring line is painted along the left side of the canvas'
    );
});

QUnit.test('ring of a link follows its curved edges 3px outside the link', function(assert) {
    const sankey = this.createSankey({ title: 'Flows' });
    this.focusElement();
    this.pressKeys(['right', 'down', 'right']);
    const link = this.findLink(sankey, 'Brazil', 'Portugal').element.element;
    const center = this.getCenter(link);

    this.checkRingAroundEdge(assert, this.findVisibleEdge(link, center, UP), UP);
    this.checkRingAroundEdge(assert, this.findVisibleEdge(link, center, DOWN), DOWN);
});

QUnit.test('moving away from a link removes the clip of its ring', function(assert) {
    this.createSankey();
    this.focusElement();
    const clipCount = () => this.$container.find('clipPath').length;
    const clipsBefore = clipCount();

    this.pressKeys(['right', 'down']);
    assert.strictEqual(clipCount(), clipsBefore + 1, 'the link ring adds a clip');

    this.pressKey('up');
    assert.strictEqual(clipCount(), clipsBefore, 'the node ring leaves no clip behind');
});
