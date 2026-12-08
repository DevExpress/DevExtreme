import $ from 'jquery';

import OsmProvider from '__internal/ui/map/provider.dynamic.osm';
import { setRegisteredMapEngine } from '__internal/ui/map/provider.dynamic.osm.engine';
import { createOpenLayersEngine } from '__internal/ui/map/provider.dynamic.osm.openlayers';
import coreErrors from 'core/errors';
import resizeObserverSingleton from 'core/resize_observer';
import { logger } from 'core/utils/console';
import localization from 'localization';
import Popover from 'ui/popover';
import SelectBox from 'ui/select_box';
import errors from 'ui/widget/ui.errors';

import 'ui/map';

let openLayersMock;
let resizeObserverCallbacks;
const getTestRoot = () => $('#qunit-fixture').get(0).getRootNode();
const getActiveElement = () => getTestRoot().activeElement;
const triggerResize = (element) => {
    const callback = resizeObserverCallbacks.get(element);

    if(callback) {
        callback();
    }
};
const resetOpenLayersMock = () => {
    Object.assign(openLayersMock, {
        addedControls: [],
        addedOverlays: [],
        addedTileLayers: [],
        addedVectorLayers: [],
        controlOptions: null,
        fitCallCount: 0,
        fitZoom: undefined,
        fitOptions: null,
        fittedExtent: null,
        getOverlayRect: null,
        interactionOptions: null,
        interactions: [],
        interactionStateChanges: [],
        mapCreated: false,
        mapInstance: null,
        mapOptions: null,
        mapResized: false,
        mapTarget: null,
        onInteractionStateChanged: null,
        overlayOptions: [],
        overlayContainer: null,
        overlayContainerStopEvent: null,
        overlayPositionChanges: [],
        projectedCoordinates: [],
        removedControls: [],
        removedLayers: [],
        removedOverlays: [],
        throwOnTileSource: false,
        tileLayer: null,
        tileLayerOptions: null,
        tileSourceChanges: [],
        tileSourceOptions: null,
        transformedCoordinates: [],
        transformedExtents: [],
        userProjection: null,
        viewCenter: null,
        viewCenterSetCount: 0,
        viewExtent: [-74100, 40600, -73800, 40900],
        viewOptions: null,
        viewZoom: null,
        viewZoomSetCount: 0,
        zoomControlCreatedCount: 0
    });
};
const onInteractionStates = (expectedStates, callback) => {
    openLayersMock.onInteractionStateChanged = () => {
        const actualStates = openLayersMock.interactions.map(interaction => interaction.getActive());
        const stateMatches = actualStates.length === expectedStates.length && actualStates.every((state, index) => state === expectedStates[index]);
        if(stateMatches) {
            openLayersMock.onInteractionStateChanged = null;
            callback();
        }
    };
};
const moduleConfig = {
    beforeEach(assert) {
        resizeObserverCallbacks = new Map();
        sinon.stub(resizeObserverSingleton, 'observe').callsFake((element, callback) => {
            resizeObserverCallbacks.set(element, callback);
        });
        sinon.stub(resizeObserverSingleton, 'unobserve').callsFake(element => {
            resizeObserverCallbacks.delete(element);
        });
        const setup = () => {
            setRegisteredMapEngine(undefined);
            window.ol = openLayersMock;
            resetOpenLayersMock();
        };
        if(openLayersMock) {
            setup();
            return;
        }
        const done = assert.async();
        $.getScript({
            url: '../../packages/devextreme/testing/helpers/forMap/openLayersMock.js',
            scriptAttrs: {
                nonce: 'qunit-test'
            }
        }).done(() => {
            openLayersMock = window.ol;
            setup();
            done();
        }).fail((_request, _status, error) => {
            assert.ok(false, `failed to load OpenLayers mock: ${error}`);
            done();
        });
    },
    afterEach() {
        resizeObserverSingleton.observe.restore();
        resizeObserverSingleton.unobserve.restore();
        setRegisteredMapEngine(undefined);
        window.ol = openLayersMock;
    }
};
const createProvider = () => new OsmProvider({
    option: () => ({
        providerConfig: {}
    })
}, null);
const getOpenLayersKeyboardTarget = () => openLayersMock.mapOptions.keyboardEventTarget;
const getOpenLayersMapTarget = () => openLayersMock.mapOptions.target;
QUnit.module('OSM: map loading', moduleConfig, () => {
    QUnit.test('registered OpenLayers engine takes priority over window.ol', function(assert) {
        const done = assert.async();
        const engine = createOpenLayersEngine(openLayersMock);
        const provider = createProvider();
        setRegisteredMapEngine(engine);
        provider._loadImpl().then(() => {
            assert.strictEqual(provider._engine, engine, 'registered engine is selected');
            done();
        });
    });
    QUnit.test('map initializes with a registered OpenLayers engine when window.ol is missing', function(assert) {
        const done = assert.async();
        setRegisteredMapEngine(createOpenLayersEngine(openLayersMock));
        delete window.ol;
        $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: ({
                originalMap
            }) => {
                assert.ok(openLayersMock.mapCreated, 'registered OpenLayers engine creates the map');
                assert.strictEqual(originalMap, openLayersMock.mapInstance, 'originalMap is returned');
                done();
            }
        });
    });
    QUnit.test('map initializes with OpenLayers from window.ol', function(assert) {
        const done = assert.async();
        $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: ({
                originalMap
            }) => {
                assert.ok(openLayersMock.mapCreated, 'OpenLayers creates the map');
                assert.strictEqual(originalMap, openLayersMock.mapInstance, 'originalMap is returned');
                done();
            }
        });
    });
    QUnit.test('OpenLayers map target is keyboard focusable', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const container = document.createElement('div');
        const engineMap = engine.createMap(container);
        assert.strictEqual(container.getAttribute('tabindex'), '0', 'map target is focusable');
        assert.strictEqual(openLayersMock.mapOptions.keyboardEventTarget, container, 'map target receives keyboard events');
        engineMap.dispose();
        assert.strictEqual(container.getAttribute('tabindex'), null, 'added tabindex is removed on dispose');
    });
    QUnit.test('OpenLayers interactions are configured for dxMap', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const engineMap = engine.createMap(document.createElement('div'));
        assert.deepEqual(openLayersMock.interactionOptions, {
            altShiftDragRotate: false,
            onFocusOnly: false,
            pinchRotate: false
        }, 'pointer interactions work without focus and cannot rotate the map');
        engineMap.dispose();
    });
    QUnit.test('OpenLayers controls are configured for the tiles stage', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const engineMap = engine.createMap(document.createElement('div'));
        assert.deepEqual(openLayersMock.controlOptions, {
            attribution: true,
            rotate: false,
            zoom: false
        }, 'only the attribution control remains enabled');
        assert.strictEqual(openLayersMock.addedControls.length, 0, 'zoom control is not added by default');
        engineMap.dispose();
    });
    QUnit.test('OpenLayers map target is the keyboard target in Shadow DOM', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const host = document.createElement('div');
        const shadowRoot = host.attachShadow({
            mode: 'open'
        });
        const container = document.createElement('div');
        shadowRoot.appendChild(container);
        const engineMap = engine.createMap(container);
        assert.strictEqual(host.getAttribute('tabindex'), null, 'Shadow DOM host is unchanged');
        assert.strictEqual(container.getAttribute('tabindex'), '0', 'map target is focusable');
        assert.strictEqual(openLayersMock.mapOptions.keyboardEventTarget, container, 'map target receives keyboard events');
        engineMap.dispose();
        assert.strictEqual(container.getAttribute('tabindex'), null, 'added map target tabindex is removed on dispose');
    });
    QUnit.test('owned inert attribute is removed on dispose', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const container = document.createElement('div');
        const engineMap = engine.createMap(container);
        engineMap.setDisabled(true);
        assert.ok(container.hasAttribute('inert'), 'map target is inert while disabled');
        engineMap.dispose();
        assert.notOk(container.hasAttribute('inert'), 'owned inert attribute is removed');
    });
    QUnit.test('pre-existing inert attribute is preserved', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const container = document.createElement('div');
        container.setAttribute('inert', '');
        const engineMap = engine.createMap(container);

        engineMap.setDisabled(true);
        engineMap.setDisabled(false);
        assert.ok(container.hasAttribute('inert'), 'pre-existing inert attribute is preserved after enabling');

        engineMap.dispose();
        assert.ok(container.hasAttribute('inert'), 'pre-existing inert attribute is preserved on dispose');
    });
    QUnit.test('disabled map does not make its Shadow DOM host inert', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const host = document.createElement('div');
        const shadowRoot = host.attachShadow({
            mode: 'open'
        });
        const container = document.createElement('div');
        const sibling = document.createElement('button');
        shadowRoot.append(container, sibling);
        const engineMap = engine.createMap(container);
        engineMap.setDisabled(true);
        assert.ok(container.hasAttribute('inert'), 'map container is inert');
        assert.notOk(host.hasAttribute('inert'), 'Shadow DOM host remains interactive');
        assert.notOk(sibling.hasAttribute('inert'), 'sibling remains interactive');
        assert.strictEqual(container.getAttribute('tabindex'), null, 'owned map target tabindex is removed');
        engineMap.setDisabled(false);
        assert.notOk(container.hasAttribute('inert'), 'map container becomes interactive');
        assert.strictEqual(container.getAttribute('tabindex'), '0', 'owned map target tabindex is restored');
        engineMap.dispose();
    });
    QUnit.test('engine map can be disposed more than once', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const engineMap = engine.createMap(document.createElement('div'));
        engineMap.replaceTileLayer({
            attribution: 'Example attribution',
            maxZoom: 19,
            url: 'https://tiles.example.com/{z}/{x}/{y}.png'
        });
        const tileLayer = openLayersMock.tileLayer;
        engineMap.dispose();
        engineMap.dispose();
        assert.strictEqual(openLayersMock.removedLayers.filter(layer => layer === tileLayer).length, 1, 'tile layer is removed once');
    });
    QUnit.test('updateDimensions updates the OpenLayers map size', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const engineMap = engine.createMap(document.createElement('div'));
        const result = engineMap.updateDimensions();
        assert.ok(openLayersMock.mapResized, 'OpenLayers map size is updated');
        assert.deepEqual(result, {
            needsViewportRefit: false
        }, 'viewport refit requirement is named');
        engineMap.dispose();
    });
    QUnit.test('load rejects with E1069 when OpenLayers is missing', function(assert) {
        const done = assert.async();
        const provider = createProvider();
        delete window.ol;
        provider._loadImpl().then(() => {
            assert.ok(false, 'load should reject');
            done();
        }, error => {
            assert.strictEqual(error.message, errors.Error('E1069').message, 'E1069 is returned');
            done();
        });
    });
    QUnit.test('map initializes after OpenLayers is loaded and repaint is called', function(assert) {
        const done = assert.async();
        delete window.ol;
        const map = $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            }
        }).dxMap('instance');

        map._lastAsyncAction.then(() => {
            assert.ok(false, 'initialization should reject');
            done();
        }, error => {
            assert.strictEqual(error.message, errors.Error('E1069').message, 'E1069 is returned');

            window.ol = openLayersMock;
            map.repaint();

            map._lastAsyncAction.then(() => {
                assert.ok(openLayersMock.mapCreated, 'OpenLayers creates the map after repaint');
                done();
            }, repaintError => {
                assert.ok(false, `repaint failed: ${repaintError.message}`);
                done();
            });
        });
    });
    QUnit.test('failed initialization skips queued updates until repaint', async function(assert) {
        delete window.ol;
        const onReady = sinon.spy();
        const onUpdated = sinon.spy();
        const map = $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady,
            onUpdated
        }).dxMap('instance');
        const render = map._lastAsyncAction;
        const updateZoom = sinon.spy(map._provider, 'updateZoom');
        map.option('zoom', 5);

        await assert.rejects(render, /E1069/, 'initialization keeps its diagnostic error');
        await map._lastAsyncAction;
        assert.ok(updateZoom.notCalled, 'queued update does not use an uninitialized provider');
        assert.ok(onReady.notCalled, 'failed render does not raise ready');
        assert.ok(onUpdated.notCalled, 'skipped update does not raise updated');

        window.ol = openLayersMock;
        map.repaint();
        await map._lastAsyncAction;
        assert.ok(onReady.calledOnce, 'repaint initializes a new provider');
        assert.strictEqual(openLayersMock.viewZoom, 5, 'the latest option is applied on repaint');

        map.option('zoom', 6);
        await map._lastAsyncAction;
        assert.strictEqual(openLayersMock.viewZoom, 6, 'the new provider processes later updates');
    });
    ['Marker', 'Route'].forEach(item => {
        [false, true].forEach(queuedBeforeFailure => {
            QUnit.test(`initial on${item}Added error does not block updates (already queued: ${queuedBeforeFailure})`, async function(assert) {
                const reason = new Error('Initial item handler failed');
                const logError = sinon.stub(logger, 'error');
                const onReady = sinon.spy();
                const onUpdated = sinon.spy();

                try {
                    const map = $('#map').dxMap({
                        provider: 'osm',
                        providerConfig: {
                            tileServer: {
                                url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                                attribution: 'Example attribution'
                            },
                            calculateRoute: () => Promise.resolve([[10, 20], [30, 40]])
                        },
                        markers: [{ location: [10, 20] }],
                        routes: [{ locations: [[10, 20], [30, 40]] }],
                        [`on${item}Added`]: () => { throw reason; },
                        onReady,
                        onUpdated
                    }).dxMap('instance');
                    const render = map._lastAsyncAction;
                    if(queuedBeforeFailure) {
                        map.option('zoom', 8);
                    }

                    await assert.rejects(render, reason, 'render preserves the handler error');
                    if(!queuedBeforeFailure) {
                        map.option('zoom', 8);
                    }
                    await map._lastAsyncAction;

                    assert.strictEqual(openLayersMock.viewZoom, 8, 'the zoom update is applied');
                    assert.ok(onReady.calledOnce, 'the initialized map raises ready once');
                    assert.strictEqual(onReady.firstCall?.args[0].originalMap, openLayersMock.mapInstance, 'ready exposes the initialized map');
                    assert.ok(onUpdated.calledOnce, 'the successful update raises updated');
                    assert.ok(logError.calledOnceWithExactly(reason), 'the handler error is logged once');
                } finally {
                    logError.restore();
                }
            });
        });
    });
    QUnit.test('an initial tileServer error blocks updates even after the map object is created', async function(assert) {
        const reason = new Error('Initial tile configuration failed');
        const logError = sinon.stub(logger, 'error');
        const onReady = sinon.spy();

        try {
            const map = $('#map').dxMap({
                provider: 'osm',
                providerConfig: {
                    tileServer: () => { throw reason; }
                },
                onReady
            }).dxMap('instance');
            const render = map._lastAsyncAction;
            const updateZoom = sinon.spy(map._provider, 'updateZoom');
            map.option('zoom', 8);

            await assert.rejects(render, reason, 'render preserves the initialization error');
            await map._lastAsyncAction;

            assert.ok(map._provider.map(), 'the map object exists before initialization completes');
            assert.ok(updateZoom.notCalled, 'the partially initialized provider is not updated');
            assert.ok(onReady.notCalled, 'failed initialization does not raise ready');
            assert.ok(logError.calledOnceWithExactly(reason), 'the initialization error is logged once');
        } finally {
            logError.restore();
        }
    });
    QUnit.test('missing OpenLayers is logged once without observing the render promise', async function(assert) {
        const logError = sinon.stub(logger, 'error');
        const unhandledRejection = sinon.spy();
        window.addEventListener('unhandledrejection', unhandledRejection);
        delete window.ol;

        try {
            const map = $('#map').dxMap({ provider: 'osm' }).dxMap('instance');
            await new Promise(resolve => setTimeout(resolve, 50));

            assert.ok(logError.calledOnce, 'initialization logs one error without a promise observer');
            const error = logError.firstCall?.args[0];
            assert.ok(error instanceof Error, 'the diagnostic is an Error object');
            assert.strictEqual(error?.message, errors.Error('E1069').message, 'E1069 retains its message and documentation link');
            assert.ok(unhandledRejection.notCalled, 'the browser does not report the same error as unhandled');

            map.option('zoom', 5);
            await map._lastAsyncAction;
            map.option('zoom', 6);
            await map._lastAsyncAction;

            assert.ok(logError.calledOnce, 'subsequent updates do not repeat the initialization error');
        } finally {
            window.removeEventListener('unhandledrejection', unhandledRejection);
            logError.restore();
        }
    });
    QUnit.test('a throwing tileServer callback does not block later option updates', async function(assert) {
        const reason = new Error('Tile configuration failed');
        const onUpdated = sinon.spy();
        const map = await new Promise(resolve => {
            $('#map').dxMap({
                provider: 'osm',
                providerConfig: {
                    tileServer: type => {
                        if(type === 'satellite') {
                            throw reason;
                        }
                        return {
                            url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                            attribution: 'Example attribution'
                        };
                    }
                },
                onReady: ({ component }) => resolve(component),
                onUpdated
            });
        });
        const originalSource = openLayersMock.tileLayer.source;
        onUpdated.resetHistory();
        map.option('type', 'satellite');
        const failedAction = map._lastAsyncAction;
        map.option('zoom', 8);

        await assert.rejects(failedAction, reason, 'the callback error remains available');
        await map._lastAsyncAction;

        assert.strictEqual(openLayersMock.tileLayer.source, originalSource, 'the existing tiles are preserved');
        assert.strictEqual(openLayersMock.viewZoom, 8, 'the queued zoom change is applied');
        assert.ok(onUpdated.calledOnce, 'only the successful update raises updated');
    });
    QUnit.test('load rejects with E1069 when the OpenLayers ImageTile API is missing', function(assert) {
        const done = assert.async();
        const provider = createProvider();
        window.ol = Object.assign({}, openLayersMock, {
            source: {}
        });
        provider._loadImpl().then(() => {
            assert.ok(false, 'load should reject');
            done();
        }, error => {
            assert.strictEqual(error.message, errors.Error('E1069').message, 'E1069 is returned');
            done();
        });
    });
    QUnit.test('load rejects with E1069 when the OpenLayers Overlay API is missing', function(assert) {
        const done = assert.async();
        const provider = createProvider();
        window.ol = Object.assign({}, openLayersMock);
        delete window.ol.Overlay;
        provider._loadImpl().then(() => {
            assert.ok(false, 'load should reject');
            done();
        }, error => {
            assert.strictEqual(error.message, errors.Error('E1069').message, 'E1069 is returned');
            done();
        });
    });
    ['getUserProjection', 'toLonLat', 'transform', 'transformExtent'].forEach(apiName => {
        QUnit.test(`load rejects with E1069 when the OpenLayers ${apiName} API is missing`, function(assert) {
            const done = assert.async();
            const provider = createProvider();
            const projectionApi = Object.assign({}, openLayersMock.proj);
            delete projectionApi[apiName];
            window.ol = Object.assign({}, openLayersMock, {
                proj: projectionApi
            });
            provider._loadImpl().then(() => {
                assert.ok(false, 'load should reject');
                done();
            }, error => {
                assert.strictEqual(error.message, errors.Error('E1069').message, 'E1069 is returned');
                done();
            });
        });
    });
    QUnit.test('dispose detaches the OpenLayers map and removes its tile layer', function(assert) {
        const done = assert.async();
        const map = $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => {
                const tileLayer = openLayersMock.tileLayer;
                map.dispose();
                assert.strictEqual(openLayersMock.mapTarget, undefined, 'map target is cleared');
                assert.ok(openLayersMock.removedLayers.includes(tileLayer), 'tile layer is removed');
                done();
            }
        }).dxMap('instance');
    });
});
QUnit.module('OSM: async batch recovery', moduleConfig, () => {
    ['markers', 'routes'].forEach(collection => {
        QUnit.test(`clearing ${collection} waits for a failed batch to finish`, async function(assert) {
            const reason = new Error('Added callback failed');
            const logError = sinon.stub(logger, 'error');
            const onUpdated = sinon.spy();
            const onRemoved = sinon.spy();
            let firstAdded;
            const added = new Promise(resolve => { firstAdded = resolve; });
            let resolvePending;
            const pending = new Promise(resolve => { resolvePending = resolve; });
            const isMarkers = collection === 'markers';
            const first = isMarkers
                ? { location: [10, 20] }
                : { locations: [[10, 20], [11, 21]] };
            const second = isMarkers
                ? { location: 'Pending location' }
                : { locations: [[30, 40], [31, 41]] };
            const onAdded = sinon.spy(({ options }) => {
                if(options === first) {
                    firstAdded();
                    throw reason;
                }
            });
            try {
                const map = $('#map').dxMap({
                    provider: 'osm',
                    autoAdjust: false,
                    providerConfig: {
                        tileServer: { url: 'https://tiles.example.com/{z}/{x}/{y}.png', attribution: 'Example attribution' },
                        calculateLocation: () => pending,
                        calculateRoute: ({ locations }) => locations[0].lat === 10
                            ? Promise.resolve([[10, 20], [11, 21]])
                            : pending
                    },
                    [isMarkers ? 'onMarkerAdded' : 'onRouteAdded']: onAdded,
                    [isMarkers ? 'onMarkerRemoved' : 'onRouteRemoved']: onRemoved,
                    onUpdated
                }).dxMap('instance');
                await map._lastAsyncAction;
                onUpdated.resetHistory();

                map.option(collection, [first, second]);
                const batch = map._lastAsyncAction;
                const rejection = assert.rejects(batch, reason, 'the original callback error is preserved');
                await added;
                map.option(collection, []);
                const clear = map._lastAsyncAction;
                let cleared = false;
                clear.then(() => { cleared = true; });

                await new Promise(resolve => setTimeout(resolve));

                assert.notOk(cleared, 'the next operation waits for the whole batch');
                assert.ok(onRemoved.notCalled, 'removal does not overlap with pending additions');
                resolvePending(isMarkers ? { lat: 30, lng: 40 } : [[30, 40], [31, 41]]);
                await rejection;
                await clear;
                await new Promise(resolve => setTimeout(resolve));

                assert.strictEqual(map.option(collection).length, 0, 'the collection option is empty');
                assert.strictEqual(map._provider[`_${collection}`].length, 0, 'no items remain in the provider');
                if(isMarkers) {
                    assert.strictEqual(openLayersMock.addedOverlays.length, openLayersMock.removedOverlays.length, 'all marker overlays are removed');
                } else {
                    assert.strictEqual(openLayersMock.addedVectorLayers[0].getSource().getFeatures().length, 0, 'all route features are removed');
                }
                assert.ok(onAdded.calledTwice, 'both additions finish before removal');
                assert.ok(onRemoved.calledTwice, 'both items are removed');
                assert.ok(onUpdated.calledOnce, 'only the successful clear raises updated');
                assert.ok(logError.calledOnceWithExactly(reason), 'the callback error is logged once');
            } finally {
                logError.restore();
            }
        });
    });
});
QUnit.module('OSM: tile server', moduleConfig, () => {
    QUnit.test('string tileServer creates a tile layer with defaults', function(assert) {
        const done = assert.async();
        const log = sinon.stub(errors, 'log');
        $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: 'https://tiles.example.com/{z}/{x}/{y}.png'
            },
            onReady: () => {
                assert.deepEqual(openLayersMock.tileSourceOptions, {
                    maxZoom: 19,
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png'
                }, 'tile source defaults are applied');
                assert.ok(log.calledWith('W1032'), 'missing attribution warning is logged');
                log.restore();
                done();
            }
        });
    });
    QUnit.test('tileServer config passes attribution and maxZoom', function(assert) {
        const done = assert.async();
        $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution',
                    maxZoom: 17
                }
            },
            onReady: () => {
                assert.deepEqual(openLayersMock.tileSourceOptions, {
                    attributions: 'Example attribution',
                    maxZoom: 17,
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png'
                }, 'tile source config is passed');
                done();
            }
        });
    });
    QUnit.test('tileServer callback receives the initial map type', function(assert) {
        const done = assert.async();
        const tileServer = sinon.spy(() => ({
            url: 'https://tiles.example.com/{z}/{x}/{y}.png',
            attribution: 'Example attribution'
        }));
        $('#map').dxMap({
            provider: 'osm',
            type: 'satellite',
            providerConfig: {
                tileServer
            },
            onReady: () => {
                assert.ok(tileServer.calledOnceWithExactly('satellite'), 'map type is passed');
                done();
            }
        });
    });
    QUnit.test('tileServer callback can return a URL string', function(assert) {
        const done = assert.async();
        const log = sinon.stub(errors, 'log');
        $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: () => 'https://tiles.example.com/{z}/{x}/{y}.png'
            },
            onReady: () => {
                assert.strictEqual(openLayersMock.tileSourceOptions.url, 'https://tiles.example.com/{z}/{x}/{y}.png', 'URL string is used');
                assert.ok(log.calledWith('W1032'), 'missing attribution warning is logged');
                log.restore();
                done();
            }
        });
    });
    QUnit.test('tileServer callback can return undefined on initialization', function(assert) {
        const done = assert.async();
        const log = sinon.stub(errors, 'log');
        $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: () => undefined
            },
            onReady: () => {
                assert.ok(log.calledWith('W1030'), 'W1030 is logged');
                assert.strictEqual(openLayersMock.addedTileLayers.length, 0, 'tile layer is not created');
                log.restore();
                done();
            }
        });
    });
    QUnit.test('subdomains string is expanded for OpenLayers', function(assert) {
        const done = assert.async();
        $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: 'https://{s}.tiles.example.com/{z}/{x}/{y}.png?mirror={s}',
                    attribution: 'Example attribution',
                    subdomains: 'ab'
                }
            },
            onReady: () => {
                assert.deepEqual(openLayersMock.tileSourceOptions.url, ['https://a.tiles.example.com/{z}/{x}/{y}.png?mirror=a', 'https://b.tiles.example.com/{z}/{x}/{y}.png?mirror=b'], 'all subdomain placeholders are expanded');
                done();
            }
        });
    });
    QUnit.test('default subdomains are expanded for OpenLayers', function(assert) {
        const done = assert.async();
        $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: 'https://{s}.tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => {
                assert.deepEqual(openLayersMock.tileSourceOptions.url, ['https://a.tiles.example.com/{z}/{x}/{y}.png', 'https://b.tiles.example.com/{z}/{x}/{y}.png', 'https://c.tiles.example.com/{z}/{x}/{y}.png'], 'default subdomains are expanded');
                done();
            }
        });
    });
    QUnit.test('empty subdomains use the default value', function(assert) {
        ['', []].forEach(value => {
            const provider = new OsmProvider({
                option: () => ({
                    providerConfig: {
                        tileServer: {
                            url: 'https://{s}.tiles.example.com/{z}/{x}/{y}.png',
                            attribution: 'Example attribution',
                            subdomains: value
                        }
                    }
                })
            }, null);
            const options = provider._resolveTileLayerOptions('roadmap');
            const valueType = Array.isArray(value) ? 'array' : 'string';

            assert.strictEqual(options.subdomains, 'abc', `empty ${valueType} uses default subdomains`);
        });
    });
    QUnit.test('subdomains array is expanded for OpenLayers', function(assert) {
        const done = assert.async();
        $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: 'https://{s}.tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution',
                    subdomains: ['first', 'second']
                }
            },
            onReady: () => {
                assert.deepEqual(openLayersMock.tileSourceOptions.url, ['https://first.tiles.example.com/{z}/{x}/{y}.png', 'https://second.tiles.example.com/{z}/{x}/{y}.png'], 'subdomains are expanded');
                done();
            }
        });
    });
    QUnit.test('missing tileServer logs W1030 and keeps the map initialized', function(assert) {
        const done = assert.async();
        const log = sinon.stub(errors, 'log');
        $('#map').dxMap({
            provider: 'osm',
            onReady: () => {
                assert.ok(log.calledWith('W1030'), 'W1030 is logged');
                assert.strictEqual(openLayersMock.addedTileLayers.length, 0, 'tile layer is not created');
                log.restore();
                done();
            }
        });
    });
    QUnit.test('tileServer with an empty URL logs W1030 and keeps the map initialized', function(assert) {
        const done = assert.async();
        const log = sinon.stub(errors, 'log');
        $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: ''
                }
            },
            onReady: () => {
                assert.ok(log.calledWith('W1030'), 'W1030 is logged');
                assert.strictEqual(openLayersMock.addedTileLayers.length, 0, 'tile layer is not created');
                log.restore();
                done();
            }
        });
    });
    QUnit.test('missing attribution logs W1032 and keeps the tile layer', function(assert) {
        const done = assert.async();
        const log = sinon.stub(errors, 'log');
        $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: 'https://tiles.example.com/{z}/{x}/{y}.png'
            },
            onReady: () => {
                assert.ok(log.calledWith('W1032'), 'W1032 is logged');
                assert.strictEqual(openLayersMock.addedTileLayers.length, 1, 'tile layer is created');
                log.restore();
                done();
            }
        });
    });
    [false, true].forEach(initialAttribution => {
        QUnit.test(`missing attribution logs W1032 once across map types (initial attribution: ${initialAttribution})`, async function(assert) {
            const log = sinon.stub(errors, 'log');
            try {
                const map = await new Promise(resolve => {
                    $('#map').dxMap({
                        provider: 'osm',
                        providerConfig: {
                            tileServer: type => ({
                                url: `https://${type}.example.com/{z}/{x}/{y}.png`,
                                attribution: initialAttribution && type === 'roadmap' ? 'Example attribution' : undefined
                            })
                        },
                        onReady: ({ component }) => resolve(component)
                    });
                });
                assert.strictEqual(log.callCount, initialAttribution ? 0 : 1, 'initial warning depends on attribution');

                const types = ['satellite', 'hybrid', 'roadmap', 'satellite'];
                for(let index = 0; index < types.length; index++) {
                    const type = types[index];
                    map.option('type', type);
                    await map._lastAsyncAction;

                    assert.ok(log.calledOnceWithExactly('W1032'), 'missing attribution is reported only once');
                    assert.strictEqual(openLayersMock.tileSourceOptions.url, `https://${type}.example.com/{z}/{x}/{y}.png`, 'tile source is still updated');
                }
            } finally {
                log.restore();
            }
        });
    });
    QUnit.test('missing attribution logs W1032 again for a new provider', async function(assert) {
        const log = sinon.stub(errors, 'log');
        try {
            const map = await new Promise(resolve => {
                $('#map').dxMap({
                    provider: 'osm',
                    providerConfig: {
                        tileServer: 'https://first.example.com/{z}/{x}/{y}.png'
                    },
                    onReady: ({ component }) => resolve(component)
                });
            });
            assert.ok(log.calledOnceWithExactly('W1032'), 'initial provider reports missing attribution');
            const originalProvider = map._provider;

            await new Promise(resolve => {
                map.option('onReady', resolve);
                map.option('providerConfig', {
                    tileServer: 'https://second.example.com/{z}/{x}/{y}.png'
                });
            });

            assert.notStrictEqual(map._provider, originalProvider, 'provider is recreated');
            assert.ok(log.calledTwice, 'new provider has its own warning');
            assert.ok(log.alwaysCalledWithExactly('W1032'), 'only missing attribution is reported');
            assert.strictEqual(openLayersMock.tileSourceOptions.url, 'https://second.example.com/{z}/{x}/{y}.png', 'new tile server is used');
        } finally {
            log.restore();
        }
    });
    QUnit.test('changing type replaces the tile source returned by the callback', function(assert) {
        const done = assert.async();
        const initialized = $.Deferred();
        const map = $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: type => ({
                    url: `https://${type}.example.com/{z}/{x}/{y}.png`,
                    attribution: 'Example attribution'
                })
            },
            onReady: () => initialized.resolve()
        }).dxMap('instance');
        initialized.done(() => {
            map.option('onUpdated', () => {
                assert.strictEqual(openLayersMock.tileSourceOptions.url, 'https://satellite.example.com/{z}/{x}/{y}.png', 'tile source is replaced');
                assert.strictEqual(openLayersMock.tileSourceChanges.length, 1, 'existing layer receives the new source');
                done();
            });
            map.option('type', 'satellite');
        });
    });
    QUnit.test('changing type preserves a fixed tile source', function(assert) {
        const done = assert.async();
        const initialized = $.Deferred();
        const map = $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => initialized.resolve()
        }).dxMap('instance');
        initialized.done(() => {
            const originalSource = openLayersMock.tileLayer.source;
            map.option('onUpdated', () => {
                assert.strictEqual(openLayersMock.tileLayer.source, originalSource, 'fixed source is preserved');
                assert.strictEqual(openLayersMock.tileSourceChanges.length, 0, 'tile layer does not receive another source');
                done();
            });
            map.option('type', 'satellite');
        });
    });
    QUnit.test('missing tile config logs W1030 once per type and preserves the current source', async function(assert) {
        const log = sinon.stub(errors, 'log');
        try {
            const map = await new Promise(resolve => {
                $('#map').dxMap({
                    provider: 'osm',
                    providerConfig: {
                        tileServer: type => type === 'roadmap' ? {
                            url: 'https://roadmap.example.com/{z}/{x}/{y}.png',
                            attribution: 'Example attribution'
                        } : undefined
                    },
                    onReady: ({ component }) => resolve(component)
                });
            });
            const originalSource = openLayersMock.tileLayer.source;
            const changes = [['satellite', 1], ['hybrid', 2], ['roadmap', 2], ['satellite', 2], ['hybrid', 2]];

            for(let index = 0; index < changes.length; index++) {
                const [type, warningCount] = changes[index];
                map.option('type', type);
                await map._lastAsyncAction;

                assert.strictEqual(openLayersMock.tileLayer.source, originalSource, 'current source is preserved');
                assert.strictEqual(log.callCount, warningCount, `missing config is reported once for ${type}`);
                assert.ok(log.alwaysCalledWithExactly('W1030'), 'only missing tile config is reported');
            }
        } finally {
            log.restore();
        }
    });
    QUnit.test('missing tile config can be resolved again without repeating W1030', async function(assert) {
        const log = sinon.stub(errors, 'log');
        let config;
        const tileServer = sinon.spy(() => config);
        try {
            const map = await new Promise(resolve => {
                $('#map').dxMap({
                    provider: 'osm',
                    type: 'satellite',
                    providerConfig: { tileServer },
                    onReady: ({ component }) => resolve(component)
                });
            });
            assert.strictEqual(openLayersMock.addedTileLayers.length, 0, 'initial missing config leaves the map without tiles');

            await map._provider.updateMapType();
            assert.ok(tileServer.calledTwice, 'an unresolved map type is checked again');
            assert.ok(log.calledOnceWithExactly('W1030'), 'the repeated lookup does not repeat the warning');

            config = {
                url: 'https://satellite.example.com/{z}/{x}/{y}.png',
                attribution: 'Example attribution'
            };
            await map._provider.updateMapType();

            assert.strictEqual(tileServer.callCount, 3, 'the callback is still evaluated');
            assert.strictEqual(openLayersMock.addedTileLayers.length, 1, 'available config creates the tile layer');
            assert.strictEqual(openLayersMock.tileSourceOptions.url, config.url, 'the new source is applied');
            assert.ok(log.calledOnceWithExactly('W1030'), 'no additional warning is logged');
        } finally {
            log.restore();
        }
    });
    QUnit.test('missing tile config logs W1030 again for a new provider', async function(assert) {
        const log = sinon.stub(errors, 'log');
        try {
            const map = await new Promise(resolve => {
                $('#map').dxMap({
                    provider: 'osm',
                    providerConfig: { tileServer: () => undefined },
                    onReady: ({ component }) => resolve(component)
                });
            });
            assert.ok(log.calledOnceWithExactly('W1030'), 'initial provider reports missing tile config');
            const originalProvider = map._provider;

            await new Promise(resolve => {
                map.option('onReady', resolve);
                map.option('providerConfig', { tileServer: () => undefined });
            });

            assert.notStrictEqual(map._provider, originalProvider, 'provider is recreated');
            assert.ok(log.calledTwice, 'new provider has its own warning');
            assert.ok(log.alwaysCalledWithExactly('W1030'), 'only missing tile config is reported');
        } finally {
            log.restore();
        }
    });
    QUnit.test('tile source creation failure preserves the current source', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const engineMap = engine.createMap(document.createElement('div'));
        const firstOptions = {
            attribution: 'Example attribution',
            maxZoom: 19,
            url: 'https://roadmap.example.com/{z}/{x}/{y}.png'
        };
        engineMap.replaceTileLayer(firstOptions);
        const originalSource = openLayersMock.tileLayer.source;
        openLayersMock.throwOnTileSource = true;
        assert.throws(() => engineMap.replaceTileLayer({
            ...firstOptions,
            url: 'https://satellite.example.com/{z}/{x}/{y}.png'
        }), /Tile source creation failed/, 'source error is propagated');
        assert.strictEqual(openLayersMock.tileLayer.source, originalSource, 'current source is preserved');
        engineMap.dispose();
    });
    QUnit.test('changing providerConfig recreates the map with the new tile server', function(assert) {
        const done = assert.async();
        const initialized = $.Deferred();
        let originalMap;
        const map = $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: 'https://first.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: e => {
                originalMap = e.originalMap;
                initialized.resolve();
            }
        }).dxMap('instance');
        initialized.done(() => {
            map.option('onReady', e => {
                assert.notStrictEqual(e.originalMap, originalMap, 'map is recreated');
                assert.strictEqual(openLayersMock.tileSourceOptions.url, 'https://second.example.com/{z}/{x}/{y}.png', 'new tile server is used');
                done();
            });
            map.option('providerConfig', {
                tileServer: {
                    url: 'https://second.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            });
        });
    });
});
QUnit.module('OSM: initial view', moduleConfig, () => {
    QUnit.test('default center, zoom, and map type are applied', function(assert) {
        const done = assert.async();
        const tileServer = sinon.spy(() => ({
            url: 'https://tiles.example.com/{z}/{x}/{y}.png',
            attribution: 'Example attribution'
        }));
        $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer
            },
            onReady: () => {
                assert.deepEqual(openLayersMock.viewCenter, [0, 0], 'default center is applied');
                assert.strictEqual(openLayersMock.viewZoom, 1, 'default zoom is applied');
                assert.ok(tileServer.calledOnceWithExactly('roadmap'), 'default map type is applied');
                done();
            }
        });
    });
    QUnit.test('center and fractional zoom are applied to the OpenLayers view', function(assert) {
        const done = assert.async();
        $('#map').dxMap({
            provider: 'osm',
            center: {
                lat: 40.74,
                lng: -73.98
            },
            zoom: 12.5,
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => {
                const lastProjectedCoordinate = openLayersMock.projectedCoordinates[openLayersMock.projectedCoordinates.length - 1];
                assert.ok(openLayersMock.projectedCoordinates.length > 0, 'projection API is called');
                assert.deepEqual(lastProjectedCoordinate, [-73.98, 40.74], 'longitude and latitude are passed to the projection API');
                assert.deepEqual(openLayersMock.viewCenter, [-73980, 40740], 'projected center is applied');
                assert.strictEqual(openLayersMock.viewZoom, 12.5, 'fractional zoom is applied');
                assert.strictEqual(openLayersMock.viewCenterSetCount, 0, 'initial center is not applied twice');
                assert.strictEqual(openLayersMock.viewZoomSetCount, 0, 'initial zoom is not applied twice');
                done();
            }
        });
    });
    QUnit.test('changing center preserves the current map zoom', function(assert) {
        const done = assert.async();
        const initialized = $.Deferred();
        const map = $('#map').dxMap({
            provider: 'osm',
            center: {
                lat: 40.74,
                lng: -73.98
            },
            zoom: 12,
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => initialized.resolve()
        }).dxMap('instance');
        initialized.done(() => {
            openLayersMock.mapInstance.getView().setZoom(14);
            map.option('onUpdated', () => {
                assert.strictEqual(openLayersMock.viewZoom, 14, 'current zoom is preserved');
                done();
            });
            map.option('center', {
                lat: 40.75,
                lng: -73.97
            });
        });
    });
    QUnit.test('changing zoom applies a fractional value and preserves center', function(assert) {
        const done = assert.async();
        const initialized = $.Deferred();
        const map = $('#map').dxMap({
            provider: 'osm',
            center: {
                lat: 40.74,
                lng: -73.98
            },
            zoom: 12,
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => initialized.resolve()
        }).dxMap('instance');
        initialized.done(() => {
            const center = [...openLayersMock.viewCenter];
            const centerSetCount = openLayersMock.viewCenterSetCount;
            map.option('onUpdated', () => {
                assert.strictEqual(openLayersMock.viewZoom, 12.5, 'fractional zoom is applied');
                assert.deepEqual(openLayersMock.viewCenter, center, 'center value is preserved');
                assert.strictEqual(openLayersMock.viewCenterSetCount, centerSetCount, 'center is not reapplied');
                done();
            });
            map.option('zoom', 12.5);
        });
    });
});
QUnit.module('OSM: location calculation', moduleConfig, () => {
    const tileServer = {
        url: 'https://tiles.example.com/{z}/{x}/{y}.png',
        attribution: 'Example attribution'
    };
    QUnit.test('calculateLocation resolves a string center', function(assert) {
        const done = assert.async();
        const calculateLocation = sinon.spy(query => Promise.resolve({
            lat: 40.74,
            lng: -73.98
        }));
        $('#map').dxMap({
            provider: 'osm',
            center: 'New York',
            providerConfig: {
                tileServer,
                calculateLocation
            },
            onReady: () => {
                assert.ok(calculateLocation.calledOnceWithExactly('New York'), 'raw query is passed to the callback');
                assert.deepEqual(openLayersMock.viewCenter, [-73980, 40740], 'calculated center is applied');
                done();
            }
        });
    });
    QUnit.test('numeric string center does not call calculateLocation', function(assert) {
        const done = assert.async();
        const calculateLocation = sinon.spy(() => Promise.resolve({
            lat: 0,
            lng: 0
        }));
        $('#map').dxMap({
            provider: 'osm',
            center: '40.74, -73.98',
            providerConfig: {
                tileServer,
                calculateLocation
            },
            onReady: () => {
                assert.ok(calculateLocation.notCalled, 'coordinate string is resolved locally');
                assert.deepEqual(openLayersMock.viewCenter, [-73980, 40740], 'coordinate string is applied');
                done();
            }
        });
    });
    QUnit.test('missing calculateLocation logs W1031 once and uses the default location', function(assert) {
        const done = assert.async();
        const log = sinon.stub(errors, 'log');
        const provider = createProvider();
        provider._resolveLocation('Unknown place').then(location => {
            assert.deepEqual(location, {
                lat: 0,
                lng: 0
            }, 'default location is returned');
            return provider._resolveLocation('Another place');
        }).then(location => {
            assert.deepEqual(location, {
                lat: 0,
                lng: 0
            }, 'default location is returned for subsequent queries');
            assert.ok(log.calledOnceWithExactly('W1031'), 'W1031 is logged');
            log.restore();
            done();
        });
    });
    QUnit.test('successful calculated locations are cached', function(assert) {
        const done = assert.async();
        const calculateLocation = sinon.spy(() => Promise.resolve({
            lat: 40.74,
            lng: -73.98
        }));
        const provider = new OsmProvider({
            option: () => ({
                providerConfig: {
                    calculateLocation
                }
            })
        }, null);
        provider._resolveLocation('New York').then(() => provider._resolveLocation('New York')).then(location => {
            assert.deepEqual(location, {
                lat: 40.74,
                lng: -73.98
            }, 'cached location is returned');
            assert.ok(calculateLocation.calledOnce, 'callback is called once');
            done();
        });
    });
    QUnit.test('concurrent calculations for the same location share one request', function(assert) {
        const done = assert.async();
        let resolveLocation;
        const locationPromise = new Promise(resolve => {
            resolveLocation = resolve;
        });
        const calculateLocation = sinon.spy(() => locationPromise);
        const provider = new OsmProvider({
            option: () => ({
                providerConfig: {
                    calculateLocation
                }
            })
        }, null);
        const first = provider._resolveLocation('New York');
        const second = provider._resolveLocation('New York');
        resolveLocation({
            lat: 40.74,
            lng: -73.98
        });
        Promise.all([first, second]).then(locations => {
            assert.deepEqual(locations, [{
                lat: 40.74,
                lng: -73.98
            }, {
                lat: 40.74,
                lng: -73.98
            }], 'both callers receive the calculated location');
            assert.ok(calculateLocation.calledOnce, 'callback is called once');
            done();
        });
    });
    QUnit.test('an invalid callback result is not cached', function(assert) {
        const done = assert.async();
        const log = sinon.stub(errors, 'log');
        const calculateLocation = sinon.stub();
        calculateLocation.onFirstCall().returns(Promise.resolve(undefined));
        calculateLocation.onSecondCall().returns(Promise.resolve({
            lat: 40.74,
            lng: -73.98
        }));
        const provider = new OsmProvider({
            option: () => ({
                providerConfig: {
                    calculateLocation
                }
            })
        }, null);
        provider._resolveLocation('New York').then(firstLocation => {
            assert.deepEqual(firstLocation, {
                lat: 0,
                lng: 0
            }, 'invalid result uses the default location');
            return provider._resolveLocation('New York');
        }).then(secondLocation => {
            assert.deepEqual(secondLocation, {
                lat: 40.74,
                lng: -73.98
            }, 'callback is retried');
            assert.ok(calculateLocation.calledTwice, 'invalid result is not cached');
            assert.ok(log.calledOnceWithExactly('W1006', 'calculateLocation returned an invalid result.'), 'invalid result is reported');
            log.restore();
            done();
        });
    });
    QUnit.test('a rejected callback result is not cached', function(assert) {
        const done = assert.async();
        const log = sinon.stub(errors, 'log');
        const rejection = new Error('service unavailable');
        const calculateLocation = sinon.stub();
        calculateLocation.onFirstCall().returns(Promise.reject(rejection));
        calculateLocation.onSecondCall().returns(Promise.resolve({
            lat: 40.74,
            lng: -73.98
        }));
        const provider = new OsmProvider({
            option: () => ({
                providerConfig: {
                    calculateLocation
                }
            })
        }, null);
        provider._resolveLocation('New York').then(firstLocation => {
            assert.deepEqual(firstLocation, {
                lat: 0,
                lng: 0
            }, 'rejection uses the default location');
            return provider._resolveLocation('New York');
        }).then(secondLocation => {
            assert.deepEqual(secondLocation, {
                lat: 40.74,
                lng: -73.98
            }, 'callback is retried');
            assert.ok(calculateLocation.calledTwice, 'rejected result is not cached');
            assert.ok(log.calledOnceWithExactly('W1006', rejection), 'service rejection is reported');
            log.restore();
            done();
        });
    });
    QUnit.test('a pending center calculation does not update a cleaned provider', function(assert) {
        const done = assert.async();
        let resolveLocation;
        const locationPromise = new Promise(resolve => {
            resolveLocation = resolve;
        });
        const setOptionSilent = sinon.spy();
        const setView = sinon.spy();
        const provider = new OsmProvider({
            option: () => ({
                center: 'New York',
                providerConfig: {
                    calculateLocation: () => locationPromise
                }
            }),
            setOptionSilent
        }, null);
        provider._engineMap = {
            dispose: sinon.spy(),
            setView
        };
        provider._markers = [];
        provider._routes = [];
        const update = provider.updateCenter();
        provider.clean();
        resolveLocation({
            lat: 40.74,
            lng: -73.98
        });
        update.then(() => {
            assert.ok(setView.notCalled, 'the disposed engine map is not updated');
            assert.ok(setOptionSilent.notCalled, 'the stale center is not written to the component');
            done();
        });
    });
    QUnit.test('an older center calculation does not overwrite a newer center', function(assert) {
        const done = assert.async();
        let resolveFirst;
        let resolveSecond;
        const firstLocation = new Promise(resolve => {
            resolveFirst = resolve;
        });
        const secondLocation = new Promise(resolve => {
            resolveSecond = resolve;
        });
        const options = {
            center: 'First',
            providerConfig: {
                calculateLocation: query => query === 'First' ? firstLocation : secondLocation
            }
        };
        const setView = sinon.spy();
        const setOptionSilent = sinon.spy((name, value) => {
            options[name] = value;
        });
        const provider = new OsmProvider({
            option: () => options,
            setOptionSilent
        }, null);
        provider._engineMap = {
            setView
        };
        const firstUpdate = provider.updateCenter();
        options.center = 'Second';
        resolveFirst({
            lat: 1,
            lng: 2
        });
        firstUpdate.then(() => {
            assert.ok(setView.notCalled, 'superseded center is not applied');
            assert.ok(setOptionSilent.notCalled, 'superseded center is not written to the component');
            const secondUpdate = provider.updateCenter();
            resolveSecond({
                lat: 3,
                lng: 4
            });
            return secondUpdate;
        }).then(() => {
            assert.ok(setView.calledOnceWithExactly({
                center: {
                    lat: 3,
                    lng: 4
                }
            }), 'latest center is applied');
            assert.ok(setOptionSilent.calledOnceWithExactly('center', {
                lat: 3,
                lng: 4
            }), 'latest center is written to the component');
            done();
        });
    });
    QUnit.test('older calculated bounds are not applied after the option changes', function(assert) {
        const done = assert.async();
        let resolveFirst;
        const firstLocation = new Promise(resolve => {
            resolveFirst = resolve;
        });
        const firstBounds = {
            northEast: 'First',
            southWest: [40, -74]
        };
        const options = {
            bounds: firstBounds,
            providerConfig: {
                calculateLocation: () => firstLocation
            }
        };
        const fitBounds = sinon.spy();
        const provider = new OsmProvider({
            option: () => options
        }, null);
        provider._engineMap = {
            fitBounds
        };
        const firstUpdate = provider.updateBounds();
        firstBounds.northEast = [41, -73];
        resolveFirst({
            lat: 42,
            lng: -72
        });
        firstUpdate.then(() => {
            assert.ok(fitBounds.notCalled, 'superseded bounds are not applied');
            return provider.updateBounds();
        }).then(() => {
            assert.ok(fitBounds.calledOnceWithExactly({
                northEast: {
                    lat: 41,
                    lng: -73
                },
                southWest: {
                    lat: 40,
                    lng: -74
                }
            }), 'latest bounds are applied');
            done();
        });
    });
    QUnit.test('a pending marker calculation does not add a marker after cleanup', function(assert) {
        const done = assert.async();
        let resolveLocation;
        const locationPromise = new Promise(resolve => {
            resolveLocation = resolve;
        });
        const addMarker = sinon.spy();
        const provider = new OsmProvider({
            option: () => ({
                autoAdjust: false,
                providerConfig: {
                    calculateLocation: () => locationPromise
                }
            })
        }, null);
        provider._engineMap = {
            addMarker,
            dispose: sinon.spy()
        };
        provider._markers = [];
        provider._routes = [];
        const add = provider.addMarkers([{
            location: 'New York'
        }]);
        provider.clean();
        resolveLocation({
            lat: 40.74,
            lng: -73.98
        });
        add.then(() => {
            assert.ok(false, 'the stale marker operation should reject');
            done();
        }, error => {
            assert.ok(addMarker.notCalled, 'no marker is added to the disposed engine map');
            assert.ok(error instanceof Error, 'the stale operation rejects with an Error');
            assert.strictEqual(error.message, 'The map was disposed or replaced during marker creation.', 'the rejection explains why marker creation was cancelled');
            done();
        });
    });
});
QUnit.module('OSM: markers', moduleConfig, () => {
    const tileServer = {
        url: 'https://tiles.example.com/{z}/{x}/{y}.png',
        attribution: 'Example attribution'
    };
    QUnit.test('addMarker completes after disposal during location calculation', async function(assert) {
        let completeLocation;
        let locationStarted;
        const started = new Promise(resolve => { locationStarted = resolve; });
        const calculateLocation = () => new Promise(resolve => {
            completeLocation = resolve;
            locationStarted();
        });
        const onMarkerAdded = sinon.spy();
        const map = await new Promise(resolve => {
            $('#map').dxMap({
                provider: 'osm',
                autoAdjust: false,
                providerConfig: { tileServer, calculateLocation },
                onMarkerAdded,
                onReady: ({ component }) => resolve(component)
            });
        });
        const pending = map.addMarker({ location: 'Start' });
        await started;
        map.dispose();
        completeLocation({ lat: 40.7, lng: -74 });

        assert.strictEqual(await pending, undefined, 'the public operation completes without an instance');
        assert.strictEqual(openLayersMock.addedOverlays.length, 0, 'no marker is added to the disposed map');
        assert.ok(onMarkerAdded.notCalled, 'no added event is fired');
    });

    QUnit.test('initial marker uses an OpenLayers overlay', function(assert) {
        const done = assert.async();
        const marker = {
            location: {
                lat: 40.74,
                lng: -73.98
            }
        };
        let markerAddedEvent;
        $('#map').dxMap({
            provider: 'osm',
            autoAdjust: false,
            markers: [marker],
            providerConfig: {
                tileServer
            },
            onMarkerAdded: e => {
                markerAddedEvent = e;
            },
            onReady: () => {
                const overlay = openLayersMock.addedOverlays[0];
                const element = overlay.options.element;
                assert.strictEqual(openLayersMock.addedOverlays.length, 1, 'one overlay is added');
                assert.deepEqual(overlay.options.position, [-73980, 40740], 'marker location is projected');
                assert.strictEqual(overlay.options.positioning, 'bottom-center', 'marker tip is anchored to its location');
                assert.strictEqual(overlay.options.stopEvent, false, 'map interactions remain available over the marker');
                assert.ok(element.classList.contains('dx-map-marker-default'), 'default marker is rendered');
                assert.strictEqual(element.getAttribute('role'), 'img', 'non-interactive marker has image semantics');
                assert.strictEqual(element.getAttribute('aria-label'), 'Map marker', 'non-interactive marker has an accessible name');
                assert.notOk(element.hasAttribute('tabindex'), 'non-interactive marker is not added to the tab order');
                assert.strictEqual(getComputedStyle(element).width, '44px', 'default marker keeps a sufficiently large hit area');
                assert.strictEqual(getComputedStyle(element).height, '44px', 'default marker keeps a sufficiently large hit area');
                const markerSvg = element.querySelector('.dx-map-marker-default-icon');
                assert.ok(markerSvg, 'default marker SVG is rendered');
                assert.strictEqual(markerSvg.getAttribute('aria-hidden'), 'true', 'the decorative SVG is not announced separately');
                assert.strictEqual(markerSvg.getAttribute('viewBox'), '5 2 14 20', 'existing pinmap geometry is fitted to the marker');
                assert.strictEqual(markerSvg.getAttribute('width'), '24.5', 'default marker width matches the standard marker size');
                assert.strictEqual(markerSvg.getAttribute('height'), '36.5', 'default marker height matches the standard marker size');
                const markerBody = element.querySelector('.dx-map-marker-default-body');
                const markerCenter = element.querySelector('.dx-map-marker-default-center');
                assert.ok(markerBody, 'marker body is rendered');
                assert.notOk(markerBody.hasAttribute('fill'), 'marker body color is defined by the theme stylesheet');
                assert.notOk(markerBody.hasAttribute('stroke'), 'marker outline color is defined by the theme stylesheet');
                assert.strictEqual(markerBody.getAttribute('stroke-width'), '0.5', 'marker outline does not obscure its body');
                assert.ok(markerCenter, 'marker center is rendered');
                assert.notOk(markerCenter.hasAttribute('fill'), 'marker center color is defined by the theme stylesheet');
                assert.strictEqual(markerAddedEvent.options, marker, 'marker options are passed to onMarkerAdded');
                assert.strictEqual(markerAddedEvent.originalMarker, overlay, 'OpenLayers overlay is exposed as originalMarker');
                done();
            }
        });
    });
    QUnit.test('marker position synchronization follows a replaced OpenLayers view', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const engineMap = engine.createMap(document.createElement('div'));
        const map = openLayersMock.mapInstance;
        const initialView = map.getView();
        engineMap.addMarker({
            location: {
                lat: 10,
                lng: -179
            }
        });
        const replacementView = new openLayersMock.View({
            center: [179000, 0],
            projection: 'EPSG:3857',
            zoom: 1
        });

        map.setView(replacementView);

        assert.deepEqual(openLayersMock.addedOverlays[0].options.position, [181000, 10000], 'marker moves into the replacement view world');
        assert.strictEqual(initialView.eventHandlers['change:center'].length, 0, 'old view listener is removed');
        assert.strictEqual(replacementView.eventHandlers['change:center'].length, 1, 'replacement view listener is added');

        const synchronizedPositionCount = openLayersMock.overlayPositionChanges.length;
        replacementView.setCenter([179000, 0]);
        assert.strictEqual(openLayersMock.overlayPositionChanges.length, synchronizedPositionCount, 'unchanged marker position is not written again');

        const positionChangeCount = openLayersMock.overlayPositionChanges.length;
        initialView.setCenter([-179000, 0]);
        assert.strictEqual(openLayersMock.overlayPositionChanges.length, positionChangeCount, 'old view no longer updates marker positions');

        replacementView.setCenter([-179000, 0]);
        assert.deepEqual(openLayersMock.addedOverlays[0].options.position, [-179000, 10000], 'replacement view updates marker positions');

        engineMap.dispose();

        assert.strictEqual(map.eventHandlers['change:view'].length, 0, 'view replacement listener is removed on dispose');
        assert.strictEqual(replacementView.eventHandlers['change:center'].length, 0, 'replacement view listener is removed on dispose');
    });
    [null, 'EPSG:4326'].forEach(userProjection => {
        QUnit.test(`marker world width is reused with ${userProjection ? 'user' : 'view'} projection`, function(assert) {
            openLayersMock.userProjection = userProjection;
            const scale = userProjection ? 1 : 1000;
            const engineMap = createOpenLayersEngine(openLayersMock).createMap(document.createElement('div'));
            const map = openLayersMock.mapInstance;
            const worldTransforms = () => openLayersMock.transformedCoordinates.filter(({ coordinate }) => Math.abs(coordinate[0]) === 180 && coordinate[1] === 0);
            try {
                engineMap.addMarker({ location: { lat: 10, lng: -179 } });
                engineMap.addMarker({ location: { lat: 20, lng: 179 } });
                assert.strictEqual(worldTransforms().length, 2, 'world edges are transformed once for multiple markers');

                [179, -179, 539].forEach(longitude => map.getView().setCenter([longitude * scale, 0]));
                assert.strictEqual(worldTransforms().length, 2, 'panning reuses the world width');
                assert.deepEqual(openLayersMock.addedOverlays.map(overlay => overlay.getPosition()), [[541 * scale, 10 * scale], [539 * scale, 20 * scale]], 'markers follow the nearest world');

                engineMap.addMarker({ location: { lat: 30, lng: -178 } });
                assert.strictEqual(worldTransforms().length, 2, 'new markers reuse the world width');

                map.setView(new openLayersMock.View({
                    center: [-179 * scale, 0],
                    projection: userProjection || 'EPSG:3857',
                    zoom: 1
                }));
                assert.strictEqual(worldTransforms().length, 2, 'view replacement with the same effective projection reuses the world width');
                assert.deepEqual(openLayersMock.addedOverlays.map(overlay => overlay.getPosition()), [[-179 * scale, 10 * scale], [-181 * scale, 20 * scale], [-178 * scale, 30 * scale]], 'replacement view updates marker positions');
            } finally {
                engineMap.dispose();
            }
        });
    });
    ['view', 'user'].forEach(projectionSource => {
        QUnit.test(`marker world width is updated when the ${projectionSource} projection changes`, function(assert) {
            const engineMap = createOpenLayersEngine(openLayersMock).createMap(document.createElement('div'), { center: { lat: 0, lng: 179 } });
            const map = openLayersMock.mapInstance;
            const worldTransforms = () => openLayersMock.transformedCoordinates.filter(({ coordinate }) => Math.abs(coordinate[0]) === 180 && coordinate[1] === 0);
            const setProjection = (projection, center) => {
                if(projectionSource === 'user') {
                    openLayersMock.userProjection = projection === 'EPSG:4326' ? projection : null;
                    map.getView().setCenter(center);
                } else {
                    map.setView(new openLayersMock.View({ center, projection, zoom: 1 }));
                }
            };
            try {
                engineMap.addMarker({ location: { lat: 10, lng: -179 } });
                engineMap.addMarker({ location: { lat: 20, lng: 179 } });
                assert.deepEqual(openLayersMock.addedOverlays.map(overlay => overlay.getPosition()), [[181000, 10000], [179000, 20000]], 'initial positions use the view projection');

                setProjection('EPSG:4326', [179, 0]);
                assert.strictEqual(worldTransforms().length, 4, 'world edges are transformed once for the new projection');
                assert.deepEqual(openLayersMock.addedOverlays.map(overlay => overlay.getPosition()), [[181, 10], [179, 20]], 'markers wrap using the new world width');

                map.getView().setCenter([539, 0]);
                assert.strictEqual(worldTransforms().length, 4, 'panning reuses the updated world width');
                assert.deepEqual(openLayersMock.addedOverlays.map(overlay => overlay.getPosition()), [[541, 10], [539, 20]], 'markers follow the new projection into an adjacent world');

                setProjection('EPSG:3857', [-179000, 0]);
                assert.strictEqual(worldTransforms().length, 6, 'restoring the projection recalculates the world width once');
                assert.deepEqual(openLayersMock.addedOverlays.map(overlay => overlay.getPosition()), [[-179000, 10000], [-181000, 20000]], 'restored projection does not reuse the geographic world width');
            } finally {
                engineMap.dispose();
            }
        });
    });
    QUnit.test('default marker accessible names are localized', function(assert) {
        const defaultLocale = localization.locale();
        const markerAriaLabel = 'Localized map marker';
        localization.loadMessages({ test: { 'dxMap-markerAriaLabel': markerAriaLabel } });
        localization.locale('test');
        const engineMap = createOpenLayersEngine(openLayersMock).createMap(document.createElement('div'));
        try {
            [undefined, () => {}].forEach(onClick => {
                engineMap.addMarker({ location: { lat: 40.74, lng: -73.98 }, onClick });
                const element = openLayersMock.addedOverlays.at(-1).options.element;
                assert.strictEqual(element.getAttribute('aria-label'), markerAriaLabel, 'the existing localized label is used');
                assert.strictEqual(element.getAttribute('role'), onClick ? 'button' : 'img', 'the role reflects marker interactivity');
                assert.strictEqual(element.getAttribute('tabindex'), onClick ? '0' : null, 'only interactive markers join the tab order');
            });
        } finally {
            engineMap.dispose();
            localization.locale(defaultLocale);
        }
    });
    QUnit.test('marker iconSrc takes priority over markerIconSrc', function(assert) {
        const done = assert.async();
        const defaultLocale = localization.locale();
        const markerAriaLabel = 'Localized map marker';
        localization.loadMessages({
            'test': {
                'dxMap-markerAriaLabel': markerAriaLabel
            }
        });
        localization.locale('test');
        $('#map').dxMap({
            provider: 'osm',
            autoAdjust: false,
            markerIconSrc: 'global-marker.png',
            markers: [{
                location: [40.74, -73.98]
            }, {
                location: [40.75, -73.97],
                iconSrc: 'local-marker.png',
                onClick: () => {}
            }],
            providerConfig: {
                tileServer
            },
            onReady: () => {
                try {
                    const globalIcon = openLayersMock.addedOverlays[0].options.element;
                    const localIcon = openLayersMock.addedOverlays[1].options.element;
                    assert.strictEqual(globalIcon.getAttribute('src'), 'global-marker.png', 'global marker icon is applied');
                    assert.strictEqual(globalIcon.getAttribute('alt'), markerAriaLabel, 'non-interactive custom marker has a localized alternative');
                    assert.strictEqual(localIcon.getAttribute('src'), 'local-marker.png', 'marker icon overrides the global icon');
                    assert.notOk(localIcon.hasAttribute('width'), 'custom marker keeps its natural width');
                    assert.notOk(localIcon.hasAttribute('height'), 'custom marker keeps its natural height');
                    assert.strictEqual(localIcon.getAttribute('alt'), markerAriaLabel, 'interactive custom marker has a localized alternative');
                    assert.notOk(localIcon.hasAttribute('aria-label'), 'image marker does not duplicate its accessible name');
                    assert.strictEqual(localIcon.draggable, false, 'custom marker does not start native image dragging');
                } finally {
                    localization.locale(defaultLocale);
                    done();
                }
            }
        });
    });
    QUnit.test('HTML marker and offset are passed to OpenLayers', function(assert) {
        const done = assert.async();
        $('#map').dxMap({
            provider: 'osm',
            autoAdjust: false,
            markers: [{
                location: [40.74, -73.98],
                html: '<span class="custom-marker">A</span>',
                htmlOffset: {
                    left: 5,
                    top: 7
                }
            }],
            providerConfig: {
                tileServer
            },
            onReady: () => {
                const options = openLayersMock.addedOverlays[0].options;
                assert.strictEqual(options.element.firstElementChild.className, 'custom-marker', 'custom HTML is rendered');
                assert.deepEqual(options.offset, [5, 7], 'HTML offset is applied');
                assert.strictEqual(options.positioning, 'top-left', 'HTML offset starts at the marker location');
                done();
            }
        });
    });
    QUnit.test('marker click calls onClick with the resolved location', function(assert) {
        const done = assert.async();
        const onClick = sinon.spy();
        const onMapClick = sinon.spy();
        $('#map').dxMap({
            provider: 'osm',
            autoAdjust: false,
            markers: [{
                location: [40.74, -73.98],
                onClick
            }],
            providerConfig: {
                tileServer
            },
            onClick: onMapClick,
            onReady: () => {
                const overlayOptions = openLayersMock.addedOverlays[0].options;
                const element = overlayOptions.element;
                const parentClick = sinon.spy();
                element.parentElement.addEventListener('click', parentClick);
                assert.strictEqual(element.getAttribute('role'), 'button', 'clickable marker has button semantics');
                assert.strictEqual(element.getAttribute('aria-label'), 'Map marker', 'clickable marker has an accessible name');
                assert.strictEqual(element.getAttribute('tabindex'), '0', 'clickable marker is keyboard-focusable');
                assert.strictEqual(overlayOptions.stopEvent, false, 'map wheel and drag interactions remain available over a clickable marker');
                element.click();
                assert.ok(onClick.calledOnce, 'marker click action is fired');
                assert.strictEqual(onClick.firstCall.args[0].tooltip, undefined, 'a marker without a tooltip has no tooltip instance');
                assert.ok(parentClick.notCalled, 'marker click does not bubble to the map container');
                assert.deepEqual(onClick.firstCall.args[0].location, {
                    lat: 40.74,
                    lng: -73.98
                }, 'resolved location is passed');
                const markerPointerEvent = new PointerEvent('pointerup', {
                    bubbles: true
                });
                element.addEventListener('pointerup', () => {
                    openLayersMock.mapInstance.trigger('click', {
                        coordinate: [-73980, 40740],
                        originalEvent: markerPointerEvent
                    });
                }, { once: true });
                element.dispatchEvent(markerPointerEvent);
                assert.ok(onMapClick.notCalled, 'marker pointer event does not fire the map click action');
                element.dispatchEvent(new KeyboardEvent('keydown', {
                    key: 'Enter',
                    bubbles: true
                }));
                assert.ok(onClick.calledTwice, 'marker can be activated from the keyboard');
                done();
            }
        });
    });
    QUnit.test('clickable plain HTML marker is keyboard-accessible', function(assert) {
        const done = assert.async();
        const onClick = sinon.spy();
        $('#map').dxMap({
            provider: 'osm',
            autoAdjust: false,
            markers: [{
                location: [40.74, -73.98],
                html: '<span>Custom marker</span>',
                onClick
            }],
            providerConfig: {
                tileServer
            },
            onReady: () => {
                const element = openLayersMock.addedOverlays[0].options.element;
                assert.strictEqual(element.getAttribute('role'), 'button', 'wrapper has button semantics');
                assert.strictEqual(element.getAttribute('tabindex'), '0', 'wrapper is keyboard-focusable');
                element.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true }));
                assert.ok(onClick.notCalled, 'Space release without a preceding keydown does not activate the marker');
                element.dispatchEvent(new KeyboardEvent('keydown', {
                    key: ' ',
                    bubbles: true,
                    repeat: true
                }));
                assert.ok(onClick.notCalled, 'repeated Space keydown does not activate the marker');
                element.dispatchEvent(new KeyboardEvent('keyup', {
                    key: ' ',
                    bubbles: true
                }));
                assert.ok(onClick.calledOnce, 'HTML marker can be activated from the keyboard');
                element.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true }));
                element.dispatchEvent(new FocusEvent('blur'));
                element.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true }));
                assert.ok(onClick.calledOnce, 'losing focus cancels the pending Space activation');
                done();
            }
        });
    });
    QUnit.test('interactive HTML marker content does not forward keyboard commands to the map', function(assert) {
        const done = assert.async();
        const onClick = sinon.spy();
        $('#map').dxMap({
            provider: 'osm',
            autoAdjust: false,
            markers: [{
                location: [40.74, -73.98],
                html: '<button type="button">Custom marker</button>',
                onClick
            }],
            providerConfig: {
                tileServer
            },
            onReady: () => {
                const keyboardTarget = getOpenLayersKeyboardTarget();
                const mapKeydown = sinon.spy();
                const button = openLayersMock.addedOverlays[0].options.element.querySelector('button');
                keyboardTarget.addEventListener('keydown', mapKeydown);
                button.dispatchEvent(new KeyboardEvent('keydown', {
                    key: 'ArrowRight',
                    bubbles: true
                }));
                assert.ok(mapKeydown.notCalled, 'the map does not receive the marker control keydown');
                button.click();
                assert.ok(onClick.calledOnce, 'the marker control keeps its click behavior');
                keyboardTarget.removeEventListener('keydown', mapKeydown);
                done();
            }
        });
    });
    QUnit.test('addMarker and removeMarker manage the OpenLayers overlay and events', function(assert) {
        const done = assert.async();
        const marker = {
            location: [40.74, -73.98]
        };
        const onMarkerAdded = sinon.spy();
        const onMarkerRemoved = sinon.spy();
        const map = $('#map').dxMap({
            provider: 'osm',
            autoAdjust: false,
            providerConfig: {
                tileServer
            },
            onMarkerAdded,
            onMarkerRemoved,
            onReady: () => {
                map.addMarker(marker).done(originalMarker => {
                    const markerElement = openLayersMock.addedOverlays[0].options.element;
                    assert.strictEqual(originalMarker, openLayersMock.addedOverlays[0], 'addMarker returns the overlay');
                    assert.ok(onMarkerAdded.calledOnce, 'onMarkerAdded is fired');
                    assert.ok(resizeObserverCallbacks.has(markerElement), 'marker size is observed');
                    map.removeMarker(marker).done(() => {
                        assert.strictEqual(openLayersMock.removedOverlays[0], originalMarker, 'overlay is removed');
                        assert.ok(onMarkerRemoved.calledOnce, 'onMarkerRemoved is fired');
                        assert.notOk(resizeObserverCallbacks.has(markerElement), 'marker size observation is removed');
                        done();
                    });
                });
            }
        }).dxMap('instance');
    });
    QUnit.test('autoAdjust fits the view to markers', function(assert) {
        const done = assert.async();
        $('#map').dxMap({
            provider: 'osm',
            markers: [{
                location: [40.7, -74]
            }, {
                location: [40.8, -73.9]
            }],
            providerConfig: {
                tileServer
            },
            onReady: () => {
                assert.deepEqual(openLayersMock.fittedExtent, [-74000, 40700, -73900, 40800], 'marker bounds are fitted');
                assert.deepEqual(openLayersMock.fitOptions.padding, [44, 22, 0, 22], 'marker size is included in fit padding');
                done();
            }
        });
    });
    QUnit.test('autoAdjust measures HTML marker padding', function(assert) {
        const done = assert.async();
        openLayersMock.getOverlayRect = () => ({
            height: 60,
            width: 80
        });
        $('#map').dxMap({
            provider: 'osm',
            markers: [{
                location: [40.7, -74],
                html: '<span>A</span>',
                htmlOffset: {
                    left: 5,
                    top: 7
                }
            }],
            providerConfig: {
                tileServer
            },
            onReady: () => {
                assert.deepEqual(openLayersMock.fitOptions.padding, [0, 85, 67, 0], 'HTML size and offset are included in fit padding');
                done();
            }
        });
    });
    QUnit.test('autoAdjust refits the view after a custom marker image loads', function(assert) {
        const done = assert.async();
        let imageLoaded = false;
        openLayersMock.getOverlayRect = () => imageLoaded ? {
            height: 60,
            width: 80
        } : {
            height: 0,
            width: 0
        };
        $('#map').dxMap({
            provider: 'osm',
            markers: [{
                location: [40.7, -74],
                iconSrc: 'custom-marker.png'
            }],
            providerConfig: {
                tileServer
            },
            onReady: () => {
                assert.deepEqual(openLayersMock.fitOptions.padding, [41, 13, 0, 13], 'fallback size is used while the image loads');
                imageLoaded = true;
                triggerResize(openLayersMock.addedOverlays[0].options.element);
                assert.deepEqual(openLayersMock.fitOptions.padding, [60, 40, 0, 40], 'loaded image size is included in fit padding');
                done();
            }
        });
    });
    [true, false].forEach(isHtml => {
        const markerType = isHtml ? 'HTML' : 'image';
        QUnit.test(`autoAdjust refits after successive ${markerType} marker size changes`, function(assert) {
            const done = assert.async();
            let markerSize = { height: 0, width: 0 };
            openLayersMock.getOverlayRect = () => markerSize;
            $('#map').dxMap({
                provider: 'osm',
                markers: [{
                    location: [40.7, -74],
                    ...(isHtml ? { html: '<img alt="">' } : { iconSrc: 'custom-marker.png' })
                }],
                providerConfig: {
                    tileServer
                },
                onReady: () => {
                    const markerElement = openLayersMock.addedOverlays[0].options.element;
                    const initialFitCallCount = openLayersMock.fitCallCount;
                    assert.deepEqual(openLayersMock.fitOptions.padding,
                        isHtml ? [0, 25, 41, 0] : [41, 13, 0, 13], 'fallback size is used before layout');

                    markerSize = { height: 60, width: 80 };
                    triggerResize(markerElement);
                    assert.strictEqual(openLayersMock.fitCallCount, initialFitCallCount + 1, 'first size change refits the view');
                    assert.deepEqual(openLayersMock.fitOptions.padding,
                        isHtml ? [0, 80, 60, 0] : [60, 40, 0, 40], 'first measured size is included in padding');

                    triggerResize(markerElement);
                    assert.strictEqual(openLayersMock.fitCallCount, initialFitCallCount + 1, 'unchanged size does not refit');

                    markerSize = { height: 90, width: 120 };
                    triggerResize(markerElement);
                    assert.strictEqual(openLayersMock.fitCallCount, initialFitCallCount + 2, 'second size change refits the view');
                    assert.deepEqual(openLayersMock.fitOptions.padding,
                        isHtml ? [0, 120, 90, 0] : [90, 60, 0, 60], 'padding follows the second size change');

                    triggerResize(markerElement);
                    assert.strictEqual(openLayersMock.fitCallCount, initialFitCallCount + 2, 'repeated notification still does not refit');
                    done();
                }
            });
        });
    });
    [
        { type: 'pointerdown' },
        { type: 'pointerdown', onControl: true },
        { type: 'wheel' },
        ...['+', '-', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowUp'].map(key => ({ type: 'keydown', key })),
        { type: 'keydown', key: 'Enter', onControl: true },
        { type: 'keydown', key: ' ', onControl: true }
    ].forEach(({ type, key, onControl }) => {
        QUnit.test(`marker size refit stops after ${type} ${key || ''} on ${onControl ? 'a control' : 'the map'}`, function(assert) {
            let markerSizeChanged = 0;
            let markerWidth = 20;
            const engine = createOpenLayersEngine(openLayersMock);
            const container = document.createElement('div');
            const engineMap = engine.createMap(container);
            const eventTarget = onControl ? document.createElement('button') : container;
            if(onControl) {
                container.appendChild(eventTarget);
            }
            const bounds = {
                northEast: {
                    lat: 40.7,
                    lng: -74
                },
                southWest: {
                    lat: 40.7,
                    lng: -74
                }
            };
            openLayersMock.getOverlayRect = () => ({
                height: markerWidth,
                width: markerWidth
            });
            engineMap.attachHandlers({
                click: () => {},
                markerSizeChange: () => {
                    markerSizeChanged += 1;
                    engineMap.fitBounds(bounds, { includeMarkerPadding: true });
                },
                viewChange: () => {}
            });
            engineMap.addMarker({
                iconSrc: 'custom-marker.png',
                location: {
                    lat: 40.7,
                    lng: -74
                }
            });
            const markerElement = openLayersMock.addedOverlays[0].options.element;
            engineMap.fitBounds(bounds, { includeMarkerPadding: true });

            markerWidth = 25;
            triggerResize(markerElement);
            assert.strictEqual(markerSizeChanged, 1, 'marker size refits before user movement');

            eventTarget.dispatchEvent(key
                ? new KeyboardEvent(type, { bubbles: true, key })
                : new Event(type, { bubbles: true }));
            const fitCallCountAfterUserMove = openLayersMock.fitCallCount;
            markerWidth = 30;
            triggerResize(markerElement);
            assert.strictEqual(markerSizeChanged, 1, 'user movement prevents an automatic marker-size refit');
            assert.strictEqual(openLayersMock.fitCallCount, fitCallCountAfterUserMove, 'view is not fitted after user movement');

            engineMap.fitBounds(bounds, { includeMarkerPadding: true });
            const fitCallCountBeforeResize = openLayersMock.fitCallCount;
            markerWidth = 44;
            triggerResize(markerElement);
            assert.strictEqual(markerSizeChanged, 2, 'autoAdjust fitting enables marker-size refit again');
            assert.strictEqual(openLayersMock.fitCallCount, fitCallCountBeforeResize + 1, 'view is fitted after marker layout changes');
            assert.deepEqual(openLayersMock.fitOptions.padding, [44, 22, 0, 22], 'resumed refit uses the latest marker size');

            engineMap.dispose();
        });
    });
    [false, true].forEach(afterUserInteraction => {
        QUnit.test(`explicit bounds are not refitted after a marker resize (after user interaction: ${afterUserInteraction})`, function(assert) {
            let markerWidth = 20;
            const container = document.createElement('div');
            const engineMap = createOpenLayersEngine(openLayersMock).createMap(container);
            const markerSizeChange = sinon.spy();
            const location = { lat: 40.7, lng: -74 };
            openLayersMock.getOverlayRect = () => ({ height: markerWidth, width: markerWidth });
            engineMap.attachHandlers({ click: () => {}, markerSizeChange, viewChange: () => {} });
            engineMap.addMarker({ iconSrc: 'custom-marker.png', location });
            engineMap.fitBounds({ northEast: location, southWest: location }, { includeMarkerPadding: true });

            if(afterUserInteraction) {
                container.dispatchEvent(new Event('pointerdown', { bubbles: true }));
            }
            engineMap.fitBounds({
                northEast: { lat: 41, lng: -73 },
                southWest: { lat: 40, lng: -75 }
            });
            const fitCallCount = openLayersMock.fitCallCount;

            markerWidth = 44;
            triggerResize(openLayersMock.addedOverlays[0].options.element);

            assert.ok(markerSizeChange.notCalled, 'marker resize does not request an automatic refit');
            assert.strictEqual(openLayersMock.fitCallCount, fitCallCount, 'view is not fitted again');
            assert.deepEqual(openLayersMock.fittedExtent, [-75000, 40000, -73000, 41000], 'explicit bounds remain applied');

            engineMap.dispose();
        });
    });
    QUnit.test('newer marker overlays are rendered above older markers', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const container = document.createElement('div');
        const engineMap = engine.createMap(container);
        engineMap.addMarker({
            location: {
                lat: 40.7,
                lng: -74
            }
        });
        engineMap.addMarker({
            location: {
                lat: 40.8,
                lng: -73.9
            }
        });

        assert.strictEqual(openLayersMock.overlayOptions[0].insertFirst, false, 'first marker uses append order');
        assert.strictEqual(openLayersMock.overlayOptions[1].insertFirst, false, 'second marker uses append order');
        assert.strictEqual(container.lastElementChild, openLayersMock.addedOverlays[1].options.element, 'newer marker is the last overlay element');

        engineMap.dispose();
    });
    QUnit.test('HTML marker padding is measured after a hidden map becomes visible', function(assert) {
        const done = assert.async();
        const $map = $('#map').css({
            display: 'none',
            height: '300px',
            width: '500px'
        });
        const map = $map.dxMap({
            provider: 'osm',
            autoAdjust: true,
            markers: [{
                html: '<span>A</span>',
                htmlOffset: {
                    left: 5,
                    top: 7
                },
                location: [40.7, -74]
            }],
            providerConfig: {
                tileServer
            },
            onReady: () => {
                const markerElement = openLayersMock.addedOverlays[0].options.element;
                markerElement.style.height = '60px';
                markerElement.style.width = '80px';
                assert.deepEqual(openLayersMock.fitOptions.padding, [0, 30, 48, 0], 'fallback padding is used without layout');

                $map.css('display', 'block');
                map.option('onUpdated', () => {
                    assert.deepEqual(openLayersMock.fitOptions.padding, [0, 85, 67, 0], 'visible marker dimensions are measured without a layout stub');
                    done();
                });
                map._visibilityChanged(true);
            }
        }).dxMap('instance');
    });
    QUnit.test('autoAdjust keeps the current zoom when fitting would zoom in', function(assert) {
        const done = assert.async();
        openLayersMock.fitZoom = 15;
        $('#map').dxMap({
            provider: 'osm',
            zoom: 12,
            markers: [{
                location: [40.7, -74]
            }],
            providerConfig: {
                tileServer
            },
            onReady: () => {
                assert.strictEqual(openLayersMock.viewZoom, 12, 'zoom is restored after fitting');
                assert.strictEqual(openLayersMock.viewZoomSetCount, 1, 'zoom is restored through the view API');
                done();
            }
        });
    });
    QUnit.test('autoAdjust updates the option when fitting zooms out', function(assert) {
        const done = assert.async();
        openLayersMock.fitZoom = 8;
        const map = $('#map').dxMap({
            provider: 'osm',
            zoom: 12,
            markers: [{
                location: [40.7, -74]
            }, {
                location: [41.7, -73]
            }],
            providerConfig: {
                tileServer
            },
            onReady: () => {
                assert.strictEqual(map.option('zoom'), 8, 'fitted zoom is synchronized with the component');
                done();
            }
        }).dxMap('instance');
    });
    QUnit.test('autoAdjust uses the shortest extent across the antimeridian', function(assert) {
        const done = assert.async();
        $('#map').dxMap({
            provider: 'osm',
            markers: [{
                location: [10, 179]
            }, {
                location: [20, -179]
            }],
            providerConfig: {
                tileServer
            },
            onReady: () => {
                assert.deepEqual(openLayersMock.fittedExtent, [179000, 10000, 181000, 20000], 'wrapped marker bounds are fitted');
                assert.deepEqual(openLayersMock.addedOverlays[1].options.position, [181000, 20000], 'wrapped marker is moved into the fitted world');
                openLayersMock.mapInstance.getView().setCenter([-179000, 15000]);
                assert.deepEqual(openLayersMock.addedOverlays.map(({
                    options
                }) => options.position), [[-181000, 10000], [-179000, 20000]], 'markers follow the view into an adjacent world');
                done();
            }
        });
    });
    QUnit.test('autoAdjust selects the shortest extent for three markers', function(assert) {
        const done = assert.async();
        $('#map').dxMap({
            provider: 'osm',
            markers: [{
                location: [10, 0]
            }, {
                location: [20, -160]
            }, {
                location: [30, 100]
            }],
            providerConfig: {
                tileServer
            },
            onReady: () => {
                assert.deepEqual(openLayersMock.fittedExtent, [0, 10000, 200000, 30000], 'largest circular gap is excluded from the fitted extent');
                assert.deepEqual(openLayersMock.addedOverlays.map(({
                    options
                }) => options.position), [[0, 10000], [200000, 20000], [100000, 30000]], 'all markers use the fitted world');
                done();
            }
        });
    });
    QUnit.test('autoAdjust false preserves the current view', function(assert) {
        const done = assert.async();
        $('#map').dxMap({
            provider: 'osm',
            autoAdjust: false,
            markers: [{
                location: [40.7, -74]
            }, {
                location: [40.8, -73.9]
            }],
            providerConfig: {
                tileServer
            },
            onReady: () => {
                assert.strictEqual(openLayersMock.fittedExtent, null, 'marker bounds are not fitted');
                done();
            }
        });
    });
});
QUnit.module('OSM: marker tooltips', moduleConfig, () => {
    const location = { lat: 40.74, lng: -73.98 };
    const createMap = (options = {}) => new Promise(resolve => {
        $('#map').dxMap({
            provider: 'osm',
            autoAdjust: false,
            width: 600,
            height: 400,
            providerConfig: {
                tileServer: { url: 'https://tiles.example.com/{z}/{x}/{y}.png', attribution: 'Example' }
            },
            ...options,
            onReady: ({ component }) => resolve(component)
        });
    });
    const getPopovers = (root = getTestRoot()) => Array.from(root.querySelectorAll('.dx-map-marker-popover.dx-popover'))
        .map(element => Popover.getInstance(element));
    const getTooltip = () => getPopovers()[0];
    const getContent = popover => $(popover.content())[0];
    const getMarker = () => openLayersMock.addedOverlays[0].options.element;
    const positionMarker = (marker = getMarker(), top = 200) => $(marker).css({ position: 'absolute', left: 300, top });

    QUnit.test('tooltips use the standard Popover without a title, Close button or custom styles', async function(assert) {
        const map = await createMap({ markers: [{ location, tooltip: 'First' }] });
        await map.addMarker({ location, tooltip: 'Second' });
        assert.strictEqual(getPopovers().length, 2, 'initial and added markers have popovers');
        getPopovers().forEach(popover => {
            assert.strictEqual(popover.constructor, Popover, 'no subclass');
            assert.notOk(popover.option('showTitle'), 'no title');
            assert.notOk(popover.option('showCloseButton'), 'no Close button');
            assert.notOk(getContent(popover).querySelector('.dx-button'), 'no custom Close button');
            assert.strictEqual(popover.option('wrapperAttr').class, 'dx-map-marker-popover', 'customization hook');
        });
    });

    QUnit.test('tooltip creation does not use deprecated options', async function(assert) {
        const log = sinon.stub(coreErrors, 'log');
        try {
            await createMap({ markers: [{ location, tooltip: 'Start' }] });
            assert.ok(log.withArgs('W0001').notCalled, 'no deprecated option warning');
        } finally {
            log.restore();
        }
    });

    QUnit.test('tooltip hosts share map containment without isolating their z-indices', async function(assert) {
        const firstMarker = { location, tooltip: 'First' };
        const map = await createMap({ markers: [firstMarker, { location, tooltip: 'Second' }] });
        const [first, second] = getPopovers();
        const firstHost = first.option('container');
        const secondHost = second.option('container');
        const overlayContainer = openLayersMock.mapInstance.getOverlayContainer();

        assert.strictEqual(firstHost.parentElement, overlayContainer, 'first tooltip belongs to the shared layer');
        assert.strictEqual(secondHost.parentElement, overlayContainer, 'second tooltip belongs to the shared layer');
        assert.strictEqual(getComputedStyle(overlayContainer).contain, 'layout paint', 'the shared layer clips tooltip content');
        assert.strictEqual(getComputedStyle(firstHost).contain, 'none', 'first host does not isolate the Popover z-index');
        assert.strictEqual(getComputedStyle(secondHost).contain, 'none', 'second host does not isolate the Popover z-index');

        await map.removeMarker(firstMarker);

        assert.strictEqual(secondHost.parentElement, overlayContainer, 'removing a tooltip preserves the shared layer');
        assert.ok(overlayContainer.isConnected, 'remaining tooltips retain their container');
    });

    QUnit.test('disposing the map in the marker callback does not show its removed popover', async function(assert) {
        const map = await createMap({ markers: [{ location, tooltip: 'Start', onClick: () => map.dispose() }] });
        const show = sinon.spy(getTooltip(), 'show');
        getMarker().click();
        assert.notOk(show.called, 'disposed popover is not shown');
        assert.strictEqual(getPopovers().length, 0, 'popover is removed');
    });

    QUnit.test('a string tooltip opens without a marker callback and describes its marker', async function(assert) {
        const onClick = sinon.spy();
        await createMap({ markers: [{ location, tooltip: 'Start' }], onClick });
        positionMarker();
        const marker = getMarker();
        const tooltip = getTooltip();
        assert.notOk(tooltip.option('visible'), 'initially hidden');
        marker.click();
        const popup = getContent(tooltip).parentElement;
        assert.ok(tooltip.option('visible'), 'click opens the tooltip');
        assert.strictEqual(popup.getAttribute('role'), 'tooltip', 'uses native semantics');
        assert.strictEqual(marker.getAttribute('aria-describedby'), popup.id, 'native description');
        assert.strictEqual(tooltip.option('target'), marker, 'focusable marker is the target');
        assert.strictEqual(tooltip.option('position').of, marker.firstElementChild, 'arrow targets the visible icon');
        assert.ok(onClick.notCalled, 'marker click is not a map click');
        marker.click();
        assert.notOk(tooltip.option('visible'), 'the second click closes the tooltip');
        marker.click();
        assert.ok(tooltip.option('visible'), 'the third click opens the tooltip again');
        assert.ok(onClick.notCalled, 'toggling the tooltip does not trigger map clicks');
    });

    [false, true].forEach(rtlEnabled => {
        QUnit.test(`initial visibility preserves HTML and focus (RTL: ${rtlEnabled})`, async function(assert) {
            const activeElement = getActiveElement();
            await createMap({ rtlEnabled, markers: [{ location, tooltip: { text: '<b>Start</b>', isShown: true } }] });
            const tooltip = getTooltip();
            assert.ok(tooltip.option('visible'), 'isShown is respected');
            assert.strictEqual(tooltip.option('rtlEnabled'), rtlEnabled, 'direction is inherited');
            assert.strictEqual(getContent(tooltip).querySelector('b').textContent, 'Start', 'HTML is preserved');
            assert.strictEqual(getActiveElement(), activeElement, 'no focus is stolen');
        });
    });

    ['Enter', ' '].forEach(key => {
        QUnit.test(`keyboard activation (${key}) keeps focus on the marker and supports Escape`, async function(assert) {
            const onClick = sinon.spy();
            await createMap({ markers: [{ location, tooltip: 'Start', onClick }] });
            positionMarker();
            const marker = getMarker();
            marker.focus();
            [true, false, true].forEach((visible, index) => {
                marker.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
                marker.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
                assert.strictEqual(getTooltip().option('visible'), visible, 'keyboard toggles the tooltip');
                assert.strictEqual(onClick.callCount, index + 1, 'each activation calls the marker handler once');
                assert.strictEqual(onClick.lastCall.args[0].tooltip, getTooltip(), 'keyboard activation exposes the same Popover');
                assert.strictEqual(getActiveElement(), marker, 'focus remains on the marker');
            });
            marker.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }));
            assert.notOk(getTooltip().option('visible'), 'native Popover handles Escape');
        });
    });

    QUnit.test('marker callback receives coordinates and can customize the popover before its first showing', async function(assert) {
        const onClick = sinon.spy(({ location: coordinates, tooltip }) => {
            assert.deepEqual(coordinates, location, 'resolved coordinates are passed');
            assert.strictEqual(tooltip, getTooltip(), 'the actual Popover instance is passed');
            assert.notOk(tooltip.option('visible'), 'callback runs before showing');
            tooltip.option({ showTitle: true, title: 'Details', showCloseButton: true });
        });
        await createMap({ markers: [{ location, tooltip: 'Start', onClick }] });
        positionMarker();
        getMarker().click();
        assert.ok(onClick.calledOnce, 'one callback');
        assert.ok(getTooltip().option('visible'), 'popover is shown');
        assert.ok(getContent(getTooltip()).parentElement.querySelector('.dx-closebutton'), 'public options add Close');
    });

    QUnit.test('isShown opens the tooltip without calling the marker click handler', async function(assert) {
        const onClick = sinon.spy();
        await createMap({ markers: [{ location, tooltip: { text: 'Start', isShown: true }, onClick }] });

        assert.ok(getTooltip().option('visible'), 'initial showing does not wait for a click');
        assert.ok(onClick.notCalled, 'onClick is not an initialization callback');
        getMarker().click();
        assert.ok(onClick.calledOnce, 'the actual click calls the handler');
        assert.strictEqual(onClick.firstCall.args[0].tooltip, getTooltip(), 'the handler receives the already shown Popover');
        assert.notOk(getTooltip().option('visible'), 'the click closes an initially shown tooltip');
    });

    QUnit.test('hiding the Popover in the marker callback does not reopen it', async function(assert) {
        const onClick = sinon.spy(({ tooltip }) => tooltip.hide());
        await createMap({ markers: [{ location, tooltip: { text: 'Start', isShown: true }, onClick }] });
        positionMarker();

        getMarker().click();

        assert.ok(onClick.calledOnce, 'the callback runs once');
        assert.notOk(getTooltip().option('visible'), 'the hidden Popover is not reopened by the marker click');
    });

    QUnit.test('onHiding can cancel closing the tooltip by clicking its marker', async function(assert) {
        const onHiding = sinon.spy(event => { event.cancel = true; });
        await createMap({ markers: [{
            location,
            tooltip: 'Start',
            onClick: ({ tooltip }) => tooltip.option('onHiding', onHiding)
        }] });
        positionMarker();
        const marker = getMarker();
        marker.click();

        marker.click();

        assert.ok(onHiding.calledOnce, 'the second click tries to hide the Popover');
        assert.ok(getTooltip().option('visible'), 'onHiding keeps the tooltip open');
    });

    QUnit.test('clicking a marker closes only its tooltip', async function(assert) {
        await createMap({ markers: [
            { location, tooltip: { text: 'First', isShown: true } },
            { location, tooltip: { text: 'Second', isShown: true } }
        ] });
        positionMarker();

        getMarker().click();

        const [first, second] = getPopovers();
        assert.notOk(first.option('visible'), 'the clicked marker tooltip is closed');
        assert.ok(second.option('visible'), 'the other tooltip remains open');
    });

    [false, true].forEach(focusStateEnabled => {
        QUnit.test(`dialog focus is consistent on first and repeated showing (focusStateEnabled: ${focusStateEnabled})`, async function(assert) {
            await createMap({
                focusStateEnabled,
                markers: [{
                    location,
                    tooltip: 'Start',
                    onClick: () => getTooltip().option({ title: 'Details', showTitle: true, showCloseButton: true })
                }]
            });
            positionMarker();
            const input = $('<input>').appendTo('#qunit-fixture')[0];
            const tooltip = getTooltip();
            for(let attempt = 0; attempt < 2; attempt++) {
                input.focus();
                getMarker().click();
                const popup = getContent(tooltip).parentElement;
                const close = popup.querySelector('.dx-closebutton');
                assert.notOk(popup.inert, 'the visible popup is not inert');
                assert.strictEqual(getActiveElement(), focusStateEnabled ? close : input, 'native autofocus respects the map');
                assert.strictEqual(tooltip.option('tabFocusLoopEnabled'), focusStateEnabled, 'the focus loop respects the map');
                await tooltip.hide();
                assert.strictEqual(getActiveElement(), focusStateEnabled ? getMarker() : input, 'hiding respects the map focus setting');
            }
        });
    });

    [false, true].forEach(focusStateEnabled => {
        [
            { name: 'title and Close button', options: { title: 'Details', showTitle: true, showCloseButton: true } },
            { name: 'toolbar items', options: { toolbarItems: [{ widget: 'dxButton', options: { text: 'Details' } }] } }
        ].forEach(({ name, options }) => {
            QUnit.test(`customizing an open tooltip with ${name} respects focusStateEnabled: ${focusStateEnabled}`, async function(assert) {
                await createMap({ focusStateEnabled, markers: [{ location, tooltip: 'Start' }] });
                positionMarker();
                getMarker().click();
                const tooltip = getTooltip();
                tooltip.option(options);

                assert.ok(tooltip.option('visible'), 'the tooltip remains open');
                assert.strictEqual(tooltip.option('focusStateEnabled'), focusStateEnabled, 'native focus respects the map');
                assert.strictEqual(tooltip.option('tabFocusLoopEnabled'), focusStateEnabled, 'the focus loop respects the map');
                await Promise.resolve();
                const button = getContent(tooltip).parentElement.querySelector('.dx-button');
                assert.strictEqual(button.tabIndex, focusStateEnabled ? 0 : -1, 'the new button respects tab navigation');
            });
        });
    });

    QUnit.test('dialog keyboard access is restored after changing focusStateEnabled', async function(assert) {
        const map = await createMap({ focusStateEnabled: false, markers: [{ location, tooltip: 'Start' }] });
        positionMarker();
        const tooltip = getTooltip();
        tooltip.option({ title: 'Details', showTitle: true, showCloseButton: true });
        getMarker().click();
        const close = getContent(tooltip).parentElement.querySelector('.dx-closebutton');
        assert.strictEqual(close.tabIndex, -1, 'Close is excluded from tab navigation');
        map.option('focusStateEnabled', true);
        await map._lastAsyncAction;
        assert.strictEqual(close.tabIndex, 0, 'Close is restored to tab navigation');
        assert.ok(tooltip.option('focusStateEnabled'), 'native focus is enabled');
        assert.ok(tooltip.option('tabFocusLoopEnabled'), 'native focus loop is enabled');
        await tooltip.hide();
        getMarker().click();
        assert.strictEqual(getActiveElement(), close, 'native autofocus works after enabling');
    });

    ['focusStateEnabled', 'disabled'].forEach(optionName => {
        QUnit.test(`an open dialog follows runtime changes of ${optionName}`, async function(assert) {
            const map = await createMap({ focusStateEnabled: true, markers: [{ location, tooltip: 'Start' }] });
            positionMarker();
            const tooltip = getTooltip();
            tooltip.option({ title: 'Details', showTitle: true, showCloseButton: true });
            getMarker().click();
            const enabledValue = optionName === 'focusStateEnabled';

            map.option(optionName, !enabledValue);
            await map._lastAsyncAction;
            tooltip.option('toolbarItems', [{ widget: 'dxButton', options: { text: 'Details' } }]);
            assert.notOk(tooltip.option('focusStateEnabled'), 'native focus stays disabled after customization');
            assert.notOk(tooltip.option('tabFocusLoopEnabled'), 'the focus loop stays disabled after customization');

            map.option(optionName, enabledValue);
            await map._lastAsyncAction;
            assert.ok(tooltip.option('focusStateEnabled'), 'native focus is restored');
            assert.ok(tooltip.option('tabFocusLoopEnabled'), 'the focus loop is restored');
            await tooltip.hide();
            getMarker().click();
            const button = getContent(tooltip).parentElement.querySelector('.dx-button');
            assert.strictEqual(getActiveElement(), button, 'native autofocus works after restoring focus');
            await tooltip.hide();
            assert.strictEqual(getActiveElement(), getMarker(), 'native focus restoration works');
        });
    });

    QUnit.test('tooltip describes the focusable children of an HTML marker', async function(assert) {
        await createMap({ markers: [{
            location,
            html: '<button aria-describedby="existing-description">First</button><button>Second</button>',
            tooltip: 'Details'
        }] });
        positionMarker();
        const marker = getMarker();
        const buttons = marker.querySelectorAll('button');
        buttons[0].click();
        const popup = getContent(getTooltip()).parentElement;
        assert.strictEqual(buttons[0].getAttribute('aria-describedby'), `existing-description ${popup.id}`, 'first button keeps its existing description');
        assert.strictEqual(buttons[1].getAttribute('aria-describedby'), popup.id, 'second button is also described');
        assert.notOk(marker.hasAttribute('aria-describedby'), 'the non-focusable wrapper is not described');
        assert.strictEqual(getTooltip().option('position').of, marker, 'position remains relative to the entire marker');
    });

    QUnit.test('Escape closes a nested SelectBox before its marker tooltip', async function(assert) {
        await createMap({ markers: [{ location, tooltip: '<div class="nested-select-box"></div>' }] });
        positionMarker();
        getMarker().click();
        const tooltip = getTooltip();
        const selectBox = new SelectBox(getContent(tooltip).querySelector('.nested-select-box'), {
            items: ['First', 'Second'],
            value: 'First',
            dropDownOptions: { animation: undefined }
        });
        try {
            selectBox.focus();
            selectBox.open();
            const input = getContent(tooltip).querySelector('.dx-texteditor-input');
            assert.ok(selectBox.option('opened'), 'the nested list is open');
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, composed: true }));
            assert.notOk(selectBox.option('opened'), 'the first Escape closes the nested list');
            assert.ok(tooltip.option('visible'), 'the tooltip remains open');
            assert.strictEqual(getActiveElement(), input, 'the editor retains focus');
            input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, composed: true }));
            assert.notOk(tooltip.option('visible'), 'the next Escape closes the tooltip');
        } finally {
            selectBox.dispose();
        }
    });

    QUnit.test('onShowing can cancel showing without changing the marker click location', async function(assert) {
        let clickLocation;
        await createMap({ markers: [{
            location,
            tooltip: 'Start',
            onClick: (event) => {
                clickLocation = event.location;
                event.tooltip.option('onShowing', e => { e.cancel = true; });
            }
        }] });
        positionMarker();
        getMarker().click();
        assert.deepEqual(clickLocation, location, 'sidebar can use the coordinates');
        assert.notOk(getTooltip().option('visible'), 'onShowing cancels the popup');
    });

    QUnit.test('public contentTemplate and hide support a user-provided Close button', async function(assert) {
        await createMap({ markers: [{ location, tooltip: 'Start' }] });
        positionMarker();
        const tooltip = getTooltip();
        tooltip.option('contentTemplate', () => $('<button>').text('Close details').on('click', () => tooltip.hide()));
        getMarker().click();
        const button = getContent(tooltip).querySelector('button');
        assert.ok(button, 'custom content is rendered');
        button.click();
        assert.notOk(tooltip.option('visible'), 'public hide closes the popover');
    });

    QUnit.test('popover flips and keeps its size on move, first show and public repaint near the boundary', async function(assert) {
        await createMap({ markers: [{ location, tooltip: '<div>First line</div><div>Second line</div>' }] });
        positionMarker();
        const marker = getMarker();
        const tooltip = getTooltip();
        marker.click();
        const popup = getContent(tooltip).parentElement;
        const initial = popup.getBoundingClientRect();
        $(marker).css('top', 0);
        openLayersMock.mapInstance.trigger('postrender');
        assert.ok(popup.getBoundingClientRect().top >= marker.firstElementChild.getBoundingClientRect().bottom, 'flips down');
        $(marker).css('top', -90);
        openLayersMock.mapInstance.trigger('postrender');
        assert.strictEqual(popup.getBoundingClientRect().height, initial.height, 'move does not shrink content');
        assert.ok(popup.getBoundingClientRect().top < getOpenLayersMapTarget().getBoundingClientRect().top, 'can leave the map');
        tooltip.repaint();
        await Promise.resolve();
        assert.strictEqual(popup.getBoundingClientRect().height, initial.height, 'public repaint preserves size');
        await tooltip.hide();
        marker.click();
        await Promise.resolve();
        assert.strictEqual(popup.getBoundingClientRect().height, initial.height, 'opening at the edge preserves size');
        assert.strictEqual(popup.getBoundingClientRect().width, initial.width, 'width is preserved');
    });

    [false, true].forEach(shownBefore => {
        QUnit.test(`postrender skips DOM work for a hidden tooltip (shown before: ${shownBefore})`, async function(assert) {
            await createMap({ markers: [{ location, tooltip: '<button>Details</button>' }] });
            positionMarker();
            const marker = getMarker();
            const tooltip = getTooltip();
            if(shownBefore) {
                marker.click();
                await Promise.resolve();
                await tooltip.hide();
            }
            const popup = getContent(tooltip).parentElement;
            const position = sinon.spy(tooltip, '_renderPosition');
            const boundaryRect = sinon.spy(getOpenLayersMapTarget(), 'getBoundingClientRect');
            const markerRect = sinon.spy(marker, 'getBoundingClientRect');
            const popupRect = sinon.spy(popup, 'getBoundingClientRect');
            const focusTargets = sinon.spy(popup, 'querySelectorAll');

            openLayersMock.mapInstance.trigger('postrender');

            assert.notOk(tooltip.option('visible'), 'tooltip remains hidden');
            assert.ok(position.notCalled, 'position is not recalculated');
            assert.ok(boundaryRect.notCalled, 'map bounds are not measured');
            assert.ok(markerRect.notCalled, 'marker bounds are not measured');
            assert.ok(popupRect.notCalled, 'popup bounds are not measured');
            assert.ok(focusTargets.notCalled, 'focusable content is not queried');
        });
    });

    QUnit.test('postrender updates the position without repainting or recalculating dimensions', async function(assert) {
        await createMap({ markers: [{ location, tooltip: { text: 'Start', isShown: true } }] });
        const tooltip = getTooltip();
        const position = sinon.spy(tooltip, '_renderPosition');
        const dimensions = sinon.spy(tooltip, '_renderDimensions');
        const repaint = sinon.spy(tooltip, 'repaint');
        openLayersMock.mapInstance.trigger('postrender');
        assert.ok(position.calledOnceWithExactly(false), 'position only');
        assert.ok(dimensions.notCalled, 'dimensions are not recomputed');
        assert.ok(repaint.notCalled, 'no full repaint');
    });

    QUnit.test('postrender checks tooltip focus once after positioning', async function(assert) {
        await createMap({ markers: [{ location, tooltip: '<button>Details</button>' }] });
        positionMarker();
        getMarker().click();
        await Promise.resolve();
        const tooltip = getTooltip();
        const popup = getContent(tooltip).parentElement;
        const focusTargets = sinon.spy(popup, 'querySelectorAll');
        const queriesDuringPositioning = [];
        tooltip.on('positioned', () => queriesDuringPositioning.push(focusTargets.callCount));

        openLayersMock.mapInstance.trigger('postrender');

        assert.ok(queriesDuringPositioning.length, 'positioned events are raised');
        assert.ok(queriesDuringPositioning.every(count => count === 0), 'focus is not checked during positioning');
        assert.strictEqual(focusTargets.callCount, 1, 'focus is checked once after positioning');
    });

    QUnit.test('tooltip position follows a resized image marker', async function(assert) {
        await createMap({ markers: [{
            location,
            iconSrc: 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=',
            tooltip: 'Start'
        }] });
        positionMarker();
        const marker = getMarker();
        $(marker).css({ width: 25, height: 40, transform: 'translateY(-100%)' });
        marker.click();
        const tooltip = getTooltip();
        const popup = getContent(tooltip).parentElement;
        const initialTop = popup.getBoundingClientRect().top;
        $(marker).css('height', 70);
        triggerResize(marker);
        assert.strictEqual(popup.getBoundingClientRect().top, initialTop - 30, 'popup follows the changed image bounds');
        assert.strictEqual(tooltip.option('position').of, marker, 'the image remains the position target');
    });

    QUnit.test('tooltip positioning follows its marker into a wrapped world', async function(assert) {
        await createMap({ markers: [{ location, tooltip: 'Start' }] });
        positionMarker();
        getMarker().click();
        const tooltip = getTooltip();
        const position = sinon.spy(tooltip, '_renderPosition');
        openLayersMock.viewExtent = [285900, 40600, 286200, 40900];
        openLayersMock.mapInstance.getView().setCenter([286020, 40740]);
        assert.deepEqual(openLayersMock.addedOverlays[0].options.position, [286020, 40740], 'marker moves to the adjacent world');
        assert.ok(position.calledWithExactly(false), 'popup position is updated without resizing');
        assert.strictEqual(tooltip.option('target'), getMarker(), 'the same marker remains the target');
    });

    QUnit.test('an open offscreen popover stays open but its controls cannot scroll the map on focus', async function(assert) {
        await createMap({ markers: [{ location, tooltip: '<button>Details</button>' }] });
        positionMarker();
        getMarker().click();
        const tooltip = getTooltip();
        const popup = getContent(tooltip).parentElement;
        const button = popup.querySelector('button');
        button.focus();
        $(getMarker()).css('top', -1000);
        openLayersMock.mapInstance.trigger('postrender');
        assert.ok(tooltip.option('visible'), 'remains logically open');
        assert.ok(popup.inert, 'offscreen popup is inert');
        assert.strictEqual(getActiveElement(), getOpenLayersMapTarget(), 'focus moves to the map without scrolling');
        positionMarker();
        openLayersMock.mapInstance.trigger('postrender');
        assert.notOk(popup.inert, 'returning content can receive focus');
    });

    QUnit.test('a marker with a closed offscreen tooltip becomes interactive after returning to the viewport', async function(assert) {
        await createMap({ markers: [{ location, tooltip: '<button>Details</button>' }] });
        positionMarker();
        const marker = getMarker();
        const tooltip = getTooltip();
        marker.click();
        await Promise.resolve();
        positionMarker(marker, -1000);
        openLayersMock.mapInstance.trigger('postrender');
        assert.ok(marker.inert, 'offscreen marker cannot receive focus');
        await tooltip.hide();

        positionMarker();
        openLayersMock.mapInstance.trigger('postrender');
        openLayersMock.mapInstance.trigger('moveend');

        assert.notOk(tooltip.option('visible'), 'moving the map does not reopen the tooltip');
        assert.notOk(marker.inert, 'marker accessibility is restored at the end of movement');
        assert.strictEqual(marker.tabIndex, 0, 'marker returns to the tab order');
        marker.focus();
        assert.strictEqual(getActiveElement(), marker, 'marker can receive focus');
        marker.click();
        assert.ok(tooltip.option('visible'), 'tooltip can be reopened');
        assert.notOk(getContent(tooltip).parentElement.inert, 'reopened content is interactive');
    });

    QUnit.test('disabled and focusStateEnabled cover content added with public options', async function(assert) {
        const map = await createMap({ markers: [{ location, tooltip: 'Start' }] });
        positionMarker();
        const tooltip = getTooltip();
        tooltip.option('contentTemplate', () => $('<button>').text('Details'));
        getMarker().click();
        const button = getContent(tooltip).querySelector('button');
        map.option('disabled', true);
        await map._lastAsyncAction;
        assert.ok(getOpenLayersMapTarget().inert, 'map is inert');
        assert.ok(button.closest('[inert]'), 'custom content cannot receive focus while the map is inert');
        map.option({ disabled: false, focusStateEnabled: false });
        await map._lastAsyncAction;
        assert.strictEqual(button.tabIndex, -1, 'focusStateEnabled also applies');
        map.option('focusStateEnabled', true);
        await map._lastAsyncAction;
        assert.strictEqual(button.tabIndex, 0, 'natural tab order is restored');
    });

    QUnit.test('disabled markers do not open their tooltips', async function(assert) {
        const map = await createMap({ markers: [{ location, tooltip: 'Start' }] });
        map.option('disabled', true);
        await map._lastAsyncAction;
        getMarker().click();
        assert.notOk(getTooltip().option('visible'), 'disabled activation is ignored');
    });

    QUnit.test('popup events do not activate the map, but wheel events can reach it', async function(assert) {
        const onClick = sinon.spy();
        await createMap({ markers: [{ location, tooltip: '<button>Details</button>' }], onClick });
        positionMarker();
        getMarker().click();
        const popup = getContent(getTooltip()).parentElement;
        const mapTarget = getOpenLayersMapTarget();
        const wheel = sinon.spy();
        const click = sinon.spy();
        mapTarget.addEventListener('wheel', wheel);
        mapTarget.addEventListener('click', click);
        popup.querySelector('button').click();
        popup.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
        openLayersMock.mapInstance.trigger('click', { coordinate: [-73980, 40740], originalEvent: { target: popup } });
        assert.ok(onClick.notCalled, 'engine event is filtered');
        assert.ok(click.notCalled, 'DOM click is stopped');
        assert.ok(wheel.calledOnce, 'wheel reaches the map');
        mapTarget.removeEventListener('wheel', wheel);
        mapTarget.removeEventListener('click', click);
    });

    [false, true].forEach(rtlEnabled => {
        QUnit.test(`tooltip keyboard activation and cleanup work in Shadow DOM (RTL: ${rtlEnabled})`, function(assert) {
            const host = document.createElement('div');
            $('#qunit-fixture').append(host);
            const shadow = host.attachShadow({ mode: 'open' });
            const container = document.createElement('div');
            Object.assign(container.style, { width: '600px', height: '400px' });
            container.tabIndex = 0;
            shadow.appendChild(container);
            const engine = createOpenLayersEngine(openLayersMock);
            const engineMap = engine.createMap(container, { center: location, zoom: 12 });
            try {
                const marker = engineMap.addMarker({ location, tooltip: { text: 'Start', visible: false }, rtlEnabled });
                const element = marker.originalMarker.options.element;
                positionMarker(element);
                element.focus();
                element.click();
                const [tooltip] = getPopovers(shadow);
                assert.ok(tooltip.option('visible'), 'popover opens');
                assert.strictEqual(shadow.activeElement, element, 'focus stays on the marker');
                assert.strictEqual(tooltip.option('rtlEnabled'), rtlEnabled, 'direction is forwarded');
                element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, composed: true }));
                assert.notOk(tooltip.option('visible'), 'Escape reaches the stock component');
                marker.dispose();
                assert.strictEqual(getPopovers(shadow).length, 0, 'removal cleans up the widget');
            } finally {
                engineMap.dispose();
                host.remove();
            }
        });
    });

    [false, true].forEach(focusStateEnabled => {
        [false, true].forEach(withTooltip => {
            ['remove', 'update'].forEach(action => {
                QUnit.test(`marker removal restores focus on ${action} (tooltip: ${withTooltip}, focusStateEnabled: ${focusStateEnabled})`, async function(assert) {
                    const options = { location, ...(withTooltip ? { tooltip: 'Start' } : { onClick: sinon.spy() }) };
                    const map = await createMap({ focusStateEnabled, tabIndex: 5, markers: [options] });
                    positionMarker();
                    getMarker().focus();
                    assert.strictEqual(getActiveElement(), getMarker(), 'marker is initially focused');
                    const target = getOpenLayersMapTarget();
                    assert.strictEqual(target.getAttribute('tabindex'), focusStateEnabled ? '5' : null, 'initial container tab index respects the focus setting');
                    const focus = sinon.spy(target, 'focus');

                    if(action === 'remove') {
                        await map.removeMarker(options);
                    } else {
                        map.option('markers', [{ ...options }]);
                        await map._lastAsyncAction;
                    }

                    assert.strictEqual(getActiveElement(), target, 'focus moves to the map');
                    assert.strictEqual(target.getAttribute('tabindex'), focusStateEnabled ? '5' : '-1', 'restoring focus preserves the configured tab order');
                    assert.ok(focus.calledOnceWithExactly({ preventScroll: true }), 'focus is restored once without scrolling');
                });
            });
        });
    });

    [false, true].forEach(focusOutsideMap => {
        QUnit.test(`marker removal preserves focus elsewhere (outside map: ${focusOutsideMap})`, async function(assert) {
            const options = { location, tooltip: 'First' };
            const map = await createMap({ markers: [options, { location, tooltip: 'Second' }] });
            const otherMarker = openLayersMock.addedOverlays[1].options.element;
            positionMarker(otherMarker);
            const focusTarget = focusOutsideMap ? $('<button>').appendTo('#qunit-fixture')[0] : otherMarker;
            focusTarget.focus();
            assert.strictEqual(getActiveElement(), focusTarget, 'another element is initially focused');
            const focus = sinon.spy(getOpenLayersMapTarget(), 'focus');

            await map.removeMarker(options);

            assert.strictEqual(getActiveElement(), focusTarget, 'existing focus is preserved');
            assert.ok(focus.notCalled, 'map does not take focus');
        });
    });

    QUnit.test('marker removal during map disposal does not restore focus', async function(assert) {
        const map = await createMap({ markers: [{ location, tooltip: 'Start' }] });
        positionMarker();
        getMarker().focus();
        assert.strictEqual(getActiveElement(), getMarker(), 'marker is initially focused');
        const focus = sinon.spy(getOpenLayersMapTarget(), 'focus');

        map.dispose();

        assert.ok(focus.notCalled, 'disposing the map does not focus its container');
    });

    [false, true].forEach(restoreFocus => {
        QUnit.test(`marker removal in Shadow DOM with disabled focus respects restoreFocus: ${restoreFocus}`, function(assert) {
            const host = document.createElement('div');
            $('#qunit-fixture').append(host);
            const shadow = host.attachShadow({ mode: 'open' });
            const container = document.createElement('div');
            Object.assign(container.style, { width: '600px', height: '400px' });
            shadow.appendChild(container);
            const engineMap = createOpenLayersEngine(openLayersMock).createMap(container, { center: location, zoom: 12 });
            engineMap.setFocus(false, 0);
            try {
                const marker = engineMap.addMarker({ location, onClick: sinon.spy() });
                const element = marker.originalMarker.options.element;
                positionMarker(element);
                element.focus();
                assert.strictEqual(shadow.activeElement, element, 'marker is initially focused');
                const focus = sinon.spy(container, 'focus');

                marker.dispose(restoreFocus);

                if(restoreFocus) {
                    assert.strictEqual(shadow.activeElement, container, 'focus moves to the map inside Shadow DOM');
                    assert.strictEqual(container.getAttribute('tabindex'), '-1', 'the container stays outside the tab order');
                    assert.ok(focus.calledOnceWithExactly({ preventScroll: true }), 'focus is restored without scrolling');
                } else {
                    assert.ok(focus.notCalled, 'cleanup can suppress focus restoration');
                    assert.notOk(container.hasAttribute('tabindex'), 'cleanup does not change container focusability');
                }
            } finally {
                engineMap.dispose();
                host.remove();
            }
        });
    });

    QUnit.test('removing a focused tooltip focuses the map and detaches render synchronization', async function(assert) {
        const options = { location, tooltip: '<button>Details</button>' };
        const map = await createMap({ markers: [options] });
        positionMarker();
        getMarker().click();
        const tooltip = getTooltip();
        getContent(tooltip).querySelector('button').focus();
        const position = sinon.spy(tooltip, '_renderPosition');
        await map.removeMarker(options);
        position.resetHistory();
        openLayersMock.mapInstance.trigger('postrender');
        assert.strictEqual(getActiveElement(), getOpenLayersMapTarget(), 'removal restores focus');
        assert.ok(position.notCalled, 'render subscription is removed');
        assert.strictEqual(getPopovers().length, 0, 'widget host is removed');
    });

    QUnit.test('runtime tooltip updates and map disposal do not retain old popovers', async function(assert) {
        const map = await createMap({ markers: [{ location, tooltip: 'Old' }] });
        const dispose = sinon.spy(getTooltip(), 'dispose');
        map.option('markers[0].tooltip', { text: 'New', isShown: true });
        await map._lastAsyncAction;
        assert.ok(dispose.calledOnce, 'old component is disposed');
        assert.strictEqual(getPopovers().length, 1, 'one current component');
        assert.strictEqual(getContent(getTooltip()).textContent, 'New', 'new content is rendered');
        map.dispose();
        assert.strictEqual(getPopovers().length, 0, 'no popover remains after disposal');
    });
});

