import { getHeight, getWidth, getOuterHeight, getOuterWidth } from 'core/utils/size';
import $ from 'jquery';
import fixtures from '../../helpers/positionFixtures.js';
import fx from 'common/core/animation/fx';
import pointerMock from '../../helpers/pointerMock.js';
import keyboardMock from '../../helpers/keyboardMock.js';
import positionUtils from 'common/core/animation/position';
import uiErrors from 'ui/widget/ui.errors';
import Popover from 'ui/popover';
import { getBoundingRect } from 'core/utils/position';
import { getActiveElement } from '../../helpers/shadowDom.js';

import 'fluent_blue_light.css!';

$('<style nonce="qunit-test">.dx-popup-content { padding: 10px; }</style>').appendTo($('head'));

const POPOVER_CLASS = 'dx-popover';
const POPOVER_WRAPPER_CLASS = 'dx-popover-wrapper';
const POPOVER_ARROW_CLASS = 'dx-popover-arrow';
const POPOVER_WITHOUT_TITLE_CLASS = 'dx-popover-without-title';
const POPOVER_TITLE_CLASS = 'dx-popup-title';
const POPUP_CONTENT_CLASS = 'dx-popup-content';
const OVERLAY_CONTENT_CLASS = 'dx-overlay-content';
const POPUP_CLOSE_BUTTON_CLASS = 'dx-closebutton';
const TOOLBAR_CLASS = 'dx-toolbar';
const BUTTON_CLASS = 'dx-button';

const positionAtWindowCenter = function(element) {
    positionUtils.setup(element, {
        my: 'center',
        at: 'center',
        of: window
    });
};

const wrapper = function() {
    return $('body').find(`.${POPOVER_WRAPPER_CLASS}`);
};

const getArrow = function() {
    return wrapper().find(`.${POPOVER_ARROW_CLASS}`);
};

const getElementsPositionAndSize = function($popover, $target) {
    const $content = wrapper().find(`.${OVERLAY_CONTENT_CLASS}`);
    const $popupContent = wrapper().find(`.${POPUP_CONTENT_CLASS}`);
    const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);

    return {
        arrow: {
            height: getHeight($arrow),
            width: getWidth($arrow),
            offsetTop: $arrow.offset().top,
            offsetLeft: $arrow.offset().left,
            positionTop: $arrow.position().top,
            positionLeft: $arrow.position().left
        },
        target: {
            offsetTop: $target.offset().top,
            offsetLeft: $target.offset().left,
            width: getWidth($target),
            height: getHeight($target),
            positionTop: $target.position().top,
            positionLeft: $target.position().left,
        },
        content: {
            height: getOuterHeight($content, true),
            width: getWidth($content),
            offsetTop: $content.offset().top,
            offsetLeft: $content.offset().left,
            borderWidth: parseInt($content.css('borderBottomWidth'))
        },
        popupContent: {
            height: getOuterHeight($popupContent, true),
            width: getWidth($popupContent),
            outerWidth: getOuterWidth($popupContent),
            offsetTop: $popupContent.offset().top,
            offsetLeft: $popupContent.offset().left
        }
    };
};

QUnit.module('Map marker tooltip internal contract', {
    beforeEach() {
        fixtures.customBoundary.create();
        this.$target = $('#where').css({ width: 24, height: 36, left: 140, top: 150 });
        this.instance = new Popover($('#what'), {
            target: this.$target,
            container: '#boundary',
            width: 180,
            height: 120,
            animation: null,
            visible: true,
            showTitle: false,
            showCloseButton: false,
            hideOnOutsideClick: false,
            hideOnParentScroll: false,
            contentTemplate: () => $('<div>').html('First line<br>Second line'),
            position: {
                my: 'bottom center',
                at: 'top center',
                of: this.$target,
                collision: 'flip',
                boundary: '#boundary'
            }
        });
    },
    afterEach() {
        fixtures.customBoundary.drop();
    }
}, () => {
    QUnit.test('_renderPosition(false) follows the target and flips without shrinking content', function(assert) {
        const $content = this.instance.$overlayContent();
        const initialWidth = getOuterWidth($content);
        const initialHeight = getOuterHeight($content);

        this.$target.css('top', 0);
        this.instance._renderPosition(false);

        assert.ok($content.offset().top >= this.$target.offset().top + getOuterHeight(this.$target), 'flips below the target');

        this.$target.css('top', -140);
        this.instance._renderPosition(false);

        assert.strictEqual(getOuterWidth($content), initialWidth, 'width is preserved');
        assert.strictEqual(getOuterHeight($content), initialHeight, 'height is preserved');
        assert.ok($content.offset().top < $('#boundary').offset().top, 'popover can follow the target outside the boundary');
    });

    [120, 'auto'].forEach(height => {
        QUnit.test(`_renderDimensions and _setContentHeight(true) restore size after boundary adjustment (height: ${height})`, function(assert) {
            this.instance.option('height', height);
            const $content = this.instance.$overlayContent();
            const initialWidth = getOuterWidth($content);
            const initialHeight = getOuterHeight($content);
            const initialContentHeight = getHeight(this.instance.content());

            this.$target.css('top', -getOuterHeight(this.$target) - initialHeight / 2);
            this.instance._renderPosition();

            assert.ok(getOuterHeight($content) < initialHeight, 'normal positioning reduces the height at the boundary');

            this.instance._renderDimensions();
            this.instance._setContentHeight(true);
            this.instance._renderPosition(false);

            assert.strictEqual(getOuterWidth($content), initialWidth, 'configured width is restored');
            assert.strictEqual(getOuterHeight($content), initialHeight, 'configured height is restored');
            assert.strictEqual(getHeight(this.instance.content()), initialContentHeight, 'inner content height is restored');
        });
    });

    QUnit.test('effective role and _preventDialogContainerFocus support tooltip customization', function(assert) {
        const instance = this.instance;
        assert.strictEqual(instance._getEffectiveAriaRole(), 'tooltip', 'default role is available to the map');

        instance.option({
            _preventDialogContainerFocus: true,
            focusStateEnabled: false,
            tabFocusLoopEnabled: false,
            showTitle: true,
            showCloseButton: true
        });

        assert.strictEqual(instance._getEffectiveAriaRole(), 'dialog', 'title and Close button switch the effective role');
        assert.strictEqual(instance.option('focusStateEnabled'), false, 'role change does not enable focus handling');
        assert.strictEqual(instance.option('tabFocusLoopEnabled'), false, 'role change does not enable the focus loop');

        instance.hide();
        this.$target.attr('tabindex', 0).trigger('focus');
        instance.show();

        assert.strictEqual(document.activeElement, this.$target.get(0), 'showing the dialog does not steal focus');

        instance.option('_popoverContentRole', 'tooltip');

        assert.strictEqual(instance._getEffectiveAriaRole(), 'tooltip', 'an explicit role overrides the dialog configuration');
    });
});

QUnit.module('render', () => {
    QUnit.test('render', function(assert) {
        fixtures.simple.create();
        try {
            const $popover = $('#what');
            new Popover($popover, { visible: true });
            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);

            assert.ok($popover.hasClass(POPOVER_CLASS), 'has popover class');
            assert.equal($arrow.length, 1, 'has arrow');
        } finally {
            fixtures.simple.drop();
        }
    });

    QUnit.test('position', function(assert) {
        fixtures.simple.create();
        positionAtWindowCenter('#where');

        new Popover($('#what'), { target: '#where', visible: true, position: { my: 'top center', at: 'bottom center' } });
        assert.ok(wrapper().hasClass('dx-position-bottom'), 'popover has bottom position');

        fixtures.simple.drop();

        fixtures.simple.create();
        new Popover($('#what'), { target: '#where', visible: true, position: { my: 'bottom center', at: 'top center' } });
        assert.ok(wrapper().hasClass('dx-position-top'), 'popover has top position');
        fixtures.simple.drop();

        fixtures.simple.create();
        new Popover($('#what'), { target: '#where', visible: true, position: { my: 'left center', at: 'right center' } });
        assert.ok(wrapper().hasClass('dx-position-right'), 'popover has right position');
        fixtures.simple.drop();

        fixtures.simple.create();
        new Popover($('#what'), { target: '#where', visible: true, position: { my: 'right center', at: 'left center' } });
        assert.ok(wrapper().hasClass('dx-position-left'), 'popover has left position');
        fixtures.simple.drop();
    });

    QUnit.test('position shortcuts', function(assert) {
        fixtures.simple.create();
        positionAtWindowCenter('#where');

        new Popover($('#what'), { target: '#where', visible: true, position: 'bottom' });
        assert.ok(wrapper().hasClass('dx-position-bottom'), 'popover has bottom position');
        fixtures.simple.drop();

        fixtures.simple.create();
        new Popover($('#what'), { target: '#where', visible: true, position: 'top' });
        assert.ok(wrapper().hasClass('dx-position-top'), 'popover has top position');
        fixtures.simple.drop();

        fixtures.simple.create();
        new Popover($('#what'), { target: '#where', visible: true, position: 'right' });
        assert.ok(wrapper().hasClass('dx-position-right'), 'popover has right position');
        fixtures.simple.drop();

        fixtures.simple.create();
        new Popover($('#what'), { target: '#where', visible: true, position: 'left' });
        assert.ok(wrapper().hasClass('dx-position-left'), 'popover has left position');
        fixtures.simple.drop();
    });

    QUnit.test('non-alias string position is treated as overlay alignment (my/at)', function(assert) {
        fixtures.simple.create();
        try {
            const popover = new Popover($('#what'), {
                target: '#where',
                visible: true,
                position: 'top center'
            });

            const internalPosition = popover._positionController._position;

            assert.strictEqual(internalPosition.my, 'top center', 'my is taken from the alignment string');
            assert.strictEqual(internalPosition.at, 'top center', 'at is taken from the alignment string');
            assert.strictEqual(internalPosition.collision, undefined, 'no alias collision is applied');
        } finally {
            fixtures.simple.drop();
        }
    });

    QUnit.test('alias string position is resolved to predefined alias config', function(assert) {
        fixtures.simple.create();
        try {
            const popover = new Popover($('#what'), {
                target: '#where',
                visible: true,
                position: 'top'
            });

            const internalPosition = popover._positionController._position;

            assert.strictEqual(internalPosition.my, 'bottom center', 'alias my is applied');
            assert.strictEqual(internalPosition.at, 'top center', 'alias at is applied');
            assert.strictEqual(internalPosition.collision, 'fit flip', 'alias collision is applied');
        } finally {
            fixtures.simple.drop();
        }
    });

    QUnit.test('popover should not render arrow when the position side is center (T701940)', function(assert) {
        fixtures.simple.create();

        const popover = new Popover($('#what'), {
            position: { my: 'top left', at: 'center', of: window },
            visible: true
        });
        const arrow = popover.$wrapper().find(`.${POPOVER_ARROW_CLASS}`);

        assert.strictEqual(getHeight(arrow), 0);
        assert.strictEqual(getWidth(arrow), 0);
        fixtures.simple.drop();
    });

    QUnit.test('popover should render correctly when its position.of is event', function(assert) {
        fixtures.collisionBottomLeft.create();
        try {
            const $target = $('#where');
            const popover = new Popover($('#what'), {
                visible: true,
                position: { my: 'bottom left', at: 'top left' }
            });

            $target.on('dxclick', function(e) {
                popover.option('position', { my: 'top', at: 'bottom', of: e });
            });

            $target.trigger('dxclick');

            assert.ok(true, 'there is no exception on this test');
        } finally {
            fixtures.collisionBottomLeft.drop();
        }
    });

    QUnit.test('wrapper should has one CSS class for position alias', function(assert) {
        fixtures.simple.create();

        try {

            const $popover = $('#what');
            const $target = $('#where');

            positionAtWindowCenter($target);

            const popover = new Popover($popover, {
                visible: true,
                target: $target,
                position: { my: 'top center', at: 'bottom center' }
            });

            assert.ok(wrapper().hasClass('dx-position-bottom'));
            assert.ok(!wrapper().hasClass('dx-position-top'));

            popover.option('position', { my: 'bottom center', at: 'top center' });

            assert.ok(!wrapper().hasClass('dx-position-bottom'));
            assert.ok(wrapper().hasClass('dx-position-top'));
        } finally {
            fixtures.simple.drop();
        }
    });

    QUnit.test('arrow for popover without title', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $popover = $('#what');

            new Popover($popover, {
                visible: true,
                target: '#where',
                showTitle: false
            });

            assert.ok(wrapper().hasClass(POPOVER_WITHOUT_TITLE_CLASS), 'has css class considering title absence');
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('arrow for popover should be rendered only once', function(assert) {
        fixtures.simple.create();
        try {
            const $popover = $('#what');
            const popover = new Popover($popover, {
                visible: true
            });

            popover._refresh();

            assert.equal(wrapper().find('.' + POPOVER_ARROW_CLASS).length, 1, 'popover has only one arrow');
        } finally {
            fixtures.simple.drop();
        }
    });

    QUnit.test('popover title should have border-top-radius style (T1010399)', function(assert) {
        fixtures.simple.create();
        try {
            const $popover = $('#what');
            new Popover($popover, {
                visible: true,
                showTitle: true,
                title: 'title'
            });
            const $popoverTitle = wrapper().find('.' + POPOVER_TITLE_CLASS);

            assert.strictEqual($popoverTitle.css('border-top-left-radius'), '6px', 'popover has border-top-left-radius');
            assert.strictEqual($popoverTitle.css('border-top-right-radius'), '6px', 'popover has border-top-right-radius');
        } finally {
            fixtures.simple.drop();
        }
    });

    QUnit.module('Breaking change t1123711 - warning W1021', () => {
        QUnit.test('should be logged if container is invalid', function(assert) {
            fixtures.simple.create();
            sinon.spy(uiErrors, 'log');

            try {
                new Popover($('#what'), {
                    visible: true,
                    container: 'invalid',
                });

                assert.ok(uiErrors.log.calledOnce, 'only one warning is logged');
                assert.deepEqual(uiErrors.log.lastCall.args, [
                    'W1021',
                    'dxPopover',
                ], 'args of the log method');
            } finally {
                fixtures.simple.drop();
                uiErrors.log.restore();
            }
        });

        QUnit.test('should not not be logged if container is valid', function(assert) {
            fixtures.simple.create();
            sinon.spy(uiErrors, 'log');

            try {
                new Popover($('#what'), {
                    visible: true,
                    container: 'body',
                });

                assert.ok(uiErrors.log.notCalled, 'no warning is logged');
            } finally {
                fixtures.simple.drop();
                uiErrors.log.restore();
            }
        });
    });
});

