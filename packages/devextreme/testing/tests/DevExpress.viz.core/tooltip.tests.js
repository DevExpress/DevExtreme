/* global currentTest */

import $ from 'jquery';
import {
    Renderer,
} from '../../helpers/vizMocks.js';
import tooltipModule from 'viz/core/tooltip';
import vizUtils from 'viz/core/utils_default';
import rendererModule from 'viz/core/renderers/renderer_default';
import domAdapter from '__internal/core/dom_adapter';
import eventsEngine from 'common/core/events/core/events_engine';
import { implementationsMap } from 'core/utils/size';
import { value as viewPort, originalViewPort } from 'core/utils/view_port';
import { initializeSizeMocks, destroySizeMocks } from '../../helpers/sizeMocks.js';

const Tooltip = tooltipModule.Tooltip;

QUnit.testStart(function() {
    $('<div>')
        .attr('class', 'some-correct-class-name')
        .appendTo($('#qunit-fixture'));
});

const CANVAS = { left: 0, top: 0, width: 800, height: 600, bottom: 0, right: 0 };

function assertViewPortIsBody(assert) {
    assert.strictEqual(viewPort().get(0), $('body').get(0), 'the page has no .dx-viewport, so the view port a tooltip falls back to is body');
}

function getInitialOptions() {
    return {
        enabled: true,
        shared: false,
        location: 'center',
        color: '#ffffff',
        border: {
            width: 1,
            color: '#252525',
            dashStyle: 'solid',
            opacity: 0.9,
            visible: true
        },
        opacity: 0.8,
        customizeTooltip: function() { return 1; },
        font: {
            size: 14,
            family: '-apple-system, BlinkMacSystemFont, \'avenir next\', avenir, \'segoe ui\', \'helvetica neue\', \'adwaita sans\', cantarell, ubuntu, roboto, noto, helvetica, arial, sans-serif',
            weight: 400,
            color: '#939393',
            opacity: 0.7
        },
        arrowLength: 10,
        paddingLeftRight: 18,
        paddingTopBottom: 15,
        shadow: {
            opacity: 0.6,
            color: '#000000',
            offsetX: 5,
            offsetY: 6,
            blur: 7
        }
    };
}

rendererModule.DEBUG_set_Renderer(function(parameters) {
    const renderer = new Renderer(parameters);
    currentTest().renderer = renderer;
    return renderer;
});

QUnit.module('Main functionality', {
    beforeEach: function() {
        this.options = getInitialOptions();

        this._oldPatchFontOptions = vizUtils.patchFontOptions;
        this.patchFontOptions = sinon.spy(function() { return this._oldPatchFontOptions.apply(null, arguments); }.bind(this));
        vizUtils.DEBUG_set_patchFontOptions(this.patchFontOptions);
    },
    afterEach: function() {
        vizUtils.DEBUG_set_patchFontOptions(this._oldPatchFontOptions);
    }
});

QUnit.test('Create tooltip', function(assert) {
    const et = { event: 'trigger' };
    let div;

    const tooltip = new Tooltip({ eventTrigger: et, cssClass: 'tooltip-class', pathModified: 'pathModified-option' });

    assert.equal(tooltip._eventTrigger, et, 'eventTrigger');
    assert.deepEqual(tooltip._renderer.ctorArgs, [{ pathModified: 'pathModified-option', container: tooltip._wrapper[0] }], 'renderer with rendererOptions');

    assert.ok(tooltip._wrapper, 'wrapper');
    const wrapper = tooltip._wrapper.get(0);
    assert.equal(wrapper.nodeName, 'DIV');
    assert.equal(wrapper.className, 'tooltip-class');
    assert.equal(wrapper.style.position, 'absolute');
    assert.equal(wrapper.style.overflow, 'hidden');

    assert.equal(tooltip._renderer.root.attr.callCount, 1, 'renderer root attr');
    assert.deepEqual(tooltip._renderer.root.attr.firstCall.args, [{ 'pointer-events': 'none' }]);

    // for svg text ↓
    assert.equal(tooltip._renderer.text.callCount, 1, 'text element created');
    assert.deepEqual(tooltip._renderer.text.firstCall.args, [undefined, 0, 0]);
    assert.equal(tooltip._text, tooltip._renderer.text.firstCall.returnValue);

    // for html text ↓
    assert.ok(tooltip._textGroupHtml, 'textGroupHtml');
    div = tooltip._textGroupHtml.get(0);
    assert.equal(div.nodeName, 'DIV');
    assert.equal(div.parentNode, tooltip._wrapper.get(0));
    assert.equal(div.style.position, 'absolute');
    assert.equal(div.style.width, '');
    assert.equal(div.style.padding, '0px');
    assert.equal(div.style.margin, '0px');
    assert.equal(div.style['border-width'], '0px');
    assert.equal(div.style['border-style'], 'solid');
    assert.equal(div.style['border-color'], 'transparent');

    assert.ok(tooltip._textHtml, 'textHtml');
    div = tooltip._textHtml.get(0);
    assert.equal(div.nodeName, 'DIV');
    assert.equal(div.parentNode, tooltip._textGroupHtml.get(0));
    assert.equal(div.style.position, 'relative');
    assert.equal(div.style.display, 'inline-block');
    assert.equal(div.style.padding, '0px');
    assert.equal(div.style.margin, '0px');
    assert.equal(div.style['border-width'], '0px');
    assert.equal(div.style['border-style'], 'solid');
    assert.equal(div.style['border-color'], 'transparent');
    // for html text ↑
});

QUnit.test('Set options. All options', function(assert) {
    const et = { event: 'trigger' };
    const tooltip = new Tooltip({ eventTrigger: et });

    const result = tooltip.setOptions(this.options);

    assert.equal(tooltip, result);
    assert.deepEqual(tooltip._options, this.options, 'whole options');

    assert.equal(this.patchFontOptions.callCount, 1, 'font');
    assert.deepEqual(this.patchFontOptions.firstCall.args, [this.options.font]);
    assert.equal(tooltip._textFontStyles, this.patchFontOptions.firstCall.returnValue); // reference
    assert.notEqual(tooltip._textFontStyles.color, this.options.font.color); // additional value
    assert.equal(tooltip._textFontStyles.color, tooltip._textFontStyles.fill); // T879069
    assert.notOk(tooltip._textFontStyles.color.opacity); // T879069

    assert.equal(tooltip._customizeTooltip, this.options.customizeTooltip, 'customizeTooltip');
});

QUnit.test('Set options. Cloud border options', function(assert) {
    const et = { event: 'trigger' };
    const tooltip = new Tooltip({ eventTrigger: et });
    this.options.border.visible = false;

    const result = tooltip.setOptions(this.options);

    assert.equal(tooltip, result);
    assert.deepEqual(tooltip._options, this.options, 'whole options');
});

QUnit.test('Set options. ZIndex', function(assert) {
    const et = { event: 'trigger' };
    const tooltip = new Tooltip({ eventTrigger: et });
    this.options.zIndex = 1000;

    sinon.spy(tooltip._wrapper, 'css');
    const result = tooltip.setOptions(this.options);

    assert.equal(tooltip, result);
    assert.deepEqual(tooltip._options, this.options, 'whole options');
    assert.deepEqual(tooltip._wrapper.css.lastCall.args[0], { 'zIndex': 1000 }, 'zIndex');
});

QUnit.test('Set options. Container is incorrect', function(assert) {
    const et = { event: 'trigger' };
    const tooltip = new Tooltip({ eventTrigger: et });
    this.options.container = '.some-wrong-class-name';

    const result = tooltip.setOptions(this.options);

    assert.equal(tooltip, result);
    assertViewPortIsBody(assert);
    assert.equal(tooltip._getContainer(), $('body').get(0));
});

QUnit.skipInShadowDomMode('Set options. Container is correct', function(assert) {
    const et = { event: 'trigger' };
    const tooltip = new Tooltip({ eventTrigger: et });
    this.options.container = '.some-correct-class-name';

    const result = tooltip.setOptions(this.options);

    assert.equal(tooltip, result);
    assert.equal(tooltip._getContainer(), $('.some-correct-class-name').get(0));
});

QUnit.skipInShadowDomMode('Append tooltip to container on shown', function(assert) {
    $('#qunit-fixture')
        .append('<div class=\'tooltip-container\'></div>')
        .append('<div class=\'tooltip-container\'></div>');

    const et = { eventTrigger: function() {}, cssClass: 'test-tooltip' };
    const tooltip = new Tooltip(et);

    this.options.container = '.tooltip-container';
    tooltip.setOptions(this.options);

    tooltip.show({ valueText: 'text' }, {});

    $('.tooltip-container').eq(0).remove();
    tooltip.show({ valueText: 'text' }, {});

    assert.strictEqual($('.test-tooltip').parent().get(0), $('.tooltip-container').get(0));
});

QUnit.skipInShadowDomMode('Tooltip should be appended in the closest element to root', function(assert) {
    $('#qunit-fixture')
        .append('<div class=\'tooltip-container far\'></div>')
        .append('<div class=\'tooltip-container\'><div id=\'root\'></div></div>');

    const et = { eventTrigger: function() { }, cssClass: 'test-tooltip', widgetRoot: $('#root').get(0) };
    const tooltip = new Tooltip(et);

    this.options.container = '.tooltip-container';

    tooltip.setOptions(this.options);

    tooltip.show({ valueText: 'text' }, {});

    const $tooltipContainer = $('.test-tooltip').parent().eq(0);
    assert.ok($tooltipContainer.hasClass('tooltip-container'));
    assert.ok(!$tooltipContainer.hasClass('far'));
});

// T803622
QUnit.skipInShadowDomMode('Container has offset', function(assert) {
    const $container = $('<div class="tooltipContainer"></div>');

    $container.css({
        position: 'absolute',
        left: '20px',
        top: '20px',
        width: '500px',
        height: '100%'
    });

    $('#qunit-fixture').append($container);

    const tooltip = new Tooltip({ eventTrigger: function() {} });

    this.options.container = '.tooltipContainer';
    tooltip.update(this.options);

    tooltip.show({ description: 'some-text' }, { x: 100, y: 200 });

    assert.equal(tooltip._wrapper.get(0).style.left, '10042px', 'wrapper is moved to invisible area');
    assert.equal(tooltip._wrapper.get(0).style.top, '10121px', 'wrapper is moved to invisible area');
});

QUnit.test('Body has vertical scroll', function(assert) {
    const container = $('<div>')
        .css('height', '4000px')
        .appendTo(domAdapter.getDocument().body);

    try {
        const tooltip = new Tooltip({ eventTrigger: function() { } });
        tooltip.update(this.options);

        tooltip.show({ description: 'some-text' }, { x: 100, y: 2000 });

        assert.equal(tooltip._wrapper.get(0).style.left, '62px', 'wrapper is moved to invisible area');
        assert.equal(tooltip._wrapper.get(0).style.top, '1941px', 'wrapper is moved to invisible area');
    } finally {
        container.remove();
    }
});

QUnit.test('Body has horizontal scroll', function(assert) {
    const container = $('<div>')
        .css({
            width: '4000px',
            height: '600px'
        })
        .appendTo(domAdapter.getDocument().body);

    const documentElement = domAdapter.getDocument().documentElement;
    const body = $('body').get(0);
    const bodyScrollLeft = body.scrollLeft;
    const documentScrollLeft = documentElement.scrollLeft;
    body.scrollLeft = documentElement.scrollLeft = 3000;

    try {
        const tooltip = new Tooltip({ eventTrigger: function() { } });
        tooltip.update(this.options);

        tooltip.show({ description: 'some-text' }, { x: 3100, y: 100 });

        assert.equal(tooltip._wrapper.get(0).style.left, '3062px');
        assert.equal(tooltip._wrapper.get(0).style.top, '41px');
    } finally {
        body.scrollLeft = bodyScrollLeft;
        documentElement.scrollLeft = documentScrollLeft;
        container.remove();
    }
});

