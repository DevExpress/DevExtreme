import {
    getOuterHeight,
    getOuterWidth,
    setWidth,
    getHeight,
    getInnerHeight,
    getInnerWidth,
    getWidth,
} from 'core/utils/size';

import $ from 'jquery';
import devices from '__internal/core/devices';
import fx from 'common/core/animation/fx';
import { value as viewPort } from 'core/utils/view_port';
import pointerMock from '../../helpers/pointerMock.js';
import keyboardMock from '../../helpers/keyboardMock.js';
import config from 'core/config';
import { isRenderer, isWindow } from 'core/utils/type';
import browser from 'core/utils/browser';
import { compare as compareVersions } from 'core/utils/version';
import resizeCallbacks from 'core/utils/resize_callbacks';
import windowUtils from '__internal/core/utils/window';
import uiErrors from 'ui/widget/ui.errors';
import themes from 'ui/themes';
import executeAsyncMock from '../../helpers/executeAsyncMock.js';
import { spyVisibilityEvent } from '../../helpers/visibilityChangeMock.js';
import domAdapter from '__internal/core/dom_adapter';
import {
    TEMPLATE_WRAPPER_CLASS,
    POPUP_CONTENT_SCROLLABLE_CLASS,
} from '__internal/ui/popup/popup';
import { BUTTON_CLASS } from '__internal/ui/button/button';

import 'fluent_blue_light.css!';
import 'ui/popup';
import 'ui/tooltip';
import 'ui/load_panel';
import 'ui/tab_panel';
import 'ui/scroll_view';
import 'ui/date_box';

const IS_SAFARI = !!browser.safari;
const IS_IOS_DEVICE = devices.real().platform === 'ios';
const IS_OLD_SAFARI = IS_SAFARI && compareVersions(browser.version, [11]) < 0;

const PREVENT_SAFARI_SCROLLING_CLASS = 'dx-prevent-safari-scrolling';
const CUSTOM_ITEM_CLASS = 'custom-item-class';
const TOOLBAR_LABEL_CLASS = 'dx-toolbar-label';
const TOOLBAR_CLASS = 'dx-toolbar';

themes.setDefaultTimeout(0);

QUnit.testStart(function() {
    viewPort($('#qunit-fixture').addClass(VIEWPORT_CLASS));

    let style = '<style nonce="qunit-test">\
        html, body {\
            height: 100%;\
            margin: 0;\
        }\
        \
        #qunit-fixture {\
            width: 100%;\
            height: 100%;\
        }';

    const fixtureRoot = $('#qunit-fixture').get(0);

    if(fixtureRoot.getRootNode().host) {
        style += '\
            div.shadow-container {\
                width: 100% !important;\
                height: 100% !important;\
            }\
            :host {\
                width: 100%;\
                height: 100%;\
            }';
    }

    style += '</style>';

    const markup = style +
        '<div id="popup"></div>\
        <div id="secondPopup"></div>\
        <div id="container"></div>\
        \
        <div id="popupWithAnonymousTmpl">\
            <div class="testContent">TestContent</div>\
        </div>\
        \
        <div id="popupWithContentTmpl">\
            <div data-options="dxTemplate: { name: \'content\'}">\
                <div class="testContent">testContent</div>\
            </div>\
        </div>\
        \
        <div id="popupWithTitleAndContentTmpl">\
            <div data-options="dxTemplate: { name: \'title\'}">\
                <div class="testTitle">testTitle</div>\
            </div>\
            <div data-options="dxTemplate: { name: \'content\'}">\
                <div class="testContent">testContent</div>\
            </div>\
        </div>\
        \
        <div id="popupWithTitleTemplate">\
            <div data-options="dxTemplate: { name: \'customTitle\' }">testTitle</div>\
            <div data-options="dxTemplate: { name: \'content\' }"></div>\
        </div>\
        \
        <div id="popupWithCustomAndContentTemplate">\
            <div data-options="dxTemplate: { name: \'custom\' }">\
                TestContent\
            </div>\
            <div data-options="dxTemplate: { name: \'content\' }">\
                WrongContent\
            </div>\
        </div>';

    $('#qunit-fixture').html(markup);
});

const POPUP_CLASS = 'dx-popup';
const POPUP_WRAPPER_CLASS = 'dx-popup-wrapper';
const POPUP_CONTENT_CLASS = 'dx-popup-content';
const OVERLAY_CONTENT_CLASS = 'dx-overlay-content';
const OVERLAY_WRAPPER_CLASS = 'dx-overlay-wrapper';
const POPUP_BOTTOM_CLASS = 'dx-popup-bottom';
const POPUP_FULL_SCREEN_CLASS = 'dx-popup-fullscreen';
const POPUP_TITLE_CLASS = 'dx-popup-title';
const POPUP_TITLE_CLOSEBUTTON_CLASS = 'dx-closebutton';
const POPUP_HAS_CLOSE_BUTTON_CLASS = 'dx-has-close-button';
const POPUP_NORMAL_CLASS = 'dx-popup-normal';
const POPUP_CONTENT_FLEX_HEIGHT_CLASS = 'dx-popup-flex-height';
const POPUP_CONTENT_INHERIT_HEIGHT_CLASS = 'dx-popup-inherit-height';
const POPUP_BOTTOM_RIGHT_RESIZE_HANDLE_CLASS = 'dx-resizable-handle-corner-bottom-right';
const POPUP_TOP_LEFT_RESIZE_HANDLE_CLASS = 'dx-resizable-handle-corner-top-left';
const DISABLED_STATE_CLASS = 'dx-state-disabled';
const FOCUSED_STATE_CLASS = 'dx-state-focused';
const TOOLBAR_ITEM_CONTENT_CLASS = 'dx-toolbar-item-content';

const POPUP_DRAGGABLE_CLASS = 'dx-popup-draggable';

const VIEWPORT_CLASS = 'dx-viewport';
const SWATCH_CLASS = 'dx-swatch-custom';
const THEME_MODE = 'dark';
const THEME_MODE_CLASS = `dx-theme-mode-${THEME_MODE}`;

const nestedScope = (decorate) => decorate($('<div>').appendTo($('<div>').appendTo('#qunit-fixture')));

const overlayScopes = [{
    name: 'swatch',
    containerClass: SWATCH_CLASS,
    decorate: ($scope) => $scope.addClass(SWATCH_CLASS)
}, {
    name: 'theme mode',
    containerClass: THEME_MODE_CLASS,
    decorate: ($scope) => {
        $scope.get(0).style.setProperty('--dx-theme-mode', THEME_MODE);

        return $scope;
    }
}];

const viewport = function() { return $(`.${VIEWPORT_CLASS}`); };