QUnit.module('options change', () => {
    QUnit.test('fullScreen', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $target = $('#where');

            const popover = new Popover($('#what'), {
                target: $target,
                animation: null,
                visible: true
            });

            popover.option('fullScreen', true);
            assert.equal(popover.option('fullScreen'), false, 'popover does not support fullscreen option');
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('target', function(assert) {
        fixtures.differentTargets.create();

        try {
            const $target = $('#where');
            const $newTarget = $('#there');
            const $popover = $('#what');
            const popover = new Popover($popover, {
                target: $target,
                animation: null,
                visible: true,
                position: 'top'
            });


            let elements = getElementsPositionAndSize($popover, $target);
            let target = elements.target;
            let arrow = elements.arrow;

            assert.equal(parseInt(arrow.offsetTop + arrow.height, 10), parseInt(target.offsetTop, 10), 'arrow top is OK');
            assert.equal(parseInt(arrow.offsetLeft + arrow.width / 2, 10), parseInt(target.offsetLeft + target.width / 2, 10), 'arrow left is OK');

            popover.option('target', $newTarget);

            elements = getElementsPositionAndSize($('#what'), $newTarget),
            target = elements.target,
            arrow = elements.arrow;

            assert.equal(parseInt(arrow.offsetTop + arrow.height, 10), parseInt(target.offsetTop, 10), 'arrow top is OK');
            assert.equal(parseInt(arrow.offsetLeft + arrow.width / 2, 10), parseInt(target.offsetLeft + target.width / 2, 10), 'arrow left is OK');

            assert.equal(popover.option('position'), 'top', 'position option saves alias');

        } finally {
            fixtures.differentTargets.drop();
        }
    });

    QUnit.test('arrow rendering after changing position', function(assert) {
        fixtures.simple.create();

        try {
            const popover = new Popover($('#what'), { visible: true, position: { at: 'right center', my: 'left center' } });
            const position = $.extend({}, popover.option('position'), {
                at: 'bottom center',
                my: 'top center'
            });

            popover.option('position', position);
            popover.hide();
            popover.show();

            assert.ok(wrapper().hasClass('dx-position-bottom'), 'absence of right position class');
            assert.ok(!wrapper().hasClass('dx-position-right'), 'presence of bottom position class');
        } finally {
            fixtures.simple.drop();
        }
    });

    QUnit.test('arrowPosition option changed', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');
            const popover = new Popover($popover, {
                target: $target,
                width: 70,
                height: 70,
                visible: true,
                position: { at: 'right top', my: 'left top' },
                arrowPosition: 'auto'
            });

            popover.option('arrowPosition', 'end');

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const $content = wrapper().find(`.${POPUP_CONTENT_CLASS}`);
            const arrowOffsetTop = $content.offset().top + getOuterHeight($content) - getOuterHeight($arrow);
            const arrowOffsetLeft = $target.offset().left + getWidth($target);

            assert.equal($arrow.offset().top, arrowOffsetTop, 'arrow top offset is correct');
            assert.equal($arrow.offset().left, arrowOffsetLeft, 'arrow left offset is correct');

        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });
});

QUnit.module('arrow positioning', () => {
    QUnit.test('arrow position', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $target = $('#where');

            new Popover($('#what'), {
                target: $target,
                animation: null,
                visible: true
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const arrowOffsetTop = $target.offset().top + getHeight($target);
            const arrowOffsetLeft = Math.round($target.offset().left + getWidth($target) / 2 - getWidth($arrow) / 2);

            assert.equal($arrow.offset().top, arrowOffsetTop, 'popover arrow positioned at the bottom of the target vertically');
            assert.equal($arrow.offset().left, arrowOffsetLeft, 'popover arrow positioned at the center of the target horizontally');
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('arrow bottom left position', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $target = $('#where');
            const popover = new Popover($('#what'), {
                target: $target,
                visible: true,
                width: 70,
                height: 70,
                position: { at: 'bottom left', my: 'top left' }
            });
            const $content = popover.$content();

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const arrowOffsetTop = $target.offset().top + getHeight($target);
            const arrowOffsetLeft = Math.round($content.offset().left + (getOuterWidth($content) - getWidth($arrow)) / 2);

            assert.equal($arrow.offset().top, arrowOffsetTop, 'arrow top offset');
            assert.equal($arrow.offset().left, arrowOffsetLeft, 'arrow left offset');

        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('arrow right top position', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $target = $('#where');
            const popover = new Popover($('#what'), {
                target: $target,
                width: 70,
                height: 70,
                visible: true,
                position: { at: 'right top', my: 'left top' }
            });
            const $content = popover.$content();

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const arrowOffsetTop = Math.round($content.offset().top + (getOuterHeight($content) - getHeight($arrow)) / 2);
            const arrowOffsetLeft = $target.offset().left + getWidth($target);

            assert.equal($arrow.offset().top, arrowOffsetTop, 'arrow top offset');
            assert.equal($arrow.offset().left, arrowOffsetLeft, 'arrow left offset');

        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('"arrowPosition" option affects real arrow position', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $target = $('#where');

            new Popover($('#what'), {
                target: $target,
                width: 70,
                height: 70,
                visible: true,
                position: { at: 'right top', my: 'left top' },
                arrowPosition: 'start',
                arrowOffset: 10
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const $content = wrapper().find(`.${OVERLAY_CONTENT_CLASS}`);
            const arrowOffsetTop = $content.offset().top + 10;

            assert.equal($arrow.offset().top, arrowOffsetTop, 'arrow top offset is correct');

        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('arrow should be always attached to popover', function(assert) {
        fixtures.simple.create();
        try {
            const $target = $('#where');
            const popover = new Popover($('#what'), {
                target: $target,
                width: 50,
                height: 50,
                visible: true
            });
            const $arrow = $(`.${POPOVER_ARROW_CLASS}`);
            const $content = $(`.${POPUP_CONTENT_CLASS}`);

            const positions = [
                { at: 'right top', my: 'left bottom' },
                { at: 'right bottom', my: 'left top' },
                { at: 'left top', my: 'right bottom' },
                { at: 'left bottom', my: 'right top' }
            ];

            $.each(positions, function(_, position) {
                const contentLeft = $content.offset().left;
                const contentRight = contentLeft + getOuterWidth($content);
                const arrowLeft = $arrow.offset().left;
                const arrowRight = arrowLeft + getOuterWidth($arrow);

                popover.option('position', position);
                assert.ok(arrowLeft >= contentLeft && arrowRight <= contentRight, 'arrow is between left and right popover side');
            });
        } finally {
            fixtures.simple.drop();
        }
    });

    const testPopoverDisplaySide = function(positionConfig, targetSide) {
        QUnit.test('popover with position config ' + JSON.stringify(positionConfig) + ' should be shown on ' + targetSide, function(assert) {
            fixtures.frameAdapted.create();
            try {
                const $target = $('#where');

                new Popover($('#what'), {
                    target: $target,
                    width: 10,
                    height: 10,
                    visible: true,
                    position: positionConfig
                });

                assert.ok(wrapper().hasClass('dx-position-' + targetSide), 'class attached');
            } finally {
                fixtures.frameAdapted.drop();
            }
        });
    };

    testPopoverDisplaySide({ my: 'left top', at: 'left bottom' }, 'bottom');
    testPopoverDisplaySide({ my: 'right top', at: 'right bottom' }, 'bottom');
    testPopoverDisplaySide({ my: 'right top', at: 'center bottom' }, 'bottom');
    testPopoverDisplaySide({ my: 'top center', at: 'top center' }, 'bottom');
    testPopoverDisplaySide({ my: 'left bottom', at: 'left top' }, 'top');
    testPopoverDisplaySide({ my: 'right bottom', at: 'right top' }, 'top');
    testPopoverDisplaySide({ my: 'center bottom', at: 'right top' }, 'top');
    testPopoverDisplaySide({ my: 'bottom center', at: 'bottom center' }, 'top');
    testPopoverDisplaySide({ my: 'right top', at: 'left top' }, 'left');
    testPopoverDisplaySide({ my: 'right bottom', at: 'left bottom' }, 'left');
    testPopoverDisplaySide({ my: 'right center', at: 'left bottom' }, 'left');
    testPopoverDisplaySide({ my: 'left top', at: 'right top' }, 'right');
    testPopoverDisplaySide({ my: 'left bottom', at: 'right bottom' }, 'right');
    testPopoverDisplaySide({ my: 'left center', at: 'right bottom' }, 'right');
    testPopoverDisplaySide({ my: 'left center', at: 'left center' }, 'right');
    testPopoverDisplaySide({ my: 'right center', at: 'right center' }, 'left');

    QUnit.test('popover with position config should position arrow correctly', function(assert) {
        fixtures.frameAdapted.create();
        try {
            const $target = $('#where');
            new Popover($('#what'), {
                target: $target,
                width: 10,
                height: 10,
                visible: true,
                position: {
                    my: 'left top',
                    at: 'left bottom'
                }
            });

            assert.ok(wrapper().find('.' + POPOVER_ARROW_CLASS).offset().top >= $target.offset().top + getOuterHeight($target), 'arrow positioned correctly');
        } finally {
            fixtures.frameAdapted.drop();
        }
    });

    QUnit.test('arrow position inside of target', function(assert) {
        fixtures.frameAdapted.create();
        try {
            const $target = $('#where');
            const popover = new Popover($('#what'), {
                target: $target,
                width: 50,
                height: 50,
                animation: null,
                visible: true,
                position: { at: 'top', my: 'top', boundaryOffset: '0 0' }
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);

            assert.equal($arrow.offset().top, $target.offset().top, 'arrow top position is correct');

            popover.option('position', { at: 'bottom', my: 'bottom', boundaryOffset: '0 0' });
            assert.equal($arrow.offset().top + getOuterHeight($arrow), $target.offset().top + getOuterHeight($target), 'arrow bottom position is correct');

            popover.option('position', { at: 'left', my: 'left', boundaryOffset: '0 0' });
            assert.equal($arrow.offset().left, $target.offset().left, 'arrow left position is correct');

            popover.option('position', { at: 'right', my: 'right', boundaryOffset: '0 0' });
            assert.equal($arrow.offset().left + getOuterWidth($arrow), $target.offset().left + getOuterWidth($target), 'arrow right position is correct');
        } finally {
            fixtures.frameAdapted.drop();
        }
    });

    QUnit.test('arrow position should be correct if content is flipped', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $target = $('#where');
            const popover = new Popover($('#what'), {
                target: $target,
                height: 90,
                width: 90,
                position: {
                    my: 'bottom',
                    at: 'top',
                    of: $target,
                    collision: 'flip flip'
                }
            });

            popover.show();

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const $content = wrapper().find(`.${POPUP_CONTENT_CLASS}`);

            assert.equal($arrow.offset().top, $target.offset().top + getOuterHeight($target), 'arrow rendered correctly');
            assert.equal($content.offset().top, $target.offset().top + getOuterHeight($target) + getOuterHeight($arrow), 'content rendered correctly');
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });
});

QUnit.module('content positioning', () => {
    QUnit.test('content position', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                animation: null,
                width: 50,
                height: 50,
                visible: true
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const $content = wrapper().find(`.${POPUP_CONTENT_CLASS}`);

            const contentOffsetTop = $arrow.offset().top + getHeight($arrow);
            const contentOffsetLeft = Math.round($target.offset().left + getWidth($target) / 2 - getOuterWidth($content) / 2);

            assert.equal($content.offset().top, contentOffsetTop, 'popover content positioned at the bottom of the arrow vertically');
            assert.equal($content.offset().left, contentOffsetLeft, 'popover content positioned at the center of the arrow horizontally');
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('Popover should be positioned correctly on the target right side when target is inside of svg (T891214)', function(assert) {
        fixtures.svg.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                position: {
                    my: 'left',
                    at: 'right'
                },
                // height: 40,
                target: $target,
                animation: null,
                visible: true
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const $content = wrapper().find(`.${POPUP_CONTENT_CLASS}`);
            const targetRect = getBoundingRect($target.get(0));

            const contentOffsetTop = Math.round($target.offset().top + targetRect.height / 2 - getOuterHeight($content) / 2);
            const contentOffsetLeft = Math.round($target.offset().left + targetRect.width + getWidth($arrow));
            const arrowOffsetTop = Math.round($target.offset().top + targetRect.height / 2 - getHeight($arrow) / 2);
            const arrowOffsetLeft = Math.round($target.offset().left + targetRect.width);

            assert.strictEqual($content.offset().top, contentOffsetTop, 'popover content top offset is correct');
            assert.strictEqual($content.offset().left, contentOffsetLeft, 'popover content left offset is correct');
            assert.strictEqual($arrow.offset().top, arrowOffsetTop, 'arrow offset top is correct');
            assert.strictEqual($arrow.offset().left, arrowOffsetLeft, 'arrow offset left is correct');
        } finally {
            fixtures.svg.drop();
        }
    });

    QUnit.test('Popover should be positioned correctly on the target bottom when target is inside of svg (T891214)', function(assert) {
        fixtures.svg.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                position: {
                    my: 'top',
                    at: 'bottom'
                },
                target: $target,
                animation: null,
                visible: true
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const $content = wrapper().find(`.${POPUP_CONTENT_CLASS}`);
            const targetRect = getBoundingRect($target.get(0));

            const contentOffsetTop = Math.round($target.offset().top + targetRect.height + getOuterHeight($arrow));
            const contentOffsetLeft = Math.round($target.offset().left + targetRect.width / 2 - getOuterWidth($content) / 2);
            const arrowOffsetTop = Math.round($target.offset().top + targetRect.height);
            const arrowOffsetLeft = Math.round($target.offset().left + targetRect.width / 2 - getWidth($arrow) / 2);

            assert.strictEqual($content.offset().top, contentOffsetTop, 'popover content top offset is correct');
            assert.strictEqual($content.offset().left, contentOffsetLeft, 'popover content left offset is correct');
            assert.strictEqual($arrow.offset().top, arrowOffsetTop, 'arrow offset top is correct');
            assert.strictEqual($arrow.offset().left, arrowOffsetLeft, 'arrow offset left is correct');
        } finally {
            fixtures.svg.drop();
        }
    });

    QUnit.test('content left bottom position', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                width: 70,
                height: 70,
                animation: null,
                visible: true,
                position: { at: 'bottom left', my: 'top left', boundaryOffset: '0 0' }
            });

            const $popupContent = wrapper().find(`.${POPUP_CONTENT_CLASS}`);
            const $overlayContent = wrapper().find(`.${OVERLAY_CONTENT_CLASS}`);
            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);

            assert.equal($overlayContent.offset().left, 0, 'popover content left offset');
            assert.equal($popupContent.offset().top, getHeight($target) + getHeight($arrow), 'popover content top offset');
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('content left bottom position with boundaryOffset', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                width: 70,
                height: 70,
                animation: null,
                visible: true,
                position: { at: 'bottom left', my: 'top left', boundaryOffset: '25 25', collision: 'fit' }
            });

            const $popupContent = wrapper().find(`.${POPUP_CONTENT_CLASS}`);
            const $overlayContent = wrapper().find(`.${OVERLAY_CONTENT_CLASS}`);
            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);

            assert.equal($overlayContent.offset().left, 25, 'popover content left offset');
            assert.equal($popupContent.offset().top, getHeight($target) + getHeight($arrow), 'popover content top offset');
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('content right top position', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                width: 70,
                height: 70,
                animation: null,
                visible: true,
                position: { at: 'right top', my: 'left top', boundaryOffset: '0 0' }
            });

            const $popupContent = wrapper().find(`.${POPUP_CONTENT_CLASS}`);
            const $overlayContent = wrapper().find(`.${OVERLAY_CONTENT_CLASS}`);
            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);

            assert.equal($popupContent.offset().left, getWidth($target) + getWidth($arrow), 'popover content left offset');
            assert.equal($overlayContent.offset().top, 0, 'popover content top offset');
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('content right top position with boundaryOffset', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                width: 70,
                height: 70,
                animation: null,
                visible: true,
                position: { at: 'right top', my: 'left top', boundaryOffset: '20 20', collision: 'fit' }
            });

            const $popupContent = wrapper().find(`.${POPUP_CONTENT_CLASS}`);
            const $overlayContent = wrapper().find(`.${OVERLAY_CONTENT_CLASS}`);
            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);

            assert.equal($popupContent.offset().left, getWidth($target) + getWidth($arrow), 'popover content left offset');
            assert.equal($overlayContent.offset().top, 20, 'popover content top offset');
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('content position considering fit option', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');
            new Popover($popover, {
                target: $target,
                width: 800,
                height: 50,
                animation: null,
                visible: true
            });

            const $content = wrapper().find(`.${OVERLAY_CONTENT_CLASS}`);

            assert.equal($content.offset().left, 10, 'popover content positioned considering fit option');
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('content must not overlap bottom buttons (B252748)', function(assert) {
        fixtures.collisionBottomLeft.create();
        try {
            const popover = new Popover($('#what'), {
                target: $('#where'),
                visible: true,
                toolbarItems: [{ shortcut: 'cancel' }, { shortcut: 'clear' }, { shortcut: 'done' }],
                height: 100,
                width: 50
            });
            const $popoverContent = popover.$content();
            const $popoverBottom = popover.bottomToolbar();

            popover.show().done(function() {
                assert.equal($popoverBottom.offset().top, $popoverContent.offset().top + getOuterHeight($popoverContent, true), 'content does not overlap bottom buttons');
            });
        } finally {
            fixtures.collisionBottomLeft.drop();
        }
    });

    QUnit.test('content must not overlap bottom toolbar after popover size change', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $where = $('#where');
            const $popover = $('#what');
            const popover = new Popover($popover, {
                target: $where,
                visible: true,
                toolbarItems: [{ toolbar: 'bottom', location: 'center', template: $('<div>').css('height', '30px') }],
                height: 100,
                position: {
                    my: 'top center',
                    at: 'bottom center',
                    collision: 'fit'
                }
            });
            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            const $popoverContent = popover.$content();
            const $popoverBottom = popover.$wrapper().find('.dx-popup-bottom');

            $where.css('top', getHeight($(window)) - getHeight($where) - getHeight($overlayContent));
            popover.repaint();

            popover.show().done(function() {
                assert.equal(getOuterHeight($popoverContent) + getOuterHeight($popoverBottom, true), getHeight($overlayContent), 'content does not overlap bottom buttons');
            });
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('content position inside of target', function(assert) {
        fixtures.frameAdapted.create();
        try {
            const $target = $('#where');
            const popover = new Popover($('#what'), {
                target: $target,
                width: 50,
                height: 50,
                animation: null,
                visible: true,
                position: { at: 'top', my: 'top', boundaryOffset: '0 0' }
            });

            const $content = wrapper().find(`.${POPUP_CONTENT_CLASS}`);
            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);

            assert.equal($content.offset().top - getOuterHeight($arrow), $target.offset().top, 'popover top position is correct');

            popover.option('position', { at: 'bottom', my: 'bottom', boundaryOffset: '0 0' });
            assert.equal($content.offset().top + getOuterHeight($content) + getOuterHeight($arrow), $target.offset().top + getOuterHeight($target), 'popover bottom position is correct');

            popover.option('position', { at: 'left', my: 'left', boundaryOffset: '0 0' });
            assert.equal($content.offset().left - getOuterWidth($arrow), $target.offset().left, 'popover left position is correct');

            popover.option('position', { at: 'right', my: 'right', boundaryOffset: '0 0' });
            assert.equal($content.offset().left + getOuterWidth($content) + getOuterWidth($arrow), $target.offset().left + getOuterWidth($target), 'popover right position is correct');
        } finally {
            fixtures.frameAdapted.drop();
        }
    });

    QUnit.test('content should be positioned taking into account arrow size after popover content dimension change (T1123018)', function(assert) {
        fixtures.collisionTopLeft.create();

        const timeToWaitResizeObserver = 50;
        const repositionOnOpeningIsDone = assert.async();
        const repositionOnDraggingIsDone = assert.async();

        const $target = $('#where');
        const $popover = $('#what');
        const $popoverContent = $('<div>')
            .attr('id', 'content')
            .height(100)
            .width(200);

        new Popover($popover, {
            visible: true,
            target: $target,
            contentTemplate: () => $popoverContent,
        });

        const $popupContent = wrapper().find(`.${POPUP_CONTENT_CLASS}`);
        const $arrow = wrapper().find(`.${POPOVER_ARROW_CLASS}`);

        setTimeout(() => {
            $popoverContent.height(200);
            setTimeout(() => {
                const expectedContentTop = getHeight($target) + getHeight($arrow);
                assert.strictEqual($popupContent.offset().top, expectedContentTop, 'popover content top offset is correct');

                fixtures.collisionTopLeft.drop();
                repositionOnDraggingIsDone();
            }, timeToWaitResizeObserver);
            repositionOnOpeningIsDone();
        }, timeToWaitResizeObserver);
    });
});