QUnit.test('document.documentElement has width less than body (T960374)', function(assert) {
    Object.defineProperty(document.documentElement, 'clientWidth', {
        get: () => 500,
        configurable: true
    });
    const body = $('body').get(0);
    Object.defineProperty(body, 'clientWidth', {
        get: () => 1800,
        configurable: true
    });

    const tooltip = new Tooltip({ eventTrigger: function() { } });
    tooltip.update(this.options);

    tooltip.show({ description: 'some-text' }, { x: 1000, y: 100 });

    assert.equal(tooltip._wrapper.get(0).style.left, '962px');
    assert.equal(tooltip._wrapper.get(0).style.top, '41px');

    delete document.documentElement.clientWidth;
    delete body.clientWidth;
});

QUnit.test('Set options. customizeTooltip', function(assert) {
    const et = { event: 'trigger' };
    const tooltip = new Tooltip({ eventTrigger: et });
    this.options.customizeTooltip = {};

    const result = tooltip.setOptions(this.options);

    assert.equal(tooltip, result);
    assert.deepEqual(tooltip._options, this.options, 'whole options');
});

QUnit.test('Set options. Two times', function(assert) {
    const et = { event: 'trigger' };
    const options2 = {
        enabled: false,
        shared: true,
        location: 'left',
        border: {
            width: 2,
            color: 'color1',
            dashStyle: 'dashStyle',
            opacity: 0.9,
            visible: true
        },
        color: 'color2',
        opacity: 0.8,
        customizeTooltip: {},
        format: 'format10',
        argumentFormat: 'format20',
        precision: 10,
        argumentPrecision: 20,
        percentPrecision: 30,
        font: {
            size: 120,
            family: 'Some font',
            weight: 40,
            color: 'color3',
            opacity: 0.7
        },
        arrowLength: 100,
        paddingLeftRight: 180,
        paddingTopBottom: 150,
        shadow: {
            opacity: 0.6,
            color: 'color4',
            offsetX: 13,
            offsetY: 40,
            blur: 20
        }
    };
    const tooltip = new Tooltip({ eventTrigger: et });

    tooltip.setOptions(this.options);

    const result = tooltip.setOptions(options2);

    assert.equal(tooltip, result);
    assert.deepEqual(tooltip._options, options2, 'whole options');

    assert.equal(this.patchFontOptions.callCount, 2, 'font');
    assert.deepEqual(this.patchFontOptions.lastCall.args, [options2.font]);
    assert.deepEqual(tooltip._textFontStyles, this.patchFontOptions.lastCall.returnValue);
});

QUnit.test('Set renderer options', function(assert) {
    const options = { tag: 'options' };
    const tooltip = new Tooltip({});

    tooltip.setRendererOptions(options);

    assert.deepEqual(this.renderer.setOptions.lastCall.args, [options], 'renderer options');
    assert.strictEqual(tooltip._wrapper.children().first().css('direction'), 'ltr', 'direction');
});

QUnit.test('Set renderer options / rtl enabled', function(assert) {
    const options = { tag: 'options', rtl: 1 };
    const tooltip = new Tooltip({});

    tooltip.setRendererOptions(options);

    assert.deepEqual(this.renderer.setOptions.lastCall.args, [options], 'renderer options');
    assert.strictEqual(tooltip._wrapper.children().first().css('direction'), 'rtl', 'direction');
});

QUnit.test('Update', function(assert) {
    const et = { event: 'trigger' };
    const tooltip = new Tooltip({ eventTrigger: et });

    tooltip._wrapper.appendTo = sinon.spy();
    tooltip._wrapper.detach = sinon.spy();
    tooltip._textGroupHtml.css = sinon.spy();

    const result = tooltip.update(this.options);

    assert.equal(tooltip, result);

    assert.equal(tooltip._wrapper.appendTo.callCount, 0, 'wrapper is not added to dom');
    assert.equal(tooltip._wrapper.get(0).style.left, '-9999px', 'wrapper is moved to invisible area');
    assert.equal(tooltip._wrapper.detach.callCount, 1, 'wrapper detached');

    // for svg text ↓
    assert.equal(tooltip._text.css.callCount, 1, 'text styles');
    assert.deepEqual(tooltip._text.css.firstCall.args[0], tooltip._textFontStyles);
    // for svg text ↑

    // for html text ↓
    assert.equal(tooltip._textGroupHtml.css.callCount, 1, 'textGroupHtml styles');
    assert.deepEqual(tooltip._textGroupHtml.css.firstCall.args[0], {
        color: 'rgba(147,147,147,0.7)',
        fill: 'rgba(147,147,147,0.7)',
        fontFamily: '-apple-system, BlinkMacSystemFont, \'avenir next\', avenir, \'segoe ui\', \'helvetica neue\', \'adwaita sans\', cantarell, ubuntu, roboto, noto, helvetica, arial, sans-serif',
        fontSize: '14px',
        fontWeight: 400
    });
    // for html text ↑
});

QUnit.test('Update. The font opacity is carried by the text colour, not by the html text group', function(assert) {
    const tooltip = new Tooltip({ eventTrigger: { event: 'trigger' } });

    tooltip.update(this.options);

    const textGroup = tooltip._textGroupHtml.get(0);

    assert.strictEqual(textGroup.style.opacity, '', 'the html content of the tooltip is not made translucent');
    assert.strictEqual(textGroup.style.color, 'rgba(147, 147, 147, 0.7)', 'only the colour of its text is');
    assert.strictEqual(tooltip._textFontStyles['fill-opacity'], undefined, 'the svg text takes the opacity from the colour as well');
});

QUnit.test('Update. A published name carries the font opacity in a mix of its own', function(assert) {
    const tooltip = new Tooltip({ eventTrigger: { event: 'trigger' } });
    const mixed = 'color-mix(in srgb, var(--dx-viz-tooltip-content, #ffffff) 70%, transparent)';

    this.options.font.color = 'var(--dx-viz-tooltip-content, #ffffff)';
    tooltip._textGroupHtml.css = sinon.spy();
    tooltip.update(this.options);

    const htmlStyles = tooltip._textGroupHtml.css.firstCall.args[0];

    assert.strictEqual(tooltip._textFontStyles.fill, mixed, 'the svg text is filled with the name mixed toward transparent');
    assert.strictEqual(htmlStyles.color, mixed, 'the html text is coloured the same way');
    assert.notOk('opacity' in htmlStyles, 'and the html text group keeps no opacity of its own');
});

QUnit.test('Update. A font opacity without a colour stays on the svg text only', function(assert) {
    const tooltip = new Tooltip({ eventTrigger: { event: 'trigger' } });

    this.options.font = { opacity: 0.5 };
    tooltip.update(this.options);

    assert.strictEqual(tooltip._textFontStyles['fill-opacity'], 0.5, 'the svg text keeps the opacity');
    assert.strictEqual(tooltip._textGroupHtml.get(0).style.opacity, '', 'the html content of the tooltip is not made translucent');
});

QUnit.test('Disposing', function(assert) {
    const et = { event: 'trigger' };
    const tooltip = new Tooltip({ eventTrigger: et, widgetRoot: $('#qunit-fixture') });
    tooltip._wrapper.remove && (tooltip._wrapper.remove = sinon.spy());

    tooltip.dispose();

    assert.equal(tooltip._renderer.dispose.callCount, 1);
    assert.equal(tooltip._wrapper.remove.callCount, 1);
    assert.equal(tooltip._options, null);
    assert.equal(tooltip._widgetRoot, null);
});

QUnit.test('formatValue. Default format', function(assert) {
    const tooltip = new Tooltip({ eventTrigger: {} });
    tooltip.setOptions($.extend(this.options,
        { format: '' }));

    assert.equal(tooltip.formatValue('test'), 'test');
});

QUnit.test('formatValue. Custom format', function(assert) {
    const tooltip = new Tooltip({ eventTrigger: {} });
    tooltip.setOptions($.extend(this.options,
        { format: { type: 'currency', precision: 3, percentPrecision: 4 }, argumentFormat: { type: 'percent', precision: 1 } }));

    assert.equal(tooltip.formatValue(30), '$30.000');
    assert.equal(tooltip.formatValue(0.1, 'argument'), '10.0%');
    assert.equal(tooltip.formatValue(0.4, 'percent'), '40.0000%');
});

QUnit.test('formatValue. Custom format without precision', function(assert) {
    const tooltip = new Tooltip({ eventTrigger: {} });
    tooltip.setOptions($.extend(this.options,
        { format: 'currency', argumentFormat: '' }));

    assert.equal(tooltip.formatValue(30), '$30');
    assert.equal(tooltip.formatValue(0.1, 'argument'), 0.1);
    assert.equal(tooltip.formatValue(0.4, 'percent'), '40%');
});

QUnit.test('formatValue. Null argumentFormat', function(assert) {
    const tooltip = new Tooltip({ eventTrigger: {} });
    tooltip.setOptions($.extend(this.options,
        { argumentFormat: null }));

    assert.equal(tooltip.formatValue(12, 'argument'), 12);
});

QUnit.test('formatValue. Null valueFormat', function(assert) {
    const tooltip = new Tooltip({ eventTrigger: {} });
    tooltip.setOptions($.extend(this.options,
        { format: null }));

    assert.equal(tooltip.formatValue(12, 'value'), 12);
});

QUnit.test('getLocation', function(assert) {
    this.testCase = function(option, expected) {
        const tooltip = new Tooltip({ eventTrigger: {} });
        tooltip.setOptions($.extend(this.options, { location: option }));

        assert.equal(tooltip.getLocation(), expected);
    };

    this.testCase('edge', 'edge');
    this.testCase('CenTer', 'center');
    this.testCase(null, 'null');
    this.testCase(5, '5');
});

QUnit.test('isEnabled', function(assert) {
    this.testCase = function(option, expected) {
        const tooltip = new Tooltip({ eventTrigger: {} });
        tooltip.setOptions($.extend(this.options, { enabled: option }));

        assert.equal(tooltip.isEnabled(), expected);
    };

    this.testCase(true, true);
    this.testCase(false, false);
    this.testCase(null, false);
    this.testCase(5, true);
});

QUnit.test('isShared', function(assert) {
    this.testCase = function(option, expected) {
        const tooltip = new Tooltip({ eventTrigger: {} });
        tooltip.setOptions($.extend(this.options, { shared: option }));

        assert.equal(tooltip.isShared(), expected);
    };

    this.testCase(true, true);
    this.testCase(false, false);
    this.testCase(null, false);
    this.testCase(5, true);
});

QUnit.test('getOptions', function(assert) {
    const tooltip = new Tooltip({ eventTrigger: {} });
    tooltip.setOptions(this.options);

    assert.strictEqual(tooltip.getOptions(), this.options);
});

function themeModeScope(mode) {
    const $scope = $('<div>').addClass(`dx-theme-mode-${mode}`);

    $scope.get(0).style.setProperty('--dx-theme-mode', mode);

    return $scope;
}

QUnit.module('Container and canvas', {
    beforeEach: function() {
        this.options = getInitialOptions();
        this.initialViewPort = originalViewPort();

        this.createTooltip = (widgetRoot) => {
            this.tooltip = new Tooltip({ eventTrigger: sinon.spy(), widgetRoot });
            this.tooltip.update(this.options);

            return this.tooltip;
        };

        this.pageCanvas = () => {
            const tooltip = new Tooltip({ eventTrigger: sinon.spy() });

            tooltip.update($.extend({}, this.options, { container: 'body' }));

            const canvas = tooltip._getCanvas();

            tooltip.dispose();

            return canvas;
        };
    },
    afterEach: function() {
        this.tooltip && this.tooltip.dispose();
        viewPort(this.initialViewPort);
    }
});

