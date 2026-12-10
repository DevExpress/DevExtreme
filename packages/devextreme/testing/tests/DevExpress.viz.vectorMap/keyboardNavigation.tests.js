import $ from 'jquery';
import keyboardMock from '../../helpers/keyboardMock.js';
import { getActiveElement, getRootNode } from '../../helpers/shadowDom.js';
import dxVectorMap from 'viz/vector_map';

const LIVE_REGION_SELECTOR = '.dxm-live-region';
const FOCUS_RING_SELECTOR = '.dxm-focus-ring';
const FOCUS_RING_LINE_START = 2;
const FOCUS_RING_LINE_END = 4;
const FOCUS_RING_HALO_END = 5;
const FOCUS_RING_WIDTH = 2;
const EDGE_SEARCH_STEP = 0.1;
const EDGE_TOLERANCE = 0.4;
const EDGE_SEARCH_LIMIT = 300;
const UP = { x: 0, y: -1 };
const RIGHT = { x: 1, y: 0 };
const HOVERED_COLOR = 'rgb(255, 0, 0)';

const VECTOR_MAP_INSTRUCTIONS = 'Use Left and Right Arrow keys to move between elements of a layer, Up and Down Arrow keys to move between layers, Home and End to jump to the first and last element of the layer, Enter to click an element, Plus and Minus to zoom, Shift with arrow keys to pan the map, Escape to clear.';

function createArea(name, [left, top, right, bottom], properties) {
    return {
        type: 'Feature',
        geometry: { type: 'Polygon', coordinates: [[[left, top], [right, top], [right, bottom], [left, bottom], [left, top]]] },
        properties: $.extend({ name }, properties)
    };
}

function createMarker(name, coordinates) {
    return { type: 'Feature', geometry: { type: 'Point', coordinates }, properties: { name } };
}

function createCollection(features) {
    return { type: 'FeatureCollection', features };
}

const AREAS = createCollection([
    createArea('North', [-40, 40, 0, 10], { title: 'Northern region' }),
    createArea('South', [10, 40, 50, 10], { title: 'Southern region' })
]);

const MARKERS = createCollection([
    createMarker('Alpha', [-20, -30]),
    createMarker('Beta', [30, -30])
]);

QUnit.testStart(function() {
    $('#qunit-fixture').html('<div id="vectorMapContainer"></div>');
    $('#vectorMapContainer').css({
        width: '400px',
        height: '300px'
    });
});