QUnit.module('basic', {
    beforeEach: function() {
        executeAsyncMock.setup();
    },
    afterEach: function() {
        executeAsyncMock.teardown();
    }
}, () => {
    QUnit.test('markup init', function(assert) {
        const $element = $('#popup').dxPopup();
        assert.ok($element.hasClass(POPUP_CLASS));

        $element.dxPopup('show');

        const $container = viewport().find(`.${POPUP_WRAPPER_CLASS}`).children();
        assert.ok($container.hasClass(OVERLAY_CONTENT_CLASS));
        assert.ok($container.children(':eq(0)').hasClass(POPUP_TITLE_CLASS));
        assert.ok($container.children(':eq(1)').hasClass(POPUP_CONTENT_CLASS));
    });

    QUnit.test('content', function(assert) {
        const instance = $('#popup').dxPopup({
            visible: true
        }).dxPopup('instance');

        assert.equal(instance.$content().get(0), viewport().find(`.${POPUP_WRAPPER_CLASS}`).find(`.${POPUP_CONTENT_CLASS}`).get(0));
    });

    QUnit.test('role="dialog" attribute should be set', function(assert) {
        const instance = $('#popup').dxPopup().dxPopup('instance');

        const $overlayContent = instance.$content().parent();

        assert.strictEqual($overlayContent.attr('role'), 'dialog');
    });

    QUnit.test('aria-labelledby is equal to title id', function(assert) {
        const instance = $('#popup').dxPopup({
            title: 'title',
            visible: true,
        }).dxPopup('instance');

        const $overlayContent = instance.$content().parent();
        const titleId = $overlayContent.find(`.${TOOLBAR_LABEL_CLASS}`).attr('id');

        assert.strictEqual($overlayContent.attr('aria-labelledby'), titleId);
    });

    QUnit.test('aria-labelledby is not set when title is null', function(assert) {
        const instance = $('#popup').dxPopup({ visible: true }).dxPopup('instance');

        const $overlayContent = instance.$content().parent();

        assert.strictEqual($overlayContent.attr('aria-labelledby'), undefined);
    });

    QUnit.test('aria-labelledby should be correct after runtime change', function(assert) {
        const instance = $('#popup').dxPopup({
            title: 'title',
            visible: true,
        }).dxPopup('instance');

        const $overlayContent = instance.$content().parent();
        const titleIdFirst = $overlayContent.find(`.${TOOLBAR_LABEL_CLASS}`).attr('id');

        assert.strictEqual($overlayContent.attr('aria-labelledby'), titleIdFirst);

        instance.option('title', 'title 2');
        const titleIdSecond = $overlayContent.find(`.${TOOLBAR_LABEL_CLASS}`).attr('id');

        assert.strictEqual($overlayContent.attr('aria-labelledby'), titleIdSecond);
        assert.notStrictEqual($overlayContent.attr('aria-labelledby'), titleIdFirst);

        instance.option('title', '');
        const $title = $overlayContent.find(`.${TOOLBAR_LABEL_CLASS}`).get(0);

        assert.strictEqual($title, undefined);
        assert.strictEqual($overlayContent.attr('aria-labelledby'), undefined);
    });

    QUnit.test('aria-labelledby should not be set when a custom titleTemplate renders no label element', function(assert) {
        const instance = $('#popup').dxPopup({
            title: 'title',
            titleTemplate: () => $('<div>').text('custom title'),
            visible: true,
        }).dxPopup('instance');

        const $overlayContent = instance.$content().parent();

        assert.strictEqual($overlayContent.attr('aria-labelledby'), undefined);
    });

    QUnit.test('aria-labelledby should not reference a missing element after a runtime titleTemplate change', function(assert) {
        const instance = $('#popup').dxPopup({
            title: 'title',
            visible: true,
        }).dxPopup('instance');

        const $overlayContent = instance.$content().parent();

        assert.ok($overlayContent.attr('aria-labelledby'), 'aria-labelledby is set for the default title');

        instance.option('titleTemplate', () => $('<div>').text('custom title'));

        assert.strictEqual($overlayContent.attr('aria-labelledby'), undefined);
    });

    QUnit.test('popup wrapper should have fixed or absolute position in fullscreen', function(assert) {
        $('#popup').dxPopup({ fullScreen: true, visible: true });

        const $wrapper = $('.' + POPUP_WRAPPER_CLASS);

        assert.ok(($wrapper.css('position') === 'fixed') || ($wrapper.css('position') === 'absolute'), 'popup wrapper position type is correct');
    });

    QUnit.test('shading has width and height if enabled', function(assert) {
        $('#popup').dxPopup({ visible: true });

        const $wrapper = $('.' + POPUP_WRAPPER_CLASS);

        assert.equal(getOuterHeight($wrapper), getOuterHeight($('#qunit-fixture')), 'height is 100%');
        assert.equal(getOuterWidth($wrapper), getOuterWidth($('#qunit-fixture')), 'width is 100%');
    });

    QUnit.test('default options', function(assert) {
        const $popup = $('#popup').dxPopup({ title: 'Any header', visible: true });
        const instance = $popup.dxPopup('instance');
        const $overlayContent = instance.$content().parent();

        assert.equal(instance.option('title'), 'Any header');
        assert.equal(instance.option('title'), $overlayContent.children().eq(0).text());

        instance.option('title', 'Other header');
        assert.equal($overlayContent.children().eq(0).text(), 'Other header');
    });

    QUnit.test('content template', function(assert) {
        const $popup = $('#popupWithContentTmpl').dxPopup({ visible: true });
        const instance = $popup.dxPopup('instance');
        const $content = instance.$content();

        instance.show();

        assert.equal($content.children().length, 1);
        assert.ok($content.find('.testContent').length);
        assert.equal($content.text().trim(), 'testContent');
    });

    QUnit.test('title and content template', function(assert) {
        const $popup = $('#popupWithTitleAndContentTmpl').dxPopup({ visible: true });
        const instance = $popup.dxPopup('instance');
        const $title = $(`.${POPUP_TITLE_CLASS}`, viewport());
        const $content = instance.$content();

        assert.equal($title.children().length, 1);
        assert.ok($title.find('.testTitle').length);
        assert.equal($title.text().trim(), 'testTitle');

        assert.equal($content.children().length, 1);
        assert.ok($content.find('.testContent').length);
        assert.equal($content.text().trim(), 'testContent');
    });

    QUnit.test('custom titleTemplate option', function(assert) {
        $('#popupWithTitleTemplate').dxPopup({ titleTemplate: 'customTitle', visible: true });

        const $title = $(`.${POPUP_TITLE_CLASS}`, viewport());
        assert.equal($title.text().trim(), 'testTitle', 'title text is correct');
    });

    QUnit.test('done button is located after cancel button in device', function(assert) {
        devices.current('androidPhone');

        const $popup = $('#popup').dxPopup({
            toolbarItems: [{ shortcut: 'done' }, { shortcut: 'cancel' }],
            animation: null,
            visible: true
        });
        const instance = $popup.dxPopup('instance');

        let $popupBottom = instance.$content().parent().find('.dx-popup-bottom');

        assert.equal($popupBottom.text(), 'CancelOK', 'buttons order is correct');

        instance.option('toolbarItems', [{ shortcut: 'cancel' }, { shortcut: 'done' }]);
        $popupBottom = instance.$content().parent().find('.dx-popup-bottom');
        assert.equal($popupBottom.text(), 'CancelOK', 'buttons order is correct');
        devices.current(devices.real());
    });

    QUnit.test('buttons should be rendered correctly after toolbar was repainted', function(assert) {
        devices.current('desktop');
        const $popup = $('#popup').dxPopup({
            visible: true,
            toolbarItems: [
                { 'widget': 'dxButton', 'toolbar': 'bottom', 'location': 'before', 'options': { 'text': 'Today', 'type': 'today' } },
                { 'shortcut': 'done', 'options': { 'text': 'OK' }, 'toolbar': 'bottom', 'location': 'after' },
                { 'shortcut': 'cancel', 'options': { 'text': 'Cancel' }, 'toolbar': 'bottom', 'location': 'after' }]

        });
        const instance = $popup.dxPopup('instance');
        const $popupBottom = instance.$content().parent().find('.dx-popup-bottom');

        $popupBottom.dxToolbar('repaint');
        assert.equal($popupBottom.text(), 'TodayOKCancel', 'buttons order is correct');
        devices.current(devices.real());
    });

    QUnit.test('Check that title do not render twice or more, Q553652', function(assert) {
        const $popup = $('#popup').dxPopup({ visible: true, title: 'test' });
        const instance = $popup.dxPopup('instance');

        assert.equal(instance.option('title'), 'test', 'title is test');
        assert.equal($(`.${POPUP_TITLE_CLASS}`, viewport()).length, 1, 'there can be only one title');

        instance.option('visible', false);
        instance.option('title', 'test2');
        instance.option('visible', true);

        assert.equal(instance.option('title'), 'test2', 'title is test2');
        assert.equal($(`.${POPUP_TITLE_CLASS}`, viewport()).length, 1, 'there can be only one title');
    });

    QUnit.test('close button is not shown when title is not displayed', function(assert) {
        const $popup = $('#popup').dxPopup({ visible: true, closeButton: true, showTitle: false });
        const $closeButton = $('.' + POPUP_TITLE_CLOSEBUTTON_CLASS, $popup);

        assert.equal($closeButton.length, 0, 'close button element');
    });

    QUnit.test('close button is shown when title changes', function(assert) {
        const popup = $('#popup').dxPopup({
            visible: true,
            showTitle: true,
            showCloseButton: true
        }).dxPopup('instance');

        popup.option('title', 'new title');

        const $titleToolbar = popup.$wrapper().find(`.${POPUP_TITLE_CLASS}`);
        assert.ok($(`.${POPUP_TITLE_CLOSEBUTTON_CLASS}`, $titleToolbar).length);
    });

    QUnit.test('popup top toolbar rendering', function(assert) {
        $('#popup').dxPopup({
            visible: true,
            toolbarItems: [{ text: 'top text', toolbar: 'top', location: 'center' }]
        });

        const $popupWrapper = $('.' + POPUP_WRAPPER_CLASS);
        const $titleToolbar = $popupWrapper.find('.' + POPUP_TITLE_CLASS);

        assert.ok($titleToolbar.hasClass('dx-toolbar'), 'top toolbar is present');
        assert.equal($titleToolbar.text(), 'top text', 'top toolbar has correct content');
    });

    QUnit.test('popup bottom toolbar rendering', function(assert) {
        $('#popup').dxPopup({
            visible: true,
            toolbarItems: [{ text: 'bottom text', toolbar: 'bottom', location: 'center' }]
        });

        const $popupWrapper = $('.' + POPUP_WRAPPER_CLASS);
        const $bottomToolbar = $popupWrapper.find('.' + POPUP_BOTTOM_CLASS);

        assert.ok($bottomToolbar.hasClass('dx-toolbar'), 'bottom toolbar is present');
        assert.equal($bottomToolbar.text(), 'bottom text', 'bottom toolbar has correct content');
    });

    QUnit.test('popup toolbars have allowKeyboardNavigation: false', function(assert) {
        const $popup = $('#popup').dxPopup({
            visible: true,
            showTitle: true,
            title: 'Title',
            toolbarItems: [{ shortcut: 'done' }, { shortcut: 'cancel' }],
        });
        const instance = $popup.dxPopup('instance');

        const $bottomToolbar = instance.$content().parent().find(`.${POPUP_BOTTOM_CLASS}`);
        const bottomToolbarInstance = $bottomToolbar.dxToolbar('instance');

        const { allowKeyboardNavigation } = bottomToolbarInstance.option();
        assert.strictEqual(allowKeyboardNavigation, false, 'bottom toolbar has allowKeyboardNavigation: false');

        const $topToolbar = instance.$content().parent().find(`.${POPUP_TITLE_CLASS}`);
        const topToolbarInstance = $topToolbar.dxToolbar('instance');

        const { allowKeyboardNavigation: topAllowKeyboardNavigation } = topToolbarInstance.option();
        assert.strictEqual(topAllowKeyboardNavigation, false, 'top toolbar has allowKeyboardNavigation: false');
    });

    QUnit.test(`top toolbar has specific ${POPUP_HAS_CLOSE_BUTTON_CLASS} class`, function(assert) {
        $('#popup').dxPopup({ visible: true, showCloseButton: true, showTitle: true });
        const $titleToolbar = $('.' + POPUP_TITLE_CLASS);

        assert.ok($titleToolbar.hasClass(POPUP_HAS_CLOSE_BUTTON_CLASS));
    });

    QUnit.test(`top toolbar has no specific ${POPUP_HAS_CLOSE_BUTTON_CLASS} class if popup has no close button`, function(assert) {
        $('#popup').dxPopup({ visible: true, showCloseButton: true, showTitle: false });
        const $titleToolbar = $('.' + POPUP_TITLE_CLASS);

        assert.notOk($titleToolbar.hasClass(POPUP_HAS_CLOSE_BUTTON_CLASS));
    });

    QUnit.test('buttons rendering when aliases are specified', function(assert) {
        $('#popup').dxPopup({
            visible: true,
            showCloseButton: false,
            toolbarItems: [{ shortcut: 'cancel' }, { shortcut: 'done' }, { shortcut: 'clear' }]
        });

        const $popupWrapper = $('.' + POPUP_WRAPPER_CLASS);

        assert.equal($popupWrapper.find('.dx-button').length, 3, 'all buttons are rendered');
    });

    QUnit.test('shortcut buttons are placed in specified location', function(assert) {
        devices.current('desktop');
        $('#popup').dxPopup({
            visible: true,
            toolbarItems: [{ shortcut: 'done', location: 'after' }]
        });

        const $button = $('.' + POPUP_BOTTOM_CLASS).find('.dx-toolbar-after').find('.dx-popup-done');

        assert.equal($button.length, 1, 'done button is at correct location');
        devices.current(devices.real());
    });

    QUnit.test('items should be rendered with toolbarItems.toolbar=top as default', function(assert) {
        $('#popup').dxPopup({
            visible: true,
            toolbarItems: [{ text: 'sample', location: 'center' }]
        });

        const $popupWrapper = $('.' + POPUP_WRAPPER_CLASS);
        const $titleToolbar = $popupWrapper.find('.' + POPUP_TITLE_CLASS);

        const instance = $('#popup').dxPopup('instance');

        assert.equal(instance.option('toolbarItems')[0].toolbar, 'top', 'toolbar property was set correctly');
        assert.equal($titleToolbar.text(), 'sample', 'top toolbar has correct content');
    });

    QUnit.test('toolbar must receive rtlEnabled option from dxPopup', function(assert) {
        const $popup = $('#popup').dxPopup({
            visible: true,
            rtlEnabled: true,
            toolbarItems: [
                { 'widget': 'dxButton', 'toolbar': 'bottom', 'location': 'before', 'options': { 'text': 'Today', 'type': 'today' } },
                { 'shortcut': 'done', 'options': { 'text': 'OK' }, 'toolbar': 'bottom', 'location': 'after' },
                { 'shortcut': 'cancel', 'options': { 'text': 'Cancel' }, 'toolbar': 'bottom', 'location': 'after' }]

        });
        const instance = $popup.dxPopup('instance');
        const toolbarInstance = instance.$content().parent().find('.dx-popup-bottom').dxToolbar('instance');

        assert.ok(toolbarInstance.option('rtlEnabled'), 'toolbar rtlEnabled option is true');
    });

    QUnit.test('toolbar must receive rtlEnabled from dxPopup after optionChanged', function(assert) {
        const $popup = $('#popup').dxPopup({
            visible: true,
            rtlEnabled: true,
            deferRendering: false,
            toolbarItems: [
                { 'widget': 'dxButton', 'toolbar': 'bottom', 'location': 'before', 'options': { 'text': 'Today', 'type': 'today' } },
                { 'shortcut': 'done', 'options': { 'text': 'OK' }, 'toolbar': 'bottom', 'location': 'after' },
                { 'shortcut': 'cancel', 'options': { 'text': 'Cancel' }, 'toolbar': 'bottom', 'location': 'after' }]

        });
        const instance = $popup.dxPopup('instance');

        instance.option('rtlEnabled', false);
        const toolbarInstance = instance.$content().parent().find('.dx-popup-bottom').dxToolbar('instance');

        assert.notOk(toolbarInstance.option('rtlEnabled'), 'toolbar rtlEnabled option is false');
    });

    QUnit.test('toolbar must render default type buttons if useDefaultToolbarButtons is set', function(assert) {
        const popupInstance = $('#popup').dxPopup({
            visible: true,
            useDefaultToolbarButtons: true,
            deferRendering: false,
            toolbarItems: [{
                toolbar: 'bottom',
                widget: 'dxButton',
                options: { text: 'Retry', type: 'danger' }
            }, {
                toolbar: 'bottom',
                widget: 'dxButton',
                options: { text: 'Ok' }
            }]
        }).dxPopup('instance');

        const toolbarButtons = popupInstance.$content().parent().find('.dx-popup-bottom .dx-button');

        assert.ok(toolbarButtons.eq(0).hasClass('dx-button-danger'), 'button has custom class');
        assert.ok(toolbarButtons.eq(1).hasClass('dx-button-default'), 'button default class is default, not normal');
    });

    QUnit.test('toolbar must render flat buttons and shortcuts if useFlatToolbarButtons is set', function(assert) {
        devices.current('desktop');
        const popupInstance = $('#popup').dxPopup({
            visible: true,
            useFlatToolbarButtons: true,
            deferRendering: false,
            toolbarItems: [{
                shortcut: 'done',
                options: { text: 'Retry' }
            }, {
                toolbar: 'bottom',
                widget: 'dxButton',
                options: { text: 'Ok' }
            }]
        }).dxPopup('instance');

        const toolbarButtons = popupInstance.$content().parent().find('.dx-popup-bottom .dx-button');

        assert.ok(toolbarButtons.eq(0).hasClass('dx-button-mode-contained'), 'shortcut has dx-button-mode-text class');
        assert.ok(toolbarButtons.eq(1).hasClass('dx-button-mode-text'), 'button has dx-button-mode-text class');
        devices.current(devices.real());
    });

    QUnit.test('disabled=true should add "dx-state-disabled" class to popup content (T1046427)', function(assert) {
        const popup = $('#popup').dxPopup({
            visible: true,
            disabled: true
        }).dxPopup('instance');

        assert.ok(popup.$content().hasClass(DISABLED_STATE_CLASS));

        popup.option('disabled', false);
        assert.notOk(popup.$content().hasClass(DISABLED_STATE_CLASS), 'class is removed after runtime change to false');
    });

    QUnit.test('disabled=true should pass disabled to toolbars', function(assert) {
        const popup = $('#popup').dxPopup({
            visible: true,
            disabled: true,
            toolbarItems: [{
                location: 'before',
                name: 'topButton',
                visible: true,
                widget: 'dxButton'
            }, {
                location: 'after',
                toolbar: 'bottom',
                name: 'bottomButton',
                visible: true,
                widget: 'dxButton'
            }]
        }).dxPopup('instance');

        assert.ok(popup.topToolbar().hasClass(DISABLED_STATE_CLASS), 'top toolbar has disabled class');
        assert.ok(popup.bottomToolbar().hasClass(DISABLED_STATE_CLASS), 'bottom toolbar has disabled class');

        popup.option('disabled', false);
        assert.notOk(popup.topToolbar().hasClass(DISABLED_STATE_CLASS), 'class is removed from top toolbar');
        assert.notOk(popup.bottomToolbar().hasClass(DISABLED_STATE_CLASS), 'class is removed from bottom toolbar');
    });

    QUnit.test('popup should update zIndex on focus', function(assert) {
        const firstPopup = $('#popup').dxPopup({ visible: true, focusStateEnabled: true, shading: false }).dxPopup('instance');
        const secondPopup = $('#secondPopup').dxPopup({ visible: true, focusStateEnabled: true, shading: false }).dxPopup('instance');
        const baseZIndex = 1501;

        firstPopup.focus();

        const firstPopupZIndex = parseInt(firstPopup.$wrapper().css('zIndex'), 10);

        secondPopup.focus();

        const secondPopupZIndex = parseInt(secondPopup.$wrapper().css('zIndex'), 10);

        assert.strictEqual(firstPopupZIndex, baseZIndex + 2);
        assert.strictEqual(secondPopupZIndex, baseZIndex + 3);
    });

    QUnit.test('popup should not update z-index if it is already a biggest one', function(assert) {
        const popup = $('#popup').dxPopup({ visible: true, focusStateEnabled: true, shading: false }).dxPopup('instance');
        const expectedZIndex = 1501;

        popup.focus();

        const ZIndex = parseInt(popup.$wrapper().css('zIndex'), 10);

        assert.ok(popup.$overlayContent().hasClass(FOCUSED_STATE_CLASS), 'popup is focused');
        assert.strictEqual(ZIndex, expectedZIndex);
    });

    QUnit.test('popup should update zIndex on native focus', function(assert) {
        const popup = $('#popup').dxPopup({ visible: true, focusStateEnabled: true, shading: false }).dxPopup('instance');
        $('#secondPopup').dxPopup({ visible: true, focusStateEnabled: true, shading: false });

        popup.$overlayContent().get(0).focus();

        assert.strictEqual(parseInt(popup.$wrapper().css('zIndex'), 10), 1503);
    });

    QUnit.test('popup should update zIndex on focus if a modal popup is below it', function(assert) {
        $('<div>').appendTo('#qunit-fixture').dxPopup({ visible: true, focusStateEnabled: true, shading: true });
        const popup = $('#popup').dxPopup({ visible: true, focusStateEnabled: true, shading: false }).dxPopup('instance');
        $('#secondPopup').dxPopup({ visible: true, focusStateEnabled: true, shading: false });

        popup.focus();

        assert.strictEqual(parseInt(popup.$wrapper().css('zIndex'), 10), 1504);
    });

    const focusMethods = [
        { name: 'focus()', focus: (popup) => popup.focus() },
        { name: 'native focus', focus: (popup) => popup.$overlayContent().get(0).focus() },
    ];

    [
        { lower: 'popup', lowerShading: false, upper: 'modal popup', upperShading: true },
        { lower: 'modal popup', lowerShading: true, upper: 'modal popup', upperShading: true },
        { lower: 'modal popup', lowerShading: true, upper: 'popup', upperShading: false },
    ].forEach(({ lower, lowerShading, upper, upperShading }) => {
        focusMethods.forEach(({ name, focus }) => {
            QUnit.test(`${lower} should not update zIndex on ${name} if a ${upper} is above it`, function(assert) {
                const lowerPopup = $('#popup').dxPopup({ visible: true, focusStateEnabled: true, shading: lowerShading }).dxPopup('instance');
                const upperPopup = $('#secondPopup').dxPopup({ visible: true, focusStateEnabled: true, shading: upperShading }).dxPopup('instance');

                focus(lowerPopup);

                assert.ok(lowerPopup.$overlayContent().hasClass(FOCUSED_STATE_CLASS), `${lower} is focused`);
                assert.strictEqual(parseInt(lowerPopup.$wrapper().css('zIndex'), 10), 1501, `${lower} zIndex`);
                assert.strictEqual(parseInt(upperPopup.$wrapper().css('zIndex'), 10), 1502, `${upper} zIndex`);
            });
        });
    });

    QUnit.test('popup should not update zIndex on focus if a load panel with shading is above it', function(assert) {
        const popup = $('#popup').dxPopup({ visible: true, focusStateEnabled: true, shading: false }).dxPopup('instance');
        const loadPanel = $('#secondPopup').dxLoadPanel({ visible: true, shading: true }).dxLoadPanel('instance');

        popup.focus();

        assert.ok(popup.$overlayContent().hasClass(FOCUSED_STATE_CLASS), 'popup is focused');
        assert.strictEqual(parseInt(popup.$wrapper().css('zIndex'), 10), 1501, 'popup zIndex');
        assert.strictEqual(parseInt(loadPanel.$wrapper().css('zIndex'), 10), 1502, 'load panel zIndex');
    });

    QUnit.test('popup should not update zIndex on focus if a load panel shades its content', function(assert) {
        const popup = $('#popup').dxPopup({ visible: true, focusStateEnabled: true, shading: false }).dxPopup('instance');
        const otherPopup = $('#secondPopup').dxPopup({ visible: true, shading: false }).dxPopup('instance');
        const loadPanel = $('<div>').appendTo('#qunit-fixture').dxLoadPanel({
            visible: true,
            shading: true,
            position: { of: popup.$content() },
        }).dxLoadPanel('instance');

        popup.focus();

        assert.ok(popup.$overlayContent().hasClass(FOCUSED_STATE_CLASS), 'popup is focused');
        assert.strictEqual(parseInt(popup.$wrapper().css('zIndex'), 10), 1501, 'popup zIndex');
        assert.strictEqual(parseInt(otherPopup.$wrapper().css('zIndex'), 10), 1502, 'other popup zIndex');
        assert.strictEqual(parseInt(loadPanel.$wrapper().css('zIndex'), 10), 1503, 'load panel zIndex');

        loadPanel.dispose();
    });

    QUnit.test('popup should update zIndex on focus if a load panel above it shades another popup', function(assert) {
        const popup = $('#popup').dxPopup({ visible: true, focusStateEnabled: true, shading: false }).dxPopup('instance');
        const shadedPopup = $('#secondPopup').dxPopup({ visible: true, shading: false }).dxPopup('instance');
        const loadPanel = $('<div>').appendTo('#qunit-fixture').dxLoadPanel({
            visible: true,
            shading: true,
            position: { of: shadedPopup.$content() },
        }).dxLoadPanel('instance');

        popup.focus();

        assert.strictEqual(parseInt(popup.$wrapper().css('zIndex'), 10), 1504, 'popup zIndex');
        assert.strictEqual(parseInt(loadPanel.$wrapper().css('zIndex'), 10), 1503, 'load panel zIndex');

        loadPanel.dispose();
    });

    QUnit.module('modal popup in a container', {
        beforeEach: function() {
            this.createPane = (left) => $('<div>')
                .css({ position: 'absolute', top: 0, left, width: 300, height: 300 })
                .appendTo('#qunit-fixture');
            this.createPopup = (options) => $('<div>')
                .appendTo('#qunit-fixture')
                .dxPopup({ visible: true, focusStateEnabled: true, width: 100, height: 100, ...options })
                .dxPopup('instance');
        }
    }, () => {
        QUnit.test('popup should update zIndex on focus if a modal popup above it shades another container', function(assert) {
            const $popupPane = this.createPane(0);
            const $modalPane = this.createPane(400);
            const popup = this.createPopup({ shading: false, container: $popupPane, position: { of: $popupPane } });
            this.createPopup({ shading: false, container: $popupPane, position: { of: $popupPane } });
            this.createPopup({ shading: true, container: $modalPane, position: { of: $modalPane } });

            popup.focus();

            assert.strictEqual(parseInt(popup.$wrapper().css('zIndex'), 10), 1504);
        });

        QUnit.test('popup should not update zIndex on focus if a modal popup above it shades the element both are positioned at', function(assert) {
            const $pane = this.createPane(0);
            const popup = this.createPopup({ shading: false, position: { of: $pane } });
            const modalPopup = this.createPopup({ shading: true, position: { of: $pane } });
            const shadingRect = modalPopup.$wrapper().get(0).getBoundingClientRect();
            const popupRect = popup.$overlayContent().get(0).getBoundingClientRect();

            popup.focus();

            assert.ok(
                popupRect.left >= shadingRect.left && popupRect.right <= shadingRect.right
                    && popupRect.top >= shadingRect.top && popupRect.bottom <= shadingRect.bottom,
                'modal popup shading covers popup',
            );
            assert.ok(popup.$overlayContent().hasClass(FOCUSED_STATE_CLASS), 'popup is focused');
            assert.strictEqual(parseInt(popup.$wrapper().css('zIndex'), 10), 1501, 'popup zIndex');
            assert.strictEqual(parseInt(modalPopup.$wrapper().css('zIndex'), 10), 1502, 'modal popup zIndex');
        });

        QUnit.test('popup should not update zIndex on focus if a modal popup above it shades its container', function(assert) {
            const $pane = this.createPane(0);
            const popup = this.createPopup({ shading: false, container: $pane, position: { of: $pane } });
            const modalPopup = this.createPopup({ shading: true, container: $pane, position: { of: $pane } });

            popup.focus();

            assert.ok(popup.$overlayContent().hasClass(FOCUSED_STATE_CLASS), 'popup is focused');
            assert.strictEqual(parseInt(popup.$wrapper().css('zIndex'), 10), 1501, 'popup zIndex');
            assert.strictEqual(parseInt(modalPopup.$wrapper().css('zIndex'), 10), 1502, 'modal popup zIndex');
        });
    });

    QUnit.module('show animation completes under a modal overlay', {
        beforeEach: function() {
            this.animateStub = sinon.stub(fx, 'animate');
        },
        afterEach: function() {
            this.animateStub.restore();
        }
    }, () => {
        [
            { name: 'modal popup', show: () => $('#secondPopup').dxPopup({ visible: true, animation: null }).dxPopup('instance') },
            { name: 'load panel', show: () => $('#secondPopup').dxLoadPanel({ visible: true, shading: true }).dxLoadPanel('instance') },
        ].forEach(({ name, show }) => {
            QUnit.test(`modal popup should not update zIndex if a ${name} is shown during its show animation`, function(assert) {
                const popup = $('#popup').dxPopup({ visible: true, focusStateEnabled: true }).dxPopup('instance');
                const upperOverlay = show();

                this.animateStub.firstCall.args[1].complete();

                assert.ok(popup.$overlayContent().hasClass(FOCUSED_STATE_CLASS), 'popup is focused');
                assert.strictEqual(parseInt(popup.$wrapper().css('zIndex'), 10), 1501, 'popup zIndex');
                assert.strictEqual(parseInt(upperOverlay.$wrapper().css('zIndex'), 10), 1502, `${name} zIndex`);
            });
        });
    });

    ['outlined', 'underlined', 'filled'].forEach((stylingMode) => {
        QUnit.test(`popup content should not be scrollable with datebox in stylingMode: ${stylingMode} (T1100188)`, function(assert) {
            const popupContent = $(
                `<div id="scrollView">
                    <div id="dateBox"></div>
                </div>'`
            );
            popupContent.appendTo($('#popup'));

            $('#popup').dxPopup({
                height: 'auto',
                visible: true,
            });

            const scrollView = $('#scrollView').dxScrollView({
                scrollByContent: true,
                showScrollbar: 'always'
            }).dxScrollView('instance');

            $('#dateBox').dxDateBox({
                label: 'Hello',
                stylingMode,
                displayFormat: 'dd.MM.yyyy'
            });

            scrollView.scrollTo(100);

            assert.deepEqual(scrollView.scrollOffset(), { top: 0, left: 0 }, 'scroll position does not changed');
        });
    });

    QUnit.module('Breaking change t1123711 - warning W1021', () => {
        QUnit.test('should be logged if container is invalid', function(assert) {
            sinon.spy(uiErrors, 'log');

            try {
                $('#popup').dxPopup({
                    container: 'invalid',
                    visible: true
                });

                assert.ok(uiErrors.log.calledOnce, 'only one warning is logged');
                assert.deepEqual(uiErrors.log.lastCall.args, [
                    'W1021',
                    'dxPopup',
                ], 'args of the log method');
            } finally {
                uiErrors.log.restore();
            }
        });

        QUnit.test('should not not be logged if container is valid', function(assert) {
            sinon.spy(uiErrors, 'log');

            try {
                $('#popup').dxPopup({
                    container: 'body',
                    visible: true
                });

                assert.ok(uiErrors.log.notCalled, 'no warning is logged');
            } finally {
                uiErrors.log.restore();
            }
        });
    });
});