QUnit.test('Without a .dx-viewport, a widget in no scope of its own attaches the tooltip to body', function(assert) {
    const tooltip = this.createTooltip($('<div>').appendTo('#qunit-fixture').get(0));

    tooltip.show({ valueText: 'text' }, {});

    assertViewPortIsBody(assert);
    assert.strictEqual(tooltip._getContainer(), $('body').get(0), 'the tooltip falls back to body');
    assert.strictEqual(tooltip._wrapper.parent().get(0), $('body').get(0), 'and its wrapper is appended there');
});

QUnit.test('With a .dx-viewport, a widget in no scope of its own attaches the tooltip to the view port', function(assert) {
    const $viewPort = $('<div>').addClass('dx-viewport').appendTo('#qunit-fixture');

    viewPort($viewPort);

    const tooltip = this.createTooltip($('<div>').appendTo($viewPort).get(0));

    tooltip.show({ valueText: 'text' }, {});

    assert.strictEqual(tooltip._getContainer(), $viewPort.get(0), 'the tooltip falls back to the view port, not to body');
    assert.strictEqual(tooltip._wrapper.parent().get(0), $viewPort.get(0), 'and its wrapper is appended there');
});

QUnit.test('With a .dx-viewport, a widget in a theme mode scope attaches the tooltip to that scope', function(assert) {
    const $viewPort = $('<div>').addClass('dx-viewport').appendTo('#qunit-fixture');
    const $scope = themeModeScope('dark').appendTo($viewPort);

    viewPort($viewPort);

    const tooltip = this.createTooltip($('<div>').appendTo($scope).get(0));

    tooltip.show({ valueText: 'text' }, {});

    assert.strictEqual(tooltip._getContainer(), $scope.get(0), 'the scope is a child of the view port, so the tooltip goes into it');
    assert.strictEqual(tooltip._wrapper.parent().get(0), $scope.get(0), 'and its wrapper is appended there');
});

QUnit.test('With a .dx-viewport, a widget in a theme mode scope that clips attaches the tooltip to the view port\'s container for that mode', function(assert) {
    const $viewPort = $('<div>').addClass('dx-viewport').appendTo('#qunit-fixture');
    const $scope = themeModeScope('dark').css('overflow', 'hidden').appendTo($viewPort);

    viewPort($viewPort);

    const tooltip = this.createTooltip($('<div>').appendTo($scope).get(0));

    tooltip.show({ valueText: 'text' }, {});

    const container = tooltip._getContainer();

    assert.notStrictEqual(container, $scope.get(0), 'the scope would clip the tooltip, so it does not host it');
    assert.strictEqual(container.parentNode, $viewPort.get(0), 'the container is a child of the view port');
    assert.ok($(container).hasClass('dx-theme-mode-dark'), 'that carries the mode of the scope');
    assert.strictEqual(tooltip._wrapper.parent().get(0), container, 'and the wrapper is appended there');
});

QUnit.test('With a .dx-viewport, a widget deeper in a theme mode scope attaches the tooltip to the view port\'s container for that mode', function(assert) {
    const $viewPort = $('<div>').addClass('dx-viewport').appendTo('#qunit-fixture');
    const $scope = themeModeScope('dark').appendTo($('<div>').appendTo($viewPort));

    viewPort($viewPort);

    const tooltip = this.createTooltip($('<div>').appendTo($scope).get(0));

    tooltip.show({ valueText: 'text' }, {});

    const container = tooltip._getContainer();

    assert.strictEqual(container.parentNode, $viewPort.get(0), 'the container is a child of the view port');
    assert.ok($(container).hasClass('dx-theme-mode-dark'), 'that carries the mode of the scope');
    assert.strictEqual(tooltip._wrapper.parent().get(0), container, 'and the wrapper is appended there');
});

QUnit.test('The view port the tooltip falls back to does not clip the canvas', function(assert) {
    const $viewPort = $('<div>').addClass('dx-viewport').appendTo('#qunit-fixture');

    viewPort($viewPort);

    const tooltip = this.createTooltip($('<div>').appendTo($viewPort).get(0));

    assert.deepEqual(tooltip._getCanvas(), this.pageCanvas(), 'the canvas is the page, as it is for a tooltip in body');
    assert.strictEqual(tooltip.show({ valueText: 'text' }, { x: 100, y: 200, offset: 0 }), true, 'so a point outside the view port box still gets its tooltip');
});

QUnit.test('The container of a theme mode scope does not clip the canvas', function(assert) {
    const $viewPort = $('<div>').addClass('dx-viewport').appendTo('#qunit-fixture');
    const $scope = themeModeScope('dark').appendTo($('<div>').appendTo($viewPort));

    viewPort($viewPort);

    const tooltip = this.createTooltip($('<div>').appendTo($scope).get(0));

    assert.deepEqual(tooltip._getCanvas(), this.pageCanvas(), 'the canvas is the page, not the empty container the view port keeps for the scope');
    assert.strictEqual(tooltip.show({ valueText: 'text' }, { x: 100, y: 200, offset: 0 }), true, 'so the tooltip is drawn');
});

QUnit.test('A container given in the options still clips the canvas', function(assert) {
    const $container = $('<div>').appendTo('#qunit-fixture');

    this.options.container = $container.get(0);

    const tooltip = this.createTooltip($('<div>').appendTo($container).get(0));

    assert.notDeepEqual(tooltip._getCanvas(), this.pageCanvas(), 'the canvas is cut to the container');
    assert.strictEqual(tooltip.show({ valueText: 'text' }, { x: 100, y: 200, offset: 0 }), false, 'so a point outside it gets no tooltip');
    assert.strictEqual(tooltip._wrapper.parent().get(0), $container.get(0), 'and the wrapper still goes to the container');
});

QUnit.module('Manipulation', {
    beforeEach: function() {
        let tooltip;
        const getComputedStyle = window.getComputedStyle;

        this.options = getInitialOptions();
        this.eventTrigger = sinon.spy();
        this.tooltip = tooltip = new Tooltip({
            eventTrigger: this.eventTrigger,
            widget: {
                _getTemplate(callback) {
                    return {
                        render(arg) {
                            callback(arg.model, arg.container, arg.onRendered);
                        }
                    };
                }
            }
        });
        tooltip.update(this.options);

        this.resetTooltipMocks = function() {
            tooltip._text.resetStub('css');
            tooltip._renderer.resetStub('resize');
        };

        if(tooltip._textGroup && tooltip._textGroup.stub('getBBox')) {
            tooltip._textGroup.getBBox = sinon.spy(function() { return { x: -10, y: -5, width: 20, height: 7 }; });
        }

        if(getComputedStyle) {
            this.getComputedStyle = sinon.stub(window, 'getComputedStyle').callsFake(function(elem) {
                if(elem === tooltip._textHtml.get(0)) {
                    return { width: '83.13px', height: '23.45px', getPropertyValue: () => {} };
                }
                return getComputedStyle.apply(window, arguments);
            });
        }
    },
    afterEach: function() {
        this.getComputedStyle && this.getComputedStyle.restore();
        this.tooltip.dispose();
    }
});

QUnit.test('Tug plaque content for shadow (T891490)', function(assert) {
    this.tooltip.update(this.options);

    this.tooltip.show({ valueText: 'some-text' }, { x: 100, y: 200, offset: 300 });

    assert.equal(this.tooltip.plaque._root.append.callCount, 2, 'Plaque tugged after render');
});

QUnit.test('Show preparations. W/o customize, empty text', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const result = this.tooltip.show({ valueText: '' }, {});

    assert.strictEqual(result, false);
    assert.equal(this.eventTrigger.callCount, 0, 'event is not triggered');

    assert.deepEqual(this.tooltip._state, {
        a: 'b'
    }, 'state');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 0, 'wrapper is not added to dom');
    assert.equal(this.tooltip.move.callCount, 0);
});

QUnit.test('Show preparations. W/o customize, w/ text', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const formatObject = { valueText: 'some-text' };
    const result = this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, 'eventData');

    assert.strictEqual(result, true);
    assert.deepEqual(this.eventTrigger.lastCall.args, ['tooltipShown', 'eventData'], 'event is triggered');

    assert.deepEqual(this.tooltip._state, {
        color: '#ffffff',
        borderColor: '#252525',
        textColor: 'rgba(147,147,147,0.7)',
        eventData: 'eventData',
        formatObject: formatObject,
        text: 'some-text',
        templateCallback: undefined
    }, 'state');

    const cloudSettings = this.renderer.path.lastCall.returnValue._stored_settings;
    delete cloudSettings.d;
    delete cloudSettings.points;

    assert.deepEqual(cloudSettings, {
        fill: '#ffffff',
        stroke: '#252525',
        'stroke-width': 1,
        'stroke-opacity': 0.9,
        dashStyle: 'solid',
        type: 'area',
        opacity: 0.8,
        'pointer-events': 'none'
    });

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 1, 'wrapper is added to dom');
    assertViewPortIsBody(assert);
    assert.deepEqual(this.tooltip._wrapper.appendTo.firstCall.args, [$('body').get(0)]);
});

QUnit.test('Tooltip with corener radius', function(assert) {
    this.options.customizeTooltip = null;
    this.options.cornerRadius = 10;
    this.tooltip.update(this.options);
    this.tooltip._state = { a: 'b' };

    this.tooltip.show({ valueText: 'some-text' }, { x: 100, y: 200, offset: 300 });
    const cloudSettings = this.renderer.path.lastCall.returnValue._stored_settings;

    assert.ok(cloudSettings.d.indexOf('a 10 10 0 0 1 10 -10') >= 0, 'Cloud is rendered with arcs');
});

QUnit.test('Show preparations. W/o customize, w/ text from \'description\' filed', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const formatObject = { description: 'some-text' };

    const result = this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, 'eventData');

    assert.strictEqual(result, true);
    assert.deepEqual(this.eventTrigger.lastCall.args, ['tooltipShown', 'eventData'], 'event is triggered');

    assert.deepEqual(this.tooltip._state, {
        color: '#ffffff',
        borderColor: '#252525',
        eventData: 'eventData',
        textColor: 'rgba(147,147,147,0.7)',
        text: 'some-text',
        formatObject: formatObject,
        templateCallback: undefined
    }, 'state');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 1, 'wrapper is added to dom');
    assertViewPortIsBody(assert);
    assert.deepEqual(this.tooltip._wrapper.appendTo.firstCall.args, [$('body').get(0)]);
});

QUnit.test('Show preparations. W/ customize empty text, empty text', function(assert) {
    this.options.customizeTooltip = sinon.spy(function() { return { text: '', color: 'cColor1', borderColor: 'cColor2', fontColor: 'cColor3', someAnotherProperty: 'some-value' }; });
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const formatObject = { valueText: '' };

    const result = this.tooltip.show(formatObject, {});

    assert.strictEqual(result, false);
    assert.equal(this.eventTrigger.callCount, 0, 'event is not triggered');

    assert.equal(this.options.customizeTooltip.callCount, 1);
    assert.equal(this.options.customizeTooltip.firstCall.thisValue, formatObject);
    assert.equal(this.options.customizeTooltip.firstCall.args[0], formatObject);
    assert.deepEqual(this.tooltip._state, {
        a: 'b'
    }, 'state');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 0, 'wrapper is not added to dom');
    assert.equal(this.tooltip.move.callCount, 0);
});

QUnit.test('Show preparations. W/ customize undefined text, empty text', function(assert) {
    this.options.customizeTooltip = sinon.spy(function() { return { text: undefined, color: 'cColor1', borderColor: 'cColor2', fontColor: 'cColor3', someAnotherProperty: 'some-value' }; });
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const formatObject = { valueText: '' };

    const result = this.tooltip.show(formatObject, {});

    assert.strictEqual(result, false);
    assert.equal(this.eventTrigger.callCount, 0, 'event is not triggered');

    assert.equal(this.options.customizeTooltip.callCount, 1);
    assert.equal(this.options.customizeTooltip.firstCall.thisValue, formatObject);
    assert.equal(this.options.customizeTooltip.firstCall.args[0], formatObject);
    assert.deepEqual(this.tooltip._state, {
        a: 'b'
    }, 'state');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 0, 'wrapper is not added to dom');
    assert.equal(this.tooltip.move.callCount, 0);
});