QUnit.module('positioning', () => {
    QUnit.test('position of popover with high content', function(assert) {
        fixtures.collisionBottomLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                animation: null,
                visible: true,
                position: 'bottom',
                height: 3000
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const $content = wrapper().find(`.${POPUP_CONTENT_CLASS}`);
            const arrowOffsetTop = $target.offset().top - getHeight($arrow);

            assert.equal($arrow.offset().top, arrowOffsetTop, 'arrow position above target');
            assert.equal($content[0].getBoundingClientRect().bottom, arrowOffsetTop, 'content position above arrow');
        } finally {
            fixtures.collisionBottomLeft.drop();
        }
    });

    QUnit.test('position of popover with wide content', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                animation: null,
                visible: true,
                position: 'right',
                popupWidth: 10000
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const $content = wrapper().find(`.${POPUP_CONTENT_CLASS}`);
            const arrowOffsetLeft = $target.offset().left + getOuterWidth($target);
            const contentOffsetLeft = arrowOffsetLeft + getWidth($arrow);

            assert.equal($arrow.offset().left, arrowOffsetLeft, 'arrow right position');
            assert.equal($content.offset().left, contentOffsetLeft, 'content right position');
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('popover is placed above target', function(assert) {
        fixtures.simple.create();
        try {
            const $popover = $('#what');
            const $target = $('#where');

            new Popover($popover, {
                target: $target,
                animation: null,
                visible: true,
                position: { my: 'bottom center', at: 'top center' }
            });

            const elements = getElementsPositionAndSize($popover, $target);
            const target = elements.target;
            const arrow = elements.arrow;
            const content = elements.popupContent;

            assert.equal(parseInt(arrow.offsetTop + arrow.height, 10), parseInt(target.offsetTop, 10), 'arrow top is OK');
            assert.equal(parseInt(arrow.offsetLeft + arrow.width / 2, 10), parseInt(target.offsetLeft + target.width / 2, 10), 'arrow left is OK');
            assert.equal(content.offsetTop, arrow.offsetTop - content.height, 'content top is OK');
            assert.equal(content.offsetLeft + parseInt(content.outerWidth / 2, 10), arrow.offsetLeft + parseInt(arrow.width / 2, 10), 'content left is OK');

        } finally {
            fixtures.simple.drop();
        }
    });

    QUnit.test('popover rendering with position.of and target options', function(assert) {
        fixtures.simple.create();

        try {
            const $popover = $('#what');
            const $target = $('#where');

            new Popover($popover, {
                target: $target,
                animation: null,
                visible: true,
                position: { my: 'bottom center', at: 'top center', of: $target }
            });

            const elements = getElementsPositionAndSize($popover, $target);
            const target = elements.target;
            const arrow = elements.arrow;
            const content = elements.popupContent;

            assert.equal(parseInt(arrow.offsetTop + arrow.height, 10), parseInt(target.offsetTop, 10), 'arrow top is OK');
            assert.equal(parseInt(arrow.offsetLeft + arrow.width / 2, 10), parseInt(target.offsetLeft + target.width / 2, 10), 'arrow left is OK');
            assert.equal(content.offsetTop, arrow.offsetTop - content.height, 'content top is OK');
            assert.equal(content.offsetLeft + parseInt(content.outerWidth / 2, 10), arrow.offsetLeft + parseInt(arrow.width / 2, 10), 'content left is OK');
        } finally {
            fixtures.simple.drop();
        }
    });

    QUnit.test('popover shading should cover all window including scrolled space (T945429)', function(assert) {
        fixtures.simple.create();
        let $scrollElement;

        try {
            const $popover = $('#what');
            const $target = $('#where');

            $scrollElement = $('<div>')
                .css('height', '2000px')
                .appendTo('body');

            new Popover($popover, {
                target: $target,
                visible: true,
                shading: true
            });

            const $shader = $('.dx-overlay-shader');

            assert.roughEqual(getHeight($shader), getHeight($(window)), 1.01, 'shader height is equal to window height');
            assert.roughEqual(getWidth($shader), getWidth($(window)), 1.01, 'shader width is equal to window width');
        } finally {
            $scrollElement.remove();
            fixtures.simple.drop();
        }
    });

    QUnit.test('popover is placed on the left of target', function(assert) {
        fixtures.simple.create();
        try {
            const $popover = $('#what');
            const $target = $('#where');

            new Popover($popover, {
                target: $target,
                animation: null,
                visible: true,
                position: { my: 'right center', at: 'left center' }
            });

            const elements = getElementsPositionAndSize($popover, $target);
            const target = elements.target;
            const arrow = elements.arrow;
            const content = elements.content;
            const popupContent = elements.popupContent;

            assert.equal(parseInt(arrow.offsetTop + arrow.height / 2, 10), parseInt(target.offsetTop + target.height / 2, 10), 'arrow top is OK');
            assert.equal(arrow.offsetLeft + arrow.width, target.offsetLeft, 'arrow left is OK');
            assert.equal(parseInt(content.offsetTop + content.height / 2, 10), parseInt(arrow.offsetTop + arrow.height / 2, 10), 'content top is OK');
            assert.equal(popupContent.offsetLeft, arrow.offsetLeft - popupContent.outerWidth, 'content left is OK');

        } finally {
            fixtures.simple.drop();
        }
    });

    QUnit.test('popover is placed on the right of target', function(assert) {
        fixtures.simple.create();
        try {
            const $popover = $('#what');
            const $target = $('#where');

            new Popover($popover, {
                target: $target,
                animation: null,
                visible: true,
                position: { my: 'left center', at: 'right center' }
            });

            const elements = getElementsPositionAndSize($popover, $target);
            const target = elements.target;
            const arrow = elements.arrow;
            const content = elements.content;
            const popupContent = elements.popupContent;

            assert.equal(parseInt(arrow.offsetTop + arrow.height / 2, 10), parseInt(target.offsetTop + target.height / 2, 10), 'arrow top is OK');
            assert.equal(arrow.offsetLeft, target.offsetLeft + target.width, 'arrow left is OK');
            assert.equal(parseInt(content.offsetTop + content.height / 2, 10), parseInt(arrow.offsetTop + arrow.height / 2, 10), 'content top is OK');
            assert.equal(popupContent.offsetLeft, arrow.offsetLeft + arrow.width, 'content left is OK');

        } finally {
            fixtures.simple.drop();
        }
    });

    QUnit.test('popover should not change its position option during rendering', function(assert) {
        try {
            fixtures.simple.create();

            const popover = new Popover($('#what'), {
                target: $('#where'),
                visible: true,
                position: { my: 'left center', at: 'right center' }
            });

            assert.strictEqual(popover.option('position.of'), undefined, 'position was not changed');
        } finally {
            fixtures.simple.drop();
        }
    });
});