QUnit.module('dimensions', {
    beforeEach: function() {
        fx.off = true;
        executeAsyncMock.setup();
    },
    afterEach: function() {
        fx.off = false;
        executeAsyncMock.teardown();
    }
}, () => {
    QUnit.test('content must not overlap bottom buttons', function(assert) {
        devices.current('desktop');
        const $popup = $('#popup').dxPopup({
            toolbarItems: [{ shortcut: 'cancel' }, { shortcut: 'done' }, { shortcut: 'clear' }],
            showCloseButton: true,
            visible: true
        });
        const instance = $popup.dxPopup('instance');
        const $popupContent = instance.$content();
        const $popupBottom = $popupContent.parent().find('.dx-popup-bottom');

        assert.roughEqual($popupContent.offset().top + getOuterHeight($popupContent), $popupBottom.offset().top, 0.1, 'content does not overlap bottom buttons');
        devices.current(devices.real());
    });

    QUnit.test('dimensions should be shrunk correctly with height = auto specified', function(assert) {
        const $content = $('#popup').dxPopup({
            visible: true,
            width: 'auto',
            height: 'auto',
            contentTemplate: function() {
                return $('<div>').width(200).height(200);
            }
        }).dxPopup('instance').$content();

        const popupContentHeight = getHeight($content);
        const addedContent = $('<div>').width(200).height(200);
        $content.append(addedContent);

        assert.equal(getHeight($content), popupContentHeight + getHeight(addedContent));
    });

    QUnit.test('dxPopup should render custom template with render function that returns dom node', function(assert) {
        const popup = $('#popup').dxPopup({
            visible: true,
            width: 'auto',
            height: 'auto',
            integrationOptions: {
                templates: {
                    'title': {
                        render: () => {
                            const $element = $('<span>')
                                .addClass(TEMPLATE_WRAPPER_CLASS)
                                .text('text');

                            return $element.get(0);
                        }
                    }
                }
            }
        }).dxPopup('instance');

        const popupOverlayContent = popup.$overlayContent();
        const text = popupOverlayContent.text();

        assert.strictEqual(text, 'text', 'container is correct');
    });

    QUnit.test('dimensions should be shrunk correctly with floating heights', function(assert) {
        const floatingTemplate = function() {
            const $result = $('<div>').width(20);
            $result.get(0).style.height = '20.2px';
            return $result;
        };
        const $content = $('<div>').appendTo('#qunit-fixture').dxPopup({
            visible: true,
            width: 'auto',
            height: 'auto',
            minHeight: 10,
            animation: null,
            toolbarItems: [{ toolbar: 'bottom' }],
            titleTemplate: floatingTemplate,
            contentTemplate: floatingTemplate,
            bottomTemplate: floatingTemplate
        }).dxPopup('instance').$content();

        const contentPaddings = getOuterHeight($content) - getHeight($content);
        const computedContentHeight = $content.get(0).getBoundingClientRect().height - contentPaddings;

        const realContentHeight = floatingTemplate().appendTo('#qunit-fixture').get(0).getBoundingClientRect().height;
        assert.ok(Math.abs(computedContentHeight - realContentHeight) < 0.02, computedContentHeight + ' ' + realContentHeight);
    });

    QUnit.test('content height change should be correctly handled', function(assert) {
        const instance = $('#popup').dxPopup({
            'height': 100,
            'visible': true
        }).dxPopup('instance');

        const $popupContent = instance.$content();
        const $overlayContent = $popupContent.parent();
        const $contentElement = $('<div>').height(50);

        $popupContent.append($contentElement);
        instance.option('height', 'auto');
        assert.notEqual(getHeight($overlayContent), 100, 'auto height option');
    });

    ['minWidth', 'maxWidth', 'minHeight', 'maxHeight'].forEach((option) => {
        QUnit.test(`overlay content should have correct ${option} attr`, function(assert) {
            const instance = $('#popup').dxPopup({
                [option]: 100,
                visible: true
            }).dxPopup('instance');

            const overlayContentElement = instance.$content().parent().get(0);

            assert.strictEqual(overlayContentElement.style[option], '100px', 'css attr value is correct');
        });

        QUnit.test(`overlay content ${option} attr should be restored after fullScreen option set to true`, function(assert) {
            const instance = $('#popup').dxPopup({
                [option]: 100,
                visible: true
            }).dxPopup('instance');

            const overlayContentElement = instance.$content().parent().get(0);

            instance.option('fullScreen', true);
            assert.strictEqual(overlayContentElement.style[option], '', 'css attr value is restored');
        });
    });

    QUnit.test('minHeight should affect popup content height correctly', function(assert) {
        const $popup = $('#popup').dxPopup({
            visible: true,
            width: 'auto',
            height: 'auto',
            minHeight: 400,
            toolbarItems: [{ text: 'text', toolbar: 'top', location: 'center' }, { text: 'text', toolbar: 'bottom', location: 'center' }],
            titleTemplate: function() { return $('<div>').width('100%').height(100); },
            bottomTemplate: function() { return $('<div>').width('100%').height(100); },
            contentTemplate: function() { return $('<div>').width(1000).height(0); }
        });
        const instance = $popup.dxPopup('instance');
        const $popupContent = instance.$content();
        const $overlayContent = $popupContent.parent();
        const $popupTitle = $overlayContent.find('.dx-popup-title');
        const $popupBottom = $overlayContent.find('.dx-popup-bottom');

        assert.equal(
            getOuterHeight($popupContent, true) + getOuterHeight($popupTitle, true) + getOuterHeight($popupBottom, true),
            getHeight($overlayContent)
        );
    });

    QUnit.test('maxHeight should affect popup content height correctly', function(assert) {
        const $popup = $('#popup').dxPopup({
            visible: true,
            width: 'auto',
            height: 'auto',
            maxHeight: 400,
            toolbarItems: [{ text: 'text', toolbar: 'top', location: 'center' }, { text: 'text', toolbar: 'bottom', location: 'center' }],
            titleTemplate: function() { return $('<div>').width('100%').height(100); },
            bottomTemplate: function() { return $('<div>').width('100%').height(100); },
            contentTemplate: function() { return $('<div>').width(1000).height(1000); }
        });
        const instance = $popup.dxPopup('instance');
        const $popupContent = instance.$content();
        const $overlayContent = $popupContent.parent();
        const $popupTitle = $overlayContent.find('.dx-popup-title');
        const $popupBottom = $overlayContent.find('.dx-popup-bottom');

        assert.equal(
            getOuterHeight($popupContent, true) + getOuterHeight($popupTitle, true) + getOuterHeight($popupBottom, true),
            getHeight($overlayContent)
        );
    });

    QUnit.module('Popup should keep nested scroll position on geometry rerendering', {
        beforeEach: function() {
            const SCROLLABLE_CONTAINER_CLASS = 'test-scroll';
            this.instance = $('#popup').dxPopup({
                visible: true,
                resizeEnabled: true,
                width: 'auto',
                contentTemplate: () => {
                    const $content = $('<div>').height(3000);
                    const $wrapper = $('<div>');

                    return $wrapper
                        .addClass(SCROLLABLE_CONTAINER_CLASS)
                        .css({
                            height: '100%',
                            width: 50,
                            overflow: 'auto'
                        })
                        .append($content);
                }
            }).dxPopup('instance');
            this.$scrollableContainer = $(`.${SCROLLABLE_CONTAINER_CLASS}`);
            this.$scrollableContainer.scrollTop(300);
        }
    }, () => {
        QUnit.test('on window resize', function(assert) {
            assert.strictEqual(this.$scrollableContainer.scrollTop(), 300, 'scroll position is set');

            resizeCallbacks.fire();
            assert.strictEqual(this.$scrollableContainer.scrollTop(), 300, 'scroll position is not changed');
        });

        QUnit.test('on dimension option change', function(assert) {
            this.instance.option('width', 100);

            assert.strictEqual(this.$scrollableContainer.scrollTop(), 300, 'scroll position is not changed');
        });

        QUnit.test('on content dimension change', function(assert) {
            const showingObserved = assert.async();
            const contentResizingObserved = assert.async();
            setTimeout(() => {
                setWidth(this.$scrollableContainer, 300);
                setTimeout(() => {
                    assert.strictEqual(this.$scrollableContainer.scrollTop(), 300, 'scroll position is not changed');
                    contentResizingObserved();
                }, 100);
                showingObserved();
            });
        });

        QUnit.test('on resize', function(assert) {
            const $overlayContent = this.instance.$overlayContent();
            const $handle = $overlayContent.find('.dx-resizable-handle-right');
            const pointer = pointerMock($handle);

            pointer.start().dragStart().drag(100).dragEnd();

            assert.strictEqual(this.$scrollableContainer.scrollTop(), 300, 'scroll position is not changed');
        });
    });

    QUnit.module('popup should be repositioned correctly after change height', {
        beforeEach: function() {
            this.getCenterY = (rect) => {
                return (rect.bottom + rect.top) / 2;
            };
            this.popup = $('#popup').dxPopup({
                visible: true,
                height: 500,
                contentTemplate: function($container) {
                    return $('<div>').height(100);
                }
            }).dxPopup('instance');

            this.contentElement = this.popup.$content().get(0);
            this.initialContentRect = this.contentElement.getBoundingClientRect();
        }
    }, () => {
        QUnit.test('from static to "auto"', function(assert) {
            this.popup.option('height', 'auto');

            const contentRect = this.contentElement.getBoundingClientRect();
            assert.roughEqual(this.getCenterY(contentRect), this.getCenterY(this.initialContentRect), 0.51, 'popup is repositioned correctly');
        });

        QUnit.test('from static to function which returns "auto"', function(assert) {
            this.popup.option('height', () => 'auto');

            const contentRect = this.contentElement.getBoundingClientRect();
            assert.roughEqual(this.getCenterY(contentRect), this.getCenterY(this.initialContentRect), 0.51, 'popup is repositioned correctly');
        });
    });
});