QUnit.test('Show preparations. W/ customize w/o text, empty text', function(assert) {
    this.options.customizeTooltip = sinon.spy(function() { return { color: 'cColor1', borderColor: 'cColor2', fontColor: 'cColor3', someAnotherProperty: 'some-value' }; });
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const formatObject = { valueText: '' };

    const result = this.tooltip.show(formatObject, {});

    assert.strictEqual(result, false);
    assert.equal(this.eventTrigger.callCount, 0, 'event is not triggered');

    assert.equal(this.options.customizeTooltip.callCount, 1);
    assert.equal(this.options.customizeTooltip.firstCall.thisValue, formatObject);
    assert.equal(this.options.customizeTooltip.firstCall.args[0], formatObject);
    assert.deepEqual(this.tooltip._state, {
        a: 'b'
    }, 'state');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 0, 'wrapper is not added to dom');
    assert.equal(this.tooltip.move.callCount, 0);
});

QUnit.test('Show preparations. W/ customize w/o text, w/ text', function(assert) {
    this.options.customizeTooltip = sinon.spy(function() { return { color: 'cColor1', borderColor: 'cColor2', fontColor: 'cColor3', someAnotherProperty: 'some-value' }; });
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const formatObject = { valueText: 'some-text' };

    const result = this.tooltip.show(formatObject, { x: 10, y: 20 }, 'eventData');

    assert.strictEqual(result, true);
    assert.deepEqual(this.eventTrigger.lastCall.args, ['tooltipShown', 'eventData'], 'event is triggered');

    assert.equal(this.options.customizeTooltip.callCount, 1);
    assert.equal(this.options.customizeTooltip.firstCall.thisValue, formatObject);
    assert.equal(this.options.customizeTooltip.firstCall.args[0], formatObject);
    assert.deepEqual(this.tooltip._state, {
        color: 'cColor1',
        borderColor: 'cColor2',
        textColor: 'cColor3',
        text: 'some-text',
        eventData: 'eventData',
        formatObject: formatObject,
        templateCallback: undefined
    }, 'state');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 1, 'wrapper is not added to dom');
});

QUnit.test('Show preparations. customizeTooltip is not function - use custom format', function(assert) {
    this.options.customizeTooltip = {};
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const formatObject = { valueText: 'some-text' };

    const result = this.tooltip.show(formatObject, { x: 10, y: 20 });

    assert.strictEqual(result, true);
    assert.deepEqual(this.tooltip._state.text, 'some-text');
});

QUnit.test('Show preparations. W/ customize w/ text, empty text', function(assert) {
    this.options.customizeTooltip = sinon.spy(function() { return { text: 'some-customized-text', color: 'cColor1', borderColor: 'cColor2', fontColor: 'cColor3', someAnotherProperty: 'some-value' }; });
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const formatObject = { valueText: '' };

    const result = this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, 'eventData');

    assert.strictEqual(result, true);
    assert.deepEqual(this.eventTrigger.lastCall.args, ['tooltipShown', 'eventData'], 'event is triggered');

    assert.equal(this.options.customizeTooltip.callCount, 1);
    assert.equal(this.options.customizeTooltip.firstCall.thisValue, formatObject);
    assert.equal(this.options.customizeTooltip.firstCall.args[0], formatObject);
    assert.deepEqual(this.tooltip._state, {
        color: 'cColor1',
        borderColor: 'cColor2',
        textColor: 'cColor3',
        eventData: 'eventData',
        text: 'some-customized-text',
        formatObject,
        templateCallback: undefined
    }, 'state');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 1, 'wrapper is added to dom');
    assertViewPortIsBody(assert);
    assert.deepEqual(this.tooltip._wrapper.appendTo.firstCall.args, [$('body').get(0)]);
});

QUnit.test('Show preparations. W/ customize w/ text, w/ text', function(assert) {
    this.options.customizeTooltip = sinon.spy(function() { return { text: 'some-customized-text', color: 'cColor1', borderColor: 'cColor2', fontColor: 'cColor3', someAnotherProperty: 'some-value' }; });
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const formatObject = { valueText: 'some-text' };

    const result = this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, 'eventData');

    assert.strictEqual(result, true);
    assert.deepEqual(this.eventTrigger.lastCall.args, ['tooltipShown', 'eventData'], 'event is triggered');

    assert.equal(this.options.customizeTooltip.callCount, 1);
    assert.equal(this.options.customizeTooltip.firstCall.thisValue, formatObject);
    assert.equal(this.options.customizeTooltip.firstCall.args[0], formatObject);
    assert.deepEqual(this.tooltip._state, {
        color: 'cColor1',
        borderColor: 'cColor2',
        textColor: 'cColor3',
        eventData: 'eventData',
        text: 'some-customized-text',
        formatObject,
        templateCallback: undefined
    }, 'state');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 1, 'wrapper is added to dom');
    assertViewPortIsBody(assert);
    assert.deepEqual(this.tooltip._wrapper.appendTo.firstCall.args, [$('body').get(0)]);
});

QUnit.test('Show preparations. W/ customize empty html', function(assert) {
    this.options.customizeTooltip = sinon.spy(function() { return { html: '', color: 'cColor1', borderColor: 'cColor2', fontColor: 'cColor3', someAnotherProperty: 'some-value' }; });
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const formatObject = { valueText: '' };

    const result = this.tooltip.show(formatObject, {});

    assert.strictEqual(result, false);
    assert.strictEqual(this.eventTrigger.callCount, 0, 'event is not triggered');

    assert.equal(this.options.customizeTooltip.callCount, 1);
    assert.equal(this.options.customizeTooltip.firstCall.thisValue, formatObject);
    assert.equal(this.options.customizeTooltip.firstCall.args[0], formatObject);
    assert.deepEqual(this.tooltip._state, {
        a: 'b'
    }, 'state');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 0, 'wrapper is not added to dom');
    assert.equal(this.tooltip.move.callCount, 0);
});

QUnit.test('Show preparations. W/ customize empty html, w/text', function(assert) {
    this.options.customizeTooltip = sinon.spy(function() { return { html: '', color: 'cColor1', borderColor: 'cColor2', fontColor: 'cColor3', someAnotherProperty: 'some-value' }; });
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const formatObject = { valueText: '10' };

    const result = this.tooltip.show(formatObject, {});

    assert.strictEqual(result, false);
    assert.strictEqual(this.eventTrigger.callCount, 0, 'event is not triggered');

    assert.equal(this.options.customizeTooltip.callCount, 1);
    assert.equal(this.options.customizeTooltip.firstCall.thisValue, formatObject);
    assert.equal(this.options.customizeTooltip.firstCall.args[0], formatObject);
    assert.deepEqual(this.tooltip._state, {
        a: 'b'
    }, 'state');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 0, 'wrapper is not added to dom');
    assert.equal(this.tooltip.move.callCount, 0);
});

QUnit.test('Show preparations. W/ customize undefined html', function(assert) {
    this.options.customizeTooltip = sinon.spy(function() { return { html: undefined, color: 'cColor1', borderColor: 'cColor2', fontColor: 'cColor3', someAnotherProperty: 'some-value' }; });
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const formatObject = { valueText: '' };

    const result = this.tooltip.show(formatObject, {});

    assert.strictEqual(result, false);
    assert.strictEqual(this.eventTrigger.callCount, 0, 'event is not triggered');

    assert.equal(this.options.customizeTooltip.callCount, 1);
    assert.equal(this.options.customizeTooltip.firstCall.thisValue, formatObject);
    assert.equal(this.options.customizeTooltip.firstCall.args[0], formatObject);
    assert.deepEqual(this.tooltip._state, {
        a: 'b'
    }, 'state');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 0, 'wrapper is not added to dom');
    assert.equal(this.tooltip.move.callCount, 0);
});

QUnit.test('Show preparations. W/ customize w/ html', function(assert) {
    this.options.customizeTooltip = sinon.spy(function() { return { html: 'some-customized-html', color: 'cColor1', borderColor: 'cColor2', fontColor: 'cColor3', someAnotherProperty: 'some-value' }; });
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const formatObject = { valueText: '' };

    const result = this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, 'eventData');

    assert.strictEqual(result, true);
    assert.deepEqual(this.eventTrigger.lastCall.args, ['tooltipShown', 'eventData'], 'event is triggered');

    assert.equal(this.options.customizeTooltip.callCount, 1);
    assert.equal(this.options.customizeTooltip.firstCall.thisValue, formatObject);
    assert.equal(this.options.customizeTooltip.firstCall.args[0], formatObject);
    assert.deepEqual(this.tooltip._state, {
        color: 'cColor1',
        borderColor: 'cColor2',
        textColor: 'cColor3',
        eventData: 'eventData',
        html: 'some-customized-html',
        formatObject,
        templateCallback: undefined
    }, 'state');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 1, 'wrapper is added to dom');
    assertViewPortIsBody(assert);
    assert.deepEqual(this.tooltip._wrapper.appendTo.firstCall.args, [$('body').get(0)]);
});

QUnit.test('Show preparations. W/ customize w/ html/text', function(assert) {
    this.options.customizeTooltip = sinon.spy(function() { return { text: 'some-customized-text', html: 'some-customized-html', color: 'cColor1', borderColor: 'cColor2', fontColor: 'cColor3', someAnotherProperty: 'some-value' }; });
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const formatObject = { valueText: '' };

    const result = this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, 'eventData');

    assert.strictEqual(result, true);
    assert.deepEqual(this.eventTrigger.lastCall.args, ['tooltipShown', 'eventData'], 'event is triggered');

    assert.equal(this.options.customizeTooltip.callCount, 1);
    assert.equal(this.options.customizeTooltip.firstCall.thisValue, formatObject);
    assert.equal(this.options.customizeTooltip.firstCall.args[0], formatObject);
    assert.deepEqual(this.tooltip._state, {
        color: 'cColor1',
        borderColor: 'cColor2',
        textColor: 'cColor3',
        text: 'some-customized-text',
        eventData: 'eventData',
        html: 'some-customized-html',
        formatObject,
        templateCallback: undefined
    }, 'state');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 1, 'wrapper is added to dom');
    assertViewPortIsBody(assert);
    assert.deepEqual(this.tooltip._wrapper.appendTo.firstCall.args, [$('body').get(0)]);
});

QUnit.skipInShadowDomMode('Show preparations. Certain container', function(assert) {
    this.options.customizeTooltip = null;
    this.options.container = '.some-correct-class-name';
    this.tooltip._getCanvas = function() { return CANVAS; };
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const formatObject = { valueText: 'some-text' };
    const result = this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, 'eventData');

    assert.strictEqual(result, true);
    assert.deepEqual(this.eventTrigger.lastCall.args, ['tooltipShown', 'eventData'], 'event is triggered');

    assert.deepEqual(this.tooltip._state, {
        color: '#ffffff',
        borderColor: '#252525',
        textColor: 'rgba(147,147,147,0.7)',
        text: 'some-text',
        eventData: 'eventData',
        formatObject,
        templateCallback: undefined
    }, 'state');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 1, 'wrapper is added to dom');
    assert.deepEqual(this.tooltip._wrapper.appendTo.firstCall.args, [$('.some-correct-class-name').get(0)]);
});

QUnit.skipInShadowDomMode('Show preparations. Certain container, tooltip out of canvas', function(assert) {
    this.options.customizeTooltip = null;
    this.options.container = '.some-correct-class-name';
    this.tooltip.update(this.options);

    const formatObject = { valueText: 'some-text' };
    const result = this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, 'eventData');

    assert.strictEqual(result, false, 'tooltip is not drawn');
    assert.ok(!this.eventTrigger.called, 'event is not triggered');
});