QUnit.module('flipping', () => {
    QUnit.test('flip for arrow and content', function(assert) {
        fixtures.collisionBottomLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                height: getHeight($target),
                animation: null,
                visible: true
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const $content = wrapper().find(`.${POPUP_CONTENT_CLASS}`);

            const arrowOffsetTop = $target.offset().top - getHeight($arrow);

            assert.equal($arrow.offset().top, arrowOffsetTop, 'arrow position above target');
            assert.equal($content[0].getBoundingClientRect().bottom, arrowOffsetTop, 'content position above arrow');
        } finally {
            fixtures.collisionBottomLeft.drop();
        }
    });

    QUnit.test('vertical offset is mirrored when popover is flipped', function(assert) {
        fixtures.collisionBottomLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                height: getHeight($target),
                animation: null,
                visible: true,
                position: {
                    my: 'top center',
                    at: 'bottom center',
                    offset: '0 10'
                }
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const $content = wrapper().find(`.${POPUP_CONTENT_CLASS}`);

            const arrowOffsetTop = $target.offset().top - getHeight($arrow) - 10;

            assert.equal($arrow.offset().top, arrowOffsetTop, 'arrow position above target');
            assert.equal($content[0].getBoundingClientRect().bottom, arrowOffsetTop, 'content position above arrow');
        } finally {
            fixtures.collisionBottomLeft.drop();
        }
    });

    QUnit.test('horizontal offset is mirrored when popover is flipped', function(assert) {
        fixtures.collisionBottomLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                height: 40,
                animation: null,
                visible: true,
                position: {
                    collision: 'flip',
                    my: 'right center',
                    at: 'left center',
                    offset: '10 0'
                }
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const $content = wrapper().find(`.${POPUP_CONTENT_CLASS}`);

            const arrowOffsetLeft = $target.offset().left + getOuterWidth($target) - 10;
            const contentOffsetLeft = $arrow.offset().left + getOuterWidth($arrow);

            assert.equal($arrow.offset().left, arrowOffsetLeft, 'arrow position above target');
            assert.equal($content.offset().left, contentOffsetLeft, 'content position above arrow');
        } finally {
            fixtures.collisionBottomLeft.drop();
        }
    });

    QUnit.test('popover should be flipped only by necessary axis', function(assert) {
        fixtures.collisionBottomLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                height: 40,
                animation: null,
                visible: true,
                position: {
                    my: 'right bottom',
                    at: 'left top',
                    offset: '10 0'
                }
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const $content = wrapper().find(`.${OVERLAY_CONTENT_CLASS}`);

            assert.ok($content.offset().top + getOuterHeight($arrow) < $target.offset().top, 'popover is not flipped vertically');
        } finally {
            fixtures.collisionBottomLeft.drop();
        }
    });

    QUnit.test('flip for arrow and content when content height less than target height', function(assert) {
        fixtures.collisionBottomLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                height: getHeight($target) - 15,
                animation: null,
                visible: true
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const $content = wrapper().find(`.${POPUP_CONTENT_CLASS}`);

            assert.equal($content[0].getBoundingClientRect().bottom, $arrow.offset().top, 'content position above arrow');
        } finally {
            fixtures.collisionBottomLeft.drop();
        }
    });

    QUnit.test('flip arrow with content when there is enough space for arrow but not for content', function(assert) {
        fixtures.collisionBottomLeft.create();
        try {
            const popoverHeight = 20;
            const $target = $('#where');
            const $popover = $('#what');

            $target.css({
                bottom: popoverHeight,
                height: 'initial'
            });

            new Popover($popover, {
                target: $target,
                height: popoverHeight,
                animation: null,
                visible: true
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const $overlayContent = wrapper().find(`.${OVERLAY_CONTENT_CLASS}`);
            const arrowOffsetTop = $target.offset().top - getHeight($arrow);
            const overlayContentBorderWidth = parseInt($overlayContent.css('borderBottomWidth'));
            const contentOffsetTop = arrowOffsetTop + overlayContentBorderWidth - getOuterHeight($overlayContent);

            assert.equal($arrow.offset().top, arrowOffsetTop, 'arrow position above target');
            assert.equal($overlayContent.offset().top, contentOffsetTop, 'content position above arrow');
        } finally {
            fixtures.collisionBottomLeft.drop();
        }
    });

    QUnit.test('arrow flipping', function(assert) {
        fixtures.collisionBottomLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                height: 20,
                animation: null,
                visible: true
            });

            assert.ok(wrapper().hasClass('dx-position-top'), 'arrow has flipping css class');
        } finally {
            fixtures.collisionBottomLeft.drop();
        }
    });

    QUnit.test('flipping with top position', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                height: 20,
                animation: null,
                visible: true,
                position: { my: 'bottom center', at: 'top center' }
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);

            assert.ok(wrapper().hasClass('dx-position-bottom'), 'arrow has flipping css class');
            assert.equal($arrow.offset().top, getHeight($target));
            assert.equal($(`.${POPUP_CONTENT_CLASS}`).offset().top, getHeight($target) + getHeight($arrow));
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('flipping with bottom position', function(assert) {
        fixtures.collisionBottomLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                height: 20,
                animation: null,
                visible: true
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);

            const arrowOffsetTop = getHeight($(window)) - getHeight($target) - getHeight($arrow);
            const overlayContentBorderWidth = parseInt($overlayContent.css('borderBottomWidth'));
            const overlayContentOffsetTop = arrowOffsetTop + overlayContentBorderWidth - getOuterHeight($overlayContent);

            assert.ok(wrapper().hasClass('dx-position-top'), 'arrow has flipping css class');
            assert.equal($arrow.offset().top, arrowOffsetTop);
            assert.equal($overlayContent.offset().top, overlayContentOffsetTop);

        } finally {
            fixtures.collisionBottomLeft.drop();
        }
    });

    QUnit.test('flipping with left position', function(assert) {
        fixtures.collisionBottomLeft.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                width: 200,
                animation: null,
                visible: true,
                position: { my: 'right center', at: 'left center', collision: 'flip' }
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);

            assert.ok(wrapper().hasClass('dx-position-right'), 'arrow has flipping css class');
            assert.equal($arrow.offset().left, getWidth($target));

            assert.equal($(`.${POPUP_CONTENT_CLASS}`).offset().left, getWidth($target) + getWidth($arrow));

        } finally {
            fixtures.collisionBottomLeft.drop();
        }
    });

    QUnit.test('flipping with right position', function(assert) {
        fixtures.collisionBottomRight.create();
        try {
            const $target = $('#where');
            const $popover = $('#what');

            new Popover($popover, {
                target: $target,
                width: 200,
                animation: null,
                visible: true,
                position: { my: 'left center', at: 'right center', collision: 'flip' }
            });

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);

            assert.ok(wrapper().hasClass('dx-position-left'), 'arrow has flipping css class');
            assert.equal($arrow.offset().left, getWidth($(window)) - getWidth($target) - getWidth($arrow));
            assert.equal($(`.${POPUP_CONTENT_CLASS}`).offset().left, getWidth($(window)) - getWidth($target) - getWidth($arrow) - getOuterWidth($(`.${POPUP_CONTENT_CLASS}`)));

        } finally {
            fixtures.collisionBottomRight.drop();
        }
    });
});

QUnit.module('animation', () => {
    QUnit.test('content position with animation type = slide', function(assert) {
        fixtures.collisionTopLeft.create();
        fx.off = true;
        try {
            const $target = $('#where');
            const $popover = $('#what');
            const popover = new Popover($popover, {
                target: $target,
                animation: {
                    show: { type: 'slide', from: { opacity: 1, top: -100 }, to: { top: 0 } },
                    hide: { type: 'slide', from: { top: 0 }, to: { top: -100 } }
                },
                width: 50,
                height: 50,
                visible: false
            });

            popover.option('visible', true);
            popover.option('visible', false);
            popover.option('visible', true);

            const $arrow = wrapper().find('.' + POPOVER_ARROW_CLASS);
            const arrowOffsetTop = $target.offset().top + getHeight($target);
            const arrowOffsetLeft = Math.round($target.offset().left + getWidth($target) / 2 - getWidth($arrow) / 2);

            assert.equal($arrow.offset().top, arrowOffsetTop, 'popover arrow positioned at the bottom of the target vertically');
            assert.equal($arrow.offset().left, arrowOffsetLeft, 'popover arrow positioned at the center of the target horizontally');
        } finally {
            fx.off = false;
            fixtures.collisionTopLeft.drop();
        }
    });
});