const moduleSetup = {
    beforeEach: function() {
        this.$container = $('#vectorMapContainer');
    },
    createVectorMap: function(options) {
        return new dxVectorMap(this.$container, $.extend({
            layers: [
                { name: 'areas', dataSource: AREAS, hoveredColor: HOVERED_COLOR },
                { name: 'pins', type: 'marker', elementType: 'dot', dataSource: MARKERS }
            ]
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
    pressKeys: function(keys) {
        return keys.map((key) => {
            this.pressKey(key);
            return this.getAnnouncement();
        });
    },
    dispatchKeyDown: function(key, options) {
        const event = new KeyboardEvent('keydown', $.extend({ key, bubbles: true, cancelable: true }, options));
        getActiveElement().dispatchEvent(event);
        return event;
    },
    getAnnouncement: function() {
        return this.$container.find(LIVE_REGION_SELECTOR).text();
    },
    getPageCoordinates: function(vectorMap, coordinates) {
        const [x, y] = vectorMap.convertToXY(coordinates[0], coordinates[1]);
        const svgRect = this.$container.find('svg').get(0).getBoundingClientRect();
        return { x: svgRect.left + x, y: svgRect.top + y };
    },
    getShapeAt: function(point, tagName) {
        return getRootNode().elementsFromPoint(point.x, point.y)
            .find((element) => element.tagName === tagName && element.closest(FOCUS_RING_SELECTOR) === null);
    },
    getOuterMarkerCircle: function(point) {
        const circles = getRootNode().elementsFromPoint(point.x, point.y).filter((element) => element.tagName === 'circle');
        return circles.reduce((outer, circle) => (circle.getBoundingClientRect().width > outer.getBoundingClientRect().width ? circle : outer));
    },
    getHoveredAreas: function() {
        return this.$container.find('path').toArray()
            .filter((path) => path.closest(FOCUS_RING_SELECTOR) === null && getComputedStyle(path).fill === HOVERED_COLOR);
    },
    getVisibleTooltipText: function() {
        return $('.dxm-tooltip').filter(':visible').text();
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
        const titleColor = getComputedStyle(this.$container.find('.dxm-title text').get(0)).fill;
        return this.getRingShapes().find((shape) => getComputedStyle(shape).stroke === titleColor);
    },
    getPaintedRingShapeAt: function(point) {
        this.$container.find(FOCUS_RING_SELECTOR).attr('pointer-events', 'visibleStroke');
        const ringShapes = this.getRingShapes();
        return getRootNode().elementsFromPoint(point.x, point.y).find((element) => ringShapes.includes(element)) ?? null;
    },
    getTopShapeAt: function(point) {
        this.$container.find(FOCUS_RING_SELECTOR).attr('pointer-events', 'visibleStroke');
        return getRootNode().elementsFromPoint(point.x, point.y).find((element) => this.getElement().contains(element)) ?? null;
    },
    checkRingAroundEdge: function(assert, element, from, direction) {
        const edge = this.findVisibleEdge(element, from, direction);
        const line = this.getRingLine();
        const isLineAt = (distance) => this.getPaintedRingShapeAt(this.shiftPoint(edge, direction, distance)) === line;
        assert.ok(edge, 'the element edge is found');
        assert.ok(line, 'the ring has a line in the title color');
        assert.strictEqual(this.getTopShapeAt(this.shiftPoint(edge, direction, -EDGE_SEARCH_STEP)), element, 'the element edge stays above the ring');
        assert.deepEqual(
            [
                FOCUS_RING_LINE_START - EDGE_TOLERANCE,
                FOCUS_RING_LINE_START + EDGE_TOLERANCE,
                FOCUS_RING_LINE_END - EDGE_TOLERANCE,
                FOCUS_RING_LINE_END + EDGE_TOLERANCE,
                FOCUS_RING_HALO_END + EDGE_TOLERANCE
            ].map((distance) => [distance, isLineAt(distance), this.getPaintedRingShapeAt(this.shiftPoint(edge, direction, distance)) !== null]),
            [
                [FOCUS_RING_LINE_START - EDGE_TOLERANCE, false, true],
                [FOCUS_RING_LINE_START + EDGE_TOLERANCE, true, true],
                [FOCUS_RING_LINE_END - EDGE_TOLERANCE, true, true],
                [FOCUS_RING_LINE_END + EDGE_TOLERANCE, false, true],
                [FOCUS_RING_HALO_END + EDGE_TOLERANCE, false, false]
            ],
            'halo, then the ring line from 2px to 4px, then halo up to 5px away from the element edge'
        );
    }
};

QUnit.module('Vector map element', moduleSetup);

QUnit.test('vector map element is a focusable application with instructions', function(assert) {
    this.createVectorMap();
    const element = this.getElement();

    assert.strictEqual(element.getAttribute('tabindex'), '0', 'tabindex');
    assert.strictEqual(element.getAttribute('role'), 'application', 'role');
    assert.strictEqual(element.getAttribute('aria-roledescription'), 'vector map', 'role description');
    assert.strictEqual(element.getAttribute('aria-description'), VECTOR_MAP_INSTRUCTIONS, 'instructions');
});

QUnit.test('label is the title until the map is focused, then the title and the layers with their element counts', function(assert) {
    this.createVectorMap({ title: 'Regions' });
    const element = this.getElement();
    assert.strictEqual(element.getAttribute('aria-label'), 'Regions', 'label before focus');

    this.focusElement();

    assert.strictEqual(element.getAttribute('aria-label'), 'Regions. Layers: areas, 2 elements; pins, 2 elements', 'label after focus');
});

QUnit.test('a layer without elements is left out of the summary', function(assert) {
    this.createVectorMap({
        title: 'Regions',
        layers: [
            { name: 'areas', dataSource: AREAS },
            { name: 'empty', dataSource: createCollection([]) }
        ]
    });

    this.focusElement();

    assert.strictEqual(this.getElement().getAttribute('aria-label'), 'Regions. Layers: areas, 2 elements');
});

QUnit.test('keyboardNavigation.enabled false leaves the map out of the tab order', function(assert) {
    const vectorMap = this.createVectorMap({ keyboardNavigation: { enabled: false } });
    assert.strictEqual(this.getElement().getAttribute('tabindex'), null, 'not focusable while turned off');

    vectorMap.option('keyboardNavigation.enabled', true);

    assert.strictEqual(this.getElement().getAttribute('tabindex'), '0', 'focusable once turned on');
});

QUnit.module('Vector map navigation', moduleSetup);

QUnit.test('ArrowRight walks the elements of a layer; the last element stays put', function(assert) {
    this.createVectorMap();
    this.focusElement();

    assert.deepEqual(this.pressKeys(['right', 'right', 'right']), [
        'North, 1 of 2',
        'South, 2 of 2',
        'South, 2 of 2 '
    ]);
});

QUnit.test('ArrowDown and ArrowUp move between layers and come back to the element left in each layer', function(assert) {
    this.createVectorMap();
    this.focusElement();

    assert.deepEqual(this.pressKeys(['right', 'right', 'down', 'right', 'up', 'down']), [
        'North, 1 of 2',
        'South, 2 of 2',
        'Alpha, 1 of 2',
        'Beta, 2 of 2',
        'South, 2 of 2',
        'Beta, 2 of 2'
    ]);
});

QUnit.test('Home and End stay within the layer, ArrowLeft stops at the first element', function(assert) {
    this.createVectorMap();
    this.focusElement();
    this.pressKeys(['right', 'down']);

    assert.deepEqual(this.pressKeys(['end', 'home', 'left']), [
        'Beta, 2 of 2',
        'Alpha, 1 of 2',
        'Alpha, 1 of 2 '
    ]);
});

QUnit.test('a layer without elements is skipped', function(assert) {
    this.createVectorMap({
        layers: [
            { name: 'areas', dataSource: AREAS },
            { name: 'empty', dataSource: createCollection([]) },
            { name: 'pins', type: 'marker', elementType: 'dot', dataSource: MARKERS }
        ]
    });
    this.focusElement();

    assert.deepEqual(this.pressKeys(['right', 'down']), ['North, 1 of 2', 'Alpha, 1 of 2']);
});

QUnit.test('elements are named by the label data field', function(assert) {
    this.createVectorMap({
        layers: [{ name: 'areas', dataSource: AREAS, label: { enabled: true, dataField: 'title' } }]
    });
    this.focusElement();

    assert.deepEqual(this.pressKeys(['right', 'right']), ['Northern region, 1 of 2', 'Southern region, 2 of 2']);
});

QUnit.test('a selected element is announced as selected', function(assert) {
    const vectorMap = this.createVectorMap();
    vectorMap.getLayerByName('areas').getElements()[1].selected(true);
    this.focusElement();

    assert.deepEqual(this.pressKeys(['right', 'right']), ['North, 1 of 2', 'South, selected, 2 of 2']);
});

QUnit.test('Enter and Space raise onClick with the focused element and the keyboard event', function(assert) {
    const click = sinon.spy();
    this.createVectorMap({ onClick: click });
    this.focusElement();
    this.pressKeys(['right', 'right']);

    const enterEvent = this.dispatchKeyDown('Enter');
    this.pressKey('down');
    const spaceEvent = this.dispatchKeyDown(' ');

    assert.strictEqual(click.callCount, 2, 'onClick raised twice');
    assert.strictEqual(click.firstCall.args[0].target.attribute('name'), 'South', 'the focused area');
    assert.strictEqual(click.firstCall.args[0].event.originalEvent, enterEvent, 'the Enter event');
    assert.strictEqual(click.secondCall.args[0].target.attribute('name'), 'Alpha', 'the focused marker');
    assert.strictEqual(click.secondCall.args[0].event.originalEvent, spaceEvent, 'the Space event');
});

QUnit.test('data source change keeps the focused element by its place', function(assert) {
    const vectorMap = this.createVectorMap();
    this.focusElement();
    this.pressKeys(['right', 'right']);

    vectorMap.option('layers[0].dataSource', createCollection([
        createArea('East', [60, 40, 80, 10]),
        createArea('West', [-80, 40, -60, 10]),
        createArea('Center', [-10, 40, 10, 10])
    ]));
    this.pressKey('right');

    assert.strictEqual(this.getAnnouncement(), 'Center, 3 of 3');
});

QUnit.module('Vector map zooming and panning', moduleSetup);

QUnit.test('Plus zooms in, Minus zooms out, the keys do not scroll the page', function(assert) {
    const vectorMap = this.createVectorMap();
    this.focusElement();

    const plusEvent = this.dispatchKeyDown('+');
    const zoomedIn = vectorMap.zoomFactor();
    const minusEvent = this.dispatchKeyDown('-');

    assert.ok(zoomedIn > 1, `Plus zooms in to ${zoomedIn}`);
    assert.strictEqual(vectorMap.zoomFactor(), 1, 'Minus zooms back out');
    assert.ok(plusEvent.defaultPrevented, 'Plus is prevented');
    assert.ok(minusEvent.defaultPrevented, 'Minus is prevented');
});

QUnit.test('the equals key zooms in as Plus without Shift does', function(assert) {
    const vectorMap = this.createVectorMap();
    this.focusElement();

    this.dispatchKeyDown('=');

    assert.ok(vectorMap.zoomFactor() > 1, `zoomed in to ${vectorMap.zoomFactor()}`);
});

QUnit.test('Shift with arrows pans the map and keeps the focused element', function(assert) {
    const vectorMap = this.createVectorMap();
    this.focusElement();
    this.pressKey('right');

    const event = this.dispatchKeyDown('ArrowRight', { shiftKey: true });
    const centerAfterRight = vectorMap.center();
    this.dispatchKeyDown('ArrowUp', { shiftKey: true });
    const centerAfterUp = vectorMap.center();

    assert.ok(centerAfterRight[0] > 0, `the center moves east to ${centerAfterRight[0]}`);
    assert.strictEqual(centerAfterRight[1], 0, 'the center keeps its latitude');
    assert.ok(centerAfterUp[1] > 0, `the center moves north to ${centerAfterUp[1]}`);
    assert.ok(event.defaultPrevented, 'Shift+ArrowRight is prevented');
    assert.strictEqual(this.getAnnouncement(), 'North, 1 of 2', 'the focused element is kept');
});

QUnit.test('zoomingEnabled and panningEnabled false leave the map in place', function(assert) {
    const vectorMap = this.createVectorMap({ zoomingEnabled: false, panningEnabled: false });
    this.focusElement();
    this.pressKey('right');

    const plusEvent = this.dispatchKeyDown('+');
    const panEvent = this.dispatchKeyDown('ArrowRight', { shiftKey: true });

    assert.strictEqual(vectorMap.zoomFactor(), 1, 'the zoom is kept');
    assert.deepEqual(vectorMap.center(), [0, 0], 'the center is kept');
    assert.notOk(plusEvent.defaultPrevented, 'Plus is not prevented');
    assert.notOk(panEvent.defaultPrevented, 'Shift+ArrowRight is not prevented');
    assert.strictEqual(this.getAnnouncement(), 'North, 1 of 2', 'the focused element is kept');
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

QUnit.module('Vector map tooltip and hover', visibleFixtureSetup);

QUnit.test('focused element is hovered and shows its tooltip, Escape clears both', function(assert) {
    const vectorMap = this.createVectorMap({
        tooltip: { enabled: true, customizeTooltip: (element) => ({ text: element.attribute('name') }) }
    });
    this.focusElement();

    this.pressKeys(['right', 'right']);
    const south = this.getShapeAt(this.getPageCoordinates(vectorMap, [30, 25]), 'path');
    assert.deepEqual(this.getHoveredAreas(), [south], 'the focused area is hovered');
    assert.strictEqual(this.getVisibleTooltipText(), 'South', 'the tooltip of the focused area is shown');

    this.pressKey('down');
    assert.deepEqual(this.getHoveredAreas(), [], 'the area is no longer hovered');
    assert.strictEqual(this.getVisibleTooltipText(), 'Alpha', 'the tooltip of the focused marker is shown');

    this.pressKey('up');
    assert.deepEqual(this.getHoveredAreas(), [south], 'the area is hovered again');

    this.pressKey('esc');
    assert.deepEqual(this.getHoveredAreas(), [], 'nothing is hovered');
    assert.strictEqual(this.getVisibleTooltipText(), '', 'the tooltip is hidden');
    assert.strictEqual(this.$container.find(FOCUS_RING_SELECTOR).length, 0, 'the ring is removed');
});

QUnit.test('Escape hides the tooltip of the area under the pointer, moving the pointer over the same area keeps it hidden', function(assert) {
    let shownCount = 0;
    const vectorMap = this.createVectorMap({
        tooltip: { enabled: true, customizeTooltip: (element) => ({ text: element.attribute('name') }) },
        onTooltipShown: () => { shownCount += 1; }
    });
    const point = this.getPageCoordinates(vectorMap, [30, 25]);
    const south = this.getShapeAt(point, 'path');
    const moveMouse = ({ x, y }) => south.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, composed: true, clientX: x, clientY: y }));
    moveMouse(point);
    assert.strictEqual(this.getVisibleTooltipText(), 'South', 'the tooltip of the area under the pointer is shown');

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    moveMouse({ x: point.x + 2, y: point.y });

    assert.strictEqual(this.getVisibleTooltipText(), '', 'the tooltip stays hidden');
    assert.strictEqual(shownCount, 1, 'shown once, before Escape');
});

QUnit.test('data source change while an area is focused leaves no hovered area behind', function(assert) {
    const vectorMap = this.createVectorMap();
    this.focusElement();
    this.pressKeys(['right']);

    vectorMap.option('layers[0].dataSource', createCollection([createArea('Center', [-10, 40, 10, 10])]));
    this.pressKey('right');

    const center = this.getShapeAt(this.getPageCoordinates(vectorMap, [0, 25]), 'path');
    assert.deepEqual(this.getHoveredAreas(), [center], 'only the new focused area is hovered');
});

QUnit.module('Vector map focus ring', visibleFixtureSetup);

QUnit.test('ring of an area follows its outline 3px outside', function(assert) {
    const vectorMap = this.createVectorMap({ title: 'Regions' });
    this.focusElement();
    this.pressKeys(['right', 'right']);
    const center = this.getPageCoordinates(vectorMap, [30, 25]);
    const south = this.getShapeAt(center, 'path');

    this.checkRingAroundEdge(assert, south, center, UP);
    this.checkRingAroundEdge(assert, south, center, RIGHT);
});

QUnit.test('ring of a marker runs 3px outside the marker', function(assert) {
    const vectorMap = this.createVectorMap({ title: 'Regions' });
    this.focusElement();
    this.pressKeys(['right', 'down']);
    const center = this.getPageCoordinates(vectorMap, [-20, -30]);

    this.checkRingAroundEdge(assert, this.getOuterMarkerCircle(center), center, UP);
});

QUnit.test('ring follows the focused area when the map zooms and pans', function(assert) {
    const vectorMap = this.createVectorMap({ title: 'Regions' });
    this.focusElement();
    this.pressKeys(['right', 'right']);

    this.pressKey('+');
    this.dispatchKeyDown('ArrowLeft', { shiftKey: true });
    const center = this.getPageCoordinates(vectorMap, [30, 25]);

    this.checkRingAroundEdge(assert, this.getShapeAt(center, 'path'), center, UP);
});

QUnit.test('ring of an area with a thick border starts outside the border', function(assert) {
    const vectorMap = this.createVectorMap({
        title: 'Regions',
        layers: [{ name: 'areas', dataSource: AREAS, borderWidth: 4, hoveredBorderWidth: 4, borderColor: '#000000', hoveredBorderColor: '#000000' }]
    });
    this.focusElement();
    this.pressKeys(['right', 'right']);
    const center = this.getPageCoordinates(vectorMap, [30, 25]);

    this.checkRingAroundEdge(assert, this.getShapeAt(center, 'path'), center, UP);
});

QUnit.test('ring follows the focused marker when the map zooms in', function(assert) {
    const vectorMap = this.createVectorMap({ title: 'Regions' });
    this.focusElement();
    this.pressKeys(['right', 'down']);

    this.pressKey('+');
    const center = this.getPageCoordinates(vectorMap, [-20, -30]);

    this.checkRingAroundEdge(assert, this.getOuterMarkerCircle(center), center, UP);
});

QUnit.test('ring follows the focused marker when the map pans', function(assert) {
    const vectorMap = this.createVectorMap({ title: 'Regions' });
    this.focusElement();
    this.pressKeys(['right', 'down']);

    this.dispatchKeyDown('ArrowLeft', { shiftKey: true });
    const center = this.getPageCoordinates(vectorMap, [-20, -30]);

    this.checkRingAroundEdge(assert, this.getOuterMarkerCircle(center), center, UP);
});

QUnit.test('ring of a marker at the canvas edge is drawn inside the canvas', function(assert) {
    const vectorMap = this.createVectorMap({
        title: 'Regions',
        center: [0, 0],
        zoomFactor: 4,
        layers: [{ name: 'pins', type: 'marker', elementType: 'dot', dataSource: createCollection([createMarker('Edge', [-69, 0])]) }]
    });
    this.focusElement();
    this.pressKey('right');
    const canvasLeft = this.$container.find('svg').get(0).getBoundingClientRect().left;
    const center = this.getPageCoordinates(vectorMap, [-69, 0]);
    const markerLeft = this.getOuterMarkerCircle(center).getBoundingClientRect().left;

    assert.ok(center.x > canvasLeft && markerLeft < canvasLeft, `the marker crosses the left side of the canvas: center ${center.x}, left ${markerLeft}`);
    assert.strictEqual(
        this.getPaintedRingShapeAt({ x: canvasLeft + FOCUS_RING_WIDTH / 2, y: center.y }),
        this.getRingLine(),
        'the ring line is painted along the left side of the canvas'
    );
});

QUnit.test('moving from an area to a marker removes the clip of the area ring', function(assert) {
    this.createVectorMap();
    this.focusElement();
    const clipCount = () => this.$container.find('clipPath').length;
    const clipsBefore = clipCount();

    this.pressKey('right');
    assert.strictEqual(clipCount(), clipsBefore + 1, 'the area ring adds a clip');

    this.pressKey('down');
    assert.strictEqual(clipCount(), clipsBefore, 'the marker ring leaves no clip behind');
});