QUnit.test('Show. W/o params', function(assert) {
    this.options.customizeTooltip = null;
    this.options.cssClass = 'tooltip_class';
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    initializeSizeMocks();

    try {
        this.tooltip.move = sinon.spy(function() { return this; });
        this.tooltip._wrapper.appendTo = sinon.spy();
        this.tooltip._textGroupHtml.css = sinon.spy();
        implementationsMap.for(this.tooltip._textGroupHtml).getWidth = sinon.spy(function() { return 85; });
        implementationsMap.for(this.tooltip._textGroupHtml).getHeight = sinon.spy(function() { return 43; });
        this.tooltip._textHtml.empty = sinon.spy();
        const eventData = { tag: 'event-data' };

        const formatObject = { valueText: 'some-text' };

        const result = this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, eventData);

        assert.strictEqual(result, true);
        assert.deepEqual(this.eventTrigger.lastCall.args, ['tooltipShown', eventData], 'event is triggered');

        assert.deepEqual(this.tooltip._state, {
            color: '#ffffff',
            borderColor: '#252525',
            textColor: 'rgba(147,147,147,0.7)',
            text: 'some-text',
            eventData,
            formatObject,
            templateCallback: undefined
        }, 'state');

        const cloud = this.renderer.path.lastCall.returnValue;
        assert.equal(cloud._stored_settings.fill, '#ffffff');
        assert.equal(cloud._stored_settings.stroke, '#252525');

        assert.equal(this.tooltip._text.css.callCount, 1, 'text styles');
        assert.deepEqual(this.tooltip._text.css.firstCall.args, [{ fill: 'rgba(147,147,147,0.7)' }]);

        assert.equal(this.tooltip._text.attr.callCount, 1, 'text attrs');
        assert.deepEqual(this.tooltip._text.attr.firstCall.args, [{ text: 'some-text', 'class': 'tooltip_class', 'pointer-events': 'none' }]);

        assert.equal(this.tooltip._textGroupHtml.css.callCount, 0, 'textGroupHtml styles');
        assert.equal(implementationsMap.for(this.tooltip._textGroupHtml).getWidth.callCount, 0, 'textGroupHtml width');

        assert.equal(this.tooltip._textHtml.empty.callCount, 1, 'textHtml empty');
    } finally {
        destroySizeMocks();
    }
});

QUnit.test('Show. W/o params. Html', function(assert) {
    const eventData = { tag: 'event-data' };
    this.tooltip._getCanvas = function() { return CANVAS; };
    this.options.customizeTooltip = function() { return { html: 'some-html' }; };
    this.tooltip.update(this.options);

    this.resetTooltipMocks();
    initializeSizeMocks();

    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._textGroupHtml.css = sinon.spy();
    this.tooltip._textHtml.html = sinon.spy();
    this.tooltip._textHtml.empty = sinon.spy();

    const textHtmlElement = this.tooltip._textHtml.get(0);

    const formatObject = { valueText: 'some-text' };

    const result = this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, eventData);

    assert.strictEqual(result, true);
    assert.deepEqual(this.eventTrigger.lastCall.args, ['tooltipShown', eventData], 'event is triggered');

    assert.deepEqual(this.tooltip._state, {
        color: '#ffffff',
        borderColor: '#252525',
        textColor: 'rgba(147,147,147,0.7)',
        eventData,
        html: 'some-html',
        formatObject,
        templateCallback: undefined
    }, 'state');

    const cloud = this.renderer.path.lastCall.returnValue;
    assert.equal(cloud._stored_settings.fill, '#ffffff');
    assert.equal(cloud._stored_settings.stroke, '#252525');

    assert.equal(this.tooltip._textGroupHtml.css.callCount, 3, 'textGroupHtml styles');
    assert.deepEqual(this.tooltip._textGroupHtml.css.firstCall.args, [{ color: 'rgba(147,147,147,0.7)', width: 3000, 'pointerEvents': 'none', }]);

    assert.ok(this.tooltip._textHtml.html.calledOnce, 'textHtml html');
    assert.deepEqual(this.tooltip._textHtml.html.firstCall.args, ['some-html'], 'textHtml html');

    assert.ok(this.tooltip._textHtml.empty.calledOnce, 'textHtml empty');

    assert.equal(this.tooltip._text.css.callCount, 0, 'text styles');
    assert.equal(this.tooltip._text.attr.callCount, 1, 'text attrs');
    assert.deepEqual(this.tooltip._text.attr.firstCall.args, [{ text: '' }]);

    assert.ok(this.tooltip._wrapper.appendTo.lastCall.calledBefore(this.getComputedStyle.withArgs(textHtmlElement).lastCall));
});

QUnit.test('Show. W/o params. Template', function(assert) {
    const eventData = { tag: 'event-data' };
    this.tooltip._getCanvas = function() { return CANVAS; };

    this.options.contentTemplate = sinon.spy(function(_, container, onRendered) {
        $(container).text('custom html');
        onRendered();
    });

    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._textGroupHtml.css = sinon.spy();
    sinon.spy(this.tooltip._textHtml, 'html');
    this.tooltip._textHtml.empty = sinon.spy();

    const formatObject = { valueText: 'some-text' };
    const callback = sinon.stub();

    const result = this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, eventData, undefined, callback);

    assert.strictEqual(result, true);
    assert.deepEqual(this.eventTrigger.lastCall.args, ['tooltipShown', eventData], 'event is triggered');

    assert.deepEqual(this.tooltip._state, {
        color: '#ffffff',
        borderColor: '#252525',
        textColor: 'rgba(147,147,147,0.7)',
        eventData,
        html: 'custom html',
        text: 'some-text',
        formatObject,
        templateCallback: callback
    }, 'state');

    const cloud = this.renderer.path.lastCall.returnValue;
    assert.equal(cloud._stored_settings.fill, '#ffffff');
    assert.equal(cloud._stored_settings.stroke, '#252525');
    assert.equal(cloud._stored_settings['pointer-events'], 'none');

    assert.equal(this.tooltip._textGroupHtml.css.callCount, 3, 'textGroupHtml styles');
    assert.deepEqual(this.tooltip._textGroupHtml.css.firstCall.args, [{ color: 'rgba(147,147,147,0.7)', width: 3000, 'pointerEvents': 'none', }]);

    assert.deepEqual(this.tooltip._textGroupHtml[0].children[0].innerHTML, 'custom html', 'textHtml html');

    assert.equal(this.tooltip._text.css.callCount, 0, 'text styles');
    assert.equal(this.tooltip._text.stub('attr').callCount, 0, 'text attrs');

    assert.equal(this.options.contentTemplate.callCount, 1);
    assert.equal(this.options.contentTemplate.lastCall.args[0], formatObject);
    assert.equal(callback.callCount, 1);
    assert.equal(callback.getCall(0).args[0], true);
});

QUnit.test('Do not show tooltip if html is not set in contentTemplate', function(assert) {
    const eventData = { tag: 'event-data' };
    this.tooltip._getCanvas = function() { return CANVAS; };

    this.options.contentTemplate = (_, container, onRendered) => { onRendered(); };

    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._textGroupHtml.css = sinon.spy();
    sinon.spy(this.tooltip._textHtml, 'html');

    this.getComputedStyle.restore();

    const formatObject = { valueText: 'some-text' };
    const callback = sinon.stub();

    this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, eventData, undefined, callback);

    assert.ok(this.renderer.g.getCall(0).returnValue.remove.called);
    assert.ok(!this.eventTrigger.called, 'event is not triggered');

    assert.equal(callback.callCount, 1);
    assert.equal(callback.getCall(0).args[0], false);
});

// T1015148
QUnit.test('Tooltip shown twice with template. Async template emulation', function(assert) {
    const eventData = { tag: 'event-data' };
    this.tooltip._getCanvas = function() { return CANVAS; };

    const renderTemplate = (container, onRendered, content) => {
        assert.ok(container[0].parentNode, 'container should be appended to the group');
        $(container).append($(`<span>${content}</span>`));
        onRendered();
    };

    this.options.contentTemplate = sinon.spy();

    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    const formatObject = { valueText: 'some text' };
    const callback = sinon.stub();

    this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, eventData, undefined, callback);
    this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, eventData, undefined, callback);

    this.options.contentTemplate.getCalls().forEach((c, index) => {
        renderTemplate(c.args[1], c.args[2], index);
    });

    assert.equal(this.options.contentTemplate.callCount, 2);
    assert.strictEqual(this.tooltip._textGroupHtml[0].children[0].innerHTML, '<span>1</span>');
});

QUnit.test('Do not show tooltip if html is set in contentTemplate as empty div', function(assert) {
    const eventData = { tag: 'event-data' };
    this.tooltip._getCanvas = function() { return CANVAS; };

    this.options.contentTemplate = (_, container, onRendered) => {
        $(container).html('<div></div>');
        onRendered();
    };

    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._textGroupHtml.css = sinon.spy();
    sinon.spy(this.tooltip._textHtml, 'html');

    this.getComputedStyle.restore();

    const formatObject = { valueText: 'some-text' };
    const callback = sinon.stub();

    this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, eventData, undefined, callback);

    assert.ok(this.renderer.g.getCall(0).returnValue.remove.called);
    assert.ok(!this.eventTrigger.called, 'event is not triggered');
    assert.equal(callback.callCount, 1);
    assert.equal(callback.getCall(0).args[0], false);
});

QUnit.test('Simple text, tooltip is interactive', function(assert) {
    this.options.interactive = true;
    this.tooltip.update(this.options);
    this.tooltip.show({ valueText: 'some-text' }, { x: 100, y: 200, offset: 300 });

    assert.equal(this.tooltip._text.attr.firstCall.args[0]['pointer-events'], 'auto', 'text is clickable');

    const cloudSettings = this.renderer.path.lastCall.returnValue._stored_settings;
    assert.equal(cloudSettings['pointer-events'], 'auto', 'cloud is clickable');

    assert.deepEqual(this.renderer.root.css.lastCall.args[0], {
        'user-select': 'auto',
        '-webkit-user-select': 'auto'
    }, 'text can be selected');
});

QUnit.test('Html text, tooltip is interactive', function(assert) {
    this.options.interactive = true;
    this.options.customizeTooltip = function() { return { html: 'some-html' }; };
    this.tooltip.update(this.options);
    this.tooltip._textGroupHtml.css = sinon.spy();
    this.tooltip.show({ valueText: 'some-text' }, { x: 100, y: 200, offset: 300 });

    assert.equal(this.tooltip._textGroupHtml.css.callCount, 3, 'textGroupHtml styles');
    assert.deepEqual(this.tooltip._textGroupHtml.css.firstCall.args, [{
        color: 'rgba(147,147,147,0.7)',
        width: 3000,
        'pointerEvents': 'auto'
    }], 'text is clickable');

    const cloudSettings = this.renderer.path.lastCall.returnValue._stored_settings;
    assert.equal(cloudSettings['pointer-events'], 'auto', 'cloud is clickable');

    assert.deepEqual(this.renderer.root.css.lastCall.args[0], {
        'user-select': 'auto',
        '-webkit-user-select': 'auto'
    }, 'text can be selected');
});

QUnit.test('check cursor on tooltip, interactive', function(assert) {
    this.options.interactive = true;
    const tooltip = this.tooltip;
    tooltip.update(this.options);
    tooltip.plaque.getBBox = sinon.stub().returns({ x: 4, y: 5, width: 20, height: 10 });

    assert.ok(tooltip.isCursorOnTooltip(10, 7));
    assert.ok(!tooltip.isCursorOnTooltip(10, 20));
    assert.ok(!tooltip.isCursorOnTooltip(30, 7));
});