QUnit.module('options changed callbacks', {
    beforeEach: function() {
        devices.current('desktop');
        fx.off = true;

        this.clock = sinon.useFakeTimers();
        this.init = (options = {}) => {
            this.element = $('#popup').dxPopup(options);
            this.instance = this.element.dxPopup('instance');
        };
        this.reinit = (options) => {
            this.instance.dispose();
            this.init(options);
        };
        this.init();

        executeAsyncMock.setup();

        return new Promise((resolve) => themes.initialized(resolve));
    },

    afterEach: function() {
        fx.off = false;
        this.clock.restore();
        executeAsyncMock.teardown();
    }
}, () => {
    QUnit.test('width/height', function(assert) {
        const instance = this.instance;

        instance.show();

        const $overlayContent = instance.$content().parent();

        instance.option('width', 345);
        assert.equal(getOuterWidth($overlayContent), 345);

        instance.option('height', 567);
        assert.equal(getOuterHeight($overlayContent), 567);
    });

    QUnit.test('popup height can be changed according to the content if height = auto', function(assert) {
        const $content = $('<div>').attr('id', 'content');
        const minHeight = 100;
        const popup = $('#popup').dxPopup({
            visible: true,
            showTitle: true,
            title: 'Information',
            height: 'auto',
            contentTemplate: () => $content.append($('<div>').height(50)),
            maxHeight: 400,
            minHeight: minHeight
        }).dxPopup('instance');

        const $popup = popup.$content().parent(`.${OVERLAY_CONTENT_CLASS}`).eq(0);
        const popupHeight = getHeight($popup);

        $('<div>').height(50).appendTo($content);
        assert.strictEqual(getHeight($popup), (popupHeight + 50), 'popup height has been changed');

        $('<div>').height(450).appendTo($content);
        assert.strictEqual(getOuterHeight($popup), 400, 'popup height has been changed, it is equal to the maxHeight');

        $content.empty();
        assert.strictEqual(getOuterHeight($popup), minHeight, 'popup height has been changed, it is equal to the minHeight');

        popup.option('autoResizeEnabled', false);
        $('<div>').height(450).appendTo($content);
        assert.strictEqual(getOuterHeight($popup), minHeight, 'popup height does not change if autoResizeEnabled = false');

        popup.option('autoResizeEnabled', true);
        assert.strictEqual(getOuterHeight($popup), 400, 'popup height has been changed after autoResizeEnabled change');

        popup.option('width', 'auto');
        $content.empty();

        assert.strictEqual(getOuterHeight($popup), minHeight, 'popup with auto width can change height');
    });

    QUnit.test('popup height should support top and bottom toolbars if height = auto', function(assert) {
        const $content = $('<div>').attr('id', 'content');
        const minHeight = 170;
        const maxHeight = 400;
        const popup = $('#popup').dxPopup({
            visible: true,
            height: 'auto',
            showTitle: true,
            title: 'Information',
            toolbarItems: [{ shortcut: 'cancel' }],
            contentTemplate: () => $content,
            maxHeight: maxHeight,
            minHeight: minHeight
        }).dxPopup('instance');

        const $popup = popup.$content().parent();
        const $popupContent = popup.$content();
        const topToolbarHeight = getOuterHeight($popup.find(`.${POPUP_TITLE_CLASS}`).eq(0));
        const bottomToolbarHeight = getOuterHeight($popup.find(`.${POPUP_BOTTOM_CLASS}`).eq(0));
        const popupContentPadding = getOuterHeight($popupContent) - getHeight($popupContent);
        const popupBordersHeight = parseInt($popup.css('borderTopWidth')) + parseInt($popup.css('borderBottomWidth'));

        let popupContentHeight = getOuterHeight($popupContent);

        assert.strictEqual(getOuterHeight($popup), minHeight, 'popup has max height');
        assert.strictEqual(popupContentHeight, minHeight - topToolbarHeight - bottomToolbarHeight - popupBordersHeight, 'popup has minimum content height');

        $('<div>').height(150).appendTo($content);
        popupContentHeight = getInnerHeight($popupContent);
        assert.strictEqual(popupContentHeight, 150 + popupContentPadding, 'popup has right height');

        $('<div>').height(300).appendTo($content);
        popupContentHeight = getInnerHeight($popupContent);
        assert.strictEqual(getOuterHeight($popup), maxHeight, 'popup has max height');
        assert.strictEqual(popupContentHeight, maxHeight - topToolbarHeight - bottomToolbarHeight - popupBordersHeight, 'popup has maximum content height');
    });

    QUnit.test('popup height should support any maxHeight and minHeight option values if height = auto', function(assert) {
        devices.current('desktop');
        const $content = $('<div>').attr('id', 'content');
        const popup = $('#popup').dxPopup({
            visible: true,
            height: 'auto',
            showTitle: true,
            title: 'Information',
            contentTemplate: () => $content,
            maxHeight: '90%',
            minHeight: '50%'
        }).dxPopup('instance');

        const $popup = popup.$content().parent();
        const windowHeight = getInnerHeight($(window));
        const $popupContent = popup.$content();
        const topToolbarHeight = getOuterHeight($popup.find(`.${POPUP_TITLE_CLASS}`).eq(0));
        const popupContentPadding = getOuterHeight($popupContent) - getHeight($popupContent);

        assert.roughEqual(getOuterHeight($popup), windowHeight * 0.5, 1, 'minimum popup height in percentages');

        $('<div>').height(windowHeight).appendTo($content);
        assert.roughEqual(getOuterHeight($popup), windowHeight * 0.9, 1, 'maximum popup height in percentages');

        popup.option('maxHeight', 'none');
        assert.roughEqual(getHeight($popup), windowHeight + popupContentPadding + topToolbarHeight, 1, 'popup maxHeight: none');

        $content.empty();
        popup.option('minHeight', 'auto');
        assert.strictEqual(getHeight($popup), getOuterHeight($popup.find(`.${POPUP_TITLE_CLASS}`)) + popupContentPadding, 'popup minHeight: auto');
        devices.current(devices.real());
    });

    QUnit.test('popup overlay should have correct height strategy classes for all browsers', function(assert) {
        const popup = $('#popup').dxPopup({
            visible: true,
            height: 'auto',
            showTitle: false,
            contentTemplate: () => $('<div>')
        }).dxPopup('instance');

        const $popup = popup.$content().parent();

        assert.ok($popup.hasClass(POPUP_CONTENT_FLEX_HEIGHT_CLASS), 'has POPUP_CONTENT_FLEX_HEIGHT_CLASS with fixed width');
        assert.notOk($popup.hasClass(POPUP_CONTENT_INHERIT_HEIGHT_CLASS), 'has no POPUP_CONTENT_INHERIT_HEIGHT_CLASS with fixed width');

        popup.option('width', 'auto');

        assert.ok($popup.hasClass(POPUP_CONTENT_INHERIT_HEIGHT_CLASS), 'has POPUP_CONTENT_INHERIT_HEIGHT_CLASS with auto width');
    });

    QUnit.test('template wrapper element inherits maxHeight and minHeight styles from parent when popup dimensions are auto (T1259619)', function(assert) {
        const popup = $('#popup').dxPopup({
            visible: true,
            height: 'auto',
            width: 'auto',
            showTitle: false,
            contentTemplate() {
                return $('<div>')
                    .addClass('templateWrapper')
                    .text('testContent');
            }
        }).dxPopup('instance');

        const $templateWrapper = popup.$content().find('.templateWrapper');
        const maxHeight = $templateWrapper.css('maxHeight');
        const minHeight = $templateWrapper.css('minHeight');

        assert.strictEqual(maxHeight, 'none', 'maxHeight is inherited correctly');
        assert.strictEqual(minHeight, '0px', 'minHeight is inherited correctly');
    });

    QUnit.test('Template wrapper element uses "display: flow-root" to prevent the appearance of scrollbar (T1253645)', function(assert) {
        const popup = $('#popup').dxPopup({
            visible: true,
            width: 300,
            height: 300,
            showTitle: false,
            contentTemplate() {
                return $('<div>')
                    .addClass(TEMPLATE_WRAPPER_CLASS)
                    .append('<p>test content</p>');
            }
        }).dxPopup('instance');

        const $templateWrapper = popup.$content().find(`.${TEMPLATE_WRAPPER_CLASS}`);
        const overflow = $templateWrapper.css('display');

        assert.strictEqual(overflow, 'flow-root', 'overflow property is set to hidden');
    });

    QUnit.test('popup height should support TreeView with Search if height = auto (T724029)', function(assert) {
        if(IS_OLD_SAFARI) {
            assert.expect(0);
            return;
        }

        const $content = $('<div class="dx-treeview"></div>').append(
            $('<div>').css('height', '30px'),
            $('<div class="dx-scrollable"></div>')
                .css('height', 'calc(100% - 30px)')
                .append($('<div>').css('height', '100px'))
        );

        $('#popup').dxPopup({
            visible: true,
            height: 'auto',
            showTitle: false,
            contentTemplate: () => $content,
            maxHeight: 100
        });

        let treeviewContentHeight = 0;
        $content.children().each(function(_, item) { treeviewContentHeight += getHeight($(item)); });
        assert.roughEqual(getHeight($content), treeviewContentHeight, 1, 'treeview content can not be heighter than container');
    });

    QUnit.test('Set right content height if window.innerHeight was changed only (T834502)', function(assert) {
        const instance = $('#popup').dxPopup({
            showTitle: true,
            title: 'Information',
            fullScreen: true,
            visible: true,
            contentTemplate: () => $('<div>').height(150)
        }).dxPopup('instance');

        const $popup = instance.$content().parent();
        const $popupContent = instance.$content();
        const topToolbarHeight = getOuterHeight($popup.find(`.${POPUP_TITLE_CLASS}`).eq(0)) || 0;
        const bottomToolbarHeight = getOuterHeight($popup.find(`.${POPUP_BOTTOM_CLASS}`).eq(0)) || 0;
        const popupBordersHeight = parseInt($popup.css('borderTopWidth')) + parseInt($popup.css('borderBottomWidth'));

        try {
            sinon.stub(windowUtils, 'getWindow').returns({ innerHeight: 100, innerWidth: 200 });

            resizeCallbacks.fire();

            assert.roughEqual(getOuterHeight($popupContent) + topToolbarHeight + bottomToolbarHeight + popupBordersHeight, 100, 1);
        } finally {
            windowUtils.getWindow.restore();
        }
    });


    QUnit.test('fullScreen', function(assert) {
        this.instance.option({
            fullScreen: true,
            width: 345,
            height: 567,
            visible: true
        });

        const $overlayContent = this.instance.$content().parent();

        assert.equal(getOuterWidth($overlayContent), getOuterWidth($('#qunit-fixture')), 'wrapper has 100% width');
        assert.equal(getOuterHeight($overlayContent), getOuterHeight($('#qunit-fixture')), 'wrapper has 100% height');

        assert.ok($overlayContent.hasClass(POPUP_FULL_SCREEN_CLASS), 'fullscreen class added');
        assert.ok(!$overlayContent.hasClass(POPUP_NORMAL_CLASS), 'normal class is removed');

        this.instance.option('fullScreen', false);
        assert.equal(getOuterWidth($overlayContent), 345);
        assert.equal(getOuterHeight($overlayContent), 567);
        assert.ok(!$overlayContent.hasClass(POPUP_FULL_SCREEN_CLASS), 'fullscreen class deleted');
        assert.ok($overlayContent.hasClass(POPUP_NORMAL_CLASS), 'normal class is added');
    });

    QUnit.test('overlay wrapper should have correct size when fullScreen is enabled (T844343)', function(assert) {
        $('#container').css({
            width: 200,
            height: 200
        });

        $('#popup').dxPopup({
            fullScreen: true,
            visible: true,
            container: $('#container')
        });

        const $overlayWrapper = $(`.${OVERLAY_WRAPPER_CLASS}`);

        assert.equal(getOuterWidth($overlayWrapper), getInnerWidth($(window)), 'wrapper has correct width');
        assert.equal(getOuterHeight($overlayWrapper), getInnerHeight($(window)), 'wrapper has correct height');
    });

    QUnit.test('start scroll position is saved after full screen popup hiding', function(assert) {
        let $additionalElement;

        try {
            $additionalElement = $('<div>').height(2000).appendTo('body');

            this.instance.option({
                fullScreen: true,
                visible: false
            });

            window.scrollTo(0, 100);
            this.instance.show();
            this.instance.hide();

            assert.strictEqual(window.pageYOffset, 100);
        } finally {
            window.scrollTo(0, 0);
            $additionalElement.remove();
        }
    });

    QUnit.test('PopupContent does not disappear while fullScreen option changing', function(assert) {
        this.instance.option({
            fullScreen: false,
            width: 345,
            height: 567,
            visible: true
        });

        const popupContent = this.instance.$content();

        $('<iframe>').attr('src', 'about:blank').appendTo(popupContent);

        const iFrame = $('iframe').get(0);
        const iFrameDoc = iFrame.contentWindow.document;
        const element = document.createElement('div');

        if(iFrameDoc.body === null || iFrameDoc.body === undefined) {
            iFrameDoc.write('<body></body>');
        }

        let body = iFrameDoc.getElementsByTagName('body')[0];

        body.appendChild(element);
        this.instance.option('fullScreen', true);
        body = iFrameDoc.getElementsByTagName('body')[0];

        assert.equal(body.children.length, 1, 'Content does not disappear');
    });

    QUnit.test('fullScreen with disabled shading', function(assert) {
        this.instance.option({
            fullScreen: true,
            shading: false,
            width: 345,
            height: 567,
            visible: true
        });

        const wrapper = this.instance.$wrapper().get(0);

        assert.equal(parseInt(getComputedStyle(wrapper).width), getWidth($(window)), 'wrappers width specified');
        assert.equal(parseInt(getComputedStyle(wrapper).height), getHeight($(window)), 'wrappers height specified');
    });

    QUnit.test('title', function(assert) {
        this.instance.option('visible', 'true');
        this.instance.option('title', 'new title');
        assert.equal($(`.${POPUP_WRAPPER_CLASS}`, viewport()).text(), 'new title');
    });

    QUnit.test('showTitle option', function(assert) {
        this.instance.option({
            title: 'Title',
            showCloseButton: false,
            opened: true
        });

        let $title = $(`.${POPUP_TITLE_CLASS}`, viewport());
        assert.ok(!!$title.length, 'show title by default');

        this.instance.option('showTitle', false);
        $title = $(`.${POPUP_TITLE_CLASS}`, viewport());

        assert.ok(!$title.length, 'hide title');
    });

    QUnit.test('title toolbar should not show with showCloseButton option', function(assert) {
        this.instance.option({
            showCloseButton: true,
            title: 'Test',
            showTitle: false
        });

        assert.ok(!$('.dx-popup-title').length, 'title is hidden');
    });

    $.each(['cancel', 'clear', 'done'], function(_, buttonType) {
        QUnit.test(buttonType + ' button rendering', function(assert) {
            this.instance.option('toolbarItems', [{ shortcut: buttonType }]);
            this.instance.show();

            const $bottomBar = $(`.${POPUP_WRAPPER_CLASS}`, viewport()).find('.' + POPUP_BOTTOM_CLASS);
            const $button = $(`.${POPUP_WRAPPER_CLASS}`, viewport()).find('.dx-button.dx-popup-' + buttonType);

            assert.equal($bottomBar.length, 1, 'Bottom bar rendered');
            assert.ok($(`.${POPUP_WRAPPER_CLASS}`, viewport()).hasClass('dx-popup-' + buttonType + '-visible'), 'popup has according class');
            assert.ok($bottomBar.hasClass('dx-popup-' + buttonType), 'Bottom bar has class dx-popup-' + buttonType);
            assert.equal($button.length, 1, buttonType + ' button rendered');
        });
    });

    QUnit.test('close button', function(assert) {
        const getTitle = () => $(`.${POPUP_TITLE_CLASS}`, viewport());

        const instance = $('#popup').dxPopup({
            visible: true,
            showCloseButton: true,
        }).dxPopup('instance');

        assert.strictEqual(getTitle().find(`.${BUTTON_CLASS}`).length, 1, 'title has close button');

        instance.option('toolbarItems', []);

        assert.strictEqual(getTitle().find(`.${BUTTON_CLASS}`).length, 1, 'title still has close button');
    });

    QUnit.test('close button options', function(assert) {
        $('#popup').dxPopup({ visible: true, showCloseButton: true });
        const $closeButton = $(`.${POPUP_TITLE_CLOSEBUTTON_CLASS}`, viewport());
        const { stylingMode, icon, onClick } = $closeButton.dxButton('instance').option();

        assert.equal(stylingMode, 'text', 'close button has correct styling mode');
        assert.equal(icon, 'close', 'close button has correct icon');
        assert.ok(!!onClick, 'close button has onclick handler');
    });

    QUnit.test('showCloseButton option', function(assert) {
        const $popup = $('#popup').dxPopup({ visible: true, toolbarItems: [] });
        const instance = $popup.dxPopup('instance');
        let $closeButton = $('.' + POPUP_TITLE_CLOSEBUTTON_CLASS);
        assert.ok($closeButton.length, 'Need to show close button by default');

        instance.option('showCloseButton', true);
        $closeButton = $('.' + POPUP_TITLE_CLOSEBUTTON_CLASS);
        assert.ok($closeButton.length, 'Close button appears when we set option to the true through api');

        instance.option('toolbarItems', [{ shortcut: 'close' }]);
        instance.option('showCloseButton', false);
        $closeButton = $('.' + POPUP_TITLE_CLOSEBUTTON_CLASS);
        assert.ok(!$closeButton.length, 'Close button is independent from the buttons option');
    });

    QUnit.test('hide popup when close button is clicked', function(assert) {
        this.instance.option('visible', 'true');
        this.instance.option('showCloseButton', true);

        const $closeButton = $(`.${POPUP_WRAPPER_CLASS}`, viewport()).find('.' + POPUP_TITLE_CLOSEBUTTON_CLASS);
        let isHideCalled = 0;

        this.instance.hide = function() {
            isHideCalled++;
        };
        $closeButton.triggerHandler('dxclick');

        assert.equal(isHideCalled, 1, 'hide is called');
    });

    $.each(['cancel', 'clear', 'done'], function(_, buttonType) {
        QUnit.test('fire specific action and hide popup' + buttonType + ' button is clicked', function(assert) {
            let buttonClickFired = 0;
            let popupHideFired = 0;

            this.instance.option('toolbarItems', [{ shortcut: buttonType, onClick: function() { buttonClickFired++; } }]);
            this.instance.hide = function() {
                popupHideFired++;
            };
            this.instance.show();

            const $button = $(`.${POPUP_WRAPPER_CLASS}`, viewport()).find('.dx-button.dx-popup-' + buttonType);

            $button.trigger('dxclick');
            assert.equal(buttonClickFired, 1, 'button click action fired');
            assert.equal(popupHideFired, 1, 'popup is hidden');
        });
    });

    QUnit.test('buttons', function(assert) {
        this.instance.option('visible', true);

        const $container = this.instance.$content().parent();
        let $popupTitle = $container.find('.' + POPUP_TITLE_CLASS);
        let $popupBottom = $container.find('.' + POPUP_BOTTOM_CLASS);

        assert.ok(!$popupTitle.hasClass('.dx-toolbar'), 'top toolbar is not initialized when buttons is empty');
        assert.equal($popupBottom.length, 0, 'bottom toolbar is not rendered when buttons is empty');

        this.instance.option('toolbarItems', [
            { text: 'test 1 top', toolbar: 'top', location: 'before' },
            { text: 'test 1 bottom', toolbar: 'bottom', location: 'before' }]
        );
        $popupTitle = $container.find('.' + POPUP_TITLE_CLASS);
        $popupBottom = $container.find('.' + POPUP_BOTTOM_CLASS);

        assert.ok($popupTitle.hasClass('dx-toolbar'), 'top toolbar is rendered after buttons option was set');
        assert.equal($popupTitle.text(), 'test 1 top', 'top toolbar value is correct');
        assert.ok($popupBottom.hasClass('dx-toolbar'), 'bottom toolbar is  rendered after buttons option was set');
        assert.equal($popupBottom.text(), 'test 1 bottom', 'bottom toolbar value is correct');

        this.instance.option('toolbarItems', [
            { widget: 'dxButton', options: { text: 'test 2 top' }, toolbar: 'top', location: 'before' },
            { widget: 'dxButton', options: { text: 'test 2 bottom' }, toolbar: 'bottom', location: 'before' }]
        );
        $popupTitle = $container.find('.' + POPUP_TITLE_CLASS);
        $popupBottom = $container.find('.' + POPUP_BOTTOM_CLASS);

        assert.equal($popupTitle.text(), 'test 2 top', 'top toolbar value is correct after buttons option is changed');
        assert.equal($popupBottom.text(), 'test 2 bottom', 'bottom toolbar value is correct after buttons option is changed');
    });

    QUnit.test('buttons aliases change affects container classes', function(assert) {
        const popup = $('#popup').dxPopup({
            visible: true,
            toolbarItems: [
                { shortcut: 'cancel' },
            ],
        }).dxPopup('instance');

        assert.ok(popup.bottomToolbar().hasClass('dx-popup-cancel'), 'bottom toolbar has cancel class');

        popup.option({
            toolbarItems: [
                { shortcut: 'done' },
            ],
        });

        assert.ok(popup.bottomToolbar().hasClass('dx-popup-done'), 'bottom toolbar has done class');
        assert.notOk(popup.bottomToolbar().hasClass('dx-popup-cancel'), 'bottom toolbar has not cancel class');
    });

    QUnit.test('empty item should not be rendered in top toolbar', function(assert) {
        $('#popup').dxPopup({
            visible: true,
            showTitle: true,
            showCloseButton: false,
        });

        const $toolbarItems = $('.' + POPUP_TITLE_CLASS).find('.dx-item');

        assert.equal($toolbarItems.length, 0, 'no items are rendered inside top toolbar');
    });

    QUnit.module('T934380, T1245421', {
        beforeEach() {
            this.resizeEventSpy = spyVisibilityEvent('triggerResizeEvent');
        },
        afterEach() {
            this.resizeEventSpy.restore();
        },
    }, () => {
        QUnit.test('resize event is not triggered if visible is false', function(assert) {
            assert.strictEqual(this.resizeEventSpy.callCount, 0, 'event is not triggered');
        });

        QUnit.test('resize event is not triggered if toolbar is not rendered', function(assert) {
            this.resizeEventSpy.resetHistory();
            this.reinit({
                visible: true,
                showTitle: false,
            });

            const topToolbar = this.instance.topToolbar();
            const bottomToolbar = this.instance.bottomToolbar();

            assert.strictEqual(topToolbar, undefined, 'top toolbar is not rendered');
            assert.strictEqual(bottomToolbar, undefined, 'bottom toolbar is not rendered');

            // Triggered from overlay visibility changing
            assert.strictEqual(this.resizeEventSpy.callCount, 1, 'event is triggered once');
        });

        QUnit.test('resize event is triggered 3 times after toolbar rendering by showCloseButton and showTitle', function(assert) {
            this.resizeEventSpy.resetHistory();
            this.reinit({
                visible: true,
                showTitle: true,
                showCloseButton: true,
            });

            const topToolbar = this.instance.topToolbar();

            assert.strictEqual(topToolbar.length, 1, 'top toolbar is rendered');
            // 1st from overlay visibility changing, 2nd and 3rd from _animateShowing
            assert.strictEqual(this.resizeEventSpy.callCount, 3, 'event is triggered 3 times');
        });

        QUnit.test('resize event is triggered 3 times after toolbar rendering by toolbarItems', function(assert) {
            this.resizeEventSpy.resetHistory();
            this.reinit({
                visible: true,
                showTitle: false,
                toolbarItems: [{ text: 'text' }],
            });

            const topToolbar = this.instance.topToolbar();

            assert.strictEqual(topToolbar.length, 1, 'top toolbar is rendered');
            // 1st from overlay visibility changing, 2nd and 3rd from _animateShowing
            assert.strictEqual(this.resizeEventSpy.callCount, 3, 'event is triggered 3 times');
        });

        QUnit.test('toolbarItems runtime changing should trigger resize event if toolbar is not rendered on init', function(assert) {
            const getTopToolbar = () => this.instance.topToolbar();
            this.resizeEventSpy.resetHistory();
            this.reinit({ visible: true, showTitle: false });

            assert.strictEqual(getTopToolbar(), undefined, 'top toolbar is not rendered');
            // From overlay visibility changing
            assert.strictEqual(this.resizeEventSpy.callCount, 1, 'event is triggered once');

            this.instance.option({ toolbarItems: [{ text: 'text' }] });

            assert.strictEqual(getTopToolbar().length, 1, 'top toolbar is rendered');
            // 2nd and 3rd from optionChanged
            assert.strictEqual(this.resizeEventSpy.callCount, 3, 'event is triggered 3 times');
        });

        QUnit.test('toolbarItems runtime changing should trigger resize event if toolbar is rendered on init', function(assert) {
            const getTopToolbar = () => this.instance.topToolbar();
            this.resizeEventSpy.resetHistory();
            this.reinit({ visible: true });

            const $toolbar1 = getTopToolbar();

            assert.strictEqual($toolbar1.length, 1, 'top toolbar is rendered');
            assert.strictEqual(this.resizeEventSpy.callCount, 3, 'event is triggered 3 times');

            this.instance.option({ toolbarItems: [{ text: 'text' }] });

            const $toolbar2 = getTopToolbar();

            assert.strictEqual($toolbar2.length, 1, 'top toolbar is rendered');
            assert.strictEqual(this.resizeEventSpy.callCount, 5, 'event is triggered additional times');

            assert.strictEqual($toolbar1, $toolbar2, 'toolbar is not rendered twice after toolbarItems update in runtime');
        });

        QUnit.test('resize event is triggered during animation showing when toolbar is present', function(assert) {
            this.resizeEventSpy.resetHistory();
            this.reinit({
                visible: false,
                showTitle: true,
                showCloseButton: true,
            });
            const beforeShow = this.resizeEventSpy.callCount;

            this.instance.show();

            const topToolbar = this.instance.topToolbar();

            assert.strictEqual(beforeShow, 0, 'event is not triggered when popup is hidden');
            assert.strictEqual(topToolbar.length, 1, 'top toolbar is rendered');
            // 1st from overlay visibility changing, 2nd and 3rd from _animateShowing
            assert.strictEqual(this.resizeEventSpy.callCount, 3, 'event is triggered 3 times during show animation');
        });

        QUnit.test('additional resize events are triggered only on toolbar elements', function(assert) {
            this.resizeEventSpy.resetHistory();
            this.reinit({
                visible: true,
                showTitle: true,
                showCloseButton: true,
                toolbarItems: [
                    {
                        text: 'bottom text',
                        toolbar: 'bottom',
                        location: 'center',
                    },
                ],
            });

            const topToolbar = this.instance.topToolbar();
            const bottomToolbar = this.instance.bottomToolbar();
            const overlayContent = this.instance.$overlayContent();

            const callsForTopToolbar = this.resizeEventSpy.getCalls().filter(call => call.args[0] && call.args[0][0] === topToolbar[0]);
            const callsForBottomToolbar = this.resizeEventSpy.getCalls().filter(call => call.args[0] && call.args[0][0] === bottomToolbar[0]);
            const callsForOverlayContent = this.resizeEventSpy.getCalls().filter(call => call.args[0] && call.args[0][0] === overlayContent[0]);

            assert.strictEqual(callsForTopToolbar.length, 2, 'additional resize events are triggered on top toolbar');
            assert.strictEqual(callsForBottomToolbar.length, 2, 'additional resize events are triggered on bottom toolbar');
            assert.strictEqual(callsForOverlayContent.length, 1, 'resize event is triggered on overlay content for geometry rendering');
        });
    });

    QUnit.test('titleTemplate option change should trigger resize event for content correct geometry rendering', function(assert) {
        this.instance.option('visible', true);

        const resizeEventSpy = spyVisibilityEvent('triggerResizeEvent');

        try {
            this.instance.option({
                titleTemplate: () => '',
            });

            assert.ok(resizeEventSpy.calledOnce, 'resize event is triggered after option change');
        } finally {
            resizeEventSpy.restore();
        }
    });

    QUnit.test('bottomTemplate option change should trigger resize event for content correct geometry rendering', function(assert) {
        this.instance.option('visible', true);
        const resizeEventSpy = spyVisibilityEvent('triggerResizeEvent');

        try {
            this.instance.option({
                bottomTemplate: () => ''
            });

            assert.ok(resizeEventSpy.calledOnce, 'resize event is triggered after option change');
        } finally {
            resizeEventSpy.restore();
        }
    });

    QUnit.module('enableBodyScroll on desktop', {
        beforeEach: function() {
            fx.off = true;

            this.getBodyStyle = (property) => {
                return this.$body.get(0).style[property];
            };

            this.getBodyStyleAttr = () => {
                return this.$body.get(0).getAttribute('style');
            };

            this.$body = $('body');
            this.$body.get(0).removeAttribute('style');

            this.createPopup = (options) => {
                return $('#popup').dxPopup(options).dxPopup('instance');
            };

            this.$additionalElement = $('<div>').height(2000).appendTo(this.$body);

            this.scrollbarWidth = window.innerWidth - domAdapter.getDocument().documentElement.clientWidth;
        },
        afterEach: function() {
            this.instance.dispose();
            window.scrollTo(0, 0);
            this.$additionalElement.remove();
            fx.off = false;
        }
    }, () => {
        if(IS_IOS_DEVICE) {
            return;
        }

        QUnit.test('body should not have overflow styles after showing with enableBodyScroll is true', function(assert) {
            window.scrollTo(200, 200);

            this.createPopup({
                visible: true,
                enableBodyScroll: true
            });

            const { overflow, paddingRight } = this.$body.get(0).style;

            assert.strictEqual(this.getBodyStyleAttr(), null, 'body style attribute');
            assert.strictEqual(overflow, '', 'body overflow style');
            assert.strictEqual(paddingRight, '', 'body padding right style');
        });

        QUnit.test('body should have overflow styles after showing and restore them after hidden, enableBodyScroll is false', function(assert) {
            window.scrollTo(200, 200);

            assert.strictEqual(this.getBodyStyleAttr(), null, 'body style attribute');

            const popup = this.createPopup({
                visible: true,
                enableBodyScroll: false
            });

            assert.strictEqual(this.getBodyStyleAttr(), this.scrollbarWidth ? `padding-right: ${this.scrollbarWidth}px; overflow: hidden;` : 'overflow: hidden;', 'body style attribute');
            assert.strictEqual(this.getBodyStyle('overflow'), 'hidden', 'body overflow style');
            assert.strictEqual(this.getBodyStyle('paddingRight'), this.scrollbarWidth ? `${this.scrollbarWidth}px` : '', 'body padding right style');

            popup.hide();

            assert.strictEqual(this.getBodyStyleAttr(), '', 'body style attribute');
            assert.strictEqual(this.getBodyStyle('overflow'), '', 'body overflow style');
            assert.strictEqual(this.getBodyStyle('paddingRight'), '', 'body padding right style');
        });

        QUnit.test('the styles for body overflow should not be changed if showing is prevented, enableBodyScroll is true', function(assert) {
            window.scrollTo(200, 200);

            assert.strictEqual(this.getBodyStyleAttr(), null, 'body style attribute');

            const popup = this.createPopup({
                visible: false,
                onShowing(e) {
                    e.cancel = true;
                },
                enableBodyScroll: true,
            });

            assert.strictEqual(this.getBodyStyleAttr(), null, 'body style attribute');

            popup.show();

            assert.strictEqual(popup.option('visible'), false, 'popup is hidden');
            assert.strictEqual(this.getBodyStyleAttr(), null, 'body style attribute');
        });

        QUnit.test('the styles for body overflow should not be changed if hiding is prevented, enableBodyScroll is true', function(assert) {
            window.scrollTo(200, 200);

            assert.strictEqual(this.getBodyStyleAttr(), null, 'body style attribute');

            const popup = this.createPopup({
                visible: true,
                onHiding(e) {
                    e.cancel = true;
                },
                enableBodyScroll: true,
            });

            assert.strictEqual(this.getBodyStyleAttr(), null, 'body style attribute');

            popup.hide();

            assert.strictEqual(popup.option('visible'), true, 'popup is visible');
            assert.strictEqual(this.getBodyStyleAttr(), null, 'body style attribute');
        });

        QUnit.test('the styles for body overflow should not be changed if showing is prevented, enableBodyScroll is false', function(assert) {
            window.scrollTo(200, 200);

            assert.strictEqual(this.getBodyStyleAttr(), null, 'body style attribute');

            const popup = this.createPopup({
                visible: false,
                onShowing(e) {
                    e.cancel = true;
                },
                enableBodyScroll: false,
            });

            assert.strictEqual(this.getBodyStyleAttr(), null, 'body style attribute');

            popup.show();

            assert.strictEqual(popup.option('visible'), false, 'popup is hidden');
            assert.strictEqual(this.getBodyStyleAttr(), '', 'body style attribute');
            assert.strictEqual(this.getBodyStyle('overflow'), '', 'body overflow style');
            assert.strictEqual(this.getBodyStyle('paddingRight'), '', 'body padding right style');
        });

        QUnit.test('the styles for body overflow should not be changed if hiding is prevented, enableBodyScroll is false', function(assert) {
            window.scrollTo(200, 200);

            assert.strictEqual(this.getBodyStyleAttr(), null, 'body style attribute');

            const popup = this.createPopup({
                visible: true,
                onHiding(e) {
                    e.cancel = true;
                },
                enableBodyScroll: false,
            });

            assert.strictEqual(this.getBodyStyleAttr(), this.scrollbarWidth ? `padding-right: ${this.scrollbarWidth}px; overflow: hidden;` : 'overflow: hidden;', 'body style attribute');
            assert.strictEqual(this.getBodyStyle('overflow'), 'hidden', 'body overflow style');
            assert.strictEqual(this.getBodyStyle('paddingRight'), this.scrollbarWidth ? `${this.scrollbarWidth}px` : '', 'body padding right style');

            popup.hide();

            assert.strictEqual(popup.option('visible'), true, 'popup is visible');
            assert.strictEqual(this.getBodyStyleAttr(), this.scrollbarWidth ? `padding-right: ${this.scrollbarWidth}px; overflow: hidden;` : 'overflow: hidden;', 'body style attribute');
            assert.strictEqual(this.getBodyStyle('overflow'), 'hidden', 'body overflow style');
            assert.strictEqual(this.getBodyStyle('paddingRight'), this.scrollbarWidth ? `${this.scrollbarWidth}px` : '', 'body padding right style');
        });

        QUnit.test('the styles for body overflow should not be changed if enableBodyScroll is changed in runtime when popup is hidden', function(assert) {
            window.scrollTo(200, 200);

            assert.strictEqual(this.getBodyStyleAttr(), null, 'body style attribute');

            const popup = this.createPopup({
                visible: false,
                enableBodyScroll: true,
            });

            assert.strictEqual(this.getBodyStyleAttr(), null, 'body style attribute');

            popup.option('enableBodyScroll', false);

            assert.strictEqual(this.getBodyStyleAttr(), null, 'body style attribute');
        });

        QUnit.test('the styles for body overflow should be changed if enableBodyScroll is changed in runtime when popup is visible', function(assert) {
            window.scrollTo(200, 200);

            assert.strictEqual(this.getBodyStyleAttr(), null, 'body style attribute');

            const popup = this.createPopup({
                visible: true,
                enableBodyScroll: false,
            });

            assert.strictEqual(popup.option('visible'), true, 'popup is visible');
            assert.strictEqual(this.getBodyStyleAttr(), this.scrollbarWidth ? `padding-right: ${this.scrollbarWidth}px; overflow: hidden;` : 'overflow: hidden;', 'body style attribute');
            assert.strictEqual(this.getBodyStyle('overflow'), 'hidden', 'body overflow style');
            assert.strictEqual(this.getBodyStyle('paddingRight'), this.scrollbarWidth ? `${this.scrollbarWidth}px` : '', 'body padding right style');

            popup.option('enableBodyScroll', true);

            assert.strictEqual(popup.option('visible'), true, 'popup is visible');
            assert.strictEqual(this.getBodyStyleAttr(), '', 'body style attribute');
            assert.strictEqual(this.getBodyStyle('overflow'), '', 'body overflow style');
            assert.strictEqual(this.getBodyStyle('paddingRight'), '', 'body padding right style');

            popup.option('enableBodyScroll', false);

            assert.strictEqual(popup.option('visible'), true, 'popup is visible');
            assert.strictEqual(this.getBodyStyleAttr(), this.scrollbarWidth ? `padding-right: ${this.scrollbarWidth}px; overflow: hidden;` : 'overflow: hidden;', 'body style attribute');
            assert.strictEqual(this.getBodyStyle('overflow'), 'hidden', 'body overflow style');
            assert.strictEqual(this.getBodyStyle('paddingRight'), this.scrollbarWidth ? `${this.scrollbarWidth}px` : '', 'body padding right style');
        });

        ['overflow', 'overflowX', 'overflowY'].forEach((overflow) => {
            QUnit.test(`body with ${overflow} inline style should have overflow styles after showing and restore them after hidden, enableBodyScroll is false`, function(assert) {
                window.scrollTo(200, 200);

                const bodyPaddingValue = 10;
                const propertyInKebabCase = overflow.replace(/(X)|(Y)/, (symbol) => `-${symbol.toLowerCase()}`);

                $('body').get(0).style[overflow] = 'scroll';
                $('body').get(0).style.paddingRight = `${bodyPaddingValue}px`;

                assert.strictEqual(this.getBodyStyleAttr(), `${propertyInKebabCase}: scroll; padding-right: ${bodyPaddingValue}px;`, 'body style attribute');

                const popup = this.createPopup({
                    visible: true,
                    enableBodyScroll: false
                });

                assert.strictEqual(this.getBodyStyle('overflow'), 'hidden', 'body overflow style');
                assert.strictEqual(this.getBodyStyle('paddingRight'), `${this.scrollbarWidth + bodyPaddingValue}px`, 'body padding right style');

                popup.hide();

                if(overflow === 'overflow') {
                    assert.strictEqual(this.getBodyStyleAttr(), `${propertyInKebabCase}: scroll; padding-right: ${bodyPaddingValue}px;`, 'body style attribute');
                } else {
                    assert.strictEqual(this.getBodyStyleAttr(), `padding-right: ${bodyPaddingValue}px; ${propertyInKebabCase}: scroll;`, 'body style attribute');
                }

                assert.strictEqual(this.getBodyStyle(overflow), 'scroll', 'body overflow style');
                assert.strictEqual(this.getBodyStyle('paddingRight'), `${bodyPaddingValue}px`, 'body padding right style');
            });
        });
    });

    QUnit.module('enableBodyScroll on Ios devices', {
        beforeEach: function() {
            fx.off = true;
            this.originalDevice = {
                platform: devices.real().platform,
                deviceType: devices.real().deviceType
            };
            this.instance = $('#popup').dxPopup().dxPopup('instance');
            devices.real({ platform: 'ios', deviceType: 'phone' });
            this.$body = $('body');
            this.$body.get(0).style.overflow = 'auto';
            this.$additionalElement = $('<div>').height(2000).appendTo(this.$body);
        },
        afterEach: function() {
            this.instance.dispose();
            devices.real(this.originalDevice);
            window.scrollTo(0, 0);
            this.$additionalElement.remove();
            fx.off = false;
        }
    }, () => {
        QUnit.test('body should not have PREVENT_SAFARI_SCROLLING_CLASS if container is window and shading is enabled on popup init, enableBodyScroll: false', function(assert) {
            this.instance.dispose();
            $('#popup').dxPopup({ visible: true, enableBodyScroll: false });

            assert.strictEqual(this.$body.hasClass(PREVENT_SAFARI_SCROLLING_CLASS), false);
        });

        QUnit.test('body should have position fixed after showing if enableBodyScroll: false', function(assert) {
            this.instance.dispose();
            window.scrollTo(0, 200);
            const popup = $('#popup').dxPopup({ visible: true, enableBodyScroll: false }).dxPopup('instance');

            assert.strictEqual(this.$body.get(0).style.position, 'fixed');
            assert.strictEqual(this.$body.get(0).style.top, '-200px');
            assert.strictEqual(this.$body.get(0).style.left, '0px');

            popup.hide();

            assert.strictEqual(this.$body.get(0).style.position, '');
            assert.strictEqual(this.$body.get(0).style.top, '');
            assert.strictEqual(this.$body.get(0).style.left, '');
        });

        QUnit.test('body should change the fixed position after change of enableBodyScroll option in runtime', function(assert) {
            this.instance.dispose();
            window.scrollTo(0, 200);

            const popup = $('#popup').dxPopup({
                visible: true,
                shading: false
            }).dxPopup('instance');

            assert.strictEqual(this.$body.get(0).style.position, '');
            assert.strictEqual(this.$body.get(0).style.top, '');
            assert.strictEqual(this.$body.get(0).style.left, '');

            popup.option('enableBodyScroll', false);

            assert.strictEqual(this.$body.get(0).style.position, 'fixed');
            assert.strictEqual(this.$body.get(0).style.top, '-200px');
            assert.strictEqual(this.$body.get(0).style.left, '0px');

            popup.option('enableBodyScroll', true);

            assert.strictEqual(this.$body.get(0).style.position, '');
            assert.strictEqual(this.$body.get(0).style.top, '');
            assert.strictEqual(this.$body.get(0).style.left, '');
        });

        ['hide', 'dispose'].forEach((method) => {
            QUnit.test(`popup should remove its PREVENT_SAFARI_SCROLLING_CLASS on ${method} if enableBodyScroll is disabled after the lock is set`, function(assert) {
                const originalSafari = browser.safari;
                browser.safari = true;

                try {
                    this.instance.show();

                    assert.ok(this.$body.hasClass(PREVENT_SAFARI_SCROLLING_CLASS), 'the popup locks page scrolling');

                    this.instance.option('enableBodyScroll', false);
                    this.instance[method]();

                    assert.notOk(this.$body.hasClass(PREVENT_SAFARI_SCROLLING_CLASS), 'the popup unlocks page scrolling');
                } finally {
                    browser.safari = originalSafari;
                }
            });
        });
    });

    QUnit.module('prevent safari scrolling on ios devices', {
        beforeEach: function() {
            this.originalDevice = {
                platform: devices.real().platform,
                deviceType: devices.real().deviceType
            };
            devices.real({ platform: 'ios', deviceType: 'phone' });
            this.$body = $('body');
            this.$additionalElement = $('<div>').height(2000).appendTo(this.$body);
        },
        afterEach: function() {
            this.instance.dispose();
            devices.real(this.originalDevice);
            window.scrollTo(0, 0);
            this.$additionalElement.remove();
        }
    }, () => {
        QUnit.test('body should have PREVENT_SAFARI_SCROLLING_CLASS for is popup is in fullScreen mode on init', function(assert) {
            if(!IS_SAFARI) {
                assert.expect(0);
                return;
            }

            this.instance.dispose();
            $('#popup').dxPopup({
                fullScreen: true,
                visible: true,
                shading: false
            });

            assert.ok(this.$body.hasClass(PREVENT_SAFARI_SCROLLING_CLASS));
        });

        QUnit.test('body should have PREVENT_SAFARI_SCROLLING_CLASS for fullScreen popup in safari (T714801)', function(assert) {
            if(!IS_SAFARI) {
                assert.expect(0);
                return;
            }

            this.instance.option({
                fullScreen: true,
                visible: true,
                shading: false
            });

            assert.ok(this.$body.hasClass(PREVENT_SAFARI_SCROLLING_CLASS));
        });

        QUnit.test('PREVENT_SAFARI_SCROLLING_CLASS should be toggled on "fullScreen" option change', function(assert) {
            if(!IS_SAFARI) {
                assert.expect(0);
                return;
            }

            this.instance.option({
                shading: false,
                visible: true
            });
            this.instance.option('fullScreen', true);

            assert.ok(this.$body.hasClass(PREVENT_SAFARI_SCROLLING_CLASS), 'class is added when "fullScreen" is enabled');

            this.instance.option('fullScreen', false);
            assert.notOk(this.$body.hasClass(PREVENT_SAFARI_SCROLLING_CLASS), 'class is removed when "fullScreen" is disabled');
        });

        QUnit.test('PREVENT_SAFARI_SCROLLING_CLASS should be added to the body if fullScreen option is set to "true" on showing event in safari (T825004)', function(assert) {
            if(!IS_SAFARI) {
                assert.expect(0);
                return;
            }

            this.instance.option({
                shading: false,
                onShowing(e) {
                    e.component.option('fullScreen', true);
                }
            });
            const $wrapper = this.instance.$wrapper();

            window.scrollTo(0, 200);
            this.instance.show();

            assert.ok(this.$body.hasClass(PREVENT_SAFARI_SCROLLING_CLASS));
            assert.strictEqual($wrapper.css('transform').split(',')[5], ' 0)', 'popup has translateY: 0');
        });

        QUnit.test('PREVENT_SAFARI_SCROLLING_CLASS should be removed from body if fullScreen option is set to "false" on showing event in safari (T825004)', function(assert) {
            if(!IS_SAFARI) {
                assert.expect(0);
                return;
            }

            this.instance.option({
                fullScreen: true,
                shading: false,
                onShowing(e) {
                    e.component.option('fullScreen', false);
                }
            });

            window.scrollTo(0, 200);
            this.instance.show();

            assert.notOk(this.$body.hasClass(PREVENT_SAFARI_SCROLLING_CLASS), 'class is removed from body on fullScreen disable');
            assert.strictEqual(window.pageYOffset, 200, 'scroll position is correct');
        });
    });
});