QUnit.module('OSM: routes', moduleConfig, () => {
    const tileServer = {
        url: 'https://tiles.example.com/{z}/{x}/{y}.png',
        attribution: 'Example attribution'
    };
    const path = [[40.7, -74], [40.9, -73.8], [40.8, -73.9]];
    const route = { locations: [[40.7, -74], [40.8, -73.9]] };
    const createMap = (options = {}) => new Promise(resolve => {
        $('#map').dxMap({
            provider: 'osm',
            autoAdjust: false,
            providerConfig: { tileServer, calculateRoute: () => Promise.resolve(path) },
            ...options,
            onReady: ({ component }) => resolve(component)
        });
    });
    const getRouteSource = () => openLayersMock.addedVectorLayers[0].getSource();

    [false, true].forEach(geoJson => {
        QUnit.test(`initial route renders ${geoJson ? 'GeoJSON' : 'tuples'} with default styles`, async function(assert) {
            const result = geoJson ? {
                type: 'LineString',
                coordinates: path.map(([lat, lng]) => [lng, lat, 10])
            } : path;
            const calculateRoute = sinon.stub().returns(Promise.resolve(result));
            const onRouteAdded = sinon.spy();
            await createMap({
                routes: [route],
                providerConfig: { tileServer, calculateRoute },
                onRouteAdded
            });
            const feature = getRouteSource().getFeatures()[0];
            assert.deepEqual(feature.getGeometry().getCoordinates(), [[-74000, 40700], [-73800, 40900], [-73900, 40800]], 'geometry is in the view projection');
            assert.deepEqual(calculateRoute.firstCall.args[0], {
                locations: [{ lat: 40.7, lng: -74 }, { lat: 40.8, lng: -73.9 }],
                mode: 'driving'
            }, 'callback receives resolved locations and default mode');
            assert.strictEqual(onRouteAdded.firstCall.args[0].originalRoute, feature, 'event exposes the OpenLayers feature');
            assert.deepEqual(feature.getStyle().getStroke().getColor(), [0, 0, 255, 0.5], 'shared route color and opacity defaults');
            assert.strictEqual(feature.getStyle().getStroke().getWidth(), 5, 'shared route weight default');
            assert.strictEqual(openLayersMock.fitCallCount, 0, 'autoAdjust false preserves the viewport');
        });
    });

    QUnit.test('addRoute and removeRoute manage features, return values and events', async function(assert) {
        const onRouteAdded = sinon.spy();
        const onRouteRemoved = sinon.spy();
        const map = await createMap({ onRouteAdded, onRouteRemoved });
        const originalRoute = await map.addRoute(route);
        assert.strictEqual(originalRoute, getRouteSource().getFeatures()[0], 'addRoute returns the feature');
        assert.strictEqual(onRouteAdded.firstCall.args[0].options, route, 'original route options are reported');
        await map.removeRoute(route);
        assert.strictEqual(getRouteSource().getFeatures().length, 0, 'feature is removed');
        assert.strictEqual(onRouteRemoved.firstCall.args[0].options, route, 'removal event has the route options');
    });

    QUnit.test('multiple routes keep separate geometry and styles when one is removed', async function(assert) {
        const drivingRoute = { ...route, mode: 'driving', color: '#ff0000', opacity: 0.7, weight: 3 };
        const walkingRoute = {
            locations: [[40.6, -73.7], [40.65, -73.6]],
            mode: 'walking', color: '#008000', opacity: 0.4, weight: 8
        };
        const walkingPath = {
            type: 'LineString',
            coordinates: [[-73.7, 40.6], [-73.65, 40.62], [-73.6, 40.65]]
        };
        const calculateRoute = sinon.stub().callsFake(({ mode }) => Promise.resolve(mode === 'driving' ? path : walkingPath));
        const onRouteAdded = sinon.spy();
        const onRouteRemoved = sinon.spy();
        const map = await createMap({
            routes: [drivingRoute, walkingRoute],
            providerConfig: { tileServer, calculateRoute },
            onRouteAdded,
            onRouteRemoved
        });
        const source = getRouteSource();
        const drivingFeature = onRouteAdded.getCalls().find(call => call.args[0].options === drivingRoute).args[0].originalRoute;
        const walkingFeature = onRouteAdded.getCalls().find(call => call.args[0].options === walkingRoute).args[0].originalRoute;

        assert.strictEqual(calculateRoute.callCount, 2, 'each route is calculated once');
        assert.ok(calculateRoute.calledWithExactly({
            locations: [{ lat: 40.7, lng: -74 }, { lat: 40.8, lng: -73.9 }], mode: 'driving'
        }), 'driving callback receives its own waypoints and mode');
        assert.ok(calculateRoute.calledWithExactly({
            locations: [{ lat: 40.6, lng: -73.7 }, { lat: 40.65, lng: -73.6 }], mode: 'walking'
        }), 'walking callback receives its own waypoints and mode');
        assert.strictEqual(source.getFeatures().length, 2, 'both routes are rendered');
        assert.ok(source.getFeatures().includes(drivingFeature), 'driving event exposes its rendered feature');
        assert.ok(source.getFeatures().includes(walkingFeature), 'walking event exposes its rendered feature');
        assert.deepEqual(drivingFeature.getGeometry().getCoordinates(), [[-74000, 40700], [-73800, 40900], [-73900, 40800]], 'driving route uses the tuple result');
        assert.deepEqual(walkingFeature.getGeometry().getCoordinates(), [[-73700, 40600], [-73650, 40620], [-73600, 40650]], 'walking route uses the GeoJSON result');
        assert.deepEqual(drivingFeature.getStyle().getStroke().getColor(), [255, 0, 0, 0.7], 'driving color and opacity');
        assert.strictEqual(drivingFeature.getStyle().getStroke().getWidth(), 3, 'driving weight');
        assert.deepEqual(walkingFeature.getStyle().getStroke().getColor(), [0, 128, 0, 0.4], 'walking color and opacity');
        assert.strictEqual(walkingFeature.getStyle().getStroke().getWidth(), 8, 'walking weight');

        await map.removeRoute(drivingRoute);

        assert.deepEqual(map.option('routes'), [walkingRoute], 'only the requested route is removed from options');
        assert.strictEqual(source.getFeatures().length, 1, 'one route remains');
        assert.strictEqual(source.getFeatures()[0], walkingFeature, 'the remaining feature is not recreated');
        assert.deepEqual(walkingFeature.getGeometry().getCoordinates(), [[-73700, 40600], [-73650, 40620], [-73600, 40650]], 'remaining geometry is unchanged');
        assert.deepEqual(walkingFeature.getStyle().getStroke().getColor(), [0, 128, 0, 0.4], 'remaining color and opacity are unchanged');
        assert.strictEqual(walkingFeature.getStyle().getStroke().getWidth(), 8, 'remaining weight is unchanged');
        assert.strictEqual(calculateRoute.callCount, 2, 'removal does not recalculate the remaining route');
        assert.strictEqual(onRouteAdded.callCount, 2, 'removal does not add the remaining route again');
        assert.strictEqual(onRouteRemoved.callCount, 1, 'one removal event is raised');
        assert.strictEqual(onRouteRemoved.firstCall.args[0].options, drivingRoute, 'removal event identifies the removed route');
    });

    QUnit.test('empty route color uses the default color', async function(assert) {
        const map = await createMap();
        const feature = await map.addRoute({ ...route, color: '' });

        assert.deepEqual(feature.getStyle().getStroke().getColor(), [0, 0, 255, 0.5], 'empty color uses the shared route default');
    });

    QUnit.test('route updates reuse one layer and honor zero opacity', async function(assert) {
        const map = await createMap({ routes: [route] });
        const source = getRouteSource();
        const oldFeature = source.getFeatures()[0];
        map.option('routes', [{ ...route, color: '#ff0000', opacity: 0, weight: 8 }]);
        await map._lastAsyncAction;
        const features = source.getFeatures();
        assert.strictEqual(features.length, 1, 'old route is replaced');
        assert.notStrictEqual(features[0], oldFeature, 'updated route has a new feature');
        assert.strictEqual(openLayersMock.addedVectorLayers.length, 1, 'vector layer is reused');
        assert.deepEqual(features[0].getStyle().getStroke().getColor(), [255, 0, 0, 0], 'zero opacity is preserved');
        assert.strictEqual(features[0].getStyle().getStroke().getWidth(), 8, 'weight is updated');
    });

    [0, -1, NaN, Infinity, -Infinity].forEach(weight => {
        QUnit.test(`non-positive or non-finite weight omits the stroke but keeps a removable route instance (${weight})`, async function(assert) {
            const onRouteAdded = sinon.spy();
            const onRouteRemoved = sinon.spy();
            const map = await createMap({ routes: [{ ...route, weight: 8 }], onRouteAdded, onRouteRemoved });
            const invisibleRoute = { ...route, weight };
            const feature = await map.addRoute(invisibleRoute);
            assert.ok(feature, 'valid geometry still creates a route instance');
            assert.notOk(feature.getStyle().getStroke(), 'no stroke is sent to the renderer');
            assert.strictEqual(getRouteSource().getFeatures().length, 2, 'both valid routes remain in the source');
            assert.strictEqual(onRouteAdded.secondCall.args[0].originalRoute, feature, 'added event exposes the instance');
            await map.removeRoute(invisibleRoute);
            assert.strictEqual(onRouteRemoved.firstCall.args[0].options, invisibleRoute, 'removed event identifies the route');
            assert.strictEqual(getRouteSource().getFeatures().length, 1, 'the other route remains');
        });
    });

    ['walking', 'cycling'].forEach(mode => {
        QUnit.test(`route callback resolves addresses and passes ${mode} unchanged with a PromiseLike result`, async function(assert) {
            const calculateLocation = sinon.stub().callsFake(query => Promise.resolve(query === 'Start'
                ? { lat: 40.7, lng: -74 } : { lat: 40.8, lng: -73.9 }));
            const calculateRoute = sinon.stub().callsFake(() => $.Deferred().resolve(path).promise());
            await createMap({
                routes: [{ locations: ['Start', 'Finish'], mode }],
                providerConfig: { tileServer, calculateLocation, calculateRoute }
            });
            assert.deepEqual(calculateRoute.firstCall.args[0], {
                locations: [{ lat: 40.7, lng: -74 }, { lat: 40.8, lng: -73.9 }], mode
            }, 'locations and mode are passed to the callback');
            assert.strictEqual(calculateLocation.callCount, 2, 'addresses are resolved once');
            assert.strictEqual(getRouteSource().getFeatures().length, 1, 'thenable result is rendered');
        });
    });

    ['missing', 'undefined', 'throw', 'reject'].forEach(failure => {
        QUnit.test(`unresolved route address skips routing without a zero-coordinate fallback (${failure})`, async function(assert) {
            const reason = new Error('Location service unavailable');
            const calculateLocation = sinon.stub().callsFake(() => {
                if(failure === 'throw') {
                    throw reason;
                }
                return failure === 'reject' ? Promise.reject(reason) : Promise.resolve(undefined);
            });
            const calculateRoute = sinon.stub().returns(Promise.resolve(path));
            const onRouteAdded = sinon.spy();
            const onRouteRemoved = sinon.spy();
            const providerConfig = { tileServer, calculateRoute };
            if(failure !== 'missing') {
                providerConfig.calculateLocation = calculateLocation;
            }
            const log = sinon.stub(errors, 'log');
            try {
                const map = await createMap({ providerConfig, onRouteAdded, onRouteRemoved });
                const failedRoute = { locations: ['Unknown address', [40.8, -73.9]] };
                assert.strictEqual(await map.addRoute(failedRoute), undefined, 'the operation completes without an instance');
                assert.ok(calculateRoute.notCalled, 'unresolved waypoints are not passed to the route service');
                assert.strictEqual(openLayersMock.addedVectorLayers.length, 0, 'no route is drawn');
                assert.ok(onRouteAdded.notCalled, 'no added event is fired');
                assert.ok(log.calledOnceWithExactly(...(failure === 'missing'
                    ? ['W1031']
                    : ['W1006', failure === 'undefined' ? 'calculateLocation returned an invalid result.' : reason])), 'existing location diagnostics report the failure');
                await map.removeRoute(failedRoute);
                assert.ok(onRouteRemoved.notCalled, 'no removed event is fired');
                if(failure !== 'missing') {
                    calculateLocation.callsFake(() => Promise.resolve({ lat: 40.7, lng: -74 }));
                    const result = await map.addRoute(failedRoute);
                    assert.ok(result, 'an explicit later attempt can succeed');
                    assert.ok(calculateLocation.calledTwice, 'failed geocoding was not cached');
                    assert.ok(calculateRoute.calledOnce, 'only the successful attempt requests a route');
                }
            } finally {
                log.restore();
            }
        });
    });

    [
        ['null', null],
        ['undefined', undefined],
        ['NaN latitude', { lat: NaN, lng: 10 }],
        ['infinite longitude', { lat: 10, lng: Infinity }],
        ['incomplete tuple', [10]],
        ['extra tuple component', [10, 20, 30]],
        ['numeric strings', { lat: '10', lng: '20' }],
        ['empty object', {}],
        ['boolean', true]
    ].forEach(([name, location]) => {
        QUnit.test(`invalid non-string waypoint skips routing without a zero-coordinate fallback (${name})`, async function(assert) {
            const calculateLocation = sinon.spy();
            const calculateRoute = sinon.stub().returns(Promise.resolve(path));
            const onRouteAdded = sinon.spy();
            const onRouteRemoved = sinon.spy();
            const map = await createMap({
                providerConfig: { tileServer, calculateLocation, calculateRoute },
                onRouteAdded,
                onRouteRemoved
            });
            const invalidRoute = { locations: [location, [40.8, -73.9]] };

            assert.strictEqual(await map.addRoute(invalidRoute), undefined, 'invalid waypoints do not create a route');
            assert.ok(calculateLocation.notCalled, 'non-string waypoints do not invoke geocoding');
            assert.ok(calculateRoute.notCalled, 'invalid waypoints are not passed to the route service');
            assert.strictEqual(openLayersMock.addedVectorLayers.length, 0, 'no route is drawn');
            assert.ok(onRouteAdded.notCalled, 'no added event is fired');
            await map.removeRoute(invalidRoute);
            assert.ok(onRouteRemoved.notCalled, 'no removed event is fired');
        });
    });

    [
        ['missing locations', undefined],
        ['empty locations', []],
        ['one coordinate', [[40.7, -74]]],
        ['one address', ['Start']]
    ].forEach(([name, locations]) => {
        QUnit.test(`fewer than two waypoints skip geocoding and routing (${name})`, async function(assert) {
            const calculateLocation = sinon.stub().returns(Promise.resolve({ lat: 40.7, lng: -74 }));
            const calculateRoute = sinon.stub().returns(Promise.resolve(path));
            const onRouteAdded = sinon.spy();
            const onRouteRemoved = sinon.spy();
            const map = await createMap({
                providerConfig: { tileServer, calculateLocation, calculateRoute },
                onRouteAdded,
                onRouteRemoved
            });
            const incompleteRoute = { locations };

            assert.strictEqual(await map.addRoute(incompleteRoute), undefined, 'incomplete waypoints do not create a route');
            assert.ok(calculateLocation.notCalled, 'geocoding is not requested');
            assert.ok(calculateRoute.notCalled, 'routing is not requested');
            assert.strictEqual(openLayersMock.addedVectorLayers.length, 0, 'no route is drawn');
            assert.ok(onRouteAdded.notCalled, 'no added event is fired');
            await map.removeRoute(incompleteRoute);
            assert.ok(onRouteRemoved.notCalled, 'no removed event is fired');
        });
    });

    QUnit.test('explicit zero coordinates and a successfully calculated zero location are valid route waypoints', async function(assert) {
        const calculateLocation = sinon.stub().returns(Promise.resolve({ lat: 0, lng: 0 }));
        const calculateRoute = sinon.stub().returns(Promise.resolve(path));
        await createMap({
            routes: [{ locations: [[0, 0], { lat: 0, lng: 0 }, '0, 0', 'Known location'] }],
            providerConfig: { tileServer, calculateLocation, calculateRoute }
        });
        assert.ok(calculateLocation.calledOnceWithExactly('Known location'), 'coordinate strings bypass geocoding');
        assert.deepEqual(calculateRoute.firstCall.args[0].locations, Array(4).fill({ lat: 0, lng: 0 }), 'valid zero coordinates are passed unchanged');
        assert.strictEqual(getRouteSource().getFeatures().length, 1, 'the route is rendered');
    });

    QUnit.test('missing callback warns without drawing a straight line', async function(assert) {
        const log = sinon.stub(errors, 'log');
        const onRouteAdded = sinon.spy();
        const onRouteRemoved = sinon.spy();
        try {
            const map = await createMap({ providerConfig: { tileServer }, onRouteAdded, onRouteRemoved });
            const result = await map.addRoute(route);
            assert.ok(log.calledOnceWithExactly('W1033'), 'missing callback is reported');
            assert.strictEqual(result, undefined, 'skipped route has no instance');
            assert.ok(onRouteAdded.notCalled, 'skipped route fires no added event');
            assert.strictEqual(map._provider._routes.length, 0, 'skipped route is not stored in the provider');
            assert.strictEqual(openLayersMock.addedVectorLayers.length, 0, 'no fallback line is drawn');
            await map.addMarker({ location: [40.7, -74] });
            await map.removeRoute(route);
            assert.ok(onRouteRemoved.notCalled, 'removing skipped route options fires no removed event');
            assert.deepEqual(map.option('routes'), [], 'skipped route options can still be removed');
            assert.strictEqual(openLayersMock.addedOverlays.length, 1, 'map continues to accept operations');
        } finally {
            log.restore();
        }
    });

    QUnit.test('missing route callback warns once for initial and subsequently added routes', async function(assert) {
        const log = sinon.stub(errors, 'log');
        try {
            const map = await createMap({
                routes: [route, { ...route, mode: 'walking' }],
                providerConfig: { tileServer }
            });
            assert.ok(log.calledOnceWithExactly('W1033'), 'initial routes share one configuration warning');

            await map.addRoute({ ...route });
            await map.addRoute({ ...route, mode: 'walking' });
            assert.ok(log.calledOnceWithExactly('W1033'), 'later attempts do not repeat the warning');
        } finally {
            log.restore();
        }
    });

    QUnit.test('a route callback configured after a warning is still called', async function(assert) {
        const log = sinon.stub(errors, 'log');
        const providerConfig = {};
        const provider = new OsmProvider({ option: () => ({ providerConfig }) }, null);
        const calculateRoute = sinon.stub().returns(Promise.resolve(path));
        try {
            assert.strictEqual(await provider._calculateRoute(route), undefined, 'unconfigured route is skipped');
            providerConfig.calculateRoute = calculateRoute;

            const locations = await provider._calculateRoute(route);
            assert.ok(calculateRoute.calledOnceWithExactly({
                locations: [{ lat: 40.7, lng: -74 }, { lat: 40.8, lng: -73.9 }],
                mode: 'driving'
            }), 'warning suppression does not skip a configured callback');
            assert.deepEqual(locations, path.map(([lat, lng]) => ({ lat, lng })), 'route geometry is returned');
            assert.ok(log.calledOnceWithExactly('W1033'), 'only the missing configuration was reported');
        } finally {
            log.restore();
        }
    });

    QUnit.test('missing route callback skips address lookup and does not block map initialization', async function(assert) {
        const calculateLocation = sinon.stub().returns(new Promise(() => {}));
        const log = sinon.stub(errors, 'log');
        try {
            const map = await createMap({
                routes: [{ locations: ['Start', 'Finish'] }],
                providerConfig: { tileServer, calculateLocation }
            });
            assert.ok(calculateLocation.notCalled, 'no geocoding is needed when routing is unavailable');
            assert.ok(log.calledOnceWithExactly('W1033'), 'missing callback is reported once');
            assert.strictEqual(openLayersMock.addedVectorLayers.length, 0, 'no fallback line is drawn');
            await map.addMarker({ location: [40.7, -74] });
            assert.strictEqual(openLayersMock.addedOverlays.length, 1, 'the action queue remains usable');
        } finally {
            log.restore();
        }
    });

    [false, true].forEach(geoJson => {
        QUnit.test(`invalid route latitude warns and skips rendering (${geoJson ? 'GeoJSON' : 'tuples'})`, async function(assert) {
            const result = geoJson
                ? { type: 'LineString', coordinates: [[10, 95], [11, 96]] }
                : [[95, 10], [96, 11]];
            const log = sinon.stub(errors, 'log');
            try {
                await createMap({
                    routes: [route],
                    providerConfig: { tileServer, calculateRoute: () => Promise.resolve(result) }
                });
                assert.ok(log.calledOnceWithExactly('W1006', 'calculateRoute returned an invalid result.'), 'invalid coordinates are reported');
                assert.strictEqual(openLayersMock.addedVectorLayers.length, 0, 'invalid geometry is not rendered');
            } finally {
                log.restore();
            }
        });
    });

    ['invalid', 'throw', 'reject'].forEach(failure => {
        QUnit.test(`${failure} result skips the route, reports the reason and does not retry`, async function(assert) {
            const reason = new Error('Routing service unavailable');
            const calculateRoute = sinon.stub().callsFake(() => {
                if(failure === 'throw') {
                    throw reason;
                }
                return failure === 'reject' ? Promise.reject(reason) : Promise.resolve({ type: 'Point', coordinates: [-74, 40.7] });
            });
            const log = sinon.stub(errors, 'log');
            const onRouteAdded = sinon.spy();
            const onRouteRemoved = sinon.spy();
            try {
                const map = await createMap({ routes: [route], providerConfig: { tileServer, calculateRoute }, onRouteAdded, onRouteRemoved });
                assert.ok(calculateRoute.calledOnce, 'callback is not retried');
                assert.ok(log.calledOnceWithExactly('W1006', failure === 'invalid' ? 'calculateRoute returned an invalid result.' : reason), 'warning preserves the service reason');
                assert.strictEqual(openLayersMock.addedVectorLayers.length, 0, 'failed route is not rendered');
                assert.ok(onRouteAdded.notCalled, 'failed route fires no added event');
                assert.strictEqual(map._provider._routes.length, 0, 'failed route is not stored in the provider');
                await map.removeRoute(route);
                assert.ok(onRouteRemoved.notCalled, 'failed route fires no removed event');
                calculateRoute.callsFake(() => Promise.resolve(path));
                const originalRoute = await map.addRoute({ ...route });
                assert.strictEqual(originalRoute, getRouteSource().getFeatures()[0], 'later explicit request succeeds without a cached failure');
                assert.ok(onRouteAdded.calledOnce, 'only the successful route fires an added event');
            } finally {
                log.restore();
            }
        });
    });

    QUnit.test('mixed route results preserve result positions and only register successful routes', async function(assert) {
        const firstRoute = { ...route, color: 'red' };
        const skippedRoute = { ...route, mode: 'walking' };
        const lastRoute = { ...route, color: 'green' };
        const calculateRoute = sinon.stub().callsFake(({ mode }) => Promise.resolve(mode === 'walking' ? undefined : path));
        const onRouteAdded = sinon.spy();
        const onRouteRemoved = sinon.spy();
        const log = sinon.stub(errors, 'log');
        try {
            const map = await createMap({ providerConfig: { tileServer, calculateRoute }, onRouteAdded, onRouteRemoved });
            const results = await map.addRoute([firstRoute, skippedRoute, lastRoute]);
            assert.strictEqual(results.length, 3, 'result positions match the requested routes');
            assert.strictEqual(results[1], undefined, 'skipped result retains its position');
            assert.deepEqual(getRouteSource().getFeatures(), [results[0], results[2]], 'only successful routes have features');
            assert.deepEqual(map._provider._routes.map(item => item.options), [firstRoute, lastRoute], 'only successful routes are registered');
            assert.strictEqual(onRouteAdded.callCount, 2, 'only successful routes fire added events');
            assert.ok(onRouteAdded.alwaysCalledWithMatch({ originalRoute: sinon.match.truthy }), 'added events always expose a route instance');
            await map.removeRoute(skippedRoute);
            assert.ok(onRouteRemoved.notCalled, 'removing skipped route options fires no event');
            assert.deepEqual(map.option('routes'), [firstRoute, lastRoute], 'successful route options remain');
            map.option('routes', []);
            await map._lastAsyncAction;
            assert.strictEqual(onRouteRemoved.callCount, 2, 'both created routes fire removed events');
            assert.strictEqual(getRouteSource().getFeatures().length, 0, 'all route features are removed');
        } finally {
            log.restore();
        }
    });

    QUnit.test('autoAdjust includes the full route geometry and markers', async function(assert) {
        await createMap({
            autoAdjust: true,
            routes: [route],
            markers: [{ location: [40.6, -74.1] }]
        });
        assert.deepEqual(openLayersMock.fittedExtent, [-74100, 40600, -73800, 40900], 'fit includes intermediate route points and the marker');
    });

    QUnit.test('marker resize refits cached route bounds without visiting every vertex', async function(assert) {
        let markerSize = { height: 30, width: 20 };
        openLayersMock.getOverlayRect = () => markerSize;
        const calculateRoute = sinon.stub().resolves(Array.from({ length: 100 }, (_, index) => path[index % path.length]));
        const map = await createMap({
            autoAdjust: true,
            routes: [route],
            markers: [{ location: [40.6, -74.1] }],
            providerConfig: { tileServer, calculateRoute }
        });
        const extendBounds = sinon.spy(map._provider, '_extendBounds');
        const markerElement = openLayersMock.addedOverlays[0].options.element;
        const initialFitCallCount = openLayersMock.fitCallCount;

        try {
            markerSize = { height: 60, width: 40 };
            triggerResize(markerElement);
            markerSize = { height: 90, width: 60 };
            triggerResize(markerElement);

            assert.strictEqual(openLayersMock.fitCallCount, initialFitCallCount + 2, 'both size changes refit the view');
            assert.strictEqual(extendBounds.callCount, 6, 'each refit uses one marker and two route corners');
            assert.deepEqual(openLayersMock.fittedExtent, [-74100, 40600, -73800, 40900], 'cached bounds still include intermediate route points');
            assert.ok(calculateRoute.calledOnce, 'resizing does not request the route again');
        } finally {
            extendBounds.restore();
        }
    });

    QUnit.test('autoAdjust uses cached route bounds when enabled after rendering', async function(assert) {
        const calculateRoute = sinon.stub().resolves(path);
        const map = await createMap({
            routes: [route],
            providerConfig: { tileServer, calculateRoute }
        });

        map.option('autoAdjust', true);
        await map._lastAsyncAction;

        assert.deepEqual(openLayersMock.fittedExtent, [-74000, 40700, -73800, 40900], 'route bounds are available even when rendered without autoAdjust');
        assert.ok(calculateRoute.calledOnce, 'enabling autoAdjust does not recalculate the route');
    });

    QUnit.test('replacing and removing routes does not retain old route bounds', async function(assert) {
        const map = await createMap({
            autoAdjust: true,
            routes: [route],
            markers: [{ location: [5, 178] }],
            providerConfig: { tileServer, calculateRoute: ({ locations }) => Promise.resolve(locations.map(({ lat, lng }) => [lat, lng])) }
        });
        const replacementRoute = { locations: [[10, 179], [30, -178], [-20, -179], [15, 178]] };

        map.option('routes', [replacementRoute]);
        await map._lastAsyncAction;

        assert.deepEqual(openLayersMock.fittedExtent, [178000, -20000, 182000, 30000], 'only replacement route bounds and the marker are fitted');

        await map.removeRoute(replacementRoute);
        assert.strictEqual(getRouteSource().getFeatures().length, 0, 'replacement route is removed');

        await map.addMarker({ location: [7, 179] });

        assert.deepEqual(openLayersMock.fittedExtent, [178000, 5000, 179000, 7000], 'the next fit includes only markers and no removed route bounds');
    });

    QUnit.test('antimeridian route uses adjacent world coordinates and narrow bounds', async function(assert) {
        await createMap({
            autoAdjust: true,
            routes: [{ locations: [[10, 179], [20, -179]] }],
            providerConfig: { tileServer, calculateRoute: () => Promise.resolve([[10, 179], [20, -179]]) }
        });
        assert.deepEqual(getRouteSource().getFeatures()[0].getGeometry().getCoordinates(), [[179000, 10000], [181000, 20000]], 'line does not cross the whole world');
        assert.deepEqual(openLayersMock.fittedExtent, [179000, 10000, 181000, 20000], 'bounds include the short crossing');
    });

    QUnit.test('autoAdjust includes continuous route segments, not just their endpoints', async function(assert) {
        const locations = [[0, -120], [0, 0], [0, 120]];
        await createMap({
            autoAdjust: true,
            routes: [{ locations }],
            providerConfig: { tileServer, calculateRoute: () => Promise.resolve(locations) }
        });
        assert.deepEqual(getRouteSource().getFeatures()[0].getGeometry().getCoordinates(), [[-120000, 0], [0, 0], [120000, 0]], 'line spans both hemispheres through zero');
        assert.deepEqual(openLayersMock.fittedExtent, [-120000, 0, 120000, 0], 'fit preserves the full line instead of cutting one segment');
    });

    QUnit.test('autoAdjust combines antimeridian routes and markers in a narrow extent', async function(assert) {
        await createMap({
            autoAdjust: true,
            routes: [{ locations: [[10, 170], [20, -175]] }, { locations: [[15, -170], [25, 175]] }],
            markers: [{ location: [5, 168] }],
            providerConfig: { tileServer, calculateRoute: ({ locations }) => Promise.resolve(locations.map(({ lat, lng }) => [lat, lng])) }
        });
        assert.deepEqual(openLayersMock.fittedExtent, [168000, 5000, 190000, 25000], 'fit includes both continuous routes and the marker');
    });

    QUnit.test('feature geometry honors the user projection', async function(assert) {
        openLayersMock.userProjection = 'EPSG:4326';
        await createMap({ routes: [route] });
        const geometry = getRouteSource().getFeatures()[0].getGeometry();
        assert.deepEqual(geometry.getCoordinates()[0], [-74, 40.7], 'geometry uses the user projection expected by the renderer');
        openLayersMock.mapInstance.setView(new openLayersMock.View({ projection: 'EPSG:4326', center: [-74, 40.7], zoom: 10 }));
        assert.deepEqual(geometry.getCoordinates()[0], [-74, 40.7], 'view replacement preserves the user-projected route');
    });

    QUnit.test('view projection replacement reprojects existing routes', async function(assert) {
        await createMap({ routes: [route] });
        const geometry = getRouteSource().getFeatures()[0].getGeometry();
        openLayersMock.mapInstance.setView(new openLayersMock.View({ projection: 'EPSG:4326', center: [-74, 40.7], zoom: 10 }));
        assert.deepEqual(geometry.getCoordinates()[0], [-74, 40.7], 'route is transformed to the replacement view projection');
    });

    [
        ['red', [255, 0, 0, 0.7]],
        ['#f00', [255, 0, 0, 0.7]],
        ['rgba(10, 20, 30, 0.2)', [10, 20, 30, 0.7]],
    ].forEach(([color, expected]) => {
        QUnit.test(`route color ${color} uses shared color parsing and separate opacity`, async function(assert) {
            await createMap({ routes: [{ ...route, color, opacity: 0.7 }] });
            const feature = getRouteSource().getFeatures()[0];
            assert.deepEqual(feature.getStyle().getStroke().getColor(), expected);
        });
    });

    QUnit.test('invalid route color does not block subsequent map operations', async function(assert) {
        const map = await createMap();
        const firstRoute = await map.addRoute({ ...route, color: '#oops' });
        assert.deepEqual(firstRoute.getStyle().getStroke().getColor(), [0, 0, 0, 0.5], 'shared Color fallback is applied');
        const secondRoute = await map.addRoute({ ...route, color: '#ff0000' });
        assert.deepEqual(secondRoute.getStyle().getStroke().getColor(), [255, 0, 0, 0.5], 'the next route renders normally');
        await map.addMarker({ location: [40.7, -74] });
        assert.strictEqual(openLayersMock.addedOverlays.length, 1, 'the action queue also accepts marker updates');
    });

    QUnit.test('disposal removes route features and the vector layer', async function(assert) {
        const map = await createMap({ routes: [route] });
        const layer = openLayersMock.addedVectorLayers[0];
        const source = layer.getSource();
        map.dispose();
        assert.strictEqual(source.getFeatures().length, 0, 'route source is cleared');
        assert.ok(openLayersMock.removedLayers.includes(layer), 'vector layer is detached');
    });

    QUnit.test('pending route result is ignored after map disposal', async function(assert) {
        let completeRoute;
        let callbackStarted;
        const started = new Promise(resolve => { callbackStarted = resolve; });
        const calculateRoute = () => new Promise(resolve => {
            completeRoute = resolve;
            callbackStarted();
        });
        const onRouteAdded = sinon.spy();
        const map = await createMap({ providerConfig: { tileServer, calculateRoute }, onRouteAdded });
        const pending = map.addRoute(route);
        await started;
        map.dispose();
        completeRoute(path);
        assert.strictEqual(await pending, undefined, 'the public operation completes without an instance');
        assert.strictEqual(openLayersMock.addedVectorLayers.length, 0, 'stale result creates no layer');
        assert.ok(onRouteAdded.notCalled, 'stale result fires no route event');
    });

    QUnit.test('pending route result does not duplicate a route after repaint', async function(assert) {
        let completeRoute;
        let callbackStarted;
        const started = new Promise(resolve => { callbackStarted = resolve; });
        const calculateRoute = sinon.stub();
        calculateRoute.onFirstCall().callsFake(() => new Promise(resolve => {
            completeRoute = resolve;
            callbackStarted();
        }));
        calculateRoute.onSecondCall().returns(Promise.resolve(path));
        const onRouteAdded = sinon.spy();
        const map = await createMap({ providerConfig: { tileServer, calculateRoute }, onRouteAdded });
        const pending = map.addRoute(route);
        await started;
        map.repaint();
        await map._lastAsyncAction;
        completeRoute(path);
        await pending;
        assert.strictEqual(getRouteSource().getFeatures().length, 1, 'only the replacement map route exists');
        assert.ok(onRouteAdded.calledOnce, 'stale route does not fire a second event');
    });

    QUnit.test('disposal while resolving waypoints does not request a route', async function(assert) {
        let completeLocation;
        let locationStarted;
        const started = new Promise(resolve => { locationStarted = resolve; });
        const calculateLocation = () => new Promise(resolve => {
            completeLocation = resolve;
            locationStarted();
        });
        const calculateRoute = sinon.spy();
        const map = await createMap({ providerConfig: { tileServer, calculateLocation, calculateRoute } });
        const pending = map.addRoute({ locations: ['Start', [40.8, -73.9]] });
        await started;
        map.dispose();
        completeLocation({ lat: 40.7, lng: -74 });
        await pending;
        assert.ok(calculateRoute.notCalled, 'stale geocoding does not start a routing request');
    });
});
QUnit.module('OSM: viewport and interactions', moduleConfig, () => {
    const tileServer = {
        url: 'https://tiles.example.com/{z}/{x}/{y}.png',
        attribution: 'Example attribution'
    };

    QUnit.test('only visible markers participate in sequential keyboard navigation', function(assert) {
        const done = assert.async();
        $('#map').dxMap({
            provider: 'osm',
            autoAdjust: false,
            markers: [{
                location: [40.74, -73.98],
                onClick: () => {}
            }, {
                location: [50, 10],
                onClick: () => {}
            }],
            providerConfig: {
                tileServer
            },
            onReady: () => {
                const visibleMarker = openLayersMock.addedOverlays[0].options.element;
                const hiddenMarker = openLayersMock.addedOverlays[1].options.element;
                assert.strictEqual(visibleMarker.getAttribute('tabindex'), '0', 'visible marker is keyboard-focusable');
                assert.strictEqual(hiddenMarker.getAttribute('tabindex'), '-1', 'offscreen marker is excluded from the tab order');

                visibleMarker.focus();
                openLayersMock.viewExtent = [9000, 49900, 10100, 50100];
                openLayersMock.mapInstance.trigger('moveend');

                assert.strictEqual(visibleMarker.getAttribute('tabindex'), '-1', 'marker leaving the viewport is excluded from the tab order');
                assert.strictEqual(hiddenMarker.getAttribute('tabindex'), '0', 'marker entering the viewport returns to the tab order');
                assert.strictEqual(getActiveElement(), getOpenLayersMapTarget(), 'focus returns to the map without panning');
                done();
            }
        });
    });
    QUnit.test('marker focus is managed inside Shadow DOM', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const host = document.createElement('div');
        const shadowRoot = host.attachShadow({ mode: 'open' });
        const container = document.createElement('div');
        shadowRoot.appendChild(container);
        $('#qunit-fixture').append(host);
        const engineMap = engine.createMap(container);
        engineMap.attachHandlers({
            click: () => {},
            markerSizeChange: () => {},
            viewChange: () => {}
        });
        engineMap.addMarker({
            location: {
                lat: 40.74,
                lng: -73.98
            },
            onClick: () => {}
        });
        const markerElement = openLayersMock.addedOverlays[0].options.element;
        markerElement.focus();
        assert.strictEqual(shadowRoot.activeElement, markerElement, 'visible marker receives focus inside Shadow DOM');

        openLayersMock.viewExtent = [0, 0, 100, 100];
        openLayersMock.mapInstance.trigger('moveend');
        assert.strictEqual(markerElement.getAttribute('tabindex'), '-1', 'offscreen marker leaves the tab order');
        assert.strictEqual(shadowRoot.activeElement, container, 'focus returns to the Shadow DOM map target');

        engineMap.dispose();
    });
    QUnit.test('focus options are applied to the OpenLayers keyboard target', function(assert) {
        const done = assert.async();
        const map = $('#map').dxMap({
            provider: 'osm',
            focusStateEnabled: false,
            controls: true,
            tabIndex: 5,
            markers: [{
                location: [40.74, -73.98],
                onClick: () => {}
            }, {
                location: [40.75, -73.97],
                html: '<button type="button">Custom marker</button>',
                onClick: () => {}
            }],
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => {
                const target = getOpenLayersKeyboardTarget();
                const markerElement = openLayersMock.addedOverlays[0].options.element;
                const customButton = openLayersMock.addedOverlays[1].options.element.querySelector('button');
                const controls = Array.from(target.querySelectorAll('.ol-control button, .ol-control a'));
                assert.strictEqual(controls.length, 4, 'zoom and attribution controls are rendered');
                assert.ok(controls.every(element => element.tabIndex === -1), 'controls are excluded on initialization');
                assert.strictEqual(target.getAttribute('tabindex'), null, 'focus is disabled on initialization');
                assert.strictEqual(markerElement.getAttribute('tabindex'), '-1', 'marker is removed from the tab order on initialization');
                assert.strictEqual(customButton.getAttribute('tabindex'), '-1', 'custom interactive content is removed from the tab order');
                map.option('onUpdated', () => {
                    assert.strictEqual(target.getAttribute('tabindex'), '5', 'configured tabIndex is applied');
                    assert.strictEqual(markerElement.getAttribute('tabindex'), '0', 'marker focus is enabled');
                    assert.strictEqual(customButton.getAttribute('tabindex'), null, 'custom interactive content returns to the tab order');
                    assert.ok(controls.every(element => element.getAttribute('tabindex') === null), 'native control tab indexes are restored');
                    map.option('onUpdated', () => {
                        assert.strictEqual(target.getAttribute('tabindex'), '-1', 'runtime tabIndex is applied');
                        map.option('onUpdated', () => {
                            assert.strictEqual(target.getAttribute('tabindex'), null, 'runtime focus disabling is applied');
                            assert.strictEqual(markerElement.getAttribute('tabindex'), '-1', 'marker is removed from the tab order at runtime');
                            assert.strictEqual(customButton.getAttribute('tabindex'), '-1', 'custom interactive content leaves the tab order');
                            assert.ok(controls.every(element => element.tabIndex === -1), 'controls leave the tab order at runtime');
                            done();
                        });
                        map.option('focusStateEnabled', false);
                    });
                    map.option('tabIndex', -1);
                });
                map.option('focusStateEnabled', true);
            }
        }).dxMap('instance');
    });
    QUnit.test('OpenLayers view changes update center, fractional zoom, and bounds', function(assert) {
        const done = assert.async();
        const map = $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => {
                const view = openLayersMock.mapInstance.getView();
                view.setCenter([-73980, 40740]);
                view.setZoom(12.5);
                const centerSetCount = openLayersMock.viewCenterSetCount;
                const zoomSetCount = openLayersMock.viewZoomSetCount;
                openLayersMock.viewExtent = [-74100, 40600, -73800, 40900];
                openLayersMock.mapInstance.trigger('moveend');
                assert.deepEqual(map.option('center'), {
                    lat: 40.74,
                    lng: -73.98
                }, 'center is synchronized');
                assert.strictEqual(map.option('zoom'), 12.5, 'fractional zoom is synchronized');
                assert.deepEqual(map.option('bounds'), {
                    northEast: {
                        lat: 40.9,
                        lng: -73.8
                    },
                    southWest: {
                        lat: 40.6,
                        lng: -74.1
                    }
                }, 'bounds are synchronized');
                assert.strictEqual(openLayersMock.viewCenterSetCount, centerSetCount, 'center is not written back to OpenLayers');
                assert.strictEqual(openLayersMock.viewZoomSetCount, zoomSetCount, 'zoom is not written back to OpenLayers');
                done();
            }
        }).dxMap('instance');
    });
    QUnit.test('OpenLayers click fires onClick with location and original event', function(assert) {
        const done = assert.async();
        const originalEvent = new PointerEvent('click');
        const map = $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onClick: event => {
                assert.strictEqual(event.component, map, 'component is passed');
                assert.deepEqual(event.location, {
                    lat: 40.74,
                    lng: -73.98
                }, 'location is normalized');
                assert.strictEqual(event.event, originalEvent, 'original event is passed');
                done();
            },
            onReady: () => {
                openLayersMock.mapInstance.trigger('click', {
                    coordinate: [-73980, 40740],
                    originalEvent
                });
            }
        }).dxMap('instance');
    });
    QUnit.test('OpenLayers click without a coordinate is ignored', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const engineMap = engine.createMap(document.createElement('div'));
        const click = sinon.spy();
        engineMap.attachHandlers({
            click,
            viewChange: sinon.spy()
        });
        openLayersMock.mapInstance.trigger('click', {
            originalEvent: new PointerEvent('click')
        });
        assert.ok(click.notCalled, 'click handler is not called without a location');
        engineMap.dispose();
    });
    QUnit.test('OpenLayers user projection is honored for the initial view, synchronization, and bounds', function(assert) {
        const done = assert.async();
        openLayersMock.userProjection = 'EPSG:4326';
        const map = $('#map').dxMap({
            provider: 'osm',
            center: {
                lat: 40.74,
                lng: -73.98
            },
            zoom: 12.5,
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => {
                const view = openLayersMock.mapInstance.getView();
                assert.deepEqual(openLayersMock.viewCenter, [-73.98, 40.74], 'initial center uses the user projection');
                view.setCenter([-73.97, 40.75]);
                openLayersMock.viewExtent = [-74.1, 40.6, -73.8, 40.9];
                openLayersMock.mapInstance.trigger('moveend');
                assert.deepEqual(map.option('center'), {
                    lat: 40.75,
                    lng: -73.97
                }, 'center is synchronized from the user projection');
                assert.deepEqual(map.option('bounds'), {
                    northEast: {
                        lat: 40.9,
                        lng: -73.8
                    },
                    southWest: {
                        lat: 40.6,
                        lng: -74.1
                    }
                }, 'bounds are synchronized from the user projection');
                map.option('onUpdated', () => {
                    assert.deepEqual(openLayersMock.fittedExtent, [-74, 40.7, -73.9, 40.8], 'bounds are fitted in the user projection');
                    done();
                });
                map.option('bounds', {
                    northEast: {
                        lat: 40.8,
                        lng: -73.9
                    },
                    southWest: {
                        lat: 40.7,
                        lng: -74
                    }
                });
            }
        }).dxMap('instance');
    });
    QUnit.test('bounds crossing the antimeridian use the shorter wrapped extent', function(assert) {
        const done = assert.async();
        $('#map').dxMap({
            provider: 'osm',
            bounds: {
                northEast: {
                    lat: 10,
                    lng: -170
                },
                southWest: {
                    lat: -10,
                    lng: 170
                }
            },
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => {
                assert.deepEqual(openLayersMock.fittedExtent, [170000, -10000, 190000, 10000], 'the wrapped 20 degree extent is fitted');
                done();
            }
        });
    });
    QUnit.test('OpenLayers wrapped view coordinates are normalized on synchronization', function(assert) {
        const done = assert.async();
        const map = $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => {
                openLayersMock.mapInstance.getView().setCenter([190000, 0]);
                openLayersMock.viewExtent = [170000, -10000, 190000, 10000];
                openLayersMock.mapInstance.trigger('moveend');
                assert.deepEqual(map.option('center'), {
                    lat: 0,
                    lng: -170
                }, 'center longitude is normalized');
                assert.deepEqual(map.option('bounds'), {
                    northEast: {
                        lat: 10,
                        lng: -170
                    },
                    southWest: {
                        lat: -10,
                        lng: 170
                    }
                }, 'bounds preserve the antimeridian crossing');
                done();
            }
        }).dxMap('instance');
    });
    [null, 'EPSG:4326'].forEach(userProjection => {
        [
            [-180, 180, -180, 180],
            [0, 360, -180, 180],
            [-540, -180, -180, 180],
            [-360, 360, -180, 180],
            [-200, 200, -180, 180],
            [170, 190, 170, -170],
            [-179.99, 179.99, -179.99, 179.99]
        ].forEach(([west, east, expectedWest, expectedEast]) => {
            QUnit.test(`OpenLayers viewport bounds for ${west}..${east} with ${userProjection ? 'user' : 'view'} projection`, function(assert) {
                openLayersMock.userProjection = userProjection;
                const scale = userProjection ? 1 : 1000;
                openLayersMock.viewExtent = [west * scale, -10 * scale, east * scale, 10 * scale];
                const engine = createOpenLayersEngine(openLayersMock);
                const engineMap = engine.createMap(document.createElement('div'));
                const viewChange = sinon.spy();
                engineMap.attachHandlers({
                    click: sinon.spy(),
                    markerSizeChange: sinon.spy(),
                    viewChange
                });

                openLayersMock.mapInstance.trigger('moveend');

                assert.deepEqual(viewChange.lastCall.args[0].bounds, {
                    northEast: { lat: 10, lng: expectedEast },
                    southWest: { lat: -10, lng: expectedWest }
                }, 'full-world coverage is preserved without expanding narrower bounds');
                engineMap.dispose();
            });
        });
    });
    [false, true].forEach(inShadowDom => {
        QUnit.test(`control focus preserves tab indexes and pointer access (Shadow DOM: ${inShadowDom})`, function(assert) {
            const host = document.createElement('div');
            const root = inShadowDom ? host.attachShadow({ mode: 'open' }) : host;
            const container = document.createElement('div');
            const sibling = document.createElement('button');
            root.append(container, sibling);
            const engineMap = createOpenLayersEngine(openLayersMock).createMap(container);
            engineMap.setControls(true);
            const buttons = container.querySelectorAll('.ol-zoom button');
            const attributionButton = container.querySelector('.ol-attribution button');
            const attributionLink = container.querySelector('.ol-attribution a');
            buttons[0].setAttribute('tabindex', '3');
            buttons[1].setAttribute('tabindex', '-2');
            attributionLink.setAttribute('tabindex', '0');
            const onClick = sinon.spy();
            buttons[0].addEventListener('click', onClick);

            engineMap.setFocus(false, 5);
            engineMap.setFocus(false, 5);
            assert.strictEqual(buttons[0].tabIndex, -1, 'zoom is excluded from the tab order');
            assert.strictEqual(buttons[1].tabIndex, -2, 'an existing negative tab index is preserved');
            assert.strictEqual(attributionButton.tabIndex, -1, 'the attribution button is excluded');
            assert.strictEqual(attributionLink.tabIndex, -1, 'the attribution link is excluded');
            assert.notOk(container.hasAttribute('inert'), 'pointer access is not disabled');
            buttons[0].click();
            assert.ok(onClick.calledOnce, 'control clicks are still handled');
            assert.strictEqual(sibling.getAttribute('tabindex'), null, 'elements outside the map are unchanged');

            engineMap.setFocus(true, 5);
            assert.strictEqual(buttons[0].getAttribute('tabindex'), '3', 'the explicit tab index is restored');
            assert.strictEqual(buttons[1].getAttribute('tabindex'), '-2', 'the original negative tab index is unchanged');
            assert.strictEqual(attributionButton.getAttribute('tabindex'), null, 'the native tab index is restored');
            assert.strictEqual(attributionLink.getAttribute('tabindex'), '0', 'an explicit zero is preserved');
            engineMap.dispose();
        });
    });
    QUnit.test('control focus follows new controls and attribution content', async function(assert) {
        const container = document.createElement('div');
        const engineMap = createOpenLayersEngine(openLayersMock).createMap(container);
        engineMap.setFocus(false, 0);
        engineMap.setControls(true);
        const zoomButton = container.querySelector('.ol-zoom button');
        assert.strictEqual(zoomButton.tabIndex, -1, 'zoom added after disabling focus is excluded immediately');
        engineMap.setControls(false);
        assert.strictEqual(zoomButton.getAttribute('tabindex'), null, 'removing the control restores its original tab index');
        engineMap.setControls(true);
        assert.strictEqual(zoomButton.tabIndex, -1, 're-added zoom is excluded again');

        const attribution = container.querySelector('.ol-attribution');
        const oldLink = attribution.querySelector('a');
        const newLink = document.createElement('a');
        newLink.href = '#updated-credits';
        oldLink.replaceWith(newLink);
        await Promise.resolve();
        assert.strictEqual(newLink.tabIndex, -1, 'asynchronously updated attribution is excluded');
        assert.strictEqual(oldLink.getAttribute('tabindex'), null, 'detached attribution is restored');

        const overlayButton = document.createElement('button');
        openLayersMock.overlayContainerStopEvent.appendChild(overlayButton);
        await Promise.resolve();
        assert.strictEqual(overlayButton.getAttribute('tabindex'), null, 'unrelated overlay content is not changed');

        engineMap.dispose();
        assert.strictEqual(newLink.getAttribute('tabindex'), null, 'dispose restores modified controls');
        const lateLink = document.createElement('a');
        lateLink.href = '#late-credits';
        attribution.appendChild(lateLink);
        await Promise.resolve();
        assert.strictEqual(lateLink.getAttribute('tabindex'), null, 'dispose stops observing control content');
    });
    QUnit.test('control focus is synchronized after the disabled state changes', function(assert) {
        const container = document.createElement('div');
        const engineMap = createOpenLayersEngine(openLayersMock).createMap(container);
        engineMap.setDisabled(true);
        engineMap.setFocus(false, 0);
        engineMap.setControls(true);
        const zoomButton = container.querySelector('.ol-zoom button');
        engineMap.setDisabled(false);
        assert.strictEqual(zoomButton.tabIndex, -1, 'enabling the map keeps control focus disabled');

        engineMap.setDisabled(true);
        engineMap.setFocus(true, 0);
        assert.ok(container.hasAttribute('inert'), 'enabling focus does not enable a disabled map');
        engineMap.setDisabled(false);
        assert.strictEqual(zoomButton.getAttribute('tabindex'), null, 'enabling the map restores native control focus');
        engineMap.dispose();
    });
    QUnit.test('controls option toggles the OpenLayers zoom control', function(assert) {
        const done = assert.async();
        const map = $('#map').dxMap({
            provider: 'osm',
            controls: true,
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => {
                assert.strictEqual(openLayersMock.addedControls.length, 1, 'zoom control is added on initialization');
                map.option('onUpdated', () => {
                    assert.strictEqual(openLayersMock.removedControls.length, 1, 'zoom control is removed');
                    map.option('onUpdated', () => {
                        assert.strictEqual(openLayersMock.addedControls.length, 2, 'zoom control is added again');
                        done();
                    });
                    map.option('controls', true);
                });
                map.option('controls', false);
            }
        }).dxMap('instance');
    });
    QUnit.test('disabled option restores the previous interaction states', function(assert) {
        const done = assert.async();
        const map = $('#map').dxMap({
            provider: 'osm',
            controls: true,
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => {
                assert.strictEqual(openLayersMock.addedControls.length, 1, 'zoom control is present');
                assert.deepEqual(openLayersMock.interactions.map(interaction => interaction.getActive()), [true, false], 'initial states are preserved');
                assert.notOk(getOpenLayersMapTarget().hasAttribute('inert'), 'map target is keyboard accessible');
                onInteractionStates([false, false], () => {
                    assert.deepEqual(openLayersMock.interactions.map(interaction => interaction.getActive()), [false, false], 'all interactions are disabled');
                    assert.ok(getOpenLayersMapTarget().hasAttribute('inert'), 'map target and controls are removed from keyboard navigation');
                    assert.strictEqual(getOpenLayersKeyboardTarget().getAttribute('tabindex'), null, 'owned keyboard target tabindex is removed');
                    onInteractionStates([true, false], () => {
                        assert.deepEqual(openLayersMock.interactions.map(interaction => interaction.getActive()), [true, false], 'previous states are restored');
                        assert.notOk(getOpenLayersMapTarget().hasAttribute('inert'), 'map target and controls return to keyboard navigation');
                        assert.strictEqual(getOpenLayersKeyboardTarget().getAttribute('tabindex'), '0', 'owned keyboard target tabindex is restored');
                        done();
                    });
                    map.option('disabled', false);
                });
                map.option('disabled', true);
            }
        }).dxMap('instance');
    });
    QUnit.test('disabled option is applied on initialization', function(assert) {
        const done = assert.async();
        onInteractionStates([false, false], () => {
            assert.strictEqual(openLayersMock.addedControls.length, 1, 'zoom control is present');
            assert.deepEqual(openLayersMock.interactions.map(interaction => interaction.getActive()), [false, false], 'all interactions are disabled');
            assert.ok(getOpenLayersMapTarget().hasAttribute('inert'), 'map target and controls are removed from keyboard navigation');
            assert.strictEqual(getOpenLayersKeyboardTarget().getAttribute('tabindex'), null, 'owned keyboard target tabindex is removed');
            map.option('onUpdated', done);
            map.option('disabled', false);
        });
        const map = $('#map').dxMap({
            provider: 'osm',
            controls: true,
            disabled: true,
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            }
        }).dxMap('instance');
    });
    QUnit.test('disabled state removes clickable markers from keyboard navigation', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const engineMap = engine.createMap(document.createElement('div'));
        engineMap.addMarker({
            location: {
                lat: 40.74,
                lng: -73.98
            },
            onClick: () => {}
        });
        const markerElement = openLayersMock.addedOverlays[0].options.element;

        assert.strictEqual(markerElement.getAttribute('tabindex'), '0', 'clickable marker starts in the tab order');
        engineMap.setDisabled(true);
        assert.strictEqual(markerElement.getAttribute('tabindex'), '-1', 'disabled marker leaves the tab order');
        engineMap.setDisabled(false);
        assert.strictEqual(markerElement.getAttribute('tabindex'), '0', 'marker returns to the tab order');

        engineMap.dispose();
    });
    QUnit.test('bounds option fits the OpenLayers view on initialization and at runtime', function(assert) {
        const done = assert.async();
        const map = $('#map').dxMap({
            provider: 'osm',
            bounds: {
                northEast: {
                    lat: 40.8,
                    lng: -73.9
                },
                southWest: {
                    lat: 40.7,
                    lng: -74
                }
            },
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => {
                assert.deepEqual(openLayersMock.fittedExtent, [-74000, 40700, -73900, 40800], 'initial bounds are fitted');
                assert.strictEqual(openLayersMock.fitOptions, undefined, 'OpenLayers selects the viewport size');
                map.option('onUpdated', () => {
                    assert.deepEqual(openLayersMock.fittedExtent, [-74100, 40600, -73800, 40900], 'runtime bounds are fitted');
                    done();
                });
                map.option('bounds', {
                    northEast: [40.9, -73.8],
                    southWest: [40.6, -74.1]
                });
            }
        }).dxMap('instance');
    });
    QUnit.test('incomplete bounds do not change the OpenLayers view', function(assert) {
        const done = assert.async();
        const map = $('#map').dxMap({
            provider: 'osm',
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => {
                map.option('onUpdated', () => {
                    assert.strictEqual(openLayersMock.fittedExtent, null, 'view is not fitted without both bounds');
                    done();
                });
                map.option('bounds', {
                    northEast: {
                        lat: 40.8,
                        lng: -73.9
                    },
                    southWest: null
                });
            }
        }).dxMap('instance');
    });
    QUnit.test('RTL mode preserves viewport, overlay positioning, and keyboard behavior', function(assert) {
        const done = assert.async();
        $('#map').dxMap({
            provider: 'osm',
            center: {
                lat: 40.74,
                lng: -73.98
            },
            controls: true,
            markers: [{
                location: {
                    lat: 40.74,
                    lng: -73.98
                },
                html: '<span class="rtl-marker-text">Marker text</span>'
            }],
            rtlEnabled: true,
            providerConfig: {
                tileServer: {
                    url: 'https://tiles.example.com/{z}/{x}/{y}.png',
                    attribution: 'Example attribution'
                }
            },
            onReady: () => {
                assert.ok($('#map').hasClass('dx-rtl'), 'RTL mode is applied to the widget');
                assert.deepEqual(openLayersMock.viewCenter, [-73980, 40740], 'center coordinates are not mirrored');
                assert.strictEqual(openLayersMock.addedOverlays.length, 1, 'marker overlay remains available');
                const markerElement = openLayersMock.addedOverlays[0].options.element;
                assert.strictEqual(markerElement.getAttribute('dir'), 'rtl', 'HTML marker uses the widget text direction');
                assert.strictEqual(getComputedStyle(markerElement.querySelector('.rtl-marker-text')).direction, 'rtl', 'HTML marker text inherits RTL direction');
                assert.strictEqual(openLayersMock.overlayContainer.getAttribute('dir'), 'ltr', 'regular overlays use LTR coordinates');
                assert.strictEqual(openLayersMock.overlayContainerStopEvent.getAttribute('dir'), 'ltr', 'interactive overlays use LTR coordinates');
                assert.strictEqual(openLayersMock.addedControls.length, 1, 'zoom control remains available');
                assert.strictEqual(getOpenLayersKeyboardTarget().getAttribute('tabindex'), '0', 'map remains keyboard focusable');
                done();
            }
        });
    });
    QUnit.test('dispose detaches OpenLayers event handlers', function(assert) {
        const engine = createOpenLayersEngine(openLayersMock);
        const engineMap = engine.createMap(document.createElement('div'));
        const click = sinon.spy();
        const viewChange = sinon.spy();
        engineMap.attachHandlers({
            click,
            viewChange
        });
        engineMap.dispose();
        openLayersMock.mapInstance.trigger('click', {
            coordinate: [-73980, 40740]
        });
        openLayersMock.mapInstance.trigger('moveend');
        assert.ok(click.notCalled, 'click handler is detached');
        assert.ok(viewChange.notCalled, 'view change handler is detached');
    });
});