QUnit.test('check cursor on tooltip, is not interactive', function(assert) {
    this.options.interactive = false;
    const tooltip = this.tooltip;
    tooltip.update(this.options);
    tooltip.plaque.getBBox = sinon.stub().returns({ x: 4, y: 5, width: 20, height: 10 });

    assert.ok(!tooltip.isCursorOnTooltip(10, 7));
    assert.ok(!tooltip.isCursorOnTooltip(10, 20));
    assert.ok(!tooltip.isCursorOnTooltip(30, 7));
});

QUnit.test('Call template if empty text', function(assert) {
    const eventData = { tag: 'event-data' };
    this.tooltip._getCanvas = function() { return CANVAS; };

    this.options.contentTemplate = sinon.spy(function(_, container, onRendered) {
        $(container).text('custom html');
        onRendered();
    });

    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._textGroupHtml.css = sinon.spy();
    sinon.spy(this.tooltip._textHtml, 'html');

    const formatObject = { valueText: '' };
    const callback = sinon.stub();

    const result = this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, eventData, undefined, callback);

    assert.strictEqual(result, true);
    assert.deepEqual(this.eventTrigger.lastCall.args, ['tooltipShown', eventData], 'event is triggered');

    assert.equal(this.options.contentTemplate.callCount, 1);
    assert.equal(this.options.contentTemplate.lastCall.args[0], formatObject);
    assert.equal(callback.callCount, 1);
    assert.equal(callback.getCall(0).args[0], true);
});

QUnit.test('Show. W/o params. Do not call template if skipTemplate in formatObject', function(assert) {
    this.options.customizeTooltip = null;
    this.options.cssClass = 'tooltip_class';
    this.options.contentTemplate = sinon.spy();
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    initializeSizeMocks();
    try {
        this.tooltip.move = sinon.spy(function() { return this; });
        this.tooltip._wrapper.appendTo = sinon.spy();
        this.tooltip._textGroupHtml.css = sinon.spy();
        implementationsMap.for(this.tooltip._textGroupHtml).getWidth = sinon.spy(function() { return 85; });
        implementationsMap.for(this.tooltip._textGroupHtml).getHeight = sinon.spy(function() { return 43; });
        this.tooltip._textHtml.empty = sinon.spy();
        const eventData = { tag: 'event-data' };

        const formatObject = { valueText: 'some-text', skipTemplate: true };

        const result = this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, eventData);

        assert.strictEqual(result, true);
        assert.deepEqual(this.eventTrigger.lastCall.args, ['tooltipShown', eventData], 'event is triggered');

        assert.deepEqual(this.tooltip._state, {
            color: '#ffffff',
            borderColor: '#252525',
            textColor: 'rgba(147,147,147,0.7)',
            eventData,
            text: 'some-text',
            formatObject,
            templateCallback: undefined
        }, 'state');

        const cloud = this.renderer.path.lastCall.returnValue;
        assert.equal(cloud._stored_settings.fill, '#ffffff');
        assert.equal(cloud._stored_settings.stroke, '#252525');

        assert.equal(this.tooltip._text.css.callCount, 1, 'text styles');
        assert.deepEqual(this.tooltip._text.css.firstCall.args, [{ fill: 'rgba(147,147,147,0.7)' }]);

        assert.equal(this.tooltip._text.attr.callCount, 1, 'text attrs');
        assert.deepEqual(this.tooltip._text.attr.firstCall.args, [{ text: 'some-text', 'class': 'tooltip_class', 'pointer-events': 'none' }]);

        assert.equal(this.tooltip._textGroupHtml.css.callCount, 0, 'textGroupHtml styles');
        assert.equal(implementationsMap.for(this.tooltip._textGroupHtml).getWidth.callCount, 0, 'textGroupHtml width');

        assert.equal(this.tooltip._textHtml.empty.callCount, 1, 'textHtml empty');

        assert.equal(this.options.contentTemplate.callCount, 0);
    } finally {
        destroySizeMocks();
    }
});

QUnit.test('Show. W/o params. Html. T298249', function(assert) {
    const eventData = { tag: 'event-data' };
    this.tooltip._getCanvas = function() { return CANVAS; };
    this.options.customizeTooltip = function() { return { html: 'some-html' }; };
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._textGroupHtml.css = sinon.spy();
    this.tooltip._textHtml.html = sinon.spy();

    const textHtmlElement = this.tooltip._textHtml.get(0);

    const formatObject = { valueText: 'some-text' };

    this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, eventData);

    assert.ok(this.tooltip._wrapper.appendTo.lastCall.calledBefore(this.getComputedStyle.withArgs(textHtmlElement).lastCall));
});

QUnit.test('Show preparations. Use external customizeText', function(assert) {
    this.options.customizeTooltip = sinon.spy(function() {
        return {
            text: 'some-customized-text'
        };
    });
    this.tooltip.update(this.options);
    this.tooltip.move = sinon.spy(function() { return this; });
    this.tooltip._state = { a: 'b' };

    const formatObject = { valueText: '' };
    const result = this.tooltip.show(formatObject, { x: 100, y: 200, offset: 300 }, null, function() {
        return {
            text: 'custom text from external customizeText'
        };
    });

    assert.strictEqual(result, true);
    assert.equal(this.options.customizeTooltip.callCount, 0);
    assert.deepEqual(this.tooltip._state.text, 'custom text from external customizeText');
});

QUnit.test('Show. W/ params', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.move = sinon.spy(function() { return this; });

    const formatObject = { valueText: 'some-text' };

    const result = this.tooltip.show(formatObject, { x: 10, y: 20, offset: 30 }, 'eventData');

    assert.strictEqual(result, true);
    assert.deepEqual(this.tooltip._state, {
        color: '#ffffff',
        borderColor: '#252525',
        textColor: 'rgba(147,147,147,0.7)',
        eventData: 'eventData',
        text: 'some-text',
        formatObject,
        templateCallback: undefined
    }, 'state');
});

QUnit.test('\'tooltipHidden\' is triggered on show if tooltip is already shown', function(assert) {
    const eventData1 = { tag: 'data-1' };
    const eventData2 = { tag: 'data-2' };
    this.tooltip.update(this.options);
    this.tooltip.show({ valueText: 'text-1' }, { x: 10, y: 20 }, eventData1);

    this.tooltip.show({ valueText: 'text-2' }, { x: 10, y: 20 }, eventData2);

    assert.strictEqual(this.eventTrigger.callCount, 3, 'event count');
    assert.deepEqual(this.eventTrigger.getCall(0).args, ['tooltipShown', eventData1], 'call 1');
    assert.deepEqual(this.eventTrigger.getCall(1).args, ['tooltipHidden', eventData1], 'call 2');
    assert.deepEqual(this.eventTrigger.getCall(2).args, ['tooltipShown', eventData2], 'call 3');
});

QUnit.test('\'tooltipHidden\' is not triggered on hide if tooltip has not been shown', function(assert) {
    this.tooltip.update(this.options);

    this.tooltip.hide();

    assert.strictEqual(this.eventTrigger.lastCall, null);
});

QUnit.test('\'tooltipHidden\' is not triggered on hide if tooltip is already hidden', function(assert) {
    this.tooltip.update(this.options);
    this.tooltip.show({ valueText: 'text' }, {}, {});
    this.tooltip.hide();
    this.eventTrigger.resetHistory();

    this.tooltip.hide();

    assert.strictEqual(this.eventTrigger.lastCall, null);
});

QUnit.test('Hide.', function(assert) {
    const eventObject = { 'some-event-object': 'some-event-value' };
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options).show({ valueText: 'some-text' }, { x: 10, y: 20 }, eventObject);
    this.tooltip.move(100, 200, 30);
    this.eventTrigger.resetHistory();

    this.resetTooltipMocks();
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._wrapper.detach = sinon.spy();
    this.tooltip._textHtml.empty = sinon.spy();

    this.tooltip.hide();

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 0, 'wrapper is not added to dom');
    assert.equal(this.tooltip._wrapper.get(0).style.left, '-9999px', 'wrapper is moved to invisible area');
    assert.equal(this.tooltip._wrapper.detach.callCount, 1, 'wrapper detached');
    assert.equal(this.eventTrigger.callCount, 1);
    assert.deepEqual(this.eventTrigger.firstCall.args, ['tooltipHidden', eventObject]);
    assert.ok(this.tooltip._textHtml.empty.calledOnce, 'textHtml empty');
});

QUnit.test('Escape pressed anywhere on the page hides the shown tooltip', function(assert) {
    const eventData = { tag: 'hovered-point' };
    this.tooltip.update(this.options).show({ valueText: 'some-text' }, { x: 10, y: 20 }, eventData);
    this.eventTrigger.resetHistory();

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    assert.deepEqual(this.eventTrigger.args, [['tooltipHidden', eventData]], 'hidden once');
    assert.strictEqual(this.tooltip._wrapper.get(0).isConnected, false, 'wrapper removed from the page');
});

QUnit.test('A tooltip dismissed with Escape stays hidden when the same content is shown again', function(assert) {
    this.tooltip.update(this.options).show({ valueText: 'some-text' }, { x: 10, y: 20 }, { target: 'hovered-point' });
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    this.eventTrigger.resetHistory();

    this.tooltip.show({ valueText: 'some-text' }, { x: 12, y: 20 }, { target: 'hovered-point' });

    assert.strictEqual(this.eventTrigger.callCount, 0, 'no event');
    assert.strictEqual(this.tooltip._wrapper.get(0).isConnected, false, 'wrapper stays off the page');
});

QUnit.test('A tooltip with other content is shown after Escape dismissed the previous one', function(assert) {
    const otherEventData = { target: 'other-point' };
    this.tooltip.update(this.options).show({ valueText: 'some-text' }, { x: 10, y: 20 }, { target: 'hovered-point' });
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    this.eventTrigger.resetHistory();

    this.tooltip.show({ valueText: 'other-text' }, { x: 40, y: 20 }, otherEventData);

    assert.deepEqual(this.eventTrigger.args, [['tooltipShown', otherEventData]], 'shown');
    assert.strictEqual(this.tooltip._wrapper.get(0).isConnected, true, 'wrapper on the page');
});

QUnit.test('The pointer leaving the widget lets a tooltip dismissed with Escape show again', function(assert) {
    const widgetRoot = $('<div>').appendTo('#qunit-fixture').get(0);
    const eventData = { target: 'hovered-point' };
    const tooltip = new Tooltip({ eventTrigger: this.eventTrigger, widgetRoot, widget: {} });
    tooltip.update(this.options).show({ valueText: 'some-text' }, { x: 10, y: 20 }, eventData);
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    eventsEngine.trigger(widgetRoot, 'dxpointerleave');
    this.eventTrigger.resetHistory();

    tooltip.show({ valueText: 'some-text' }, { x: 10, y: 20 }, eventData);

    assert.deepEqual(this.eventTrigger.args, [['tooltipShown', eventData]], 'shown');
    assert.strictEqual(tooltip._wrapper.get(0).isConnected, true, 'wrapper on the page');
    tooltip.dispose();
});

QUnit.test('A disposed tooltip no longer answers Escape', function(assert) {
    this.tooltip.update(this.options).show({ valueText: 'some-text' }, { x: 10, y: 20 }, {});
    this.tooltip.dispose();
    this.eventTrigger.resetHistory();

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    assert.strictEqual(this.eventTrigger.callCount, 0);
});

// T244003
QUnit.test('Show then show on invisible target then move', function(assert) {
    this.tooltip.update(this.options).show({ valueText: 'text' }, {}, {});

    this.tooltip.show({}, {});
    this.tooltip.move(100, 200, 10);

    assert.ok(true, 'no errors');
});

// Funcionality for blazor charts
QUnit.test('forceEvents. rise tooltipShown event, but tooltip not shown', function(assert) {
    this.options.forceEvents = true;
    this.options.enabled = false;
    this.tooltip.update(this.options);
    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._state = { a: 'b' };

    const result = this.tooltip.show({ valueText: 'some-text' }, { x: 100, y: 200, offset: 50 }, {});

    assert.strictEqual(result, true);
    assert.deepEqual(this.eventTrigger.lastCall.args, ['tooltipShown', { x: 100, y: 150 }], 'event is triggered');

    assert.deepEqual(this.tooltip._state, {
        a: 'b'
    }, 'state');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 0, 'wrapper is not added to dom');
});