QUnit.module('drag', {
    beforeEach: function() {
        const initialOptions = {
            animation: null,
            dragEnabled: true,
            visible: true
        };
        this.init = (options) => {
            this.element = $('#popup');
            this.popup = this.element
                .dxPopup($.extend({}, initialOptions, options))
                .dxPopup('instance');
            this.$overlayContent = this.popup.$content().parent();
            this.$title = this.popup.topToolbar();
        };
        this.reinit = (options) => {
            this.popup.dispose();

            this.init(options);
        };

        this.init();

        executeAsyncMock.setup();
    },
    afterEach: function() {
        executeAsyncMock.teardown();
    }
}, () => {
    QUnit.test('class should be added if drag is enabled', function(assert) {
        assert.ok(this.$overlayContent.hasClass(POPUP_DRAGGABLE_CLASS), 'class was added');

        this.popup.option('dragEnabled', false);

        assert.ok(!this.$overlayContent.hasClass(POPUP_DRAGGABLE_CLASS), 'class was added');
    });

    QUnit.test('popup should be dragged by title', function(assert) {
        const pointer = pointerMock(this.$title);
        const position = this.$overlayContent.position();

        pointer.start().dragStart().drag(50, 50).dragEnd();

        assert.deepEqual(this.$overlayContent.position(), {
            top: position.top + 50,
            left: position.left + 50
        }, 'popup was moved');
    });

    QUnit.test('popup should not be dragged by content', function(assert) {
        const pointer = pointerMock(this.popup.$content());
        const position = this.$overlayContent.position();

        pointer.start().dragStart().drag(50, 50).dragEnd();

        assert.deepEqual(this.$overlayContent.position(), {
            top: position.top,
            left: position.left
        }, 'popup was not moved');
    });

    QUnit.test('popup should be dragged if title was changed', function(assert) {
        const position = this.$overlayContent.position();
        this.popup.option('title', 'newTitle');

        const $title = this.popup.topToolbar();
        const pointer = pointerMock($title);

        pointer.start().dragStart().drag(50, 50).dragEnd();

        assert.deepEqual(this.$overlayContent.position(), {
            top: position.top + 50,
            left: position.left + 50
        }, 'popup was moved');
    });

    QUnit.test('overlay should not be dragged if dragEnabled is false', function(assert) {
        this.reinit({ dragEnabled: false });
        const pointer = pointerMock(this.$title);
        const position = this.$overlayContent.position();

        pointer.start().dragStart().drag(50, 50).dragEnd();

        assert.deepEqual(this.$overlayContent.position(), {
            top: position.top,
            left: position.left
        }, 'popup was not moved');
    });

    QUnit.test('popup should not be dragged if dragEnabled is changed dynamically', function(assert) {
        const pointer = pointerMock(this.$title);
        const position = this.$overlayContent.position();

        this.popup.option('dragEnabled', false);
        pointer.start().dragStart().drag(50, 50).dragEnd();

        assert.deepEqual(this.$overlayContent.position(), {
            top: position.top,
            left: position.left
        }, 'popup was not moved');
    });

    QUnit.test('dragged popup should save position after dimensions change', function(assert) {
        this.reinit({ width: 1,
            height: 1,
            position: { of: viewPort() }
        });
        const pointer = pointerMock(this.$title);

        pointer.start().dragStart().drag(-10).dragEnd();
        let prevPosition = this.$overlayContent.position().left;
        resizeCallbacks.fire();
        assert.strictEqual(this.$overlayContent.position().left, prevPosition, 'correct position after first move');

        pointer.start().dragStart().drag(-10).dragEnd();
        prevPosition = this.$overlayContent.position().left;
        resizeCallbacks.fire();
        assert.strictEqual(this.$overlayContent.position().left, prevPosition, 'correct position after next move');
    });

    QUnit.test('popup should not be dragged out of target', function(assert) {
        this.reinit({
            width: 2,
            height: 2,
            position: { of: viewPort() },
            visualContainer: viewport()
        });
        const $container = viewPort();
        const pointer = pointerMock(this.$title);

        $container.css({ padding: '10px' });

        const viewWidth = getOuterWidth($container);
        const viewHeight = getOuterHeight($container);
        const position = this.$overlayContent.position();
        const startEvent = pointer.start().dragStart().lastEvent();

        $container.css({ padding: 0 });

        assert.strictEqual(position.left - startEvent.maxLeftOffset, 0, 'popup should not be dragged left of target');
        assert.strictEqual(position.left + startEvent.maxRightOffset, viewWidth - getOuterWidth(this.$overlayContent), 'popup should not be dragged right of target');
        assert.strictEqual(position.top - startEvent.maxTopOffset, 0, 'popup should not be dragged above the target');
        assert.strictEqual(position.top + startEvent.maxBottomOffset, viewHeight - getOuterHeight(this.$overlayContent), 'popup should not be dragged below than target');
    });

    QUnit.test('popup can be dragged out of target if viewport and container is not specified', function(assert) {
        try {
            viewPort(null);

            this.reinit({
                width: 2,
                height: 2,
            });
            const pointer = pointerMock(this.$title);

            viewPort().attr('style', 'width: 100px; height: 100px');

            const $container = $(window);
            const viewWidth = Math.max(document.body.clientWidth, getOuterWidth($container));
            const viewHeight = Math.max(document.body.clientHeight, getOuterHeight($container));
            const position = this.$overlayContent.position();

            const startEvent = pointer.start().dragStart().lastEvent();

            assert.strictEqual(position.left + startEvent.maxRightOffset, viewWidth - getOuterWidth(this.$overlayContent), 'popup should not be dragged right of target');
            assert.strictEqual(position.top + startEvent.maxBottomOffset, viewHeight - getOuterHeight(this.$overlayContent), 'popup should not be dragged below than target');
        } finally {
            viewPort().removeAttr('style');
            viewPort(`.${VIEWPORT_CLASS}`);
        }
    });

    QUnit.test('popup should not be dragged when container size less than overlay content', function(assert) {
        const $container = $('<div>').appendTo('#qunit-fixture').height(0).width(20);
        this.reinit({
            height: 10,
            width: 10,
            container: $container
        });

        const pointer = pointerMock(this.$title);
        const startEvent = pointer.start().dragStart().lastEvent();

        assert.strictEqual(startEvent.maxTopOffset, 0, 'popup should not be dragged vertically');
        assert.strictEqual(startEvent.maxBottomOffset, 0, 'popup should not be dragged vertically');
        assert.strictEqual(startEvent.maxLeftOffset, 0, 'popup should not be dragged horizontally');
        assert.strictEqual(startEvent.maxRightOffset, 0, 'popup should not be dragged horizontally');
    });

    QUnit.test('popup can be dragged when container size less than overlay content and outsideDragFactor is enabled', function(assert) {
        const $container = $('<div>').appendTo('#qunit-fixture').height(10).width(10);
        this.reinit({
            height: 10,
            width: 10,
            container: $container,
            position: { of: $container },
            outsideDragFactor: 1
        });

        const pointer = pointerMock(this.$title);
        const startEvent = pointer.start().dragStart().lastEvent();

        assert.roughEqual(startEvent.maxTopOffset, 10, 0.5, 'popup can dragged vertically');
        assert.roughEqual(startEvent.maxBottomOffset, 10, 0.5, 'popup can be dragged vertically');
        assert.roughEqual(startEvent.maxLeftOffset, 10, 0.5, 'popup can be dragged horizontally');
        assert.roughEqual(startEvent.maxRightOffset, 10, 0.5, 'popup can be dragged horizontally');
    });

    QUnit.test('popup should be dragged correctly when position.of and shading (T534551)', function(assert) {
        const $container = $('<div>').appendTo('#qunit-fixture').height(0).width(200);
        $container.css('margin-left', '200px');
        $container.css('margin-top', '200px');

        this.reinit({
            shading: true,
            height: 20,
            width: 20,
            position: { of: $container },
            visualContainer: $container
        });

        const overlayPosition = this.$overlayContent.position();
        const containerPosition = $container.position();
        const viewWidth = getOuterWidth(viewport());
        const viewHeight = getOuterHeight(viewport());

        const pointer = pointerMock(this.$title);
        const startEvent = pointer.start().dragStart().lastEvent();

        assert.strictEqual(startEvent.maxRightOffset, viewWidth - getOuterWidth(this.$overlayContent) - overlayPosition.left - 200, 'popup should be dragged right');
        assert.strictEqual(startEvent.maxLeftOffset, 200 + overlayPosition.left, 'popup should be dragged left');
        assert.roughEqual(startEvent.maxTopOffset, 200 + overlayPosition.top + containerPosition.top, 1, 'popup should be dragged top');
        assert.roughEqual(startEvent.maxBottomOffset, viewHeight - getOuterHeight(this.$overlayContent) - containerPosition.top - overlayPosition.top - 200, 1, 'popup should be dragged bottom');
    });

    QUnit.test('popup changes position after dragging', function(assert) {
        this.reinit({ position: { my: 'top', at: 'top', of: viewport(), offset: '0 0' }, visualContainer: viewport() });
        const pointer = pointerMock(this.$title);

        pointer.start().dragStart().drag(50, 50).dragEnd();
        assert.strictEqual(this.$overlayContent.position().top, 50, 'overlay positioned correctly after dragging');

        this.popup.option('position.offset', '0 20');

        assert.strictEqual(this.$overlayContent.position().top, 20, 'overlay positioned correctly after change the position option');
    });

    QUnit.test('popup should reposition after dragging if position is outside of drag area', function(assert) {
        const startOverlayPosition = this.$overlayContent.position().left;
        const pointer = pointerMock(this.$title);

        pointer.start().down().move(10, 10).move(-10, -10).up();
        const newOverlayPosition = this.$overlayContent.position().left;

        assert.notStrictEqual(startOverlayPosition, newOverlayPosition, 'overlay repositioned after dragging');
        assert.ok(newOverlayPosition < -9000, 'overlay now is positioned in viewport');
    });

    QUnit.test('dragged popup should have default dimensions after toggle visibility', function(assert) {
        this.reinit({
            width: 'auto',
            height: 'auto'
        });

        const pointer = pointerMock(this.$title);

        pointer.start().dragStart().drag(-10).dragEnd();

        this.popup.hide();
        this.popup.show();

        assert.deepEqual([this.$overlayContent[0].style.width, this.$overlayContent[0].style.height], ['auto', 'auto'], 'correct size');
    });

    overlayScopes.forEach(({ name, containerClass, decorate }) => QUnit.module(`popup inside a ${name}`, {
        beforeEach: function() {
            this.popup.dispose();

            this.$scope = nestedScope(decorate);

            this.popup = $('<div>')
                .appendTo(this.$scope)
                .dxPopup({
                    animation: null,
                    dragEnabled: true,
                    visible: true,
                    width: 100,
                    height: 100,
                    position: { of: viewport() },
                    visualContainer: viewport()
                })
                .dxPopup('instance');

            this.$overlayContent = this.popup.$content().parent();
            this.$title = this.popup.topToolbar();
        }
    }, () => {
        QUnit.test('markup should be rendered in a container of the viewport for the scope', function(assert) {
            const $container = this.$overlayContent.closest(`.${POPUP_WRAPPER_CLASS}`).parent();

            assert.ok($container.hasClass(containerClass), 'container carries the scope class');
            assert.ok($container.parent().hasClass(VIEWPORT_CLASS), 'container is a child of the viewport');
        });

        QUnit.test('popup should be dragged', function(assert) {
            const position = this.$overlayContent.position();

            pointerMock(this.$title).start().down().move(50, 50).up();

            assert.deepEqual(this.$overlayContent.position(), {
                top: position.top + 50,
                left: position.left + 50
            }, 'popup was moved');
        });

        QUnit.test('popup should not be dragged out of the viewport', function(assert) {
            const viewWidth = getOuterWidth(viewport());
            const viewHeight = getOuterHeight(viewport());
            const position = this.$overlayContent.position();
            const startEvent = pointerMock(this.$title).start().dragStart().lastEvent();

            assert.strictEqual(position.left - startEvent.maxLeftOffset, 0, 'popup should not be dragged left of the viewport');
            assert.strictEqual(position.left + startEvent.maxRightOffset, viewWidth - getOuterWidth(this.$overlayContent), 'popup should not be dragged right of the viewport');
            assert.strictEqual(position.top - startEvent.maxTopOffset, 0, 'popup should not be dragged above the viewport');
            assert.strictEqual(position.top + startEvent.maxBottomOffset, viewHeight - getOuterHeight(this.$overlayContent), 'popup should not be dragged below the viewport');
        });
    }));
});