QUnit.module('behavior', () => {
    QUnit.test('close on outside click', function(assert) {
        fixtures.collisionTopLeft.create();
        try {
            const $popover = $('#what');
            const $target = $('#where');

            new Popover($popover, {
                target: $target,
                animation: null,
                visible: true
            });

            const $content = wrapper().find(`.${OVERLAY_CONTENT_CLASS}`);

            pointerMock($target)
                .start()
                .wait(600)
                .click();

            assert.ok($content.is(':visible'), 'content is visible when click on target element');

            pointerMock($(`.${POPUP_CONTENT_CLASS}`, $content))
                .start()
                .wait(600)
                .click();

            assert.ok($content.is(':visible'), 'content is visible when click on content');

            pointerMock($(document))
                .start()
                .wait(600)
                .click();

            assert.ok($content.is(':hidden'), 'content is hidden');
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('popover should be hidden on position.of parents scroll', function(assert) {
        fixtures.collisionTopLeft.create();

        try {
            const positionOfElement = $('<div>').appendTo('#where');
            const popover = $('#what').dxPopover({
                hideOnParentScroll: true,
                visible: true,
                animation: null,
                'position.of': positionOfElement,
            }).dxPopover('instance');

            $('#where').triggerHandler('scroll');

            assert.strictEqual(popover.option('visible'), false, 'popover was hidden');
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.test('popover should be visible on start when visible and deferRendering is false', function(assert) {
        fixtures.collisionTopLeft.create();

        try {
            const popover = new Popover($('#what'), { visible: false, deferRendering: false });
            assert.ok(popover.$content().is(':hidden'));
        } finally {
            fixtures.collisionTopLeft.drop();
        }
    });

    QUnit.module('show "W0018" warning when "shading" is true and "hideEvent" is set', {
        beforeEach: function() {
            fixtures.simple.create();
            this.$target = $('#where');
            this.$popover = $('#what');
            this.stub = sinon.stub(uiErrors, 'log');
            this.popover = new Popover(this.$popover, {
                target: this.$target,
                hideEvent: 'mouseleave',
                shading: true,
            });
        },
        afterEach: function() {
            fixtures.simple.drop();
            this.stub.restore();
        }
    }, () => {
        QUnit.test('on init', function(assert) {
            assert.ok(this.stub.calledOnce, 'the log method is called once');
            assert.strictEqual(this.stub.lastCall.args[0], 'W1020');
        });

        QUnit.test('at runtime', function(assert) {
            this.popover.option('hideEvent', 'click');

            assert.strictEqual(this.stub.callCount, 2, 'the log method is called twice');
            assert.strictEqual(this.stub.lastCall.args[0], 'W1020');
        });

        QUnit.test('at runtime to null', function(assert) {
            this.popover.option('hideEvent', null);

            assert.ok(this.stub.calledOnce, 'the log method is called once');
            assert.strictEqual(this.stub.lastCall.args[0], 'W1020');
        });
    });
});

QUnit.module('position offset', {
    beforeEach: function() {
        fixtures.simple.create();
        this.$target = $('#where').width(30).height(30);
        this.$popover = $('#what');
        this.popover = new Popover(this.$popover, {
            target: this.$target,
            animation: null,
            width: 22,
            height: 22,
            visible: true
        });

        fx.off = true;
    },
    afterEach: function() {
        fixtures.simple.drop();
        fx.off = false;
    }
}, () => {
    QUnit.test('right offset from the target container', function(assert) {
        this.popover.option('position', { my: 'left', at: 'right center', offset: '5 5' });
        const elements = getElementsPositionAndSize(this.$popover, this.$target);
        const content = elements.content;
        const popupContent = elements.popupContent;
        const target = elements.target;
        const arrow = elements.arrow;

        assert.equal(Math.round(arrow.offsetLeft - target.offsetLeft - target.width), 5, 'arrow with left offset is OK');
        assert.equal(Math.round(arrow.offsetTop - target.offsetTop + (arrow.height - target.height) / 2), 5, 'arrow with top offset is OK');

        assert.equal(Math.round(popupContent.offsetLeft - (target.offsetLeft + target.width + arrow.width)), 5, 'content with left offset is OK');
        assert.equal(Math.round(content.offsetTop - (target.offsetTop + (target.height - content.height) / 2)), 5, 'content with top offset is OK');
    });

    QUnit.test('left offset from the target container', function(assert) {
        this.popover.option('position', { my: 'right', at: 'left center', offset: '-5 -5' });
        const elements = getElementsPositionAndSize(this.$popover, this.$target);
        const content = elements.content;
        const popupContent = elements.popupContent;
        const target = elements.target;
        const arrow = elements.arrow;

        assert.equal(Math.round(target.offsetLeft - arrow.offsetLeft - arrow.width), 5, 'arrow with right offset is OK');
        assert.roughEqual(Math.round(arrow.offsetTop - (target.offsetTop + (target.height - arrow.height) / 2)), -5, 1.01, 'arrow with bottom offset is OK');

        assert.equal(Math.round(target.offsetLeft - (popupContent.offsetLeft + popupContent.outerWidth + arrow.width)), 5, 'content with right offset is OK');
        assert.equal(Math.round(target.offsetTop + (target.height - content.height) / 2 - content.offsetTop), 5, 'content with top offset is OK');
    });

    QUnit.test('top offset from the target container', function(assert) {
        this.popover.option('position', { my: 'bottom', at: 'top center', offset: '0 -5' });
        const elements = getElementsPositionAndSize(this.$popover, this.$target);
        const popupContent = elements.popupContent;
        const target = elements.target;
        const arrow = elements.arrow;

        assert.equal(Math.round(target.offsetLeft + target.width / 2) - (arrow.offsetLeft + arrow.width / 2), 0, 'arrow with bottom offset is OK');
        assert.equal(Math.round(target.positionTop - (arrow.offsetTop + arrow.height)), 5, 'arrow with bottom offset is OK');

        assert.equal(Math.round(target.offsetLeft + target.width / 2 - (popupContent.offsetLeft + popupContent.outerWidth / 2)), 0, 'content with bottom offset is OK');
        assert.equal(Math.round(target.positionTop - (popupContent.offsetTop + popupContent.height + arrow.height)), 5, 'content with bottom offset is OK');
    });

    QUnit.test('bottom offset from the target container', function(assert) {
        this.popover.option('position', { my: 'top', at: 'bottom center', offset: '0 5' });
        const elements = getElementsPositionAndSize(this.$popover, this.$target);
        const popupContent = elements.popupContent;
        const target = elements.target;
        const arrow = elements.arrow;

        assert.equal(Math.round((arrow.offsetLeft + arrow.width / 2) - target.offsetLeft - target.width / 2), 0, 'arrow with top offset is OK');
        assert.equal(Math.round(arrow.offsetTop - target.positionTop - target.height), 5, 'arrow with top offset is OK');

        assert.equal(Math.round(target.offsetLeft + target.width / 2 - popupContent.offsetLeft - popupContent.outerWidth / 2), 0, 'content with top offset is OK');
        assert.equal(Math.round(popupContent.offsetTop - arrow.height - target.height - target.offsetTop), 5, 'content with top offset is OK');
    });

    QUnit.test('animation of popover should run correctly when the "animation.show.to.position" is not set', function(assert) {

        const $target = $('#where');

        positionAtWindowCenter($target);

        const popoverPosition = {
            my: 'top center',
            at: 'bottom center'
        };

        const animationOptions = {
            show: {
                type: 'slide',
                duration: 1000,
                from: {
                    opacity: 0,
                    top: '+=50'
                },
                to: {
                    opacity: 1
                }
            }
        };

        this.popover.option({
            target: $target,
            position: popoverPosition,
            animation: animationOptions,
            visible: true,
            width: 50,
            height: 50,
        });

        this.popover.show();

        const elements = getElementsPositionAndSize(this.$popover, $target);
        const popupContent = elements.popupContent;
        const target = elements.target;
        const arrow = elements.arrow;

        assert.equal(Math.round((arrow.offsetLeft + arrow.width / 2) - target.offsetLeft - target.width / 2), 0, 'arrow left is OK');
        assert.equal(Math.round(arrow.offsetTop - target.positionTop - target.height), 0, 'arrow top is OK');

        assert.equal(Math.round(target.offsetLeft + target.width / 2 - popupContent.offsetLeft - popupContent.outerWidth / 2), 0, 'content left is OK');
        assert.equal(Math.round(popupContent.offsetTop - arrow.height - target.height - target.offsetTop), 0, 'content top is OK');
    });
});

QUnit.module('popover content size', () => {
    QUnit.test('popover content height is reduced to fit in boundaries by height', function(assert) {
        fixtures.customBoundary.create();
        try {
            const $content = $('<div>').css('backgroundColor', 'black').width(20).height(200);
            const $popover = $('#what').append($content);
            const $target = $('#where');
            const $boundary = $('#boundary');

            new Popover($popover, {
                target: $target,
                animation: null,
                visible: true,
                position: {
                    my: 'top center',
                    at: 'bottom center',
                    of: $target,
                    boundary: $boundary,
                    boundaryOffset: '0 0'
                }
            });

            const elements = getElementsPositionAndSize($popover, $target);
            const content = elements.content;
            const target = elements.target;
            const arrow = elements.arrow;

            assert.equal(content.height, getHeight($boundary) - target.positionTop - target.height - arrow.height + content.borderWidth, 'content shrunk to available space by height');

        } finally {
            fixtures.customBoundary.drop();
        }
    });

    QUnit.test('popover content height is not reduced when fit is allowed', function(assert) {
        fixtures.customBoundary.create();
        const contentSize = 100;
        try {
            const $content = $('<div>').css('backgroundColor', 'black').width(20).height(contentSize);
            const $popover = $('#what').append($content);
            const $target = $('#where');
            const $boundary = $('#boundary');
            const popover = new Popover($popover, {
                target: $target,
                animation: null,
                visible: true,
                position: {
                    my: 'top center',
                    at: 'bottom center',
                    of: $target,
                    boundary: $boundary,
                    boundaryOffset: '0 0',
                    collision: 'fit'
                }
            });

            const elements = getElementsPositionAndSize($popover, $target);
            const content = elements.content;

            const $popupContent = popover.$content();
            assert.equal(content.height, contentSize + getOuterHeight($popupContent) - getHeight($popupContent), 'content shrunk to available space by height');
        } finally {
            fixtures.customBoundary.drop();
        }
    });

    QUnit.test('popover content height shrinking considers existing offset', function(assert) {
        fixtures.customBoundary.create();
        try {
            const $content = $('<div>').css('backgroundColor', 'black').width(20).height(200);
            const verticalOffset = 50;
            const $popover = $('#what').append($content);
            const $target = $('#where');
            const $boundary = $('#boundary');

            new Popover($popover, {
                target: $target,
                animation: null,
                visible: true,
                position: {
                    my: 'top center',
                    at: 'bottom center',
                    of: $target,
                    offset: '0 ' + verticalOffset,
                    boundary: $boundary,
                    boundaryOffset: '0 0'
                }
            });

            const elements = getElementsPositionAndSize($popover, $target);
            const content = elements.content;
            const target = elements.target;
            const arrow = elements.arrow;

            assert.equal(content.height, getHeight($boundary) - target.positionTop - target.height - verticalOffset - arrow.height + content.borderWidth, 'content shrunk to available space by height');

        } finally {
            fixtures.customBoundary.drop();
        }
    });
});

QUnit.module('Show/Hide', {
    beforeEach: function() {
        fixtures.simple.create();
        this.clock = sinon.useFakeTimers();
    },
    afterEach: function() {
        fixtures.simple.drop();
        this.clock.restore();
    }
}, () => {
    QUnit.test('Popover should switch to the target set as function parameter', function(assert) {
        const popover = new Popover($('#what'));
        const $target = $('#where');

        popover.show($target);

        assert.equal(popover.option('target'), $target);
    });

    QUnit.test('showEvent set as string', function(assert) {
        const instance = new Popover($('#what'), {
            target: '#where',
            showEvent: 'dxclick'
        });

        $('#where').trigger('dxclick');
        assert.ok(instance.option('visible'), 'Popover was shown');
    });

    QUnit.test('popover should be hidden after change the showEvent option', function(assert) {
        const instance = new Popover($('#what'), {
            target: '#where',
            showEvent: 'dxclick',
            visible: true
        });

        instance.option('showEvent', 'mouseenter');
        assert.notOk(instance.option('visible'), 'popover is hidden');
    });

    QUnit.test('popover should be hidden after change the hideEvent option', function(assert) {
        const instance = new Popover($('#what'), {
            target: '#where',
            hideEvent: 'dxclick',
            visible: true
        });

        instance.option('hideEvent', 'mouseenter');
        assert.notOk(instance.option('visible'), 'popover is hidden');
    });

    QUnit.test('clear the showEvent on runtime', function(assert) {
        const shownStub = sinon.stub();
        const instance = new Popover($('#what'), {
            target: '#where',
            showEvent: { name: 'mouseenter', delay: 500 },
            onShown: shownStub
        });

        instance.option('showEvent', undefined);
        $('#where').trigger('mouseenter');
        this.clock.tick(500);

        assert.equal(shownStub.callCount, 0, 'Popover was not shown');
    });

    QUnit.test('showEvent set as string with several events', function(assert) {
        const instance = new Popover($('#what'), {
            target: '#where',
            showEvent: 'dxclick dxhover'
        });

        $('#where').trigger('dxclick');
        assert.ok(instance.option('visible'), 'popover was shown');

        instance.hide();
        assert.ok(!instance.option('visible'));

        $('#where').trigger('dxhover');
        assert.ok(instance.option('visible'), 'popover was shown');
    });

    QUnit.test('showEvent set as object', function(assert) {
        const instance = new Popover($('#what'), {
            target: '#where',
            showEvent: {
                name: 'dxclick',
                delay: 500
            }
        });

        $('#where').trigger('dxclick');
        assert.ok(!instance.option('visible'));
        this.clock.tick(500);
        assert.ok(instance.option('visible'), 'popover was shown');
    });

    QUnit.test('hideEvent set as string', function(assert) {
        const instance = new Popover($('#what'), {
            visible: true,
            target: '#where',
            hideEvent: 'dxclick'
        });

        assert.ok(instance.option('visible'), 'Popover was shown');

        $('#where').trigger('dxclick');
        assert.ok(!instance.option('visible'), 'Popover was hidden');
    });

    QUnit.test('hideEvent set as string with several events', function(assert) {
        const instance = new Popover($('#what'), {
            visible: true,
            target: '#where',
            hideEvent: 'dxclick dxhover'
        });

        assert.ok(instance.option('visible'), 'Popover was shown');

        $('#where').trigger('dxclick');
        assert.ok(!instance.option('visible'), 'Popover was hidden');

        instance.show();
        assert.ok(instance.option('visible'), 'Popover was shown');

        $('#where').trigger('dxclick');
        assert.ok(!instance.option('visible'), 'Popover was hidden');
    });

    QUnit.test('hideEvent set as object', function(assert) {
        const instance = new Popover($('#what'), {
            visible: true,
            target: '#where',
            hideEvent: {
                name: 'dxclick',
                delay: 500
            }
        });

        assert.ok(instance.option('visible'), 'Popover was shown');

        $('#where').trigger('dxclick');
        assert.ok(instance.option('visible'), 'popover was shown');

        this.clock.tick(500);
        assert.ok(!instance.option('visible'), 'Popover was hidden');
    });

    QUnit.test('second popover should be hidden by click on the first target', function(assert) {
        const $markup = $('<div id=\'popover1\'></div>' +
            '<div id=\'popover2\'></div>' +
            '<div id=\'target1\'></div>' +
            '<div id=\'target2\'><div id=\'clicktarget2\'></div></div>');

        $markup.appendTo('body');

        try {
            const popover1 = new Popover($('#popover1'), { visible: true, animation: false, target: '#target1' });
            const popover2 = new Popover($('#popover2'), { visible: true, animation: false, target: '#target2' });

            $('#clicktarget2').trigger('dxpointerdown');

            assert.ok(popover2.option('visible'), 'popover2 is still visible');
            assert.notOk(popover1.option('visible'), 'popover1 is hidden');
        } finally {
            $markup.remove();
        }
    });

    QUnit.test('popover should clear show timeout when hide event fired', function(assert) {
        const instance = new Popover($('#what'), {
            visible: false,
            target: '#where',
            showEvent: {
                name: 'pointerenter',
                delay: 500
            },
            hideEvent: {
                name: 'pointerleave'
            }
        });

        $('#where').trigger('pointerenter');
        this.clock.tick(300);
        $('#where').trigger('pointerleave');
        this.clock.tick(200);

        assert.notOk(instance.option('visible'), 'Showing has been cancelled');
    });

    QUnit.test('popover should clear hide timeout when show event fired', function(assert) {
        const instance = new Popover($('#what'), {
            visible: true,
            target: '#where',
            showEvent: {
                name: 'pointerenter'
            },
            hideEvent: {
                name: 'pointerleave',
                delay: 500
            }
        });

        $('#where').trigger('pointerleave');
        this.clock.tick(300);
        $('#where').trigger('pointerenter');
        this.clock.tick(200);

        assert.ok(instance.option('visible'), 'Hiding has been cancelled');
    });

    QUnit.test('popover should clear old show timeout when show event fired (T829575)', function(assert) {
        const $target = $('#where');
        const instance = new Popover($('#what'), {
            target: $target,
            showEvent: {
                name: 'dxhoverstart',
                delay: 100,
            },
            hideEvent: {
                name: 'dxhoverend'
            }
        });

        $target.trigger('dxhoverstart');
        $target.trigger('dxhoverstart');
        $target.trigger('dxhoverend');

        this.clock.tick(200);

        assert.notOk(instance.option('visible'), 'Popover is hidden');
    });

    QUnit.test('popover should clear show timeout when show method is called', function(assert) {
        const instance = new Popover($('#what'), {
            visible: false,
            target: '#where',
            showEvent: {
                name: 'pointerenter',
                delay: 500
            },
            hideEvent: {
                name: 'pointerleave'
            }
        });

        $('#where').trigger('pointerenter');
        this.clock.tick(200);

        instance.show();
        instance.hide();

        this.clock.tick(300);
        assert.notOk(instance.option('visible'), 'Showing has been cancelled');
    });

    QUnit.test('popover should clear hide timeout when hide method is called', function(assert) {
        const instance = new Popover($('#what'), {
            visible: true,
            target: '#where',
            showEvent: {
                name: 'pointerenter'
            },
            hideEvent: {
                name: 'pointerleave',
                delay: 500
            }
        });

        $('#where').trigger('pointerleave');
        this.clock.tick(200);

        instance.hide();
        instance.show();

        this.clock.tick(300);
        assert.ok(instance.option('visible'), 'Hiding has been cancelled');
    });
});

QUnit.module('renderGeometry', () => {
    QUnit.test('option change', function(assert) {
        fixtures.simple.create();
        try {
            const $popover = $('#what');
            const instance = new Popover($popover, {
                visible: true,
            });
            const renderGeometrySpy = sinon.spy(instance, '_renderGeometry');
            const newOptions = {
                arrowPosition: {
                    boundaryOffset: { h: 30, v: 20 },
                    collision: 'fit'
                },
                arrowOffset: 24
            };

            for(const optionName in newOptions) {
                const initialCallCount = renderGeometrySpy.callCount;

                instance.option(optionName, newOptions[optionName]);

                assert.ok(initialCallCount < renderGeometrySpy.callCount, 'renderGeomentry callCount has increased');
            }
        } finally {
            fixtures.simple.drop();
        }
    });
});

QUnit.module('shading', () => {
    QUnit.test('overlay wrapper should be positioned at {top: 0, left: 0}', function(assert) {
        fixtures.simple.create();
        try {
            const popover = new Popover($('#what'), {
                shading: true,
                target: '#where',
                visible: true
            });

            const $wrapper = popover.$wrapper();
            assert.deepEqual($wrapper.position(), { top: 0, left: 0 }, 'wrapper is positioned correctly');
        } finally {
            fixtures.simple.drop();
        }
    });
});

QUnit.module('target option', {
    beforeEach: function() {
        fixtures.differentTargets.create();

        this.popover = new Popover($('#what'), { visible: true });
        this.getMiddleX = (rect) => {
            return (rect.left + rect.right) / 2;
        };
    },
    afterEach: function() {
        fixtures.differentTargets.drop();
    }
}, () => {
    QUnit.test('content should be positioned regard of target', function(assert) {
        const target = $('#there');

        this.popover.option({
            target: target
        });

        const $arrow = getArrow();
        const targetRect = target.get(0).getBoundingClientRect();
        const arrowRect = $arrow.get(0).getBoundingClientRect();

        assert.roughEqual(arrowRect.top, targetRect.bottom, 0.1, 'y coordinate is correct');
        assert.roughEqual(this.getMiddleX(arrowRect), this.getMiddleX(targetRect), 0.1, 'y coordinate is correct');
    });

    QUnit.test('content should be positioned regard of position.of if it is specified', function(assert) {
        const positionOf = $('#there');
        const target = $('#where');

        this.popover.option({
            target: target,
            position: {
                of: positionOf
            }
        });

        const $arrow = getArrow();
        const positionOfRect = positionOf.get(0).getBoundingClientRect();
        const arrowRect = $arrow.get(0).getBoundingClientRect();

        assert.roughEqual(arrowRect.top, positionOfRect.bottom, 0.1, 'y coordinate is correct');
        assert.roughEqual(this.getMiddleX(arrowRect), this.getMiddleX(positionOfRect), 0.1, 'y coordinate is correct');
    });
});

QUnit.module('disabled option', {
    beforeEach: function() {
        fixtures.simple.create();
    },
    afterEach: function() {
        fixtures.simple.drop();
    }
}, () => {
    QUnit.test('popover should not be shown after clicking on the target if disable is set to true during initialization', function(assert) {
        const $popover = $('#what');
        const $target = $('#where');

        const popover = new Popover($popover, {
            target: $target,
            showEvent: 'dxclick',
            disabled: true,
        });

        $target.trigger('dxclick');

        assert.strictEqual(popover.option('visible'), false, 'popover should not be shown after clicking on the target');
    });

    QUnit.test('popover should be shown after clicking on the target if disable is set to false during initialization', function(assert) {
        const $popover = $('#what');
        const $target = $('#where');

        const popover = new Popover($popover, {
            target: $target,
            showEvent: 'dxclick',
            disabled: false,
        });

        $target.trigger('dxclick');

        assert.strictEqual(popover.option('visible'), true, 'popover should be shown after clicking on the target');
    });

    QUnit.test('popover should not be shown after clicking on the target if disable is set to true at runtime', function(assert) {
        const $popover = $('#what');
        const $target = $('#where');

        const popover = new Popover($popover, {
            target: $target,
            showEvent: 'dxclick',
        });

        popover.option('disabled', true);

        $target.trigger('dxclick');

        assert.strictEqual(popover.option('visible'), false, 'popover should not be shown after clicking on the target');
    });

    QUnit.test('popover should be shown after clicking on the target if disable is set to false at runtime', function(assert) {
        const $popover = $('#what');
        const $target = $('#where');

        const popover = new Popover($popover, {
            target: $target,
            showEvent: 'dxclick',
            disabled: true,
        });

        popover.option('disabled', false);

        $target.trigger('dxclick');

        assert.strictEqual(popover.option('visible'), true, 'popover should be shown after clicking on the target');
    });
});

QUnit.module('accessibility', {
    beforeEach: function() {
        fixtures.simple.create();
    },
    afterEach: function() {
        fixtures.simple.drop();
    }
}, () => {
    QUnit.test('role="tooltip" attribute should be added to popover by default', function(assert) {
        const $popover = $('#what');
        new Popover($popover);
        const $overlay = $(`.${OVERLAY_CONTENT_CLASS}`);

        assert.strictEqual($overlay.attr('role'), 'tooltip');
    });

    QUnit.test('role="dialog" attribute should be set if popover has toolbarItems', function(assert) {
        const $popover = $('#what');
        new Popover($popover, { toolbarItems: [{ text: 'Title', location: 'before' }] });
        const $overlay = $(`.${OVERLAY_CONTENT_CLASS}`);

        assert.strictEqual($overlay.attr('role'), 'dialog');
    });

    QUnit.test('default popover has role="tooltip" and describes its target by the overlay content id', function(assert) {
        new Popover($('#what'), { target: '#where' });
        const $overlay = $(`.${OVERLAY_CONTENT_CLASS}`);
        const contentId = $overlay.attr('id');

        assert.strictEqual($overlay.attr('role'), 'tooltip', 'overlay content role is tooltip');
        assert.ok(contentId, 'overlay content has an id');
        assert.strictEqual($('#where').attr('aria-describedby'), contentId, 'target is described by the overlay content id');
    });

    QUnit.module('target aria-describedby', () => {
        const getDescribedBy = ($element) => ($element.attr('aria-describedby') || '').split(/\s+/).filter(Boolean);

        QUnit.test('target should be described by the overlay content id (hidden popover, default deferRendering)', function(assert) {
            new Popover($('#what'), { target: '#where' });

            const contentId = $(`.${OVERLAY_CONTENT_CLASS}`).attr('id');

            assert.ok(contentId, 'overlay content has an id');
            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'target is described by the overlay content id');
        });

        QUnit.test('target should be described when deferRendering is false', function(assert) {
            new Popover($('#what'), { target: '#where', deferRendering: false });

            const contentId = $(`.${OVERLAY_CONTENT_CLASS}`).attr('id');

            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'target is described by the overlay content id');
        });

        QUnit.test('target should be described when popover is created visible', function(assert) {
            new Popover($('#what'), { target: '#where', visible: true });

            const contentId = $(`.${OVERLAY_CONTENT_CLASS}`).attr('id');

            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'target is described by the overlay content id');
        });

        QUnit.test('no aria-describedby should be added when target is not specified', function(assert) {
            new Popover($('#what'), {});

            assert.strictEqual($('#where').attr('aria-describedby'), undefined, 'unrelated element is not described');
        });

        QUnit.test('existing aria-describedby ids on target should be preserved', function(assert) {
            $('#where').attr('aria-describedby', 'custom-help');

            new Popover($('#what'), { target: '#where' });

            const contentId = $(`.${OVERLAY_CONTENT_CLASS}`).attr('id');

            assert.deepEqual(getDescribedBy($('#where')), ['custom-help', contentId], 'custom id is preserved and popover id is appended');
        });

        QUnit.test('popover id should not be duplicated on target after repaint', function(assert) {
            const popover = new Popover($('#what'), { target: '#where' });

            popover.repaint();

            const contentId = popover.$overlayContent().attr('id');

            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'target contains the popover id exactly once');
        });

        QUnit.test('show/hide/show cycle should keep a single stable id on target', function(assert) {
            const popover = new Popover($('#what'), { target: '#where', animation: null });
            const initialId = popover.$overlayContent().attr('id');

            popover.show();
            popover.hide();
            popover.show();

            assert.strictEqual(popover.$overlayContent().attr('id'), initialId, 'overlay content id is stable across shows');
            assert.deepEqual(getDescribedBy($('#where')), [initialId], 'target contains the id exactly once');
        });

        QUnit.test('dispose should remove only the popover id from target aria-describedby', function(assert) {
            $('#where').attr('aria-describedby', 'custom-help');

            const popover = new Popover($('#what'), { target: '#where' });

            popover.dispose();

            assert.deepEqual(getDescribedBy($('#where')), ['custom-help'], 'only the popover id is removed');
        });

        QUnit.test('dispose should remove aria-describedby attribute when no other ids remain', function(assert) {
            const popover = new Popover($('#what'), { target: '#where' });

            popover.dispose();

            assert.strictEqual($('#where').attr('aria-describedby'), undefined, 'attribute is removed when the id list becomes empty');
        });

        QUnit.test('two popovers describing the same target should not interfere', function(assert) {
            const $secondPopover = $('<div id="popover2">').appendTo('body');

            try {
                const popover1 = new Popover($('#what'), { target: '#where' });
                const popover2 = new Popover($('#popover2'), { target: '#where' });

                const id1 = popover1.$overlayContent().attr('id');
                const id2 = popover2.$overlayContent().attr('id');

                assert.deepEqual(getDescribedBy($('#where')), [id1, id2], 'target is described by both popovers');

                popover1.dispose();

                assert.deepEqual(getDescribedBy($('#where')), [id2], 'remaining popover id is kept after the first one is disposed');
            } finally {
                $secondPopover.remove();
            }
        });

        QUnit.test('changing the target option should move the description to the new target', function(assert) {
            const $where2 = $('<div id="where2">').appendTo('body');

            try {
                const popover = new Popover($('#what'), { target: '#where' });
                const contentId = popover.$overlayContent().attr('id');

                popover.option('target', '#where2');

                assert.deepEqual(getDescribedBy($('#where')), [], 'old target no longer contains the popover id');
                assert.deepEqual(getDescribedBy($('#where2')), [contentId], 'new target is described by the same stable id');
            } finally {
                $where2.remove();
            }
        });

        QUnit.test('show(target) should move the description to the new target', function(assert) {
            const $where2 = $('<div id="where2">').appendTo('body');

            try {
                const popover = new Popover($('#what'), { target: '#where', animation: null });
                const contentId = popover.$overlayContent().attr('id');

                popover.show('#where2');

                assert.deepEqual(getDescribedBy($('#where')), [], 'old target no longer contains the popover id');
                assert.deepEqual(getDescribedBy($('#where2')), [contentId], 'new target is described by the same stable id');
            } finally {
                $where2.remove();
            }
        });

        QUnit.test('jQuery/renderer wrapper target should be described', function(assert) {
            const popover = new Popover($('#what'), { target: $('#where') });

            const contentId = popover.$overlayContent().attr('id');

            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'wrapped target is described');
        });

        QUnit.test('native Element target should be described', function(assert) {
            const popover = new Popover($('#what'), { target: document.getElementById('where') });

            const contentId = popover.$overlayContent().attr('id');

            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'element target is described');
        });

        QUnit.test('selector target that appears after creation should be described on show', function(assert) {
            const popover = new Popover($('#what'), { target: '#deferredTarget', animation: null });

            const $deferredTarget = $('<div id="deferredTarget">').appendTo('body');

            try {
                popover.show();

                const contentId = popover.$overlayContent().attr('id');

                assert.deepEqual(getDescribedBy($deferredTarget), [contentId], 'deferred target is described after show');
            } finally {
                $deferredTarget.remove();
            }
        });

        QUnit.test('window target should not get aria-describedby and should not raise errors', function(assert) {
            new Popover($('#what'), { target: window });

            assert.strictEqual($('body').attr('aria-describedby'), undefined, 'body is not described');
            assert.strictEqual($(document.documentElement).attr('aria-describedby'), undefined, 'documentElement is not described');
        });

        QUnit.test('dispose with a target removed from the DOM should not raise errors', function(assert) {
            const $detachedTarget = $('<div id="detachedTarget">').appendTo('body');
            const popover = new Popover($('#what'), { target: '#detachedTarget' });

            $detachedTarget.remove();
            popover.dispose();

            assert.ok(true, 'no exception is thrown');
        });

        QUnit.test('popover with toolbarItems should not describe its target', function(assert) {
            const popover = new Popover($('#what'), { target: '#where', toolbarItems: [{ text: 'OK' }] });

            assert.strictEqual(popover.$overlayContent().attr('role'), 'dialog', 'overlay content role is dialog');
            assert.strictEqual($('#where').attr('aria-describedby'), undefined, 'target is not described');
        });

        QUnit.test('adding toolbarItems at runtime should remove the target description', function(assert) {
            const popover = new Popover($('#what'), { target: '#where' });

            popover.option('toolbarItems', [{ text: 'OK' }]);

            assert.strictEqual(popover.$overlayContent().attr('role'), 'dialog', 'overlay content role is dialog');
            assert.strictEqual($('#where').attr('aria-describedby'), undefined, 'target description is removed');
        });

        QUnit.test('clearing toolbarItems at runtime should restore the target description', function(assert) {
            const popover = new Popover($('#what'), { target: '#where', toolbarItems: [{ text: 'OK' }] });

            popover.option('toolbarItems', []);

            const contentId = popover.$overlayContent().attr('id');

            assert.strictEqual(popover.$overlayContent().attr('role'), 'tooltip', 'overlay content role is tooltip');
            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'target description is restored');
        });

        QUnit.test('popover with showTitle and showCloseButton should be a dialog and should not describe its target', function(assert) {
            const popover = new Popover($('#what'), {
                target: '#where',
                showTitle: true,
                title: 'Title',
                showCloseButton: true,
            });

            assert.strictEqual(popover.$overlayContent().attr('role'), 'dialog', 'overlay content role is dialog');
            assert.strictEqual($('#where').attr('aria-describedby'), undefined, 'target is not described');
        });

        QUnit.test('runtime showTitle/showCloseButton transitions should update role and target description', function(assert) {
            const popover = new Popover($('#what'), { target: '#where' });
            const contentId = popover.$overlayContent().attr('id');

            popover.option({ showTitle: true, title: 'Title', showCloseButton: true });

            assert.strictEqual(popover.$overlayContent().attr('role'), 'dialog', 'overlay content role is dialog');
            assert.strictEqual($('#where').attr('aria-describedby'), undefined, 'target description is removed');

            popover.option('showCloseButton', false);

            assert.strictEqual(popover.$overlayContent().attr('role'), 'tooltip', 'overlay content role is tooltip again');
            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'target description is restored');
        });

        QUnit.test('tooltip-mode popover with a title should not have aria-labelledby', function(assert) {
            const popover = new Popover($('#what'), {
                target: '#where',
                showTitle: true,
                title: 'Details',
                deferRendering: false,
            });

            const contentId = popover.$overlayContent().attr('id');

            assert.strictEqual(popover.$overlayContent().attr('role'), 'tooltip', 'overlay content role is tooltip');
            assert.strictEqual(popover.$overlayContent().attr('aria-labelledby'), undefined, 'overlay content is not labelled by the title');
            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'target is described by the content');
        });

        QUnit.test('dialog-mode popover with a title should keep aria-labelledby', function(assert) {
            const popover = new Popover($('#what'), {
                target: '#where',
                toolbarItems: [{ text: 'OK' }],
                showTitle: true,
                title: 'Details',
                deferRendering: false,
            });

            const titleId = popover.$overlayContent().attr('aria-labelledby');

            assert.strictEqual(popover.$overlayContent().attr('role'), 'dialog', 'overlay content role is dialog');
            assert.ok(titleId, 'overlay content has an aria-labelledby value');
            // NOTE: the generated title id may start with a digit, so `#${titleId}` is not a valid CSS selector
            assert.strictEqual(popover.$overlayContent().find(`[id="${titleId}"]`).length, 1, 'the label id references an existing title element');
            assert.strictEqual($('#where').attr('aria-describedby'), undefined, 'target is not described');
        });

        QUnit.test('switching from dialog to tooltip mode at runtime should clear aria-labelledby', function(assert) {
            const popover = new Popover($('#what'), {
                target: '#where',
                toolbarItems: [{ text: 'OK' }],
                showTitle: true,
                title: 'Details',
                deferRendering: false,
            });

            popover.option('toolbarItems', []);

            assert.strictEqual(popover.$overlayContent().attr('role'), 'tooltip', 'overlay content role is tooltip');
            assert.strictEqual(popover.$overlayContent().attr('aria-labelledby'), undefined, 'aria-labelledby is cleared');
        });

        QUnit.test('changing contentTemplate should keep the stable id and the target description', function(assert) {
            const popover = new Popover($('#what'), {
                target: '#where',
                contentTemplate: () => 'first',
            });
            const contentId = popover.$overlayContent().attr('id');

            popover.option('contentTemplate', () => 'second');

            assert.strictEqual(popover.$overlayContent().attr('id'), contentId, 'overlay content id is stable');
            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'target description is unchanged');
        });

        QUnit.test('disabled popover should still describe its target', function(assert) {
            const popover = new Popover($('#what'), { target: '#where', disabled: true });
            const contentId = popover.$overlayContent().attr('id');

            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'target is described in tooltip mode');
        });

        QUnit.test('runtime titleTemplate change in dialog mode should not leave a dangling aria-labelledby', function(assert) {
            const popover = new Popover($('#what'), {
                target: '#where',
                toolbarItems: [{ text: 'OK' }],
                showTitle: true,
                title: 'Details',
                deferRendering: false,
            });

            popover.option('titleTemplate', () => 'custom title');

            assert.strictEqual(popover.$overlayContent().attr('role'), 'dialog', 'overlay content role is dialog');
            assert.strictEqual(popover.$overlayContent().attr('aria-labelledby'), undefined, 'aria-labelledby is removed when the custom title renders no label element');
        });

        QUnit.test('runtime titleTemplate change in tooltip mode should keep aria-labelledby absent', function(assert) {
            const popover = new Popover($('#what'), {
                target: '#where',
                showTitle: true,
                title: 'Details',
                deferRendering: false,
            });
            const contentId = popover.$overlayContent().attr('id');

            popover.option('titleTemplate', () => 'custom title');

            assert.strictEqual(popover.$overlayContent().attr('role'), 'tooltip', 'overlay content role is tooltip');
            assert.strictEqual(popover.$overlayContent().attr('aria-labelledby'), undefined, 'aria-labelledby is absent');
            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'target description is unchanged');
        });

        QUnit.test('internal _popoverContentRole should force the role and prevent the target description', function(assert) {
            const popover = new Popover($('#what'), { target: '#where', _popoverContentRole: 'dialog', animation: null });

            assert.strictEqual(popover.$overlayContent().attr('role'), 'dialog', 'forced role is applied at creation');
            assert.strictEqual($('#where').attr('aria-describedby'), undefined, 'target is not described at creation');

            popover.show();
            popover.option('toolbarItems', []);

            assert.strictEqual(popover.$overlayContent().attr('role'), 'dialog', 'forced role survives an empty toolbarItems change');
            assert.strictEqual($('#where').attr('aria-describedby'), undefined, 'target is still not described');
        });

        QUnit.test('internal _describeTarget=false should prevent the target description in tooltip mode', function(assert) {
            const popover = new Popover($('#what'), { target: '#where', _describeTarget: false });

            assert.strictEqual(popover.$overlayContent().attr('role'), 'tooltip', 'overlay content role is tooltip');
            assert.strictEqual($('#where').attr('aria-describedby'), undefined, 'target is not described');
        });

        QUnit.test('runtime _popoverContentRole change should update the role and the target description', function(assert) {
            const popover = new Popover($('#what'), { target: '#where' });
            const contentId = popover.$overlayContent().attr('id');

            popover.option('_popoverContentRole', 'dialog');

            assert.strictEqual(popover.$overlayContent().attr('role'), 'dialog', 'forced role is applied');
            assert.strictEqual($('#where').attr('aria-describedby'), undefined, 'target description is removed');

            popover.option('_popoverContentRole', null);

            assert.strictEqual(popover.$overlayContent().attr('role'), 'tooltip', 'computed role is restored');
            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'target description is restored');
        });

        QUnit.test('runtime _describeTarget change should toggle the target description', function(assert) {
            const popover = new Popover($('#what'), { target: '#where' });
            const contentId = popover.$overlayContent().attr('id');

            popover.option('_describeTarget', false);

            assert.strictEqual($('#where').attr('aria-describedby'), undefined, 'target description is removed');

            popover.option('_describeTarget', true);

            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'target description is restored');
        });

        QUnit.module('runtime target changes', {
            beforeEach: function() {
                this.$target1 = $('<div id="target1"></div>').appendTo('body');
                this.$target2 = $('<div id="target2"></div>').appendTo('body');
            },
            afterEach: function() {
                this.$target1.remove();
                this.$target2.remove();
            }
        }, () => {
            QUnit.test('runtime target change from none to element should add target description', function(assert) {
                const popover = new Popover($('#what'), { target: null, deferRendering: false });

                assert.strictEqual(this.$target1.attr('aria-describedby'), undefined, 'target is not described yet');

                popover.option('target', '#target1');

                const contentId = popover.$overlayContent().attr('id');
                assert.deepEqual(getDescribedBy(this.$target1), [contentId], 'target description is added after option change');
            });

            QUnit.test('runtime target change from element to none should remove target description', function(assert) {
                const popover = new Popover($('#what'), { target: '#target1', deferRendering: false });
                const contentId = popover.$overlayContent().attr('id');

                assert.deepEqual(getDescribedBy(this.$target1), [contentId], 'target is initially described');

                popover.option('target', null);

                assert.strictEqual(this.$target1.attr('aria-describedby'), undefined, 'target description is removed after option change');
            });

            QUnit.test('runtime target change should update target descriptions', function(assert) {
                const popover = new Popover($('#what'), { target: '#target1', deferRendering: false });
                const contentId = popover.$overlayContent().attr('id');

                assert.deepEqual(getDescribedBy(this.$target1), [contentId], 'initial target is described');
                assert.strictEqual(this.$target2.attr('aria-describedby'), undefined, 'new target is not described yet');

                popover.option('target', '#target2');

                assert.strictEqual(this.$target1.attr('aria-describedby'), undefined, 'old target description is removed');
                assert.deepEqual(getDescribedBy(this.$target2), [contentId], 'new target description is added');
            });
        });

        QUnit.test('a manually wired token equal to an external content id should not be claimed by the popover', function(assert) {
            $('#where').attr('aria-describedby', 'manual-content-id');

            const popover = new Popover($('#what'), { target: '#where' });

            popover.$overlayContent().attr('id', 'manual-content-id');
            popover.repaint();

            assert.ok(getDescribedBy($('#where')).includes('manual-content-id'), 'no duplicate token is added after the id is adopted');

            popover.dispose();

            assert.ok(getDescribedBy($('#where')).includes('manual-content-id'), 'the manual token is preserved after dispose');
        });

        QUnit.test('aria-describedby is added when target option is specified and removed when target is set to null', function(assert) {
            const popover = new Popover($('#what'), { target: '#where' });
            const contentId = popover.$overlayContent().attr('id');

            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'aria-describedby is initially added to the target');

            popover.option('target', null);

            assert.strictEqual($('#where').attr('aria-describedby'), undefined, 'aria-describedby is removed from the old target');
        });

        QUnit.test('aria-describedby is not added when target is initially null, and is added when target is set to an element', function(assert) {
            const popover = new Popover($('#what'), { target: null });

            assert.strictEqual($('#where').attr('aria-describedby'), undefined, 'target does not have aria-describedby initially');

            popover.option('target', '#where');
            const contentId = popover.$overlayContent().attr('id');

            assert.deepEqual(getDescribedBy($('#where')), [contentId], 'aria-describedby is added to the new target');
        });
    });

    QUnit.module('WCAG - dismissible', () => {
        QUnit.test('should hide visible popover on esc press', function(assert) {
            const popover = new Popover($('#what'), {
                target: '#where',
                visible: true,
            });
            const $target = $('#where').attr('tabindex', 0);
            const keyboard = keyboardMock($target);

            keyboard.keyDown('esc');

            assert.strictEqual(popover.option('visible'), false, 'popover is hidden');
        });

        QUnit.test('should hide only topmost popover on esc press', function(assert) {
            const $markup = $('<div id="popover1"></div>' +
            '<div id="popover2"></div>' +
            '<div id="target1" tabindex="0"></div>' +
            '<div id="target2" tabindex="0"></div>')
                .appendTo('body');


            const bottomPopover = new Popover($('#popover1'), {
                target: '#target1',
                visible: true,
            });
            const topPopover = new Popover($('#popover2'), {
                target: '#target2',
                visible: true,
            });

            const keyboard = keyboardMock($('#target2'));

            keyboard.keyDown('esc');

            assert.strictEqual(topPopover.option('visible'), false, 'top popover is hidden');
            assert.strictEqual(bottomPopover.option('visible'), true, 'bottom popover is still visible');

            $markup.remove();
        });

        QUnit.test('should not call hide for hidden popover on esc press', function(assert) {
            const popover = new Popover($('#what'), {
                target: '#where',
                visible: true,
                animation: null,
            });
            const hideSpy = sinon.spy(popover, 'hide');
            const $target = $('#where').attr('tabindex', 0);
            const keyboard = keyboardMock($target);

            popover.hide();
            hideSpy.resetHistory();

            keyboard.keyDown('esc');

            assert.strictEqual(hideSpy.callCount, 0, 'hide is not called');
            assert.strictEqual(popover.option('visible'), false, 'popover remains hidden');
        });
    });

    QUnit.module('WCAG - hoverable', {
        beforeEach: function() {
            this.clock = sinon.useFakeTimers();
        },
        afterEach: function() {
            this.clock.restore();
        }
    }, () => {
        QUnit.test('should stay visible when pointer moves from target to overlay content', function(assert) {
            const instance = new Popover($('#what'), {
                target: '#where',
                showEvent: 'mouseenter',
                hideEvent: 'mouseleave',
                visible: true,
            });

            const $overlayContent = wrapper().find(`.${OVERLAY_CONTENT_CLASS}`);

            $('#where').trigger('mouseleave');
            $overlayContent.trigger('mouseenter');
            this.clock.tick(200);

            assert.ok(instance.option('visible'), 'popover remains visible after pointer moves to overlay content');
        });

        QUnit.test('should hide when pointer leaves overlay content', function(assert) {
            const instance = new Popover($('#what'), {
                target: '#where',
                showEvent: 'mouseenter',
                hideEvent: 'mouseleave',
                visible: true,
            });

            const $overlayContent = wrapper().find(`.${OVERLAY_CONTENT_CLASS}`);

            $overlayContent.trigger('mouseenter');
            $overlayContent.trigger('mouseleave');

            assert.notOk(instance.option('visible'), 'popover hides when pointer leaves overlay content');
        });

        QUnit.test('should stay visible when pointer moves from overlay back to target', function(assert) {
            const instance = new Popover($('#what'), {
                target: '#where',
                showEvent: 'mouseenter',
                hideEvent: 'mouseleave',
                visible: true,
            });

            const $overlayContent = wrapper().find(`.${OVERLAY_CONTENT_CLASS}`);

            $overlayContent.trigger('mouseenter');

            const mouseLeaveEvent = $.Event('mouseleave');
            mouseLeaveEvent.relatedTarget = $('#where')[0];
            $overlayContent.trigger(mouseLeaveEvent);

            this.clock.tick(200);

            assert.ok(instance.option('visible'), 'popover stays visible when pointer moves from overlay back to target');
        });

        QUnit.test('should not apply hoverable behavior for non-hover hide events', function(assert) {
            const instance = new Popover($('#what'), {
                target: '#where',
                showEvent: 'dxclick',
                hideEvent: 'dxclick',
                visible: true,
            });

            $('#where').trigger('dxclick');
            this.clock.tick(0);

            assert.notOk(instance.option('visible'), 'popover hides immediately for non-hover hide event');
        });

        QUnit.test('should respect hideEvent.delay when pointer leaves overlay content', function(assert) {
            const instance = new Popover($('#what'), {
                target: '#where',
                showEvent: 'mouseenter',
                hideEvent: { name: 'mouseleave', delay: 300 },
                visible: true,
            });

            const $overlayContent = wrapper().find(`.${OVERLAY_CONTENT_CLASS}`);

            $overlayContent.trigger('mouseenter');
            $overlayContent.trigger('mouseleave');

            assert.ok(instance.option('visible'), 'popover is still visible during delay period');

            this.clock.tick(300);

            assert.notOk(instance.option('visible'), 'popover hides after the configured delay');
        });

        QUnit.test('should cancel scheduled overlay hide when pointer re-enters overlay content before delay expires', function(assert) {
            const instance = new Popover($('#what'), {
                target: '#where',
                showEvent: 'mouseenter',
                hideEvent: { name: 'mouseleave', delay: 300 },
                visible: true,
            });

            const $overlayContent = wrapper().find(`.${OVERLAY_CONTENT_CLASS}`);

            $overlayContent.trigger('mouseenter');
            $overlayContent.trigger('mouseleave');

            this.clock.tick(150);
            $overlayContent.trigger('mouseenter');
            this.clock.tick(300);

            assert.ok(instance.option('visible'), 'popover remains visible when pointer re-enters overlay before delay expires');
        });
    });

    QUnit.module('dialog mode focus management and accessibility', {
        beforeEach() {
            this.clock = sinon.useFakeTimers();
            this.$element = $('#what');
            this.$target = $('#where');
        },
        afterEach() {
            this.clock.restore();
        }
    }, () => {
        QUnit.test('Popover in dialog mode should enable focusStateEnabled and tabFocusLoopEnabled on show', function(assert) {
            const instance = new Popover(this.$element, {
                target: this.$target,
                toolbarItems: [{ text: 'OK' }],
                visible: false,
            });

            instance.show();
            this.clock.tick(0);

            assert.strictEqual(instance.option('focusStateEnabled'), true, 'focusStateEnabled is enabled for dialog mode');
            assert.strictEqual(instance.option('tabFocusLoopEnabled'), true, 'tabFocusLoopEnabled is enabled for dialog mode');
        });

        QUnit.test('Popover in dialog mode should move focus inside on show and restore focus to target when hidden', function(assert) {
            this.$target.attr('tabindex', 0).focus();
            assert.strictEqual(document.activeElement, this.$target.get(0), 'target is focused before show');

            const instance = new Popover(this.$element, {
                target: this.$target,
                toolbarItems: [{ widget: 'dxButton', options: { text: 'OK' } }],
                visible: false,
            });

            instance.show();
            this.clock.tick(500);

            const isFocusInside = $(document.activeElement).closest(wrapper()).length > 0;
            assert.strictEqual(isFocusInside, true, 'focus moved inside popover wrapper on show');

            instance.hide();
            this.clock.tick(500);

            assert.strictEqual(document.activeElement, this.$target.get(0), 'focus is restored to target after hide');
        });

        QUnit.test('Popover in dialog mode should loop focus from last to first element on tab keypress', function(assert) {
            const instance = new Popover(this.$element, {
                target: this.$target,
                toolbarItems: [
                    { widget: 'dxButton', options: { text: 'OK' } },
                    { widget: 'dxButton', options: { text: 'Cancel' } }
                ],
                visible: false,
            });

            instance.show();
            this.clock.tick(500);

            const bounds = instance._findTabbableBounds();
            const firstFocusable = bounds.$first.get(0);
            const lastFocusable = bounds.$last.get(0);

            $(lastFocusable).focus();

            const tabEvent = $.Event('keydown', { key: 'Tab' });
            $(document).trigger(tabEvent);

            assert.strictEqual(document.activeElement, firstFocusable, 'focus looped to the first element');
        });

        QUnit.test('Popover in dialog mode should loop focus from first to last element on shift+tab keypress', function(assert) {
            const instance = new Popover(this.$element, {
                target: this.$target,
                toolbarItems: [
                    { widget: 'dxButton', options: { text: 'OK', } },
                    { widget: 'dxButton', options: { text: 'Cancel', } }
                ],
                visible: false,
            });

            instance.show();
            this.clock.tick(500);

            const bounds = instance._findTabbableBounds();
            const firstFocusable = bounds.$first.get(0);
            const lastFocusable = bounds.$last.get(0);

            $(firstFocusable).focus();

            const shiftTabEvent = $.Event('keydown', { key: 'Tab', shiftKey: true });
            $(document).trigger(shiftTabEvent);

            assert.strictEqual(document.activeElement, lastFocusable, 'focus looped to the last element');
        });

        QUnit.test('Popover in dialog mode should focus first tabbable element inside content on show', function(assert) {
            const instance = new Popover(this.$element, {
                target: this.$target,
                contentTemplate: function() {
                    return $('<div><input id="input1" /><input id="input2" /></div>');
                },
                toolbarItems: [{ text: 'OK' }],
                visible: false,
            });

            instance.show();
            this.clock.tick(500);

            const $input1 = $('#input1');
            assert.strictEqual(document.activeElement, $input1.get(0), 'first tabbable element is focused');
        });

        QUnit.test('Popover in dialog mode should restore focus to target on dispose when visible', function(assert) {
            this.$target.attr('tabindex', 0).focus();

            const instance = new Popover(this.$element, {
                target: this.$target,
                toolbarItems: [{ text: 'OK' }],
                visible: false,
            });

            instance.show();

            instance.dispose();

            assert.strictEqual(document.activeElement, this.$target.get(0), 'focus is restored to target after dispose');
        });

        QUnit.test('Popover in dialog mode should restore focus to target on dispose when focus is inside the content', function(assert) {
            const $container = $('<div>').appendTo('#qunit-fixture');
            const $target = $('<div>').attr('tabindex', 0).appendTo($container);
            const instance = new Popover($('<div>').appendTo($container), {
                target: $target,
                container: $container,
                toolbarItems: [{ text: 'OK' }],
                visible: false,
            });

            instance.show();
            this.clock.tick(500);

            assert.strictEqual($(getActiveElement()).closest(`.${OVERLAY_CONTENT_CLASS}`).length, 1, 'focus is inside the content');

            instance.dispose();

            assert.strictEqual(getActiveElement(), $target.get(0), 'focus is restored to target after dispose');
        });

        QUnit.test('Popover should toggle focusStateEnabled and tabFocusLoopEnabled when changing toolbarItems at runtime', function(assert) {
            const instance = new Popover(this.$element, {
                target: this.$target,
                toolbarItems: [],
                visible: false,
            });

            instance.show();
            this.clock.tick(0);

            assert.strictEqual(instance.option('focusStateEnabled'), false, 'initially focusStateEnabled is false');
            assert.strictEqual(instance.option('tabFocusLoopEnabled'), false, 'initially tabFocusLoopEnabled is false');

            instance.option('toolbarItems', [{ text: 'OK' }]);
            this.clock.tick(0);

            assert.strictEqual(instance.option('focusStateEnabled'), true, 'focusStateEnabled becomes true when toolbarItems is added');
            assert.strictEqual(instance.option('tabFocusLoopEnabled'), true, 'tabFocusLoopEnabled becomes true when toolbarItems is added');

            instance.option('toolbarItems', []);
            this.clock.tick(0);

            assert.strictEqual(instance.option('focusStateEnabled'), false, 'focusStateEnabled becomes false when toolbarItems is removed');
            assert.strictEqual(instance.option('tabFocusLoopEnabled'), false, 'tabFocusLoopEnabled becomes false when toolbarItems is removed');
        });

        QUnit.test('Popover should not change focusStateEnabled and tabFocusLoopEnabled when _preventDialogContainerFocus is true', function(assert) {
            const instance = new Popover(this.$element, {
                target: this.$target,
                _preventDialogContainerFocus: true,
                focusStateEnabled: false,
                tabFocusLoopEnabled: false,
                toolbarItems: [],
                visible: false,
            });

            instance.show();
            this.clock.tick(0);

            instance.option('toolbarItems', [{ text: 'OK' }]);
            this.clock.tick(0);

            assert.strictEqual(instance.option('focusStateEnabled'), false, 'focusStateEnabled remains false due to _preventDialogContainerFocus');
            assert.strictEqual(instance.option('tabFocusLoopEnabled'), false, 'tabFocusLoopEnabled remains false due to _preventDialogContainerFocus');
        });
    });

    QUnit.module('shown popover with focusable toolbar elements', () => {
        const createShownPopover = (options) => new Popover($('#what'), $.extend({
            target: '#where',
            visible: true,
            animation: null,
        }, options));

        const getCloseButton = (popover) => popover.$overlayContent().find(`.${POPUP_CLOSE_BUTTON_CLASS}`);

        QUnit.test('enabling showTitle and showCloseButton at runtime should set the role on the overlay content and keep the close button role', function(assert) {
            const popover = createShownPopover();

            popover.option({ showTitle: true, title: 'Title', showCloseButton: true });

            assert.strictEqual(popover.$overlayContent().attr('role'), 'dialog', 'overlay content role is dialog');
            assert.strictEqual(getCloseButton(popover).attr('role'), 'button', 'close button keeps its role');
        });

        QUnit.test('hiding the close button at runtime should restore role="tooltip" on the overlay content', function(assert) {
            const popover = createShownPopover({ showTitle: true, title: 'Title', showCloseButton: true });

            popover.option('showCloseButton', false);

            assert.strictEqual(popover.$overlayContent().attr('role'), 'tooltip', 'overlay content role is tooltip');
            assert.strictEqual(getCloseButton(popover).length, 0, 'close button is removed');
        });

        QUnit.test('adding toolbar items with a button at runtime should set the role on the overlay content and keep the button role', function(assert) {
            const popover = createShownPopover();

            popover.option('toolbarItems', [{ widget: 'dxButton', options: { text: 'OK' } }]);

            const $button = popover.$overlayContent().find(`.${TOOLBAR_CLASS} .${BUTTON_CLASS}`);

            assert.strictEqual(popover.$overlayContent().attr('role'), 'dialog', 'overlay content role is dialog');
            assert.strictEqual($button.length, 1, 'toolbar button is rendered');
            assert.strictEqual($button.attr('role'), 'button', 'toolbar button keeps its role');
        });

        QUnit.test('runtime _popoverContentRole change should apply to the overlay content and keep the close button role', function(assert) {
            const popover = createShownPopover({ showTitle: true, title: 'Title', showCloseButton: true });

            popover.option('_popoverContentRole', 'tooltip');

            assert.strictEqual(popover.$overlayContent().attr('role'), 'tooltip', 'forced role is applied to the overlay content');
            assert.strictEqual(getCloseButton(popover).attr('role'), 'button', 'close button keeps its role');

            popover.option('_popoverContentRole', undefined);

            assert.strictEqual(popover.$overlayContent().attr('role'), 'dialog', 'computed role is restored on the overlay content');
            assert.strictEqual(getCloseButton(popover).attr('role'), 'button', 'close button still keeps its role');
        });

        QUnit.test('runtime disabled change should toggle aria-disabled on the overlay content', function(assert) {
            const popover = createShownPopover({ showTitle: true, title: 'Title', showCloseButton: true });

            popover.option('disabled', true);

            assert.strictEqual(popover.$overlayContent().attr('aria-disabled'), 'true', 'overlay content is marked disabled');

            popover.option('disabled', false);

            assert.strictEqual(popover.$overlayContent().attr('aria-disabled'), undefined, 'overlay content is not marked disabled');
        });
    });
});