// Funcionality for blazor charts
QUnit.test('forceEvents. rise tooltipHidden event', function(assert) {
    const eventObject = { 'some-event-object': 'some-event-value' };
    this.options.forceEvents = true;
    this.tooltip.update(this.options).show({ valueText: 'some-text' }, {}, eventObject);
    this.eventTrigger.resetHistory();

    this.tooltip._wrapper.appendTo = sinon.spy();
    this.tooltip._wrapper.detach = sinon.spy();

    this.tooltip.hide('pointer-out-value');

    assert.equal(this.tooltip._wrapper.appendTo.callCount, 0, 'wrapper is not added to dom');
    assert.equal(this.tooltip._wrapper.get(0).style.left, '-9999px', 'wrapper is moved to invisible area');
    assert.equal(this.tooltip._wrapper.detach.callCount, 1, 'wrapper detached');
    assert.equal(this.eventTrigger.callCount, 1);
    assert.deepEqual(this.eventTrigger.firstCall.args[0], 'tooltipHidden');
    assert.strictEqual(this.eventTrigger.firstCall.args[1]['some-event-object'], 'some-event-value');
    assert.strictEqual(this.eventTrigger.firstCall.args[1].isPointerOut, 'pointer-out-value');
});

function getCloudPoints() {
    const cloud = this.renderer.path.lastCall.returnValue;
    const path = cloud._stored_settings.d.replace(/a 0 0 0 0 1 0 0/g, '');

    const regExp = /(?:(-?\d+),(-?\d+))/g;
    let m;
    const coords = [];

    do {
        m = regExp.exec(path);
        if(m) {
            coords.push(Number(m[1]), Number(m[2]));
        }
    } while(m);
    return coords;
}

QUnit.module('Movements', {
    beforeEach: function() {
        const that = this;
        let tooltip;
        const getComputedStyle = window.getComputedStyle;

        that._initialBodyMargin = $(document.body).css('margin');
        $(document.body).css({ margin: 0 });

        that.options = getInitialOptions();
        that.eventTrigger = sinon.spy();
        that.tooltip = tooltip = new Tooltip({ eventTrigger: that.eventTrigger, cssClass: 'test-title-class' });
        tooltip.update(that.options);

        that.resetTooltipMocks = function() {
            tooltip._text.resetStub('css');
            tooltip._renderer.resetStub('resize');
        };

        this.renderer.bBoxTemplate = { x: -12, y: -5, width: 24, height: 10 };

        that.canvas = CANVAS;
        tooltip._getCanvas = function() { return that.canvas; };
        if(getComputedStyle) {
            this.getComputedStyle = sinon.stub(window, 'getComputedStyle').callsFake(function(elem) {
                if(elem === tooltip._textHtml.get(0)) {
                    return { width: '60px', height: '40px', getPropertyValue: () => {} };
                }
                return getComputedStyle.apply(window, arguments);
            });
        }
    },
    afterEach: function() {
        this.getComputedStyle && this.getComputedStyle.restore();
        $('body').css({
            margin: this._initialBodyMargin
        });
        $('body').get(0).scrollTop = 0;
        this.tooltip.dispose();
    },

    getContentGroup() {
        return this.renderer.g.getCall(2).returnValue;
    },

    getCloudPoints: getCloudPoints
});

QUnit.test('Left-top corner of page', function(assert) {
    this.options.customizeTooltip = null;
    this.options.textAlignment = 'center';
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.show({ valueText: 'some-text' }, { x: 30, y: 80, offset: 30 });

    const wrapper = $('.test-title-class');

    const contentGroup = this.getContentGroup();
    assert.equal(contentGroup.move.callCount, 1, 'textGroup move call count');
    assert.deepEqual(contentGroup.move.firstCall.args, [40, 140], 'move args');

    assert.deepEqual(this.getCloudPoints(), [20, 110, 60, 110, 60, 120, 70, 130, 60, 140, 60, 170, 20, 170]);

    assert.equal(this.tooltip._renderer.resize.callCount, 1, 'renderer resize');
    assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [60 + 10 + 20, 40 + 9 + 21 + this.options.arrowLength]);
    assert.equal(this.tooltip._text.append.lastCall.args[0], contentGroup);
    assert.deepEqual(contentGroup.attr.lastCall.args[0], { 'align': 'center' });

    assert.equal(wrapper.css('left'), '0px');
    assert.equal(wrapper.css('top'), '101px');

    assert.deepEqual(this.renderer.g.getCall(0).returnValue.move.lastCall.args, [0, -101]);
    assert.ok(!this.renderer.g.getCall(0).returnValue._stored_settings.class);
});

QUnit.test('Center-top side of page', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.show({ valueText: 'some-text' }, { x: 400, y: 80, offset: 30 });

    const wrapper = $('.test-title-class');
    assert.deepEqual(this.getContentGroup().move.firstCall.args, [400, 140], 'move args');
    assert.deepEqual(this.getCloudPoints(), [380, 110, 420, 110, 420, 130, 430, 140, 420, 150, 420, 170, 380, 170]);

    assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [60 + 10 + 20, 40 + 9 + 21 + this.options.arrowLength]);

    assert.equal(wrapper.css('left'), '360px'); // x - bBox.width / 2 - lm
    assert.equal(wrapper.css('top'), '101px'); // y + offset - tm

    assert.deepEqual(this.renderer.g.getCall(0).returnValue.move.lastCall.args, [-360, -101]);
});

QUnit.test('Center-top side of page, Html', function(assert) {
    this.options.customizeTooltip = function() { return { html: 'some-html' }; };
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    initializeSizeMocks();

    try {
        this.tooltip._textGroupHtml.css = sinon.spy();
        implementationsMap.for(this.tooltip._textHtml).getWidth = sinon.spy(function() { return 59.2; });

        this.tooltip.show({ valueText: 'some-text' }, { x: 400, y: 80, offset: 30 });

        assert.equal(this.tooltip._textGroupHtml.css.callCount, 3, 'textGroup move');
        assert.deepEqual(this.tooltip._textGroupHtml.css.getCall(1).args, [{ left: 370, top: 135 }]);
        assert.deepEqual(this.tooltip._textGroupHtml.css.getCall(2).args, [{ width: 60 }]);

        assert.equal(this.getContentGroup().stub('move').callCount, 0);

        assert.equal(this.tooltip._renderer.resize.callCount, 1, 'renderer resize');
        assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [60 + 2 * 18 + 10 + 20, 40 + 2 * 15 + 9 + 21 + this.options.arrowLength]);
    } finally {
        destroySizeMocks();
    }
});

QUnit.test('Right-top corner of page', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.show({ valueText: 'some-text' }, { x: 770, y: 80, offset: 30 });

    const wrapper = $('.test-title-class');
    assert.deepEqual(this.getContentGroup().move.firstCall.args, [750, 140], 'move args');
    assert.deepEqual(this.getCloudPoints(), [730, 110, 770, 110, 770, 150, 780, 160, 770, 170, 770, 170, 730, 170]);

    assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [60 + 10 + 20, 40 + 9 + 21 + this.options.arrowLength]);

    assert.equal(wrapper.css('left'), '710px');
    assert.equal(wrapper.css('top'), '101px');
});

QUnit.test('Left-center side of page', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.show({ valueText: 'some-text' }, { x: 30, y: 300, offset: 30 });

    const wrapper = $('.test-title-class');
    assert.deepEqual(this.getContentGroup().move.firstCall.args, [40, 240], 'move args');
    assert.deepEqual(this.getCloudPoints(), [20, 210, 60, 210, 60, 240, 70, 250, 60, 260, 60, 270, 20, 270]);

    assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [60 + 10 + 20, 40 + 9 + 21 + this.options.arrowLength]);

    assert.equal(wrapper.css('left'), '0px');
    assert.equal(wrapper.css('top'), '211px');
});

QUnit.test('Center of page', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.show({ valueText: 'some-text' }, { x: 400, y: 300, offset: 30 });

    const wrapper = $('.test-title-class');
    assert.deepEqual(this.getContentGroup().move.firstCall.args, [400, 240], 'move args');
    assert.deepEqual(this.getCloudPoints(), [380, 210, 420, 210, 420, 230, 430, 240, 420, 250, 420, 270, 380, 270]);
    assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [60 + 10 + 20, 40 + 9 + 21 + this.options.arrowLength]);

    assert.equal(wrapper.css('left'), '360px'); // x - bBox.width / 2 - lm
    assert.equal(wrapper.css('top'), '211px'); // y - (bBox.height + arrowLength) - offset - tm
});

QUnit.test('Center-center side of page, Html', function(assert) {
    this.options.customizeTooltip = function() { return { html: 'some-html' }; };
    this.tooltip.update(this.options);

    this.resetTooltipMocks();
    initializeSizeMocks();
    try {
        this.tooltip._textGroupHtml.css = sinon.spy();
        sinon.spy(this.tooltip._textHtml, 'css');
        implementationsMap.for(this.tooltip._textHtml).getWidth = sinon.spy(function() { return 60; });

        this.tooltip.show({ valueText: 'some-text' }, { x: 400, y: 300, offset: 30 });

        assert.equal(this.tooltip._textGroupHtml.css.callCount, 3, 'textGroup move');
        assert.deepEqual(this.tooltip._textGroupHtml.css.getCall(1).args, [{ left: 370, top: 205 }]);
        assert.deepEqual(this.tooltip._textGroupHtml.css.getCall(2).args, [{ width: 60 }]);

        assert.equal(this.getContentGroup().stub('move').callCount, 0);

        assert.equal(this.tooltip._renderer.resize.callCount, 1, 'renderer resize');
        assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [60 + 2 * 18 + 10 + 20, 40 + 2 * 15 + 9 + 21 + this.options.arrowLength]);
        assert.deepEqual(this.tooltip._textHtml.css.lastCall.args[0], {
            left: -342,
            top: -181
        });
    } finally {
        destroySizeMocks();
    }
});

QUnit.test('Right-center side of page', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.show({ valueText: 'some-text' }, { x: 770, y: 300, offset: 30 });

    const wrapper = $('.test-title-class');
    assert.deepEqual(this.getContentGroup().move.firstCall.args, [750, 240], 'move args');
    assert.deepEqual(this.getCloudPoints(), [730, 210, 770, 210, 770, 210, 780, 220, 770, 230, 770, 270, 730, 270]);

    assert.equal(this.tooltip._renderer.resize.callCount, 1, 'renderer resize');
    assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [60 + 10 + 20, 40 + 9 + 21 + this.options.arrowLength]);

    assert.equal(wrapper.css('left'), '710px'); // x - bBox.width - lm
    assert.equal(wrapper.css('top'), '211px'); // y - (bBox.height + arrowLength) - offset - tm
});

QUnit.test('Left-bottom corner of page', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.show({ valueText: 'some-text' }, { x: 30, y: 600, offset: 30 });

    const wrapper = $('.test-title-class');
    assert.deepEqual(this.getContentGroup().move.firstCall.args, [40, 540], 'move args');
    assert.deepEqual(this.getCloudPoints(), [20, 510, 60, 510, 60, 540, 70, 550, 60, 560, 60, 570, 20, 570]);

    assert.equal(this.tooltip._renderer.resize.callCount, 1, 'renderer resize');
    assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [60 + 10 + 20, 40 + 9 + 21 + this.options.arrowLength]);

    assert.equal(wrapper.css('left'), '0px');
    assert.equal(wrapper.css('top'), '511px');
});