QUnit.module('resize', {
    beforeEach: function() {
        const initialOptions = {
            animation: null,
            resizeEnabled: true,
            visible: true,
            width: 200,
            height: 200
        };
        this.init = (options) => {
            this.element = $('#popup');
            this.popup = this.element
                .dxPopup($.extend({}, initialOptions, options))
                .dxPopup('instance');
            this.$overlayContent = this.popup.$content().parent();
            this.$handle = this.$overlayContent.find(`.${POPUP_BOTTOM_RIGHT_RESIZE_HANDLE_CLASS}`);
        };
        this.reinit = (options) => {
            this.popup && this.popup.dispose();

            this.init(options);
        };

        this.init();

        executeAsyncMock.setup();
    },
    afterEach: function() {
        executeAsyncMock.teardown();
    }
}, () => {
    QUnit.test('popup should have resizable component on overlay content', function(assert) {
        assert.strictEqual(this.$overlayContent.dxResizable('option', 'handles'), 'all', 'direction specified correctly');
    });

    QUnit.test('popup should not have resizable component on overlay content if resizeEnabled is false', function(assert) {
        this.reinit({ resizeEnabled: false });

        assert.strictEqual(this.$overlayContent.dxResizable('option', 'handles'), 'none', 'direction specified correctly');
    });

    QUnit.test('popup should not have resizable component on overlay content if resizeEnabled is changed dynamically', function(assert) {
        this.popup.option('resizeEnabled', false);
        assert.strictEqual(this.$overlayContent.dxResizable('option', 'handles'), 'none', 'direction specified correctly');
    });

    QUnit.test('resized popup should save dimensions after dimensions change', function(assert) {
        const pointer = pointerMock(this.$handle);

        pointer.start().dragStart().drag(10, 10).dragEnd();

        assert.deepEqual([this.popup.option('width'), this.popup.option('height')], [210, 210], 'correct size');

        pointer.start().dragStart().drag(-20, -20).dragEnd();

        assert.deepEqual([this.popup.option('width'), this.popup.option('height')], [190, 190], 'correct size');
    });

    QUnit.test('resized popup should not save dimensions after height changed', function(assert) {
        const pointer = pointerMock(this.$handle);

        pointer.start().dragStart().drag(10, 10).dragEnd();

        this.popup.option('width', 300);
        assert.deepEqual([this.popup.option('width'), this.popup.option('height')], [300, 210], 'correct size');
    });

    QUnit.test('resized popup should save dimension for the side which was not resized', function(assert) {
        this.reinit({ height: '70%' });

        const pointer = pointerMock(this.$handle);

        pointer.start().dragStart().drag(10, 0).dragEnd();

        assert.deepEqual([this.popup.option('width'), this.popup.option('height')], [210, '70%'], 'correct size');
    });

    QUnit.test('resized popup should not have default dimensions after toggle visibility', function(assert) {
        const pointer = pointerMock(this.$handle);

        pointer.start().dragStart().drag(50, 50).dragEnd();

        this.popup.hide();
        this.popup.show();

        assert.deepEqual([this.popup.option('width'), this.popup.option('height')], [250, 250], 'correct size');
    });

    QUnit.test('resize callbacks', function(assert) {
        const onResizeStartFired = sinon.stub();
        const onResizeFired = sinon.stub();
        const onResizeEndFired = sinon.stub();
        const checkExtraFields = (args, eventType) => {
            ['event', 'height', 'width'].forEach((field) => {
                assert.ok(field in args, `${field} field is existed`);
            });
            assert.strictEqual(args.event.type, eventType, 'correct event type');
        };

        this.reinit({
            onResizeStart: onResizeStartFired,
            onResize: onResizeFired,
            onResizeEnd: onResizeEndFired
        });

        const pointer = pointerMock(this.$handle);

        pointer.start().dragStart().drag(0, 50).dragEnd();

        assert.strictEqual(onResizeStartFired.callCount, 1, 'onResizeStart fired');
        assert.strictEqual(onResizeStartFired.getCall(0).args.length, 1, 'event is passed');
        checkExtraFields(onResizeStartFired.lastCall.args[0], 'dxdragstart');

        assert.strictEqual(onResizeFired.callCount, 1, 'onResize fired');
        assert.strictEqual(onResizeFired.getCall(0).args.length, 1, 'event is passed');
        checkExtraFields(onResizeFired.lastCall.args[0], 'dxdrag');

        assert.strictEqual(onResizeEndFired.callCount, 1, 'onResizeEnd fired');
        assert.strictEqual(onResizeEndFired.getCall(0).args.length, 1, 'event is passed');
        checkExtraFields(onResizeEndFired.lastCall.args[0], 'dxdragend');
    });

    QUnit.test('resize event handlers should correctly added via "on" method', function(assert) {
        const onResizeStartStub = sinon.stub();
        const onResizeStub = sinon.stub();
        const onResizeEndStub = sinon.stub();

        this.popup.on('resize', onResizeStub);
        this.popup.on('resizeStart', onResizeStartStub);
        this.popup.on('resizeEnd', onResizeEndStub);
        this.popup.show();

        const pointer = pointerMock(this.$handle);

        pointer.start().dragStart().drag(0, 50).dragEnd();

        assert.ok(onResizeStartStub.calledOnce, 'onResizeStart fired');
        assert.ok(onResizeStub.calledOnce, 'onResize fired');
        assert.ok(onResizeEndStub.calledOnce, 'onResizeEnd fired');
    });

    QUnit.test('popup should have correct resizable area if viewport and container is not specified', function(assert) {
        try {
            viewPort(null);

            this.reinit({ width: 2, height: 2 });
            const resizable = this.$overlayContent.dxResizable('instance');

            assert.ok(isWindow(resizable.option('area').get(0)), 'window is the area of the resizable');
        } finally {
            viewPort(`.${VIEWPORT_CLASS}`);
        }
    });

    QUnit.module('popup should set resize area', {
        beforeEach: function() {
            this.$container = $('#container');
            this.initialOptions = {
                resizeEnabled: true,
                visible: true,
            };
            this.reinit = (options) => {
                this.init(options);

                this.getResizableArea = () => this.popup._resizable.option('area');
            };

            this.reinit({});
        }
    }, () => {
        QUnit.test('after dragAndResizeArea option set on init', function(assert) {
            this.reinit({ dragAndResizeArea: this.$container });

            assert.strictEqual(this.getResizableArea().get(0), this.$container.get(0), 'resize container was configured');
        });

        QUnit.test('after container option set on init', function(assert) {
            this.reinit({ container: this.$container });

            assert.strictEqual(this.getResizableArea().get(0), this.$container.get(0), 'resize container was configured');
        });

        QUnit.test('after dragAndResizeArea option runtime change', function(assert) {
            this.popup.option('dragAndResizeArea', this.$container);

            assert.equal(this.getResizableArea().get(0), this.$container.get(0), 'resize container was changed');
        });

        QUnit.test('after container option runtime change', function(assert) {
            this.popup.option('container', this.$container);

            assert.strictEqual(this.getResizableArea().get(0), this.$container.get(0), 'resize container was changed');
        });
    });

    overlayScopes.forEach(({ name, decorate }) => QUnit.module(`popup inside a ${name}`, {
        beforeEach: function() {
            this.popup.dispose();

            this.$scope = nestedScope(decorate);

            this.popup = $('<div>')
                .appendTo(this.$scope)
                .dxPopup({
                    animation: null,
                    resizeEnabled: true,
                    visible: true,
                    width: 200,
                    height: 200,
                    position: { of: viewport() },
                    visualContainer: viewport()
                })
                .dxPopup('instance');

            this.$overlayContent = this.popup.$content().parent();
            this.$handle = this.$overlayContent.find(`.${POPUP_BOTTOM_RIGHT_RESIZE_HANDLE_CLASS}`);
        }
    }, () => {
        QUnit.test('resize area should be the viewport', function(assert) {
            assert.strictEqual(this.popup._resizable.option('area').get(0), viewport().get(0), 'the viewport is the area of the resizable');
        });

        QUnit.test('popup should grow when resized', function(assert) {
            pointerMock(this.$handle).start().down().move(60, 40).up();

            assert.strictEqual(getWidth(this.$overlayContent), 260, 'width was increased');
            assert.strictEqual(getHeight(this.$overlayContent), 240, 'height was increased');
        });
    }));

    QUnit.module('resizeObserver integration', {
        beforeEach: function() {
            this.timeToWaitResize = 50;
        }
    }, () => {
        QUnit.testInActiveWindow('overlay content dimensions should be updated during resize', function(assert) {
            const resizeOnOpeningDone = assert.async();
            const resizeOnDraggingDone = assert.async();
            const pointer = pointerMock(this.$handle);

            setTimeout(() => {
                pointer.start().dragStart().drag(10);
                setTimeout(() => {
                    assert.strictEqual(getWidth(this.$overlayContent), 210, 'width was changed before pointerdown');
                    resizeOnDraggingDone();
                }, this.timeToWaitResize);
                resizeOnOpeningDone();
            }, this.timeToWaitResize);
        });
    });
});

QUnit.module('keyboard navigation', {
    beforeEach: function() {
        const initialOptions = {
            animation: null,
            focusStateEnabled: true,
            dragEnabled: true,
            visible: true,
            width: 1,
            height: 1,
            position: { of: viewPort() },
            visualContainer: viewPort()
        };
        this.init = (options) => {
            this.element = $('#popup');
            this.popup = this.element
                .dxPopup($.extend({}, initialOptions, options))
                .dxPopup('instance');
            this.$overlayContent = this.popup.$content().parent();
            this.position = this.$overlayContent.position();
            this.keyboard = keyboardMock(this.$overlayContent);
        };
        executeAsyncMock.setup();
    },
    afterEach: function() {
        executeAsyncMock.teardown();
    }
}, () => {
    QUnit.test('arrows handling', function(assert) {
        this.init();

        const offset = 5;

        this.keyboard.keyDown('left');
        assert.strictEqual(this.$overlayContent.position().left, this.position.left - offset, 'popup position was change after pressing left arrow');
        this.position = this.$overlayContent.position();

        this.keyboard.keyDown('down');
        assert.strictEqual(this.$overlayContent.position().top, this.position.top + offset, 'popup position was change after pressing down arrow');
        this.position = this.$overlayContent.position();

        this.keyboard.keyDown('right');
        assert.strictEqual(this.$overlayContent.position().left, this.position.left + offset, 'popup position was change after pressing right arrow');
        this.position = this.$overlayContent.position();

        this.keyboard.keyDown('up');
        assert.strictEqual(this.$overlayContent.position().top, this.position.top - offset, 'popup position was change after pressing up arrow');
    });

    QUnit.test('popup should not be dragged when container size is less than overlay content size', function(assert) {
        const $container = $('<div>').appendTo('#qunit-fixture').height(14).width(14);
        this.init({
            height: 10,
            width: 10,
            container: $container,
            position: { my: 'center center', at: 'center center', of: $container },
            visualContainer: $container
        });

        const $overlayContent = this.$overlayContent;
        const keyboard = keyboardMock($overlayContent);

        keyboard.keyDown('left');
        assert.strictEqual($overlayContent.position().left, 0, 'popup should not be dragged left of target');

        keyboard.keyDown('right');
        assert.strictEqual($overlayContent.position().left, getWidth($container) - getOuterWidth($overlayContent), 'popup should not be dragged right of target');

        keyboard.keyDown('up');
        assert.roughEqual($overlayContent.position().top, 0, 0.5, 'popup should not be dragged above the target');

        keyboard.keyDown('down');
        assert.roughEqual($overlayContent.position().top, getHeight($container) - getOuterHeight($overlayContent), 0.5, 'popup should not be dragged below than target');
    });

    QUnit.test('arrows handling for rtl', function(assert) {
        this.init({ rtlEnabled: true });
        const offset = 5;

        this.keyboard.keyDown('left');
        assert.strictEqual(this.$overlayContent.position().left, this.position.left - offset, 'popup position was change after pressing left arrow');
        this.position = this.$overlayContent.position();

        this.keyboard.keyDown('right');
        assert.strictEqual(this.$overlayContent.position().left, this.position.left + offset, 'popup position was change after pressing right arrow');
    });

    QUnit.test('arrows handling with dragEnabled = false', function(assert) {
        this.init({ dragEnabled: false });

        this.keyboard.keyDown('left');
        assert.strictEqual(this.$overlayContent.position().left, this.position.left, 'popup position was not changed after pressing left arrow');

        this.keyboard.keyDown('down');
        assert.strictEqual(this.$overlayContent.position().top, this.position.top, 'popup position was not changed after pressing down arrow');

        this.keyboard.keyDown('right');
        assert.strictEqual(this.$overlayContent.position().left, this.position.left, 'popup position was not changed after pressing right arrow');

        assert.strictEqual(this.$overlayContent.position().top, this.position.top, 'popup position was not changed after pressing up arrow');
    });

    QUnit.test('arrows handling should not throw an error', function(assert) {
        this.init({ dragEnabled: false, title: null, showTitle: false });
        let isOk = true;
        try {
            this.keyboard.keyDown('left');
            this.keyboard.keyDown('right');
            this.keyboard.keyDown('up');
            this.keyboard.keyDown('down');
        } catch(e) {
            isOk = false;
        }

        assert.ok(isOk, 'arrows handling should not throw an error');
    });

    QUnit.test('should be closed on escape key press when focus is on a child element', function(assert) {
        this.init({ dragEnabled: false });

        const $input = $('<input>').appendTo(this.popup.$content());
        const keyboard = keyboardMock($input);

        keyboard.keyDown('esc');

        assert.strictEqual(this.popup.option('visible'), false, 'popup is closed after pressing esc on a child element');
    });

    QUnit.test('should remain visible when child element prevents default on escape key press', function(assert) {
        this.init({ dragEnabled: false });

        const $input = $('<input>').appendTo(this.popup.$content());

        $input.on('keydown', (e) => {
            const isEscape = e.key === 'Escape' || e.which === 27;
            if(isEscape) {
                e.preventDefault();
            }
        });

        const keyboard = keyboardMock($input);

        keyboard.keyDown('esc');

        assert.strictEqual(this.popup.option('visible'), true, 'popup remains visible after pressing esc on a child element that prevents default');
    });

    QUnit.test('should remain visible when child element presses escape and _ignoreCloseOnChildEscape is true', function(assert) {
        this.init({ dragEnabled: false, _ignoreCloseOnChildEscape: true });

        const $input = $('<input>').appendTo(this.popup.$content());
        const keyboard = keyboardMock($input);

        keyboard.keyDown('esc');

        assert.strictEqual(this.popup.option('visible'), true, 'popup remains visible when _ignoreCloseOnChildEscape is true');
    });

    QUnit.test('should remain visible when child element presses escape and a tooltip is shown above it (T1334708)', function(assert) {
        this.init({ dragEnabled: false });

        const $input = $('<input>').appendTo(this.popup.$content());
        const tooltip = $('<div>')
            .appendTo('#qunit-fixture')
            .dxTooltip({ target: $input, visible: true, animation: null })
            .dxTooltip('instance');

        assert.strictEqual(tooltip.option('visible'), true, 'tooltip is shown');

        keyboardMock($input).keyDown('esc');

        assert.strictEqual(tooltip.option('visible'), false, 'tooltip is hidden');
        assert.strictEqual(this.popup.option('visible'), true, 'popup remains visible');

        tooltip.dispose();
    });

    QUnit.test('should be closed on child element escape key press when an overlay that ignores escape is shown above it', function(assert) {
        this.init({ dragEnabled: false });

        const $input = $('<input>').appendTo(this.popup.$content());
        const loadPanel = $('<div>')
            .appendTo('#qunit-fixture')
            .dxLoadPanel({ visible: true, animation: null })
            .dxLoadPanel('instance');

        keyboardMock($input).keyDown('esc');

        assert.strictEqual(this.popup.option('visible'), false, 'popup is closed');

        loadPanel.dispose();
    });
});