QUnit.module('Dispose before the first render', {
    beforeEach: function() {
        fx.off = true;
        fixtures.simple.create();
        this.$element = $('<div>').appendTo('body');

        // Framework wrappers lock updates this way, so the popover is not rendered until they unlock it
        this.createLockedPopover = (options) => new Popover(this.$element, {
            ...options,
            onInitializing() {
                this.beginUpdate();
            },
        });
    },
    afterEach: function() {
        this.renderedPopover?.dispose();
        this.$element.remove();
        fixtures.simple.drop();
        fx.off = false;
    }
}, () => {
    QUnit.test('dispose should keep the Escape handlers of other popovers if the popover is not rendered', function(assert) {
        this.renderedPopover = new Popover($('#what'), {
            target: '#where',
            visible: true,
        });
        const keyboard = keyboardMock($('#where').attr('tabindex', 0));

        this.createLockedPopover({ target: '#where', visible: true }).dispose();

        keyboard.keyDown('esc');

        assert.strictEqual(this.renderedPopover.option('visible'), false, 'the rendered popover is hidden on Escape');
    });

    QUnit.test('dispose should keep the Tab handlers of other popovers if the popover is not rendered', function(assert) {
        this.renderedPopover = new Popover($('#what'), {
            target: '#where',
            visible: true,
            shading: true,
        });
        const tabKeyHandlerSpy = sinon.spy(this.renderedPopover, '_tabKeyHandler');

        this.createLockedPopover({ target: '#where', visible: true }).dispose();

        $(document).trigger($.Event('keydown', { key: 'Tab' }));

        assert.strictEqual(tabKeyHandlerSpy.callCount, 1, 'the rendered popover still handles Tab');
    });

    QUnit.test('dispose should keep the show handlers of other popovers with the same target if the popover is not rendered', function(assert) {
        this.renderedPopover = new Popover($('#what'), {
            target: '#where',
            showEvent: 'dxclick',
        });

        this.createLockedPopover({ target: '#where', showEvent: 'dxclick' }).dispose();

        $('#where').trigger('dxclick');

        assert.strictEqual(this.renderedPopover.option('visible'), true, 'the rendered popover is shown on click');
    });
});