QUnit.test('Center-bootom side of page', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.show({ valueText: 'some-text' }, { x: 400, y: 600, offset: 30 });

    const wrapper = $('.test-title-class');
    assert.deepEqual(this.getContentGroup().move.firstCall.args, [400, 540], 'move args');
    assert.deepEqual(this.getCloudPoints(), [380, 510, 420, 510, 420, 530, 430, 540, 420, 550, 420, 570, 380, 570]);

    assert.equal(wrapper.css('left'), '360px'); // x - bBox.width / 2 - lm
    assert.equal(wrapper.css('top'), '511px'); // y - (bBox.height + arrowLength) - offset - tm
});

QUnit.test('RB corner of page', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.show({ valueText: 'some-text' }, { x: 770, y: 600, offset: 30 });

    const wrapper = $('.test-title-class');
    assert.deepEqual(this.getContentGroup().move.firstCall.args, [750, 540], 'move args');
    assert.deepEqual(this.getCloudPoints(), [730, 510, 770, 510, 770, 510, 780, 520, 770, 530, 770, 570, 730, 570]);
    assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [60 + 10 + 20, 40 + 9 + 21 + this.options.arrowLength]);

    assert.equal(wrapper.css('left'), '710px'); // x - bBox.width - lm
    assert.equal(wrapper.css('top'), '511px'); // y - (bBox.height + arrowLength) - offset - tm
});

QUnit.test('Orientation is not changed', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.tooltip.show({ valueText: 'some-text' }, { x: 400, y: 300, offset: 30 });
    this.resetTooltipMocks();
    this.tooltip._textGroupHtml.css = sinon.spy();

    this.tooltip.move(500, 400, 10);

    const wrapper = $('.test-title-class');
    assert.equal(this.tooltip._textGroupHtml.css.callCount, 0, 'textGroupHtml move');
    assert.equal(this.renderer.path.callCount, 1);
    assert.deepEqual(this.getCloudPoints(), [480, 330, 520, 330, 520, 350, 530, 360, 520, 370, 520, 390, 480, 390]);
    assert.equal(this.tooltip._renderer.resize.callCount, 1, 'renderer resize');

    assert.equal(wrapper.css('left'), '460px'); // x - bBox.width / 2 - lm
    assert.equal(wrapper.css('top'), '331px'); // y - (bBox.height + arrowLength) - offset - tm
});

QUnit.test('Orientation is changed', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.tooltip.show({ valueText: 'some-text' }, { x: 400, y: 300 });
    this.resetTooltipMocks();
    this.tooltip._textGroupHtml.css = sinon.spy();

    this.tooltip.move(800, 300, 30);

    const wrapper = $('.test-title-class');
    assert.deepEqual(this.getContentGroup().move.lastCall.args, [750, 240], 'move args');
    assert.deepEqual(this.getCloudPoints(), [730, 210, 760, 210, 780, 190, 770, 220, 770, 270, 730, 270]);

    assert.equal(this.tooltip._renderer.resize.callCount, 1, 'renderer resize');
    assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [60 + 10 + 20, 40 + 9 + 21 + this.options.arrowLength]);

    assert.equal(wrapper.css('left'), '710px'); // x - bBox.width - lm
    assert.equal(wrapper.css('top'), '211px'); // y - (bBox.height + arrowLength) - offset - tm
});

QUnit.test('Orientation is changed. Html', function(assert) {
    this.options.customizeTooltip = function() { return { html: 'some-html' }; };
    this.tooltip.update(this.options);

    this.tooltip.show({ valueText: 'some-text' }, { x: 400, y: 300 });
    this.resetTooltipMocks();
    this.tooltip._textGroupHtml.css = sinon.spy();

    this.tooltip.move(800, 300, 30);

    assert.deepEqual(this.tooltip._textGroupHtml.css.getCall(0).args, [{ left: 702, top: 205 }]);

    assert.equal(this.tooltip._renderer.resize.callCount, 1, 'renderer resize');
    assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [60 + 2 * 18 + 10 + 20, 40 + 2 * 15 + 9 + 21 + this.options.arrowLength]);
});

QUnit.test('Do not re-render html markup on tooltip move', function(assert) {
    this.options.customizeTooltip = function() { return { html: '<div id=\'my-div\'></div>' }; };
    this.tooltip.update(this.options);

    this.tooltip.show({ valueText: 'some-text' }, { x: 400, y: 300 });
    this.resetTooltipMocks();
    this.tooltip._textGroupHtml.css = sinon.spy();

    $('#my-div').html('markup');

    this.tooltip.move(800, 300, 30);

    assert.equal($('#my-div').html(), 'markup');
});

QUnit.test('Show after move w/o orientation changing', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.tooltip.show({ valueText: 'some-text' }, { x: 400, y: 300 });
    this.bBoxTemplate = { x: -22, y: -15, width: 44, height: 20 };
    this.resetTooltipMocks();

    this.tooltip.show({ valueText: 'some-long-text' }, { x: 500, y: 400, offset: 30 });

    const wrapper = $('.test-title-class');
    assert.deepEqual(this.getContentGroup().move.lastCall.args, [400, 270], 'move args');
    assert.deepEqual(this.getCloudPoints(), [480, 310, 520, 310, 520, 330, 530, 340, 520, 350, 520, 370, 480, 370]);

    assert.equal(this.tooltip._renderer.resize.callCount, 1, 'renderer resize');
    assert.deepEqual(this.tooltip._renderer.resize.lastCall.args, [90, 80]);

    assert.equal(wrapper.css('left'), '460px'); // x - bBox.width / 2 - lm
    assert.equal(wrapper.css('top'), '311px'); // y - (bBox.height + arrowLength) - offset - tm
});

// T277991, T447623
QUnit.test('Position when page\'s body has relative position and margins and page is scrolled. T277991, T447623', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.tooltip.show({ valueText: 'some-text' }, { x: 500, y: 400, offset: 30 });
    this.renderer.bBoxTemplate = { x: -22, y: -15, width: 44, height: 20 };
    this.resetTooltipMocks();

    $('body').css({
        position: 'relative',
        marginLeft: 110,
        marginTop: 120,
        marginRight: 130,
        marginBottom: 140
    });
    $('body').height(4000).get(0).scrollTop = 200;

    this.tooltip.move(500, 400, 30);

    const wrapper = $('.test-title-class');
    assert.strictEqual(wrapper.css('left'), '340px');
    assert.strictEqual(wrapper.css('top'), '181px');
});

QUnit.test('Floor plaque coordinates', function(assert) {
    this.options.customizeTooltip = null;
    this.renderer.bBoxTemplate = { x: 0, y: 0, width: 5, height: 7 };
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.tooltip.show({ valueText: 'some-text' }, { x: 100, y: 300, offset: 30 });

    assert.deepEqual(this.renderer.g.getCall(0).returnValue.move.lastCall.args, [-69, -214]);
});

QUnit.test('Remove old plaque on update options', function(assert) {
    this.tooltip.update(this.options);
    this.tooltip.show({ valueText: 'some-text' }, { x: 30, y: 80, offset: 30 });

    this.tooltip.setOptions(this.options);

    assert.ok(this.renderer.g.getCall(0).returnValue.remove.called);
    assert.ok(this.renderer.shadowFilter.lastCall.returnValue.remove.called);
});

QUnit.module('Movements. Out of visible borders', {
    beforeEach: function() {
        const that = this;
        let tooltip;

        that._initialBodyMargin = $(document.body).css('margin');
        $(document.body).css({ margin: 0 });

        that.options = getInitialOptions();
        that.eventTrigger = sinon.spy();
        that.tooltip = tooltip = new Tooltip({ eventTrigger: that.eventTrigger });
        tooltip.update(that.options);

        that.resetTooltipMocks = function() {
            tooltip._text.resetStub('css');
            tooltip._renderer.resetStub('resize');
        };

        that.canvas = { left: 10, top: 20, width: 800, height: 600, right: 0, bottom: 0 };
        tooltip._getCanvas = function() { return that.canvas; };
    },
    afterEach: function() {
        $(document.body).css({ margin: this._initialBodyMargin });
        this.tooltip.dispose();
    },

    getCloudPoints: getCloudPoints
});

QUnit.test('Out of bounds vertically. Left side of page', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.renderer.bBoxTemplate = { x: -12, y: -485, width: 24, height: 970 };

    this.tooltip.show({ valueText: 'some-text' }, { x: 40, y: 300, offset: 30 });

    assert.deepEqual(this.getCloudPoints(), [20, 20, 80, 20, 80, 1020, 20, 1020]);

    assert.equal(this.tooltip._renderer.resize.callCount, 1, 'renderer resize');
    assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [60 + 10 + 20, 1030]);

    assert.equal(this.tooltip._wrapper.css('left'), '10px'); // x - lm
    assert.equal(this.tooltip._wrapper.css('top'), '11px'); // canvas.top - tm
});

QUnit.test('Out of bounds vertically. Center of page', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.renderer.bBoxTemplate = { x: -12, y: -485, width: 24, height: 970 };

    this.tooltip.show({ valueText: 'some-text' }, { x: 400, y: 300, offset: 30 });

    assert.deepEqual(this.getCloudPoints(), [370, 20, 430, 20, 430, 1020, 370, 1020]);

    assert.equal(this.tooltip._renderer.resize.callCount, 1, 'renderer resize');
    assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [60 + 10 + 20, 1030]);

    assert.equal(this.tooltip._wrapper.css('left'), '360px'); // x - bBox.width / 2 - lm
    assert.equal(this.tooltip._wrapper.css('top'), '11px'); // canvas.top - tm
});

QUnit.test('Out of bounds vertically. Right side of page', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.renderer.bBoxTemplate = { x: -12, y: -485, width: 24, height: 970 };

    this.tooltip.show({ valueText: 'some-text' }, { x: 770, y: 300, offset: 30 });

    assert.deepEqual(this.getCloudPoints(), [720, 20, 780, 20, 780, 1020, 720, 1020]);

    assert.equal(this.tooltip._renderer.resize.callCount, 1, 'renderer resize');
    assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [60 + 10 + 20, 1030]);

    assert.equal(this.tooltip._wrapper.css('left'), '710px'); // x - bBox.width - lm
    assert.equal(this.tooltip._wrapper.css('top'), '11px'); // canvas.top - tm
});

QUnit.test('Out of bounds horizontally. Top side of page', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.renderer.bBoxTemplate = { x: -482, y: -5, width: 964, height: 10 };

    this.tooltip.show({ valueText: 'some-text' }, { x: 400, y: 80, offset: 30 });

    assert.deepEqual(this.getCloudPoints(), [385, -360, 425, -360, 425, 125, 435, 135, 425, 145, 425, 640, 385, 640]);

    assert.equal(this.tooltip._renderer.resize.callCount, 1, 'renderer resize');
    assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [1030, 40 + 9 + 21 + this.options.arrowLength]);

    assert.equal(this.tooltip._wrapper.css('left'), '-105px'); // canvas.left - lm
    assert.equal(this.tooltip._wrapper.css('top'), '101px'); // y + offset - tm
});

QUnit.test('Out of bounds horizontally. Center of page', function(assert) {
    this.options.customizeTooltip = null;
    this.tooltip.update(this.options);

    this.resetTooltipMocks();

    this.renderer.bBoxTemplate = { x: -482, y: -5, width: 964, height: 10 };

    this.tooltip.show({ valueText: 'some-text' }, { x: 400, y: 300, offset: 30 });

    assert.deepEqual(this.getCloudPoints(), [385, -260, 425, -260, 425, 235, 435, 245, 425, 255, 425, 740, 385, 740]);

    assert.equal(this.tooltip._renderer.resize.callCount, 1, 'renderer resize');
    assert.deepEqual(this.tooltip._renderer.resize.firstCall.args, [1030, 40 + 9 + 21 + this.options.arrowLength]);

    assert.equal(this.tooltip._wrapper.css('left'), '-105px'); // canvas.left - lm
    assert.equal(this.tooltip._wrapper.css('top'), '211px'); // y - (bBox.height + arrowLength) - offset - tm
});