QUnit.module('rendering', {
    beforeEach: function() {
        this.element = $('#popup').dxPopup();
        this.instance = this.element.dxPopup('instance');
        devices.current('desktop');
        executeAsyncMock.setup();
        return new Promise((resolve) => themes.initialized(resolve));
    },
    afterEach: function() {
        executeAsyncMock.teardown();
    }
}, () => {
    QUnit.test('anonymous content template rendering', function(assert) {
        const $inner = $('#popupWithAnonymousTmpl .testContent');
        const $popup = $('#popupWithAnonymousTmpl').dxPopup({
            visible: true
        });

        const $content = $popup.dxPopup('$content');

        assert.equal($content.text().trim(), 'TestContent', 'content rendered');
        assert.equal($content.find('.testContent').get(0), $inner[0], 'content should not lost the link');
    });

    QUnit.test('custom content template is applied even if there is content template in popup', function(assert) {
        const $popup = $('#popupWithCustomAndContentTemplate').dxPopup({
            contentTemplate: 'custom',
            visible: true
        });

        const $content = $popup.dxPopup('$content');

        assert.equal($content.text().trim(), 'TestContent', 'content is correct');
    });

    QUnit.test('title toolbar with buttons when showTitle is false', function(assert) {
        this.instance.option({
            showTitle: false,
            title: 'Hidden title',
            toolbarItems: [
                {
                    shortcut: 'done',
                    toolbar: 'top',
                    location: 'after'
                }
            ],
            showCloseButton: false,
            opened: true
        });

        const $title = $(`.${POPUP_TITLE_CLASS}`, viewport());

        assert.equal($title.length, 1, 'title toolbar is rendered');
        assert.equal($title.find('.dx-toolbar-button').length, 1, 'button is rendered in title toolbar');
        assert.equal($title.find('.dx-toolbar-label').length, 0, 'toolbar has no text');
    });

    QUnit.test('container argument of toolbarItems.template option is correct', function(assert) {
        this.instance.option({
            toolbarItems: [
                {
                    template: function(e, index, container) {
                        assert.equal(isRenderer(container), !!config().useJQuery, 'container is correct');
                    }
                }
            ]
        });
    });

    QUnit.test('dx-popup-fullscreen-width class should be attached when width is equal to screen width', function(assert) {
        this.instance.option('width', function() { return getWidth($(window)); });
        this.instance.show();
        assert.ok(this.instance.$overlayContent().hasClass('dx-popup-fullscreen-width'), 'fullscreen width class is attached');

        this.instance.option('width', function() { return getWidth($(window)) - 1; });
        assert.ok(!this.instance.$overlayContent().hasClass('dx-popup-fullscreen-width'), 'fullscreen width class is detached');
    });

    QUnit.test('popup with toolbar should have compactMode option for the bottom toolbar', function(assert) {
        const popup = $('#popup').dxPopup({
            toolbarItems: [
                {
                    shortcut: 'done',
                    toolbar: 'bottom',
                    location: 'after'
                }
            ]
        }).dxPopup('instance');

        popup.show();

        assert.ok($('.' + POPUP_BOTTOM_CLASS).dxToolbar('instance').option('compactMode'), 'bottom toolbar has the compact option');
    });

    ['top', 'bottom'].forEach((position) => {
        QUnit.test(`${position} toolbar should be rendered correctly after clearing the toolbarItems (T1305512)`, function(assert) {
            const popup = $('#popup').dxPopup({
                showCloseButton: false,
                showTitle: false,
            }).dxPopup('instance');

            popup.option({
                toolbarItems: [
                    {
                        text: 'first',
                        toolbar: position,
                    },
                ],
            });
            popup.option({ toolbarItems: [] });
            popup.option({
                toolbarItems: [
                    {
                        text: 'second',
                        toolbar: position,
                    },
                ],
            });

            popup.show();

            const $toolbarItemContent = popup.$wrapper().find(`.${TOOLBAR_ITEM_CONTENT_CLASS}`);

            assert.strictEqual($toolbarItemContent.text(), 'second', 'toolbar with the correct element rendered after toolbarItems cleaning');
        });
    });

    QUnit.test('dx-popup-content-scrollable class should be attached when preventScrollEvents is used', function(assert) {
        this.instance.show();

        const $popupContent = this.instance.$content();

        assert.strictEqual($popupContent.hasClass(POPUP_CONTENT_SCROLLABLE_CLASS), true, 'scrollable class is attached');

        this.instance.option('preventScrollEvents', true);
        assert.strictEqual($popupContent.hasClass(POPUP_CONTENT_SCROLLABLE_CLASS), false, 'scrollable class is detached');

        this.instance.option('preventScrollEvents', false);
        assert.strictEqual($popupContent.hasClass(POPUP_CONTENT_SCROLLABLE_CLASS), true, 'scrollable class is attached');
    });
});

QUnit.module('templates', {
    beforeEach: function() {
        executeAsyncMock.setup();

        this.getInstance = () => $('#popup').dxPopup('instance');
        this.getOverlayContent = () => this.getInstance().$overlayContent();
        this.getCustomItem = () => this.getOverlayContent().find(`.${CUSTOM_ITEM_CLASS}`);
    },
    afterEach: function() {
        executeAsyncMock.teardown();
    }
}, () => {
    QUnit.test('titleTemplate', function(assert) {
        assert.expect(6);

        const $element = $('#popup').dxPopup({
            visible: true,
            titleTemplate: (titleElement) => {
                const markup = `
                    <div class="test-title-renderer">
                        <h1>Title</h1>
                    </div>
                `;

                assert.strictEqual(isRenderer(titleElement), !!config().useJQuery, 'titleElement is correct');

                return markup;
            }
        });

        const instance = $element.dxPopup('instance');
        const $popupContent = instance.$content().parent();

        assert.strictEqual($popupContent.find('.test-title-renderer').length, 1, 'titleTemplate was set successfully');

        instance.option({
            onTitleRendered: (e) => {
                assert.strictEqual(e.element, e.component.element(), 'element is correct');
                assert.ok(true, 'onTitleRendered successfully passed to the popup widget raised on titleTemplate');
            },
        });

        instance.option({
            titleTemplate: (titleElement) => {
                assert.strictEqual($(titleElement).get(0), $popupContent.find(`.${POPUP_TITLE_CLASS}`).get(0));

                const markup = `
                    <div class="changed-test-title-renderer">
                        <h1>Title</h1>
                    </div>
                `;

                return markup;
            },
        });

        assert.strictEqual($popupContent.find('.changed-test-title-renderer').length, 1, 'titleTemplate successfully passed to the popup widget');
    });

    QUnit.test('titleRendered event should be fired if was set thought method', function(assert) {
        assert.expect(1);

        const $element = $('#popup').dxPopup({
            visible: true,
            showTitle: true
        });
        const instance = $element.dxPopup('instance');

        instance.on('titleRendered', function(e) {
            assert.ok(true, 'titleRendered event handled');
        });

        instance.option('titleTemplate', () => $('<div>').text('new title'));
        instance.show();
    });

    QUnit.test('bottomTemplate', function(assert) {
        const $element = $('#popup').dxPopup({
            visible: true,
            toolbarItems: [
                {
                    text: 'bottom text',
                    toolbar: 'bottom',
                    location: 'center',
                },
            ],
            bottomTemplate: () => `
                <div class="test-bottom-renderer">
                    <h1>bottom</h1>
                </div>
            `,
        });

        const instance = $element.dxPopup('instance');
        const $popupContent = instance.$content().parent();

        assert.strictEqual($popupContent.find('.test-bottom-renderer').length, 1, 'bottomTemplate was set successfully');

        instance.option({
            bottomTemplate: (bottomElement) => {
                assert.strictEqual($(bottomElement).get(0), $popupContent.find(`.${POPUP_BOTTOM_CLASS}`).get(0));

                return `
                    <div class="changed-test-bottom-renderer">
                        <h1>bottom</h1>
                    </div>
                `;
            }
        });

        assert.strictEqual($popupContent.find('.changed-test-bottom-renderer').length, 1, 'bottomTemplate successfully passed to the popup widget');
    });

    QUnit.test('title should be rendered if custom titleTemplate is specified and title is not set', function(assert) {
        $('#popupWithTitleTemplate').dxPopup({
            visible: true,
            titleTemplate: 'customTitle',
            toolbarItems: [],
            showCloseButton: false
        });

        const $title = $(`.${POPUP_TITLE_CLASS}`, viewport());
        assert.equal($title.length, 1, 'title is rendered');
        assert.equal($title.text(), 'testTitle', 'title template is rendered correctly');
    });

    QUnit.test('title render should be called after the content is rendered to ensure the correct content sizes', function(assert) {
        let contentIsRendered = false;

        $('#popupWithTitleTemplate').dxPopup({
            visible: true,
            titleTemplate: function() {
                if(contentIsRendered) {
                    assert.ok(true, 'the title is rendered after content');
                }
            },
            contentTemplate: function() {
                contentIsRendered = true;
            }
        });
    });

    [true, false].forEach((isDeferRendering) => {
        QUnit.test(`content should be append to the element when render the title with deferRendering=${isDeferRendering}`, function(assert) {
            const $widgetContainer = $('#popupWithTitleTemplate');

            $widgetContainer.dxPopup({
                deferRendering: isDeferRendering,
                visible: isDeferRendering,
                titleTemplate: function(container) {
                    const hasParentContainer = !!$(container).closest($widgetContainer).length;
                    assert.ok(hasParentContainer);
                }
            });
        });
    });

    QUnit.test('Popup toolbar should render custom template with render function passed from integrationOptions', function(assert) {
        const text = 'toolbar template';
        const popup = $('#popup').dxPopup({
            visible: true,
            width: 'auto',
            height: 'auto',
            toolbarItems: [{
                location: 'before',
                toolbar: 'bottom',
                template: 'custom'
            }],
            integrationOptions: {
                templates: {
                    'custom': {
                        render: function(args) {
                            $('<span>').text(text).appendTo(args.container);
                        }
                    }
                }
            }
        }).dxPopup('instance');

        const toolbarItemText = popup.$overlayContent().find('.dx-toolbar-item').text();
        assert.strictEqual(toolbarItemText, text, 'Custom template rendered');
    });

    QUnit.test('Popup should not pass the "content" and "title" templates via integrationOptions (T872394)', function(assert) {
        const buttonText = 'ToolbarButton';
        const titleText = 'TabTitle';
        const popup = $('#popup').dxPopup({
            visible: true,
            toolbarItems: [{
                location: 'before',
                toolbar: 'bottom',
                widget: 'dxButton',
                options: { text: buttonText }
            }, {
                location: 'before',
                toolbar: 'bottom',
                widget: 'dxTabPanel',
                options: { items: [{ title: titleText, text: 'TabText' }] }
            }],
            integrationOptions: {
                templates: {
                    'content': {
                        render: function(args) {
                            $('<div>').text('PopupContent').appendTo(args.container);
                        }
                    },
                    'title': {
                        render: function(args) {
                            $('<div>').text('PopupTitle').appendTo(args.container);
                        }
                    }
                }
            }
        }).dxPopup('instance');

        const toolbarButtonText = popup.$overlayContent().find('.dx-popup-bottom .dx-button').text();
        const toolbarTabTitleText = popup.$overlayContent().find('.dx-popup-bottom .dx-tab').text();

        assert.strictEqual(toolbarButtonText, buttonText, 'default content template rendered');
        assert.strictEqual(toolbarTabTitleText, `${titleText}${titleText}`, 'default title template rendered');
    });

    QUnit.test('Popup toolbar should render custom template from integrationOptions after runtime toolbarItems change (T1312079)', function(assert) {
        const popup = $('#popup').dxPopup({
            visible: true,
            showTitle: true,
            title: 'Title',
        }).dxPopup('instance');

        const $customItemOnInit = this.getCustomItem();

        assert.strictEqual($customItemOnInit.length, 0, 'custom template not rendered initially');

        popup.option({
            integrationOptions: {
                templates: {
                    'customToolbarTemplate': {
                        render(args) {
                            $('<div>')
                                .attr('class', CUSTOM_ITEM_CLASS)
                                .appendTo(args.container);
                        },
                    },
                },
            },
            toolbarItems: [
                {
                    location: 'after',
                    toolbar: 'top',
                    template: 'customToolbarTemplate',
                },
            ],
        });

        const $customItemAfterRuntimeChange = this.getCustomItem();

        assert.strictEqual($customItemAfterRuntimeChange.length, 1, 'custom template rendered after runtime change');
    });

    QUnit.module('renderByTemplate', {
        beforeEach: function() {
            this.popup = $('#popup').dxPopup({
                visible: true,
                showTitle: true,
            }).dxPopup('instance');
        },
    }, () => {
        QUnit.test('toolbar container should not have dx-toolbar class when custom titleTemplate is used', function(assert) {
            this.popup.option('titleTemplate', () => {
                return $('<div>').addClass('custom-title').text('Custom');
            });

            const $overlayContent = this.popup.$overlayContent();
            const $topToolbarContainer = $overlayContent.find(`.${POPUP_TITLE_CLASS}`).first();

            assert.ok($topToolbarContainer.hasClass(POPUP_TITLE_CLASS), 'toolbar container has dx-popup-title class');
            assert.notOk($topToolbarContainer.hasClass(TOOLBAR_CLASS),
                'dx-toolbar class is not on the container when custom template is used');
        });

        QUnit.test('bottom toolbar container should not have dx-toolbar class when custom bottomTemplate is used', function(assert) {
            this.popup.option({
                toolbarItems: [
                    { text: 'bottom text', toolbar: 'bottom', location: 'center' },
                ],
                bottomTemplate: () => {
                    return $('<div>').addClass('custom-bottom').text('Custom Bottom');
                },
            });

            const $overlayContent = this.popup.$overlayContent();
            const $bottomToolbarContainer = $overlayContent.find(`.${POPUP_BOTTOM_CLASS}`).first();

            assert.ok($bottomToolbarContainer.hasClass(POPUP_BOTTOM_CLASS), 'toolbar container has dx-popup-bottom class');
            assert.notOk($bottomToolbarContainer.hasClass(TOOLBAR_CLASS),
                'dx-toolbar class is not on the container when custom template is used');
        });

        QUnit.test('titleTemplate result is appended inside container', function(assert) {
            const customClass = 'my-custom-title';

            this.popup.option('titleTemplate', () => {
                return $('<div>').addClass(customClass).text('Custom Title');
            });

            const $overlayContent = this.popup.$overlayContent();
            const $titleContainer = $overlayContent.find(`.${POPUP_TITLE_CLASS}`).first();

            assert.strictEqual($titleContainer.find(`.${customClass}`).length, 1, 'custom template content is inside the container');
            assert.strictEqual($titleContainer.find(`.${customClass}`).text(), 'Custom Title', 'custom template text is correct');
        });

        QUnit.test('bottomTemplate result is appended inside container', function(assert) {
            const customClass = 'my-custom-bottom';

            this.popup.option({
                toolbarItems: [
                    { text: 'test', toolbar: 'bottom', location: 'center' },
                ],
                bottomTemplate: () => {
                    return $('<div>').addClass(customClass).text('Custom Bottom');
                },
            });

            const $overlayContent = this.popup.$overlayContent();
            const $bottomContainer = $overlayContent.find('.' + POPUP_BOTTOM_CLASS).first();

            assert.strictEqual($bottomContainer.find(`.${customClass}`).length, 1, 'custom template content is inside the container');
        });

        QUnit.test('template result is appended inside container', function(assert) {
            this.popup.option('titleTemplate', () => {
                return $('<span>')
                    .addClass(TEMPLATE_WRAPPER_CLASS)
                    .text('wrapper only');
            });

            const $overlayContent = this.popup.$overlayContent();
            const $titleContainer = $overlayContent.find(`.${POPUP_TITLE_CLASS}`).first();

            assert.strictEqual($titleContainer.text(), 'wrapper only', 'template content is rendered inside the container');
            assert.ok($titleContainer.hasClass(POPUP_TITLE_CLASS), 'container still has dx-popup-title class');
        });

        QUnit.test('template result with multiple classes preserves all classes on result element', function(assert) {
            this.popup.option('titleTemplate', () => {
                return $('<div>')
                    .addClass(TEMPLATE_WRAPPER_CLASS)
                    .addClass('user-class-1')
                    .addClass('user-class-2')
                    .text('multi-class');
            });

            const $overlayContent = this.popup.$overlayContent();
            const $titleContainer = $overlayContent.find(`.${POPUP_TITLE_CLASS}`).first();
            const $innerElement = $titleContainer.find('.user-class-1');

            assert.strictEqual($innerElement.length, 1, 'user class element is found');
            assert.ok($innerElement.hasClass('user-class-2'), 'second user class is preserved');
            assert.ok($innerElement.hasClass(TEMPLATE_WRAPPER_CLASS), 'dx-template-wrapper class is preserved on result element');
        });

        QUnit.test('template that renders result directly into container should work correctly (React-like scenario)', function(assert) {
            this.popup.option('titleTemplate', (container) => {
                const $container = $(container);
                $('<p>').addClass('react-like-content').text('React Title').appendTo($container);
                return $container;
            });

            const $overlayContent = this.popup.$overlayContent();
            const $titleContainer = $overlayContent.find(`.${POPUP_TITLE_CLASS}`).first();

            assert.strictEqual($titleContainer.find('.react-like-content').length, 1, 'content is rendered inside container');
            assert.strictEqual($titleContainer.find('.react-like-content').text(), 'React Title', 'content text is correct');
        });

        QUnit.test('container preserves its original classes after template rendering', function(assert) {
            this.popup.option('titleTemplate', () => {
                return $('<div>').text('test');
            });

            const $overlayContent = this.popup.$overlayContent();
            const $titleContainer = $overlayContent.find(`.${POPUP_TITLE_CLASS}`).first();

            assert.ok($titleContainer.hasClass(POPUP_TITLE_CLASS), 'container still has dx-popup-title class');
        });

        QUnit.test('_renderByTemplate returns the original container element', function(assert) {
            const popup = this.popup;

            popup.option('titleTemplate', () => {
                return $('<div>').text('return check');
            });

            const $overlayContent = popup.$overlayContent();
            const $topToolbar = popup.topToolbar();
            const $titleInDOM = $overlayContent.find(`.${POPUP_TITLE_CLASS}`).first();

            assert.strictEqual($topToolbar.get(0), $titleInDOM.get(0), 'topToolbar reference points to the same DOM element as the title container');
        });
    });
});

QUnit.module('renderGeometry', {
    beforeEach: function() {
        const initialOptions = {
            visible: true,
            resizeEnabled: false,
        };
        this.init = (options) => {
            this.popup = $('#popup')
                .dxPopup($.extend({}, initialOptions, options))
                .dxPopup('instance');
            this.renderGeometrySpy = sinon.spy(this.popup, '_renderGeometry');
        };
        this.reinit = (options) => {
            this.renderGeometrySpy.restore();
            this.init(options);
        };

        this.init();

        executeAsyncMock.setup();
    },
    afterEach: function() {
        executeAsyncMock.teardown();
    }
}, () => {
    QUnit.test('toolbar should update geometry after toolbarItems visibility option change', function(assert) {
        this.popup.option('toolbarItems[0].visible', true);

        assert.strictEqual(this.renderGeometrySpy.callCount, 1, 'renderGeometry is called for visibility option');

        this.popup.option({
            toolbarItems: [
                {
                    widget: 'dxButton',
                    options: { text: 'Supprimer', type: 'danger' },
                },
            ]
        });

        assert.strictEqual(this.renderGeometrySpy.callCount, 2, 'renderGeometry is called for toolbarItems option fully change');

        this.popup.option('toolbarItems[0]', {
            widget: 'dxButton',
            options: { text: 'Supprimer', type: 'danger' },
        });

        assert.strictEqual(this.renderGeometrySpy.callCount, 3, 'renderGeometry is called for toolbarItems option partial change');
    });

    QUnit.test('toolbar should update geometry after partial update of its items', function(assert) {
        this.reinit({
            visible: true,
            toolbarItems: [
                {
                    widget: 'dxButton',
                    toolbar: 'bottom',
                    location: 'after',
                    options: { text: 'test 2 top' },
                },
            ],
        });

        this.popup.option('toolbarItems[0].options', {
            text: 'test',
            disabled: true,
        });

        assert.strictEqual(this.renderGeometrySpy.callCount, 1, 'renderGeometry is called on partial update of a widget');

        this.popup.option('toolbarItems[0].toolbar', 'top');

        assert.strictEqual(this.renderGeometrySpy.callCount, 2, 'renderGeometry is called on item location changing');
    });

    QUnit.test('option change', function(assert) {
        const options = this.popup.option();
        const newOptions = {
            resizeEnabled: true,
            fullScreen: !options.fullScreen,
            autoResizeEnabled: !options.autoResizeEnabled,
            showTitle: !options.showTitle,
            title: 'test',
            useDefaultToolbarButtons: !options.useDefaultToolbarButtons,
            useFlatToolbarButtons: !options.useFlatToolbarButtons,
            titleTemplate: () => $('<div>').text('title template'),
            bottomTemplate: () => $('<div>').text('bottom template'),
        };

        for(const optionName in newOptions) {
            const initialCallCount = this.renderGeometrySpy.callCount;

            this.popup.option(optionName, newOptions[optionName]);

            assert.ok(initialCallCount < this.renderGeometrySpy.callCount, 'renderGeomentry callCount has increased');
        }
    });

    QUnit.test('dimension change should not reset content height to not restore inner scroll position (T1113123)', function(assert) {
        const $scrollView = $('<div>');
        $('#popup').dxPopup({
            height: 'auto',
            maxHeight: 200,
            visible: true,
            contentTemplate: () => $scrollView.append($('<div>').height(400))
        });
        const scrollView = $scrollView.dxScrollView({ height: '100%' }).dxScrollView('instance');
        const scrollTop = 100;

        scrollView.scrollTo(scrollTop);

        resizeCallbacks.fire();

        assert.strictEqual(scrollView.scrollTop(), scrollTop, 'content scroll position is not reset');
    });
});

QUnit.module('positioning', {
    beforeEach: function() {
        const initialOptions = {
            width: 100,
            height: 100,
            visible: true,
            animation: null,
            position: { my: 'top left', at: 'center', of: window }
        };

        this.init = (options = {}) => {
            this.$popup = $('#popup').dxPopup($.extend({}, initialOptions, options));
            this.popup = this.$popup.dxPopup('instance');

            this.$overlayContent = this.popup.$overlayContent();
            this.getPosition = () => this.$overlayContent.position();
        };
        this.reinit = (options) => {
            this.popup.dispose();
            this.init(options);
        };
        this.init();
        executeAsyncMock.setup();
    },
    afterEach: function() {
        executeAsyncMock.teardown();
    }
}, () => {
    QUnit.module('after fullScreen option change', () => {
        QUnit.test('popup should render on initial position if it is first render', function(assert) {
            const $target = $('#container');
            this.reinit({
                fullScreen: true,
                visible: false,
                position: {
                    my: 'top left',
                    at: 'top left',
                    of: $target
                },
            });
            this.popup.option('fullScreen', false);

            this.popup.show();

            const visualPosition = this.getPosition();
            const expectedPosition = $target.position();

            assert.deepEqual(visualPosition, expectedPosition);
        });

        QUnit.test('popup should render on passed position after change fullScreen option to false', function(assert) {
            this.reinit({ position: 'top' });

            const expectedPosition = this.getPosition();

            this.reinit({
                position: 'top',
                fullScreen: true,
            });

            this.popup.option('fullScreen', false);

            const visualPosition = this.getPosition();
            assert.deepEqual(visualPosition, expectedPosition);
        });

        QUnit.test('popup should render on passed position after on/off fullScreen option', function(assert) {
            this.reinit({
                position: 'top',
            });

            const initialPosition = this.getPosition();

            this.popup.option('fullScreen', true);
            this.popup.option('fullScreen', false);

            const visualPosition = this.getPosition();
            assert.deepEqual(visualPosition, initialPosition);
        });

        QUnit.test('popup should render at the left top corner of the window after change fullScreen option to true', function(assert) {
            this.popup.option('fullScreen', true);
            const visualPosition = this.getPosition();

            assert.deepEqual(visualPosition, { top: 0, left: 0 });
        });

        QUnit.test('fullScreen option change to true should trigger visualPositionChanged event', function(assert) {
            const visualPositionChangedHandlerStub = sinon.stub();
            this.popup.on('visualPositionChanged', visualPositionChangedHandlerStub);

            this.popup.option('fullScreen', true);

            assert.ok(visualPositionChangedHandlerStub.calledOnce, 'visualPositionChanged event is raised');
            assert.deepEqual(visualPositionChangedHandlerStub.getCall(0).args[0].position, { top: 0, left: 0 }, 'parameter is correct');
        });

        QUnit.test('popup should render at the left top corner of the window after change fullScreen option to true and change position', function(assert) {
            this.popup.option('fullScreen', true);
            this.popup.option('position', 'bottom');

            const visualPosition = this.getPosition();
            assert.deepEqual(visualPosition, { top: 0, left: 0 });
        });
    });

    QUnit.module('drag and resize', {
        beforeEach: function() {
            const baseInit = this.init;
            const initialOptions = {
                dragEnabled: true,
                resizeEnabled: true,
                dragAndResizeArea: window,
            };
            this.init = (options = {}) => {
                baseInit($.extend(initialOptions, options));
                this.$title = this.$overlayContent.children(`.${POPUP_TITLE_CLASS}`);
                this.$resizeHandle = this.$overlayContent.find(`.${POPUP_TOP_LEFT_RESIZE_HANDLE_CLASS}`);

                this.dragPointer = pointerMock(this.$title);
                this.resizePointer = pointerMock(this.$resizeHandle);

                this.getPosition = () => this.$overlayContent.position();
                this.drag = () => { this.dragPointer.start().down().move(100, 100).up(); };
                this.resize = () => { this.resizePointer.start().down().move(-100, -100).up(); };
            };

            this.init();
        }
    }, () => {
        QUnit.test('popup should not restore position on rerender after height changed', function(assert) {
            this.drag();

            const expectedPosition = this.getPosition();
            this.popup.option('height', 'auto');

            const position = this.getPosition();
            assert.deepEqual(position, expectedPosition, 'visual position was not changed');
        });

        QUnit.test('dragEnd should trigger positioned event with correct parameters', function(assert) {
            const visualPositionChangedStub = sinon.stub();
            this.popup.on('visualPositionChanged', visualPositionChangedStub);

            this.drag();
            const { left, top } = this.getPosition();

            assert.ok(visualPositionChangedStub.calledOnce, 'visualPositionChanged event was raised');

            const args = visualPositionChangedStub.getCall(0).args[0];
            assert.deepEqual(args.position, { top, left }, 'position parameter is correct');
            assert.strictEqual(args.event.type, 'dxdragend', 'event parameter is correct');
        });

        QUnit.test('drag using kbn should raise visualPositionChanged event with correct parameters', function(assert) {
            const visualPositionChangedStub = sinon.stub();
            this.popup.on('visualPositionChanged', visualPositionChangedStub);

            this.keyboard = keyboardMock(this.$overlayContent);
            this.keyboard.press('down');
            const { left, top } = this.getPosition();

            assert.ok(visualPositionChangedStub.calledOnce, 'visualPositionChanged event was raised');

            const args = visualPositionChangedStub.getCall(0).args[0];
            assert.deepEqual(args.position, { top, left }, 'position parameter is correct');
            assert.strictEqual(args.event.type, 'keydown', 'event parameter is correct');
        });

        QUnit.test('resizeEnd should trigger visualPositionChanged event with correct parameters', function(assert) {
            const visualPositionChangedStub = sinon.stub();
            this.popup.on('visualPositionChanged', visualPositionChangedStub);

            this.resize();
            const { left, top } = this.getPosition();

            assert.ok(visualPositionChangedStub.calledOnce, 'visualPositionChanged event was raised');

            const args = visualPositionChangedStub.getCall(0).args[0];
            assert.deepEqual(args.position, { top, left }, 'position parameter is correct');
            assert.strictEqual(args.event.type, 'dxdragend', 'event parameter type is correct');
            assert.strictEqual(args.event.target, this.$resizeHandle.get(0), 'event parameter target is correct');
        });

        QUnit.test('fullScreen change after drag should trigger visualPositionChanged event with correct parameters', function(assert) {
            const visualPositionChangedStub = sinon.stub();
            this.popup.on('visualPositionChanged', visualPositionChangedStub);

            const position = this.getPosition();

            this.drag();

            this.popup.option('fullScreen', true);
            assert.deepEqual(visualPositionChangedStub.getCall(1).args[0].position, { top: 0, left: 0 }, 'position parameter is correct after change to true');

            this.popup.option('fullScreen', false);

            assert.deepEqual(visualPositionChangedStub.getCall(2).args[0].position, position, 'position is equal to the initial position before drag');
        });

        QUnit.test('position change should not trigger visualPositionChanged event if fullScreen=true', function(assert) {
            this.popup.option('fullScreen', true);

            const visualPositionChangedStub = sinon.stub();
            this.popup.on('visualPositionChanged', visualPositionChangedStub);

            this.popup.option('position', { of: '#container' });
            assert.ok(visualPositionChangedStub.notCalled, 'visualPositionChanged event is not called');
        });

        QUnit.test('restorePosition option runtime change', function(assert) {
            this.popup.option('restorePosition', false);

            this.drag();
            const expectedPosition = this.getPosition();

            this.popup.hide();
            this.popup.show();

            const newPosition = this.getPosition();
            assert.deepEqual(newPosition, expectedPosition, 'position is not restored after runtime change to false');
        });

        QUnit.module('position after', () => {
            QUnit.test('resize should not be restored to initial', function(assert) {
                const position = this.getPosition();

                this.resize();

                const newPosition = this.getPosition();
                assert.strictEqual(newPosition.left, position.left - 100, 'left coordinate is correct');
                assert.strictEqual(newPosition.top, position.top - 100, 'top coordinate is correct');
            });

            QUnit.test('on/off fullScreen and resize should not be restored', function(assert) {
                const position = this.getPosition();

                this.popup.option('fullScreen', true);
                this.popup.option('fullScreen', false);
                this.resize();

                const newPosition = this.getPosition();
                assert.strictEqual(newPosition.left, position.left - 100, 'left coordinate is correct');
                assert.strictEqual(newPosition.top, position.top - 100, 'top coordinate is correct');
            });

            ['drag', 'resize'].forEach(moveMethodName => {
                // NOTE: we should implement "pin" special button as a separate feature if we wan't to keep drag/resize position
                QUnit.module(moveMethodName, () => {
                    QUnit.test('should be restored to initial position after fullScreen is enabled and disabled', function(assert) {
                        const position = this.getPosition();
                        this[moveMethodName]();

                        this.popup.option('fullScreen', true);
                        this.popup.option('fullScreen', false);

                        const newPosition = this.getPosition();
                        assert.strictEqual(newPosition.left, position.left, 'left coordinate is correct');
                        assert.strictEqual(newPosition.top, position.top, 'top coordinate is correct');
                    });
                });
            });

            ['drag', 'resize'].forEach(moveMethodName => {
                QUnit.module(moveMethodName, () => {
                    QUnit.test('should not be changed after width or height change', function(assert) {
                        this[moveMethodName]();
                        const position = this.getPosition();

                        this.popup.option('width', 200);
                        this.popup.option('height', 200);

                        const newPosition = this.getPosition();
                        assert.strictEqual(newPosition.left, position.left, 'left coordinate is correct');
                        assert.strictEqual(newPosition.top, position.top, 'top coordinate is correct');
                    });

                    QUnit.test('should not be changed after content dimension change', function(assert) {
                        const done = assert.async();

                        this.popup.option({
                            width: 'auto',
                            height: 'auto',
                            contentTemplate: () => {
                                return $('<div>')
                                    .attr('id', 'content')
                                    .width(100)
                                    .height(100);
                            }
                        });

                        this[moveMethodName]();

                        const position = this.getPosition();

                        $('#content')
                            .width(300)
                            .height(300);

                        setTimeout(() => {
                            const newPosition = this.getPosition();
                            assert.strictEqual(newPosition.left, position.left, 'left coordinate is correct');
                            assert.strictEqual(newPosition.top, position.top, 'top coordinate is correct');

                            done();
                        }, 250);
                    });

                    QUnit.test('should be restored to position from option after repaint', function(assert) {
                        const position = this.getPosition();

                        this[moveMethodName]();

                        this.popup.repaint();

                        const newPosition = this.getPosition();
                        assert.strictEqual(newPosition.left, position.left, 'left coordinate is correct');
                        assert.strictEqual(newPosition.top, position.top, 'top coordinate is correct');
                    });

                    QUnit.test('should be change after position option change', function(assert) {
                        const position = this.getPosition();

                        this[moveMethodName]();

                        this.popup.option('position.offset', '100 100');

                        const newPosition = this.getPosition();
                        assert.strictEqual(newPosition.left, position.left + 100, 'left coordinate is correct');
                        assert.strictEqual(newPosition.top, position.top + 100, 'top coordinate is correct');
                    });

                    QUnit.test('should be restored to position from option after reopening', function(assert) {
                        const position = this.getPosition();

                        this[moveMethodName]();

                        this.popup.hide();
                        this.popup.show();

                        const newPosition = this.getPosition();
                        assert.strictEqual(newPosition.left, position.left, 'left coordinate is correct');
                        assert.strictEqual(newPosition.top, position.top, 'top coordinate is correct');
                    });

                    QUnit.test('should not be restored to position from option after reopening if restorePosition=false', function(assert) {
                        this.init({ restorePosition: false });

                        this[moveMethodName]();

                        const visualPosition = this.getPosition();
                        this.popup.hide();
                        this.popup.show();

                        const newPosition = this.getPosition();
                        assert.strictEqual(newPosition.left, visualPosition.left, 'left coordinate is correct');
                        assert.strictEqual(newPosition.top, visualPosition.top, 'top coordinate is correct');
                    });
                });
            });
        });
    });
});

QUnit.module('animation', {
    beforeEach: function() {
        this.animateStub = sinon.stub(fx, 'animate');
        this.positionOf = 'container';
        this.popup = $('#popup').dxPopup({
            animation: {
                show: {
                    type: 'slide',
                    duration: 0,
                    from: {
                        position: {
                            my: 'top',
                            at: 'bottom',
                        },
                    },
                    to: {
                        position: {
                            my: 'center',
                            at: 'center',
                        },
                    },
                },
                hide: {
                    type: 'slide',
                    duration: 0,
                    from: {
                        opacity: 1,
                        position: {
                            my: 'center',
                            at: 'center',
                        },
                    },
                    to: {
                        opacity: 1,
                        position: {
                            my: 'top',
                            at: 'bottom',
                        },
                    },
                }
            },
            position: {
                of: this.positionOf
            },
            fullScreen: true,
        }).dxPopup('instance');
        executeAsyncMock.setup();
    },
    afterEach: function() {
        this.animateStub.restore();
        executeAsyncMock.teardown();
    }
}, () => {
    QUnit.test('animation.show.to should have position.of=window if fullScreen=true even if popup position.of is set', function(assert) {
        this.popup.show();

        const showAnimationConfig = this.animateStub.getCall(0).args[1];
        assert.strictEqual(showAnimationConfig.to.position.of, 'window', 'animation is relative to window');
    });

    QUnit.test('animation.show.to should have position.of equal to popup position.of after fullScreen runtime disable', function(assert) {
        this.popup.option('fullScreen', false);
        this.popup.show();

        const showAnimationConfig = this.animateStub.getCall(0).args[1];
        assert.strictEqual(showAnimationConfig.to.position.of, this.positionOf, 'animation is relative to position.of');
    });

    QUnit.test('animation.hide.from should have position.of=window if fullScreen=true even if popup position.of is set', function(assert) {
        this.popup.show();
        this.popup.hide();

        const hideAnimationConfig = this.animateStub.getCall(1).args[1];
        assert.strictEqual(hideAnimationConfig.from.position.of, 'window', 'animation is relative to window');
    });

    QUnit.test('animation.hide.from should have position.of equal to popup position.of after fullScreen runtime disable', function(assert) {
        this.popup.option('fullScreen', false);

        this.popup.show();
        this.popup.hide();

        const hideAnimationConfig = this.animateStub.getCall(1).args[1];
        assert.strictEqual(hideAnimationConfig.from.position.of, this.positionOf, 'animation is relative to position.of');
    });
});

QUnit.module('Memory Leaks', {
    beforeEach: function() {
        executeAsyncMock.setup();
        this.$element = $('#popup');

        this.getPositionController = (instance) => {
            return instance._positionController;
        };
    },
    afterEach: function() {
        this.$element.remove();
        executeAsyncMock.teardown();
    }
}, () => {
    QUnit.test('should clear topToolbar reference on dispose', function(assert) {
        const instance = $('#popup').dxPopup({
            visible: true,
            title: 'Test Title'
        }).dxPopup('instance');

        assert.notStrictEqual(instance.topToolbar(), null, 'topToolbar exists before dispose');

        instance.dispose();

        assert.strictEqual(instance.topToolbar(), null, 'topToolbar() returns null after dispose');
    });

    QUnit.test('should clear bottomToolbar reference on dispose', function(assert) {
        const instance = $('#popup').dxPopup({
            visible: true,
            toolbarItems: [{
                location: 'bottom',
                widget: 'dxButton',
                options: { text: 'OK' },
            }]
        }).dxPopup('instance');

        assert.notStrictEqual(instance.bottomToolbar(), null, 'bottomToolbar exists before dispose');

        instance.dispose();

        assert.strictEqual(instance.bottomToolbar(), null, 'bottomToolbar() returns null after dispose');
    });

    QUnit.test('should clear $content reference on dispose', function(assert) {
        const instance = $('#popup').dxPopup({
            visible: true,
            contentTemplate: function() {
                return $('<div>').text('Test Content');
            }
        }).dxPopup('instance');

        assert.notStrictEqual(instance.$content(), null, 'content exists before dispose');

        instance.dispose();

        assert.strictEqual(instance.$content(), null, '$content() returns null after dispose');
    });

    QUnit.test('should clear PopupPositionController references on dispose', function(assert) {
        const instance = $('#popup').dxPopup({
            visible: true,
            dragEnabled: true,
        }).dxPopup('instance');

        const positionController = this.getPositionController(instance);

        assert.ok(positionController._$content, 'PositionController._$content exists before dispose');

        instance.dispose();

        assert.strictEqual(
            positionController._$dragResizeContainer,
            undefined,
            'PopupPositionController._$dragResizeContainer is undefined after dispose',
        );
        assert.strictEqual(positionController._$content, undefined, 'PositionController._$content is undefined after dispose');
        assert.strictEqual(positionController._$wrapper, undefined, 'PositionController._$wrapper is undefined after dispose');
        assert.strictEqual(positionController._$root, undefined, 'PositionController._$root is undefined after dispose');
    });
});

QUnit.module('Dispose before the first render', {
    beforeEach: function() {
        this.$element = $('#popup');
    },
    afterEach: function() {
        this.$element.remove();
    }
}, () => {
    QUnit.test('dispose should not throw if the popup is not rendered', function(assert) {
        // Framework wrappers lock updates this way, so the popup is not rendered until they unlock it
        const instance = this.$element.dxPopup({
            visible: true,
            onInitializing() {
                this.beginUpdate();
            },
        }).dxPopup('instance');

        assert.notOk(instance.$wrapper(), 'popup is not rendered');

        let error;
        try {
            instance.dispose();
        } catch(e) {
            error = e;
        }

        assert.strictEqual(error, undefined, 'no error is thrown');
    });
});
