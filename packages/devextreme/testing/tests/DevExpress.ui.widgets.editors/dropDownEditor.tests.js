import $ from 'jquery';
import config from 'core/config';
import devices from '__internal/core/devices';
import eventsEngine from 'common/core/events/core/events_engine';
import fx from 'common/core/animation/fx';
import keyboardMock from '../../helpers/keyboardMock.js';
import pointerMock from '../../helpers/pointerMock.js';
import support from '__internal/core/utils/support';
import errors from 'core/errors';
import DropDownEditor from 'ui/drop_down_editor/ui.drop_down_editor';
import Overlay from 'ui/overlay/ui.overlay';
import { isRenderer } from 'core/utils/type';
import caretWorkaround from './textEditorParts/caretWorkaround.js';
import resizeCallbacks from 'core/utils/resize_callbacks';
import dxButton from 'ui/button';
import domAdapter from '__internal/core/dom_adapter';
import {
    DROP_DOWN_EDITOR_BEFORE_FIELD_ADDON,
    DROP_DOWN_EDITOR_AFTER_FIELD_ADDON
} from '__internal/ui/drop_down_editor/drop_down_editor';

import 'fluent_blue_light.css!';
import 'ui/validator';

QUnit.testStart(function() {
    const markup =
        `<div id="dropDownEditorLazy"></div>
         <div id="dropDownEditorSecond"></div>`;

    $('#qunit-fixture').html(markup);
});

const DROP_DOWN_EDITOR_BUTTON_ICON = 'dx-dropdowneditor-icon';
const DROP_DOWN_EDITOR_BUTTON_CLASS = 'dx-dropdowneditor-button';
const DROP_DOWN_EDITOR_OVERLAY = 'dx-dropdowneditor-overlay';
const DROP_DOWN_EDITOR_ACTIVE = 'dx-dropdowneditor-active';
const TEXT_EDITOR_INPUT_CLASS = 'dx-texteditor-input';
const TEXT_EDITOR_LABEL_CLASS = 'dx-texteditor-label';
const TEXT_EDITOR_BUTTONS_CONTAINER_CLASS = 'dx-texteditor-buttons-container';
const TEXT_EDITOR_CONTAINER_CLASS = 'dx-texteditor-container';
const DROP_DOWN_EDITOR_FIELD_TEMPLATE_WRAPPER = 'dx-dropdowneditor-field-template-wrapper';
const DROP_DOWN_EDITOR_INPUT_WRAPPER = 'dx-dropdowneditor-input-wrapper';
const POPUP_CONTENT = 'dx-popup-content';
const TAB_KEY_CODE = 'Tab';
const ESC_KEY_CODE = 'Escape';
const POPUP_CONTENT_CLASS = 'dx-popup-content';
const OVERLAY_CONTENT_CLASS = 'dx-overlay-content';
const OVERLAY_WRAPPER_CLASS = 'dx-overlay-wrapper';
const CUSTOM_CLASS = 'custom-class';
const BUTTON_SELECTOR = '.dx-button';
const TEXTBOX_SELECTOR = '.dx-textbox';

const OVERLAY_CONTENT_LABEL = 'Dropdown';

const isIOs = devices.current().platform === 'ios';

const beforeEach = function() {
    fx.off = true;
    this.rootElement = $('<div id="dropDownEditor"></div>');
    this.rootElement.appendTo($('#qunit-fixture'));
    this.$dropDownEditor = $('#dropDownEditor').dxDropDownEditor();
    this.dropDownEditor = this.$dropDownEditor.dxDropDownEditor('instance');
    this.clock = sinon.useFakeTimers();
    this.originalTouchSupport = support.touch;
};

const afterEach = function() {
    this.rootElement.remove();
    this.dropDownEditor = null;
    this.clock.restore();
    support.touch = this.originalTouchSupport;
    fx.off = false;
};

const reinitFixture = function(options) {
    this.$dropDownEditor.remove();
    this.$dropDownEditor = $('<div id="dropDownEditor"></div>')
        .appendTo('#qunit-fixture');
    this.dropDownEditor = this.$dropDownEditor.dxDropDownEditor(options)
        .dxDropDownEditor('instance');
};

const testEnvironment = {
    beforeEach,
    reinitFixture,
    afterEach
};

QUnit.module('dxDropDownEditor', testEnvironment, () => {
    QUnit.test('dxDropDownEditor is defined', function(assert) {
        assert.ok(this.dropDownEditor);
    });

    QUnit.test('dxDropDownEditor can be instantiated', function(assert) {
        assert.ok(this.dropDownEditor instanceof DropDownEditor);
    });

    QUnit.test('the element must be decorated with the DROP_DOWN_EDITOR_ACTIVE class while the drop down is displayed', function(assert) {
        const activeClass = DROP_DOWN_EDITOR_ACTIVE;
        assert.ok(!this.rootElement.hasClass(activeClass));
        this.dropDownEditor.open();
        assert.ok(this.rootElement.hasClass(activeClass));
        this.dropDownEditor.close();
        assert.ok(!this.rootElement.hasClass(activeClass));
    });

    QUnit.test('content returned by _renderPopupContent must be rendered inside the dropdown', function(assert) {
        const content = $('<div>test</div>');
        const dropDownEditor = this.dropDownEditor;
        dropDownEditor._renderPopupContent = function() {
            return content.appendTo(dropDownEditor._popup.$content());
        };
        dropDownEditor.open();
        assert.strictEqual(dropDownEditor._$popup.dxPopup('$content').find(content)[0], content[0]);
    });

    QUnit.test('widget should have only one input by default', function(assert) {
        const $inputs = this.$dropDownEditor.find('input');
        const $submitElement = this.dropDownEditor._getSubmitElement();

        assert.equal($inputs.length, 1, 'there is only one input');
        assert.ok($inputs.is($submitElement), 'and it is a submit element');
    });

    QUnit.test('widget should have two inputs when \'useHiddenSubmitElement\' is \'true\'', function(assert) {
        this.dropDownEditor.option('useHiddenSubmitElement', true);
        const $inputs = this.$dropDownEditor.find('input');

        assert.equal($inputs.length, 2, 'there are two inputs');
    });

    QUnit.test('widget should have only one input when \'useHiddenSubmitElement\' changing to \'false\'', function(assert) {
        this.dropDownEditor.option('useHiddenSubmitElement', true);
        this.dropDownEditor.option('useHiddenSubmitElement', false);

        const $inputs = this.$dropDownEditor.find('input');
        const $submitElement = this.dropDownEditor._getSubmitElement();

        assert.equal($inputs.length, 1, 'there is only one input');
        assert.ok($inputs.is($submitElement), 'and it is a submit element');
    });

    QUnit.test('widget should render hidden submit input when \'useHiddenSubmitElement\' is \'true\'', function(assert) {
        this.dropDownEditor.option('useHiddenSubmitElement', true);

        const $submitInput = this.$dropDownEditor.find('input[type=\'hidden\']');

        assert.equal($submitInput.length, 1, 'there is one hidden input');
    });

    QUnit.test('submit value should be equal to the widget value', function(assert) {
        this.dropDownEditor.option({
            useHiddenSubmitElement: true,
            value: 'test'
        });

        const $submitInput = this.$dropDownEditor.find('input[type=\'hidden\']');

        assert.equal($submitInput.val(), 'test', 'the submit value is correct');
    });

    QUnit.test('submit value should be equal to the value of widget with fieldTemplate', function(assert) {
        this.reinitFixture({
            useHiddenSubmitElement: true,
            fieldTemplate: () => $('<div>').dxTextBox(),
            value: 'test'
        });

        const $submitInput = this.$dropDownEditor.find('input[type=\'hidden\']');

        assert.strictEqual($submitInput.length, 1);
        assert.strictEqual($submitInput.val(), 'test', 'the submit value is correct');
    });

    QUnit.test('clicking the input must not close the dropdown', function(assert) {
        this.dropDownEditor.open();
        pointerMock(this.dropDownEditor._input()).click();
        assert.ok(this.dropDownEditor.option('opened'));
    });

    QUnit.test('clicking the button must correctly close the dropdown', function(assert) {
        this.dropDownEditor.open();

        const $dropDownButton = this.dropDownEditor.$element().find(`.${DROP_DOWN_EDITOR_BUTTON_CLASS}`);
        pointerMock($dropDownButton).click();
        assert.ok(!this.dropDownEditor.option('opened'));
    });

    QUnit.test('clicking the button descendants must also correctly close the dropdown', function(assert) {
        this.dropDownEditor.open();

        const $dropDownButton = this.dropDownEditor.$element().find(`.${DROP_DOWN_EDITOR_BUTTON_CLASS}`);
        pointerMock($dropDownButton.find(`.${DROP_DOWN_EDITOR_BUTTON_ICON}`)).click();
        assert.ok(!this.dropDownEditor.option('opened'));
    });

    QUnit.test('dropdown must be decorated with DROP_DOWN_EDITOR_OVERLAY', function(assert) {
        this.dropDownEditor.open();
        assert.ok(this.dropDownEditor._$popup.hasClass(DROP_DOWN_EDITOR_OVERLAY));
    });

    QUnit.test('option opened', function(assert) {
        this.dropDownEditor.option('opened', true);

        const $popup = $('.dx-popup');
        const popup = $popup.dxPopup('instance');
        popup.$content().append('test');

        assert.ok(popup.$content().is(':visible'), 'popup is visible after opening');

        this.dropDownEditor.option('opened', false);

        assert.ok(popup.$content().is(':hidden'), 'popup is hidden after closing');
    });

    QUnit.test('overlay get correct open and close', function(assert) {
        let opened;
        this.dropDownEditor.option('onOpened', function() { opened = true; });
        this.dropDownEditor.option('onClosed', function() { opened = false; });
        this.dropDownEditor.open();
        assert.strictEqual(opened, true, 'open');
        this.dropDownEditor.close();
        assert.strictEqual(opened, false, 'close');
    });

    QUnit.test('when a drop down editor is disabled, it should not be possible to show the drop down by clicking the drop down button', function(assert) {
        this.dropDownEditor.option('disabled', true);
        const $dropDownButton = this.dropDownEditor.$element().find(`.${DROP_DOWN_EDITOR_BUTTON_CLASS}`);
        pointerMock($dropDownButton).click();
        assert.ok(!this.dropDownEditor._popup);
    });

    QUnit.test('when a drop down editor is readonly, it should not be possible to show the drop down by clicking the drop down button', function(assert) {
        this.dropDownEditor.option('readOnly', true);
        const $dropDownButton = this.dropDownEditor.$element().find(`.${DROP_DOWN_EDITOR_BUTTON_CLASS}`);
        pointerMock($dropDownButton).click();
        assert.ok(!this.dropDownEditor._popup);
    });

    QUnit.test('changing the readonly option changing button state', function(assert) {
        let $button = this.$dropDownEditor.find(`.${DROP_DOWN_EDITOR_BUTTON_CLASS}`);
        pointerMock($button).click();
        assert.ok(this.dropDownEditor.option('opened'));
        this.dropDownEditor.close();

        this.dropDownEditor.option('readOnly', true);
        $button = this.$dropDownEditor.find(`.${DROP_DOWN_EDITOR_BUTTON_CLASS}`);
        pointerMock($button).click();
        assert.ok(!this.dropDownEditor.option('opened'));
    });

    QUnit.test('correct buttons order after option change', function(assert) {
        this.dropDownEditor.option('showClearButton', true);

        const $buttonsContainer = this.$dropDownEditor.find(`.${TEXT_EDITOR_BUTTONS_CONTAINER_CLASS}`);
        const $buttons = $buttonsContainer.children();

        assert.equal($buttons.length, 2, 'clear button and drop button were rendered');
        assert.ok($buttons.eq(0).hasClass('dx-clear-button-area'), 'clear button is the first one');
        assert.ok($buttons.eq(1).hasClass(DROP_DOWN_EDITOR_BUTTON_CLASS), 'drop button is the second one');
    });

    QUnit.test('Validation: onShown validation message handler should change', function(assert) {
        const dropDownEditor = this.dropDownEditor;
        dropDownEditor.option({
            isValid: false,
            validationError: { message: 'Something bad happened' }
        });

        dropDownEditor.open();

        assert.ok(dropDownEditor._$validationMessage);
        const pos = dropDownEditor._validationMessage.option('position');
        assert.equal(pos.my, 'left bottom', 'Message should be above dropdown');
        assert.equal(pos.at, 'left top', 'Message should be above dropdown');
    });

    QUnit.test('Validation: onHidden validation message handler should restore tooltip position', function(assert) {
        const dropDownEditor = this.dropDownEditor;
        dropDownEditor.option({
            isValid: false,
            validationError: { message: 'Something bad happened' }
        });

        // act
        dropDownEditor.open();
        dropDownEditor.close();
        // assert
        assert.ok(dropDownEditor._$validationMessage);
        const pos = dropDownEditor._validationMessage.option('position');
        assert.equal(pos.my, 'left top', 'Message should be below dropdown');
        assert.equal(pos.at, 'left bottom', 'Message should be below dropdown');
    });

    QUnit.test('\'popupPosition\' option default value should depend on \'rtlEnabled\' option value (T180106)', function(assert) {
        const dropDownEditor = this.dropDownEditor;

        const positionLTR = dropDownEditor.option('popupPosition');

        config({ rtlEnabled: true });

        const dropDownEditorRTL = $('<div id="dropDownEditorRTL">').dxDropDownEditor();

        try {
            const positionRTL = dropDownEditorRTL.dxDropDownEditor('option', 'popupPosition');

            const at = positionLTR.at.indexOf('left') > -1 ? 'right' : 'left';
            const my = positionLTR.my.indexOf('left') > -1 ? 'right' : 'left';

            assert.ok(positionRTL.at.indexOf(at) > -1, 'position.at is reversed');
            assert.ok(positionRTL.my.indexOf(my) > -1, 'position.my is reversed');
        } finally {
            $('#dropDownEditorRTL').remove();
            config({ rtlEnabled: false });
        }
    });

    QUnit.test('default value', function(assert) {
        const dropDownEditor = this.dropDownEditor;

        assert.strictEqual(dropDownEditor.option('value'), null, 'Default value is null');
    });

    QUnit.test('clear()', function(assert) {
        const dropDownEditor = this.dropDownEditor;
        dropDownEditor.option('value', '123');
        // act
        dropDownEditor.clear();
        // assert
        assert.strictEqual(dropDownEditor.option('value'), null, 'Value should be cleared');
    });

    QUnit.test('clear method should clear the input value', function(assert) {
        const dropDownEditor = this.dropDownEditor;
        const $editor = dropDownEditor.$element();
        const $input = $editor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);

        dropDownEditor.option('value', null);
        $input.val('456');

        // act
        dropDownEditor.clear();

        // assert
        assert.strictEqual(dropDownEditor.option('value'), null, 'Value should be null');
        assert.equal($input.val(), '', 'Input value is correct');
    });

    QUnit.test('dx-state-hover class added after hover on element', function(assert) {
        this.dropDownEditor.option({
            value: '123',
            hoverStateEnabled: true
        });

        this.$dropDownEditor.trigger('dxhoverstart');

        assert.ok(this.$dropDownEditor.hasClass('dx-state-hover'), 'hover class has been added');
    });

    QUnit.test('content method returning overlay content', function(assert) {
        const dropDownEditor = this.dropDownEditor;

        dropDownEditor.open();

        const $content = $(dropDownEditor.content());

        assert.ok($content.hasClass('dx-popup-content'), 'content has class dx-popup-content');
    });

    QUnit.test('field method returning overlay content', function(assert) {
        const dropDownEditor = this.dropDownEditor;
        const $field = $(dropDownEditor.field());

        assert.equal(isRenderer(dropDownEditor.field()), !!config().useJQuery, 'fieldElement is correct');
        assert.ok($field.hasClass('dx-texteditor-input'), 'field has class dx-texteditor-input');
        assert.ok($field.hasClass('dx-texteditor-input'), 'field has class dx-texteditor-input');
    });

    QUnit.test('Popup should be closed on root parent scroll (T1195950)', function(assert) {
        const $parent = $('#dropDownEditorLazy');
        const $element = $('<div>').appendTo($parent);
        const instance = $element.dxDropDownEditor({
            opened: true,
        }).dxDropDownEditor('instance');

        $parent.trigger('scroll');

        assert.strictEqual(instance.option('opened'), false, 'popup is hidden');
    });
});

QUnit.module('focus policy', () => {
    QUnit.testInActiveWindow('editor should save focus on button clicking', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            applyValueMode: 'useButtons',
            focusStateEnabled: true
        });

        const instance = $dropDownEditor.dxDropDownEditor('instance');

        instance.open();

        const $buttons = instance._popup.$wrapper().find('.dx-button');

        $.each($buttons, function(index, button) {
            const $button = $(button);
            const buttonInstance = $button.dxButton('instance');
            instance.focus();
            $button.focus();

            const pointer = pointerMock(button);

            assert.ok(!$dropDownEditor.hasClass('dx-state-focused') || !buttonInstance.option('focusStateEnabled'), 'dropDownEditor lose focus after click on button, nested into overlay');

            pointer.click();

            if(!instance.option('opened')) {
                assert.ok($dropDownEditor.hasClass('dx-state-focused'), 'dropDownEditor obtained focus after popup button click with close action');
            } else {
                instance.option('opened', false);
            }
        });
    });

    QUnit.testInActiveWindow('editor should save focus on clearbutton clicking, fieldTemplate is used', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            items: [{ 'Name': 'one', 'ID': 1 }, { 'Name': 'two', 'ID': 2 }, { 'Name': 'three', 'ID': 3 }],
            displayExpr: 'Name',
            valueExpr: 'ID',
            showClearButton: 'true',
            value: 1,
            fieldTemplate(value) {
                const $textBox = $('<div>').dxTextBox({
                    text: value,
                    focusStateEnabled: true
                });
                return $('<div>').text(value + this.option('value')).append($textBox);
            },
        });

        $dropDownEditor.find('.dx-texteditor-input').focus();

        assert.ok($dropDownEditor.find('.dx-texteditor').hasClass('dx-state-focused'), 'Widget is focused');

        const $buttonsContainer = $dropDownEditor.find(`.${TEXT_EDITOR_BUTTONS_CONTAINER_CLASS}`);
        const $buttons = $buttonsContainer.children();

        $buttons.eq(1).trigger('dxclick');

        assert.ok($dropDownEditor.hasClass('dx-state-focused'), 'Widget is focused after click on clearButton');
    });

    [
        { eventName: 'onFocusIn', scenario: 'focus' },
        { eventName: 'onFocusOut', scenario: 'blur ' },
    ].forEach(({ eventName, scenario }) => {
        QUnit.test(`${eventName} should be called only once on component ${scenario} when fieldTemplate is specified (T1238121)`, function(assert) {
            const eventStub = sinon.stub();

            const dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                [eventName]: eventStub,
                fieldTemplate(_, container) {
                    $('<div>').dxTextBox({
                        readOnly: true,
                    }).appendTo(container);
                },
            }).dxDropDownEditor('instance');

            dropDownEditor.focus();
            dropDownEditor.blur();

            assert.strictEqual(eventStub.callCount, 1, `${eventName} called once`);
        });
    });

    QUnit.testInActiveWindow('input is focused by click on dropDownButton', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            focusStateEnabled: true
        });
        const $dropDownButton = $dropDownEditor.find('.dx-dropdowneditor-button');
        $dropDownButton.trigger('dxclick');

        assert.ok($dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`).is(':focus'), 'input focused');
    });

    QUnit.test('native focus event should not be triggered if dropdown button clicked on mobile device', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            focusStateEnabled: false,
            showDropDownButton: true
        });

        const instance = $dropDownEditor.dxDropDownEditor('instance');
        const focusinHandler = sinon.spy();
        const $input = $dropDownEditor.find('.dx-texteditor-input');
        const $dropDownButton = $dropDownEditor.find('.dx-dropdowneditor-button');

        eventsEngine.on($input, 'focus focusin', focusinHandler);
        eventsEngine.trigger($dropDownButton, 'dxclick');

        assert.ok(instance.option('opened'), 'editor was opened');
        assert.equal(focusinHandler.callCount, 0, 'native focus should not be triggered');
    });

    QUnit.testInActiveWindow('focusout should not be fired after click on the dropDownButton when editor is focused', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            focusStateEnabled: true
        });

        const $dropDownButton = $dropDownEditor.find('.dx-dropdowneditor-button');

        $dropDownEditor.dxDropDownEditor('focus');

        const e = $.Event('mousedown');
        $dropDownButton.trigger(e);

        assert.ok(e.isDefaultPrevented(), 'focusout was prevented');
    });

    QUnit.testInActiveWindow('focusout should be fired after click on the dropDownButton when editor isn\'t focused (T823431)', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            focusStateEnabled: true
        });

        const $dropDownButton = $dropDownEditor.find('.dx-dropdowneditor-button');

        const e = $.Event('mousedown');
        $dropDownButton.trigger(e);

        assert.notOk(e.isDefaultPrevented(), 'focusout was not prevented');
    });

    QUnit.test('focusout should not be fired on valueChanged', function(assert) {
        const onFocusOutStub = sinon.stub();
        const textBoxOnFocusOutStub = sinon.stub();

        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            fieldTemplate(value) {
                const $textBox = $('<div>').dxTextBox({
                    onFocusOut: textBoxOnFocusOutStub,
                });
                return $('<div>').text(value + this.option('value')).append($textBox);
            },
            items: [0, 1, 2, 3, 4, 5],
            acceptCustomValue: true,
            valueChangeEvent: 'change',
            onFocusOut: onFocusOutStub,
            focusStateEnabled: true
        });
        const $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
        const keyboard = keyboardMock($input);

        keyboard.type('2');
        keyboard.change();

        assert.equal(onFocusOutStub.callCount, 0, 'onFocusOut is fired');
        assert.equal(textBoxOnFocusOutStub.callCount, 0, 'onFocusOut textbox is fired');
    });

    QUnit.test('focusout to another editor should close current ddb (T832410)', function(assert) {
        const $dropDownEditor1 = $('#dropDownEditorLazy').dxDropDownEditor({
            items: [0, 1, 2],
            acceptCustomValue: true,
            focusStateEnabled: true,
            opened: true
        });

        const $dropDownEditor2 = $('#dropDownEditorSecond').dxDropDownEditor({
            items: [0, 1, 2],
            acceptCustomValue: true,
            focusStateEnabled: true
        });

        const dropDownEditor1 = $dropDownEditor1.dxDropDownEditor('instance');

        const $input1 = $dropDownEditor1.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
        const $input2 = $dropDownEditor2.find(`.${TEXT_EDITOR_INPUT_CLASS}`);

        dropDownEditor1.focus();

        $input1.trigger($.Event('focusout', { relatedTarget: $input2 }));

        assert.strictEqual(dropDownEditor1.option('opened'), !isIOs, 'should be closed after another editor focus');

        dropDownEditor1.open();
        dropDownEditor1.focus();
        $input1.trigger($.Event('focusout', { relatedTarget: $(`.${POPUP_CONTENT}`) }));

        assert.ok(dropDownEditor1.option('opened'), 'should be still opened after the widget\'s popup focus');
    });

    [false, true].forEach((acceptCustomValue) => {
        const position = acceptCustomValue ? 'end' : 'beginning';
        const testTitle = `caret should be set to the ${position} of the text after click on the dropDown button when "acceptCustomValue" option is ${acceptCustomValue} (T976700)`;

        QUnit.testInActiveWindow(testTitle, function(assert) {
            const value = '1234567890abcdefgh';
            const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                items: [value],
                focusStateEnabled: true,
                showDropDownButton: true,
                acceptCustomValue,
                value
            });
            const $dropDownButton = $dropDownEditor.find(`.${DROP_DOWN_EDITOR_BUTTON_CLASS}`);
            const input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`).get(0);
            const expectedPosition = acceptCustomValue ? value.length : 0;

            $dropDownButton.trigger('dxclick');

            assert.strictEqual(input.selectionStart, expectedPosition, 'correct start position');
            assert.strictEqual(input.selectionEnd, expectedPosition, 'correct end position');
        });
    });
});

QUnit.module('keyboard navigation', {
    beforeEach() {
        fx.off = true;
        this.$rootElement = $('<div id="dropDownEditor"></div>');
        this.$rootElement.appendTo('#qunit-fixture');
        this.dropDownEditor = $('#dropDownEditor').dxDropDownEditor({
            focusStateEnabled: true
        }).dxDropDownEditor('instance');
        this.$input = this.$rootElement.find('.dx-texteditor-input');
        this.$overlay = this.$rootElement.find('.dx-overlay');
        this.keyboard = keyboardMock(this.$input);
    },
    afterEach() {
        this.$rootElement.remove();
        this.dropDownEditor = null;
        fx.off = false;
    }
}, () => {
    QUnit.test('control keys test', function(assert) {
        const altDown = $.Event('keydown', { key: 'ArrowDown', altKey: true });
        const altUp = $.Event('keydown', { key: 'ArrowUp', altKey: true });

        assert.ok(!this.dropDownEditor.option('opened'), 'overlay is hidden on first show');


        this.dropDownEditor.option('opened', true);
        this.keyboard.keyDown('esc');
        assert.ok(!this.dropDownEditor.option('opened'), 'overlay is closed on escape press');

        this.$input.trigger(altDown);
        assert.ok(this.dropDownEditor.option('opened'), 'overlay is visible on alt+down press');

        this.$input.trigger(altUp);
        assert.ok(!this.dropDownEditor.option('opened'), 'overlay is visible on alt+up press');
    });

    [
        { key: 'ArrowUp', ctrlKey: true },
        { key: 'ArrowDown', ctrlKey: true },
        { key: 'ArrowUp', metaKey: true },
        { key: 'ArrowDown', metaKey: true }
    ].forEach((keyDownConfig) => {
        const commandKey = keyDownConfig.ctrlKey ? 'ctrl' : 'command';
        QUnit.test(`default behavior of ${keyDownConfig.key} arrow key with ${commandKey} key should not be prevented`, function(assert) {
            this.keyboard.keyDown(keyDownConfig.key, keyDownConfig);

            assert.notOk(this.keyboard.event.isDefaultPrevented(), 'event is not prevented');
            assert.notOk(this.keyboard.event.isPropagationStopped(), 'propogation is not stopped');
            assert.notOk(this.dropDownEditor.option('opened'), 'overlay is closed');
        });
    });

    QUnit.test('space/altDown key press on readOnly drop down doesn\'t toggle popup visibility', function(assert) {
        const altDown = $.Event('keydown', { key: 'ArrowDown', altKey: true });

        this.dropDownEditor.option('readOnly', true);

        this.keyboard.keyDown('space');
        assert.ok(!this.dropDownEditor.option('opened'), 'overlay is not visible on space press in readonly state');

        this.$input.trigger(altDown);
        assert.ok(!this.dropDownEditor.option('opened'), 'overlay is not visible on alt+down press in readonly state');
    });

    QUnit.test('Enter and escape key press prevent default when popup in opened', function(assert) {
        assert.expect(1);

        let prevented = 0;

        this.dropDownEditor.option('opened', true);

        this.$rootElement.on('keydown', function(e) {
            if(e.isDefaultPrevented()) {
                prevented++;
            }
        });

        this.keyboard.keyDown('enter');
        this.keyboard.keyDown('esc');

        assert.equal(prevented, 2, 'defaults prevented on enter and escape keys');
    });

    QUnit.test('Enter and escape key press does not prevent default when popup in not opened', function(assert) {
        assert.expect(1);

        let prevented = 0;

        this.dropDownEditor.option('opened', false);

        this.$rootElement.on('keydown', function(e) {
            if(e.isDefaultPrevented()) {
                prevented++;
            }
        });

        this.keyboard.keyDown('esc');
        this.keyboard.keyDown('enter');

        assert.equal(prevented, 0, 'defaults has not prevented on enter and escape keys');
    });

    QUnit.test('Escape key press should be handled by a children keyboard processor', function(assert) {
        const handler = sinon.stub();

        this.dropDownEditor.option('onKeyboardHandled', handler);
        this.keyboard.keyDown('esc');

        assert.ok(handler.calledOnce, 'Children keyboard processor can process the \'esc\' key pressing');
    });

    QUnit.test('Home and end key press does not prevent default when popup in opened (T865192)', function(assert) {
        assert.expect(1);

        let prevented = 0;

        this.dropDownEditor.option('opened', true);

        this.$rootElement.on('keydown', function(e) {
            if(e.isDefaultPrevented()) {
                prevented++;
            }
        });

        this.keyboard.keyDown('home');
        this.keyboard.keyDown('end');

        assert.equal(prevented, 0, 'defaults has not prevented on home and end keys');
    });

    QUnit.test('Keyboard navigation with field template', function(assert) {
        this.dropDownEditor.option('fieldTemplate', function(data, container) {
            $(container).append($('<div>').dxTextBox({ value: data }));
        });

        this.$rootElement.find('.dx-texteditor-input').trigger($.Event('keydown', { key: 'ArrowDown', altKey: true }));
        assert.ok(this.dropDownEditor.option('opened'), 'overlay is visible on alt+down press');

        this.dropDownEditor.option('value', '123');

        keyboardMock(this.$rootElement.find('.dx-texteditor-input')).keyDown('esc');
        assert.ok(!this.dropDownEditor.option('opened'), 'overlay is not visible on esc press after value changed');

        this.$rootElement.find('.dx-texteditor-input').trigger($.Event('keydown', { key: 'ArrowDown', altKey: true }));
        assert.ok(this.dropDownEditor.option('opened'), 'overlay is visible on esc press after value changed');
    });

    QUnit.testInActiveWindow('Focus policy with field template', function(assert) {
        this.dropDownEditor.option('fieldTemplate', function(data, container) {
            $(container).append($('<div>').dxTextBox({ value: data }));
        });

        this.$rootElement.find('.dx-texteditor-input').focus();
        this.$rootElement.find('.dx-texteditor-input').focusin();

        assert.ok(this.$rootElement.find('.dx-texteditor').hasClass('dx-state-focused'));

        this.dropDownEditor.option('value', '123');

        assert.ok(this.$rootElement.find('.dx-texteditor').hasClass('dx-state-focused'), 'Text editor is focused after change value');
    });

    QUnit.test('Drop button template should be rendered correctly', function(assert) {
        const buttonTemplate = function(buttonData, contentElement) {
            assert.equal(isRenderer(contentElement), !!config().useJQuery, 'contentElement is correct');

            return '<div>Template</div>';
        };

        this.dropDownEditor.option('dropDownButtonTemplate', buttonTemplate);

        const $button = this.$rootElement.find('.dx-dropdowneditor-button');

        assert.equal($button.text(), 'Template', 'Template was rendered');
    });
});

if(devices.real().deviceType === 'desktop') {
    QUnit.module('keyboard navigation inside popup', {
        beforeEach() {
            fx.off = true;
            this.$element = $('<div>');
            $('#qunit-fixture').append(this.$element);

            this.instance = this.$element.dxDropDownEditor({
                focusStateEnabled: true,
                applyValueMode: 'useButtons',
                opened: true
            }).dxDropDownEditor('instance');

            this.$input = this.$element.find('.dx-texteditor-input');

            const $popupWrapper = $(this.instance._popup.$wrapper());
            this.$doneButton = $popupWrapper.find('.dx-popup-done.dx-button');
            this.$cancelButton = $popupWrapper.find('.dx-popup-cancel.dx-button');

            this.triggerKeyPress = function($element, keyCode, shiftKey) {
                const eventConfig = { key: keyCode };

                if(shiftKey) {
                    eventConfig.shiftKey = shiftKey;
                }

                $($element)
                    .focus()
                    .trigger($.Event('keydown', eventConfig));
            };
        },
        afterEach() {
            this.$element.remove();
            this.instance = null;
            fx.off = false;
        }
    }, () => {
        QUnit.testInActiveWindow('the first popup element should be focused on the \'tab\' key press if the input is focused', function(assert) {
            this.instance.open();
            this.triggerKeyPress(this.$input, TAB_KEY_CODE);
            assert.ok(this.$doneButton.hasClass('dx-state-focused'), 'the first popup element is focused');
        });

        QUnit.testInActiveWindow('the input should be focused on the \'tab\' key press if the last element is focused', function(assert) {
            this.instance.open();
            this.triggerKeyPress(this.$cancelButton, TAB_KEY_CODE);
            assert.ok(this.$element.hasClass('dx-state-focused'), 'the input is focused');
        });

        QUnit.test('pressing tab should set focus on first item in popup with custom items', function(assert) {
            this.instance.option({
                dropDownOptions: {
                    toolbarItems: [{
                        widget: 'dxButton',
                        toolbar: 'top',
                        location: 'before',
                        options: {
                            text: 'Button',
                        },
                    },
                    {
                        widget: 'dxTextBox',
                        toolbar: 'bottom',
                        location: 'before',
                        options: {
                            text: 'Text box',
                        },
                    }],
                },
            });
            this.instance.open();
            this.triggerKeyPress(this.$input, TAB_KEY_CODE);

            assert.ok($(this.instance._popup.$wrapper()).find(BUTTON_SELECTOR).hasClass('dx-state-focused'));
        });

        QUnit.test('pressing tab + shift should set focus on last item in popup with custom items', function(assert) {
            this.instance.option({
                dropDownOptions: {
                    toolbarItems: [{
                        widget: 'dxButton',
                        toolbar: 'top',
                        location: 'before',
                        options: {
                            text: 'Button',
                        },
                    },
                    {
                        widget: 'dxTextBox',
                        toolbar: 'bottom',
                        location: 'before',
                        options: {
                            text: 'Text box',
                        },
                    }],
                },
            });
            this.instance.open();
            this.triggerKeyPress(this.$input, TAB_KEY_CODE, true);

            assert.ok($(this.instance._popup.$wrapper()).find(TEXTBOX_SELECTOR).hasClass('dx-state-focused'));
        });

        QUnit.testInActiveWindow('the input should be focused on the \'tab+shift\' key press if the first element is focused', function(assert) {
            this.instance.open();
            this.triggerKeyPress(this.$doneButton, TAB_KEY_CODE, true);
            assert.ok(this.$element.hasClass('dx-state-focused'), 'the input is focused');
        });

        QUnit.testInActiveWindow('the last popup element should be focused on the \'tab+shift\' key press if the input is focused', function(assert) {
            this.instance.open();
            this.triggerKeyPress(this.$input, TAB_KEY_CODE, true);
            assert.ok(this.$cancelButton.hasClass('dx-state-focused'), 'the last popup element is focused');
        });

        QUnit.testInActiveWindow('default event should be prevented on the tab key press if the input is focused', function(assert) {
            this.instance.open();
            const spy = sinon.spy();
            this.$cancelButton.on('keydown', spy);
            this.triggerKeyPress(this.$cancelButton, TAB_KEY_CODE);
            assert.ok(spy.args[0][0].isDefaultPrevented(), 'default is prevented');
        });

        QUnit.testInActiveWindow('default event should be prevented on the tab key press if the last element is focused', function(assert) {
            this.instance.open();
            const spy = sinon.spy();
            this.$input.on('keydown', spy);
            this.triggerKeyPress(this.$input, TAB_KEY_CODE);
            assert.ok(spy.args[0][0].isDefaultPrevented(), 'default is prevented');
        });

        QUnit.testInActiveWindow('popup should be closed on the \'esc\' key press if the button inside is focused', function(assert) {
            this.instance.open();
            this.triggerKeyPress(this.$doneButton, ESC_KEY_CODE);
            assert.notOk(this.instance.option('opened'), 'popup is closed');
            assert.ok(this.$element.hasClass('dx-state-focused'), 'editor is focused');
        });
    });
}

QUnit.module('Templates', () => {
    QUnit.module('async', {
        beforeEach: function() {
            this.clock = sinon.useFakeTimers();
            this.timeToWait = 500;
        },
        afterEach: function() {
            this.clock.restore();
        }
    }, () => {
        QUnit.test('should not raise error if template finished its render after new template starts render (T1059261)', function(assert) {
            const dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                fieldTemplate: 'field',
                templatesRenderAsynchronously: true,
                integrationOptions: {
                    templates: {
                        field: {
                            render: ({ container, onRendered }) => {
                                const $input = $('<div>').appendTo(container);

                                setTimeout(() => {
                                    $input.dxTextBox();
                                    onRendered();
                                }, this.timeToWait);
                            }
                        }
                    }
                },
            }).dxDropDownEditor('instance');

            try {
                dropDownEditor.repaint();
                this.clock.tick(this.timeToWait);
            } catch(e) {
                assert.ok(false, `error is raised: ${e.message}`);
            } finally {
                this.clock.tick(this.timeToWait);
                assert.ok(true);
            }
        });

        QUnit.test('should not raise E1010 error if onRendered is received for a previous render function call (T1247338)', function(assert) {
            let renderCounter = 0;
            const items = [{ id: 1, text: 'Item_1' }, { id: 12, text: 'Item_2' }];

            const dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                dataSource: items,
                value: 1,
                valueExpr: 'id',
                fieldTemplate: 'field',
                templatesRenderAsynchronously: true,
                integrationOptions: {
                    templates: {
                        field: {
                            render: ({ container, model, onRendered }) => {
                                const $textBox = $('<div>').dxTextBox({ text: model });

                                $textBox.appendTo(container);

                                setTimeout(() => {
                                    renderCounter++;

                                    if(renderCounter === 1) {
                                        domAdapter.removeElement(dropDownEditor.$element().find(`.${TEXT_EDITOR_INPUT_CLASS}`).get(0));
                                        onRendered();
                                    }
                                }, this.timeToWait);
                            }
                        }
                    }
                },
            }).dxDropDownEditor('instance');

            try {
                dropDownEditor.option('value', 2);
                dropDownEditor.option('value', 1);

                this.clock.tick(this.timeToWait);
            } catch(e) {
                assert.ok(false, `Error E1010 is raised: ${e.message}`);
            } finally {
                assert.ok(true);
            }
        });

        QUnit.test('should not raise error if onRendered is received for a removed template (T1178295, T1059261)', function(assert) {
            const dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                fieldTemplate: 'field',
                templatesRenderAsynchronously: true,
                integrationOptions: {
                    templates: {
                        field: {
                            render: ({ container, onRendered }) => {
                                const $input = $('<div>').appendTo(container);

                                setTimeout(() => {
                                    $input.dxTextBox();
                                    onRendered();
                                    domAdapter.removeElement(container);
                                    domAdapter.removeElement($input);
                                    dropDownEditor.repaint();
                                    onRendered();
                                }, this.timeToWait);
                            }
                        }
                    }
                },
            }).dxDropDownEditor('instance');

            try {
                this.clock.tick(this.timeToWait);
            } catch(e) {
                assert.ok(false, `error is raised: ${e.message}`);
            } finally {
                assert.ok(true);
            }
        });

        QUnit.test('should render only one last value on re-render (T1262587)', function(assert) {
            const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                items: [1, 2, 3],
                fieldTemplate: 'custom',
                templatesRenderAsynchronously: true,
                integrationOptions: {
                    templates: {
                        custom: {
                            render: (args) => {
                                const result = $('<div>');
                                setTimeout(() => {
                                    result.dxTextBox({
                                        value: args.model ? args.model.text : '',
                                    });

                                    result.appendTo(args.container);
                                    args.onRendered();
                                }, this.timeToWait);

                                return result;
                            }
                        }
                    }
                },
            });

            const instance = $dropDownEditor.dxDropDownEditor('instance');

            instance.option({ value: 1 });
            instance.option({ value: null });

            this.clock.tick(this.timeToWait);

            const $wrapper = $dropDownEditor.find(`.${DROP_DOWN_EDITOR_FIELD_TEMPLATE_WRAPPER}`);
            const $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
            assert.strictEqual($wrapper.children().length, 1, 'only 1 element is rendered');
            assert.strictEqual($input.val(), '', 'last value is applied');
        });

        QUnit.test('should not raise error but keep last template rendered if 2 async renders are fast but onRendered calls are postponed (T1262587)', function(assert) {
            const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                items: [1, 2, 3],
                fieldTemplate: 'custom',
                templatesRenderAsynchronously: true,
                value: 1,
                integrationOptions: {
                    templates: {
                        custom: {
                            render: (args) => {
                                const result = $('<div>');
                                setTimeout(() => {
                                    result.dxTextBox({
                                        value: args.model ? args.model.text : '',
                                    });

                                    result.appendTo(args.container);
                                    setTimeout(() => {
                                        args.onRendered();
                                    }, this.timeToWait);
                                }, this.timeToWait);

                                return result;
                            }
                        }
                    }
                },
            });

            const instance = $dropDownEditor.dxDropDownEditor('instance');

            instance.option({ items: [1, 2, 3] });
            instance.option({ value: null });

            try {
                this.clock.tick(this.timeToWait); // both templates are added to markup
                this.clock.tick(this.timeToWait); // both onRendered are called
            } catch(e) {
                assert.ok(false, `Error E1010 is raised: ${e.message}`);
            }

            const $wrapper = $dropDownEditor.find(`.${DROP_DOWN_EDITOR_FIELD_TEMPLATE_WRAPPER}`);
            const $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
            assert.strictEqual($wrapper.children().length, 1, 'only 1 element is rendered');
            assert.strictEqual($input.val(), '', 'last value is applied');
        });

        QUnit.module('aria-invalid', {}, () => {
            [
                { valueRequired: true, emptyValue: 'true', nonEmptyValue: undefined },
                { valueRequired: false, emptyValue: undefined, nonEmptyValue: undefined }
            ].forEach(({ valueRequired, emptyValue, nonEmptyValue }) => {
                QUnit.test(`component with fieldTemplate should have proper aria-invalid attribute when validator is used and value is ${!valueRequired ? 'not' : ''} required (T1230706)`, function(assert) {
                    const $dropDownEditor = $('#dropDownEditorSecond').dxDropDownEditor({
                        dataSource: ['one', 'two', 'three'],
                        searchEnabled: true,
                        fieldTemplate: 'field',
                        templatesRenderAsynchronously: true,
                        integrationOptions: {
                            templates: {
                                field: {
                                    render: ({ model, container, onRendered }) => {
                                        const $input = $('<div>').appendTo(container);

                                        setTimeout(() => {
                                            $input.dxTextBox({ value: model });
                                            onRendered();
                                        }, this.timeToWait);
                                    }
                                }
                            }
                        },
                        valueChangeEvent: 'keyup',
                    }).dxValidator({
                        validationRules: valueRequired ? [{ type: 'required', message: 'required' }] : [],
                    });

                    this.clock.tick(this.timeToWait);

                    let $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);

                    assert.strictEqual($input.attr('aria-invalid'), nonEmptyValue, `initial render should set aria-invalid to ${nonEmptyValue}`);

                    keyboardMock($input)
                        .type('a');

                    this.clock.tick(this.timeToWait);

                    $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
                    assert.equal($input.val(), 'a', 'input value is not empty');
                    assert.strictEqual($input.attr('aria-invalid'), nonEmptyValue, `input should set 'aria-invalid' to ${nonEmptyValue} after typing`);

                    keyboardMock($input)
                        .caret(1)
                        .press('backspace');

                    this.clock.tick(this.timeToWait);

                    $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
                    assert.equal($input.val(), '', 'input value is empty');
                    assert.strictEqual($input.attr('aria-invalid'), emptyValue, `input should set 'aria-invalid' to ${emptyValue} after deleting`);

                });
            });

            QUnit.test('component with fieldTemplate should not have aria-invalid attribute when validator is not used (T1230706)', function(assert) {
                const $dropDownEditor = $('#dropDownEditorSecond').dxDropDownEditor({
                    dataSource: ['one', 'two', 'three'],
                    searchEnabled: true,
                    fieldTemplate: 'field',
                    templatesRenderAsynchronously: true,
                    integrationOptions: {
                        templates: {
                            field: {
                                render: ({ model, container, onRendered }) => {
                                    const $input = $('<div>').appendTo(container);

                                    setTimeout(() => {
                                        $input.dxTextBox({ value: model });
                                        onRendered();
                                    }, this.timeToWait);
                                }
                            }
                        }
                    },
                    valueChangeEvent: 'keyup',
                });

                this.clock.tick(this.timeToWait);

                let $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);

                assert.strictEqual($input.attr('aria-invalid'), undefined, 'initial render should set aria-invalid to undefined');

                keyboardMock($input)
                    .type('a');

                this.clock.tick(this.timeToWait);

                $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
                assert.equal($input.val(), 'a', 'input value is not empty');
                assert.strictEqual($input.attr('aria-invalid'), undefined, 'input should set \'aria-invalid\' to undefined after typing');

                keyboardMock($input)
                    .caret(1)
                    .press('backspace');

                this.clock.tick(this.timeToWait);

                $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
                assert.equal($input.val(), '', 'input value is empty');
                assert.strictEqual($input.attr('aria-invalid'), undefined, 'input should set \'aria-invalid\' to undefined after deleting');
            });
        });
    });

    QUnit.test('should not render placeholder if the fieldTemplate is used', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            items: [0, 1, 2, 3, 4, 5],
            placeholder: 'placeholder',
            fieldTemplate: () => $('<div>').dxTextBox({ placeholder: 'placeholder' })
        });
        const $placeholder = $dropDownEditor.find('.dx-placeholder');

        assert.strictEqual($placeholder.length, 1, 'has only one placeholder');
        assert.strictEqual($placeholder.closest('.dx-textbox').length, 1, 'is textbox\'s placeholder');
    });

    QUnit.test('onValueChanged should be fired for each change by keyboard when fieldTemplate is used', function(assert) {
        const valueChangedSpy = sinon.spy();

        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            fieldTemplate(value) {
                const $textBox = $('<div>').dxTextBox();
                return $('<div>').text(value + this.option('value')).append($textBox);
            },
            items: [0, 1, 2, 3, 4, 5],
            acceptCustomValue: true,
            valueChangeEvent: 'keyup',
            onValueChanged: valueChangedSpy
        });

        keyboardMock($dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`)).type('2');
        assert.equal(valueChangedSpy.callCount, 1, 'onValueChanged is fired first time');

        keyboardMock($dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`)).type('4');
        assert.equal(valueChangedSpy.callCount, 2, 'onValueChanged is fired second time');
    });

    QUnit.test('field template should be correctly removed after it is been applied once', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy');

        const dropDownEditor = $dropDownEditor.dxDropDownEditor({
            items: [1, 2, 3],
            opened: true,
            value: [1],
            searchEnabled: true,
            fieldTemplate(itemData, container) {
                const $textBox = $('<div>').dxTextBox(); const $field = $('<div>Test<div/>');

                assert.equal(isRenderer(container), !!config().useJQuery, 'container is correct');
                $(container).append($field).append($textBox);
            }
        }).dxDropDownEditor('instance');

        dropDownEditor.option('fieldTemplate', null);

        assert.notEqual($dropDownEditor.text(), 'Test', 'fieldTemplate was correctly cleared');
    });

    QUnit.test('events should be rendered for input after value is changed when field template is specified (T399896)', function(assert) {
        const events = [
            'KeyDown', 'KeyUp',
            'Change', 'Cut', 'Copy', 'Paste', 'Input'
        ];

        const spies = {};

        const options = {
            value: 1,
            fieldTemplate() {
                return $('<div>').dxTextBox();
            }
        };

        $.each(events, function(_, event) {
            const spy = sinon.spy();
            options['on' + event] = spy;
            spies[event] = spy;
        });

        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor(options);
        const instance = $dropDownEditor.dxDropDownEditor('instance');

        instance.option('value', 2);

        $.each(events, function(_, eventName) {
            const params = {};

            if(eventName.indexOf('Key') !== -1) {
                params.key = '';
            }

            const event = $.Event(eventName.toLowerCase(), params);
            $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`).trigger(event);
            assert.equal(spies[eventName].callCount, 1, 'the \'' + eventName + '\' event was fired after value change');
        });
    });

    QUnit.test('should have no errors after value change if text editor buttons were directly removed (T743479)', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            items: [0, 1, 2, 3, 4, 5],
            value: 1,
            fieldTemplate(value) {
                const $textBox = $('<div>').dxTextBox();
                return $('<div>').text(value + this.option('value')).append($textBox);
            }
        });
        const dropDownEditor = $dropDownEditor.dxDropDownEditor('instance');

        $dropDownEditor.find(`.${TEXT_EDITOR_BUTTONS_CONTAINER_CLASS}`).remove();

        try {
            dropDownEditor.option('value', 2);
            assert.ok(true);
        } catch(e) {
            assert.ok(false, 'the error is thrown');
        }
    });


    QUnit.module('fieldTemplate rerendering', {
        beforeEach: function() {
            const init = (options = {}) => {
                this.$dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                    acceptCustomValue: true,
                    fieldTemplate(value, fieldElement) {
                        const $textBox = $('<div>').dxTextBox({ value });
                        fieldElement.append($textBox);
                        return $textBox;
                    },
                    buttons: [{
                        name: 'after',
                    }],
                    ...options
                });
                this.instance = this.$dropDownEditor.dxDropDownEditor('instance');
                this.$input = this.$dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
                this.keyboard = keyboardMock(this.$input);
                this.$buttonsContainer = this.$dropDownEditor.find(`.${TEXT_EDITOR_BUTTONS_CONTAINER_CLASS}`).eq(1);
            };

            init();
            this.reinit = (options) => {
                this.instance.dispose();
                init(options);
            };
            this.triggerFieldTemplateRendering = () => {
                this.keyboard
                    .type('123')
                    .change();
            };
        }
    }, () => {
        QUnit.module('should not recreate', {
            beforeEach: function() {
                this.mutationCallbacks = [];

                this.observer = new MutationObserver((mutationsList) => {
                    this.mutationCallbacks.forEach(callback => {
                        callback(mutationsList);
                    });
                });
            },
            afterEach: function() {
                this.observer.disconnect();
            }
        }, () => {
            QUnit.test('buttons container (T1225549)', function(assert) {
                assert.expect(0);

                this.mutationCallbacks.push((mutationsList) => {
                    mutationsList.forEach(mutation => {
                        if(mutation.type === 'childList') {
                            mutation.removedNodes.forEach(node => {
                                if(node === this.$buttonsContainer.get(0)) {
                                    assert.ok(false, 'buttons container should not be reattached on field template rendering');
                                }
                            });
                        }
                    });
                });

                this.observer.observe(this.$buttonsContainer.parent().get(0), { childList: true });

                this.triggerFieldTemplateRendering();
            });
        });

        QUnit.test('should keep elements correct order when custom buttons are used', function(assert) {
            this.reinit({
                buttons: [{
                    name: 'before',
                    location: 'before'
                }, {
                    name: 'after'
                }]
            });

            this.triggerFieldTemplateRendering();

            const $inputWrapper = this.$dropDownEditor.find(`.${DROP_DOWN_EDITOR_INPUT_WRAPPER}`).eq(0);
            const $children = $inputWrapper.children();
            assert.strictEqual($children.length, 3, 'element count is correct');
            assert.ok($children.eq(0).hasClass(TEXT_EDITOR_BUTTONS_CONTAINER_CLASS), 'before buttons container');
            assert.ok($children.eq(1).hasClass(DROP_DOWN_EDITOR_FIELD_TEMPLATE_WRAPPER), 'template wrapper');
            assert.ok($children.eq(2).hasClass(TEXT_EDITOR_BUTTONS_CONTAINER_CLASS), 'after buttons container');
        });

        QUnit.test('should keep elements correct order when hidden input is used', function(assert) {
            this.reinit({
                useHiddenSubmitElement: true,
                buttons: [{
                    name: 'before',
                    location: 'before'
                }, {
                    name: 'after'
                }]
            });

            this.triggerFieldTemplateRendering();

            const $inputWrapper = this.$dropDownEditor.find(`.${DROP_DOWN_EDITOR_INPUT_WRAPPER}`).eq(0);
            const $children = $inputWrapper.children();
            assert.strictEqual($children.length, 4, 'element count is correct');
            assert.ok($children.eq(0).hasClass(TEXT_EDITOR_BUTTONS_CONTAINER_CLASS), 'before buttons container');
            assert.ok($children.eq(1).hasClass(DROP_DOWN_EDITOR_FIELD_TEMPLATE_WRAPPER), 'template wrapper');
            assert.strictEqual($children.get(2).tagName, 'INPUT', 'hidden input');
            assert.ok($children.eq(3).hasClass(TEXT_EDITOR_BUTTONS_CONTAINER_CLASS), 'after buttons container');
        });

        QUnit.testInActiveWindow('should not trigger focusout event (T751314)', function(assert) {
            const focusOutStub = sinon.stub();
            this.reinit({
                onFocusOut: focusOutStub,
            });

            this.$input.trigger('focus');
            this.triggerFieldTemplateRendering();

            assert.strictEqual(focusOutStub.callCount, 0, 'there is no focusout from deleted field container');
        });
    });

    QUnit.test('fieldTemplate item element should have 100% width (T826516)', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            dataSource: [1, 2],
            width: 500,
            fieldTemplate(value, container) {
                const $textBoxContainer = $('<div>').appendTo(container);
                $('<div>').dxTextBox().appendTo($textBoxContainer);
            }
        });

        const $fieldTemplateWrapper = $dropDownEditor.find(`.${DROP_DOWN_EDITOR_FIELD_TEMPLATE_WRAPPER}`);
        const $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
        const $buttonsContainer = $dropDownEditor.find(`.${TEXT_EDITOR_BUTTONS_CONTAINER_CLASS}`);

        assert.roughEqual($fieldTemplateWrapper.outerWidth(), $input.outerWidth() + $buttonsContainer.outerWidth(), 1);
    });

    QUnit.test('fieldTemplate item element should have 100% width with field template wrapper (T826516)', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            dataSource: [1, 2],
            width: 500,
            fieldTemplate: 'field',
            integrationOptions: {
                templates: {
                    'field': {
                        render(args) {
                            const $element = $('<div>')
                                .addClass('dx-template-wrapper');
                            $('<div>').dxTextBox().appendTo($element);
                            $element.appendTo(args.container);
                        }
                    }
                }
            },
        });

        const $fieldTemplateWrapper = $dropDownEditor.find(`.${DROP_DOWN_EDITOR_FIELD_TEMPLATE_WRAPPER}`);
        const $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
        const $buttonsContainer = $dropDownEditor.find(`.${TEXT_EDITOR_BUTTONS_CONTAINER_CLASS}`);

        assert.roughEqual($fieldTemplateWrapper.outerWidth(), $input.outerWidth() + $buttonsContainer.outerWidth(), 1);
    });

    QUnit.testInActiveWindow('fieldTemplate can contain a masked TextBox', function(assert) {
        let keyboard;
        let $input;
        this.clock = sinon.useFakeTimers();

        try {

            $('#dropDownEditorLazy').dxDropDownEditor({
                dataSource: [1, 2],
                fieldTemplate: (value, $element) => {
                    const $textBox = $('<div>')
                        .appendTo($element)
                        .dxTextBox({
                            mask: '0-0',
                            value
                        });

                    $input = $textBox.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
                    keyboard = new keyboardMock($input, true);
                    caretWorkaround($input);
                    keyboard.caret(0);
                }
            });

            keyboard.type('z5');
            this.clock.tick(10);
            assert.strictEqual($input.val(), '5-_', 'Masked TextBox works fine');
        } finally {
            this.clock.restore();
        }
    });

    QUnit.test('contentTemplate should not redefine popup content (T860163)', function(assert) {
        assert.expect(1);

        const $editor = $(`<div id='editor'>
                <div data-options="dxTemplate: { name: 'content' }">
                    Content template markup
                </div>
            </div>`).appendTo('#qunit-fixture');

        $editor.dxDropDownEditor({
            onPopupInitialized({ popup }) {
                popup.on('contentReady', () => {
                    const popupContentText = $(popup.content()).text();
                    assert.ok(popupContentText.indexOf('Content template markup') < 0);
                });
            },
            opened: true
        });
    });

    QUnit.test('editor with fieldTemplate should correctly render additional action buttons on changing the "buttons" option', function(assert) {
        const editor = $('#dropDownEditorLazy').dxDropDownEditor({
            dataSource: [1, 2],
            fieldTemplate: (data, container) => {
                $('<div>').dxTextBox().appendTo(container);
            }
        }).dxDropDownEditor('instance');

        editor.option('buttons', [{ name: 'custom', options: { text: 'test button' } }]);

        const $buttons = editor.$element().find('.dx-button');

        assert.strictEqual($buttons.length, 1, 'there is only one button');
        assert.strictEqual($buttons.text(), 'test button', 'correct text');
    });

    QUnit.test('component with fieldTemplate should trigger _onMarkupRendered correctly (T1230696)', function(assert) {
        const markupRenderedStub = sinon.stub();

        const $dropDownEditor = $('#dropDownEditorSecond').dxDropDownEditor({
            dataSource: ['one', 'two', 'three'],
            valueChangeEvent: 'keyup',
            fieldTemplate: (data) => {
                return $('<div>').dxTextBox({ value: data });
            },
            _onMarkupRendered: markupRenderedStub
        });

        assert.strictEqual(markupRenderedStub.callCount, 2, 'initial render should call _onMarkupRendered twice');
        markupRenderedStub.reset();

        keyboardMock($dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`))
            .type('a');

        assert.strictEqual(markupRenderedStub.callCount, 1, '_onMarkupRendered should be called once after typing');
        markupRenderedStub.reset();

        keyboardMock($dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`))
            .caret(1)
            .press('backspace');

        assert.strictEqual(markupRenderedStub.callCount, 1, '_onMarkupRendered should be called once after deleting');
    });
});

QUnit.module('Templates: fieldAddons', {
    beforeEach: function() {
        this.$container = $('#dropDownEditorLazy');

        this.createEditor = function(options = {}) {
            return this.$container
                .dxDropDownEditor({
                    value: 'test',
                    fieldAddons: this.getDefaultAddons(),
                    ...options,
                })
                .dxDropDownEditor('instance');
        };

        this.getDefaultAddons = function() {
            return {
                beforeTemplate: (value) => `before - ${value}`,
                afterTemplate: (value) => `after - ${value}`,
            };
        };

        this.getAddons = function() {
            const $beforeAddon = this.$container.find(`.${DROP_DOWN_EDITOR_BEFORE_FIELD_ADDON}`);
            const $afterAddon = this.$container.find(`.${DROP_DOWN_EDITOR_AFTER_FIELD_ADDON}`);

            return {
                beforeAddon: $beforeAddon.get(0),
                afterAddon: $afterAddon.get(0),
                $beforeAddon,
                $afterAddon
            };
        };
    },
}, () => {
    QUnit.test('should create addons once and reuse them on value change', function(assert) {
        const instance = this.createEditor();

        const { beforeAddon: beforeInitial, afterAddon: afterInitial } = this.getAddons();

        assert.ok(beforeInitial, 'before addon exists');
        assert.ok(afterInitial, 'after addon exists');

        instance.option('value', 'test1');

        const { beforeAddon: beforeUpdated, afterAddon: afterUpdated } = this.getAddons();

        assert.strictEqual(beforeInitial, beforeUpdated, 'before addon is reused');
        assert.strictEqual(afterInitial, afterUpdated, 'after addon is reused');
    });

    QUnit.test('should render addons content with data', function(assert) {
        this.createEditor();

        const { $beforeAddon, $afterAddon } = this.getAddons();

        assert.strictEqual($beforeAddon.text(), 'before - test', 'before addon content is correct');
        assert.strictEqual($afterAddon.text(), 'after - test', 'after addon content is correct');
    });

    ['beforeTemplate', 'afterTemplate'].forEach(template => {
        QUnit.test(`should support only ${template}`, function(assert) {
            this.createEditor({
                fieldAddons: { [template]: (data) => `${template} - ${data}` },
            });

            const { $beforeAddon, $afterAddon } = this.getAddons();

            if(template === 'beforeTemplate') {
                assert.strictEqual($afterAddon.text(), '', 'after slot remains empty');
                assert.strictEqual($beforeAddon.text(), 'beforeTemplate - test', 'beforeTemplate rendered');
            } else {
                assert.strictEqual($beforeAddon.text(), '', 'before slot remains empty');
                assert.strictEqual($afterAddon.text(), 'afterTemplate - test', 'afterTemplate rendered');
            }
        });
    });

    QUnit.test('should update addons content and re-render on value change', function(assert) {
        const instance = this.createEditor();

        const { $beforeAddon, $afterAddon } = this.getAddons();

        assert.strictEqual($beforeAddon.text(), 'before - test', 'before addon content matches value');
        assert.strictEqual($afterAddon.text(), 'after - test', 'after addons content matches value');

        instance.option('value', 'updated');

        assert.strictEqual($beforeAddon.text(), 'before - updated', 'before addon content updated');
        assert.strictEqual($afterAddon.text(), 'after - updated', 'after addon content updated');
    });

    QUnit.test('should render fieldAddons when set dynamically', function(assert) {
        const instance = this.createEditor({ fieldAddons: undefined });

        instance.option('fieldAddons', this.getDefaultAddons());

        const { $beforeAddon, $afterAddon } = this.getAddons();

        assert.strictEqual($beforeAddon.text(), 'before - test', 'rendered correct content');
        assert.strictEqual($afterAddon.text(), 'after - test', 'rendered correct content');
    });

    QUnit.test('should clear addons when fieldAddons is removed', function(assert) {
        const instance = this.createEditor();

        const { $beforeAddon, $afterAddon } = this.getAddons();

        assert.strictEqual($beforeAddon.text(), 'before - test', 'before addon content matches value');
        assert.strictEqual($afterAddon.text(), 'after - test', 'after addon content matches value');

        instance.option('fieldAddons', null);

        const { $beforeAddon: $beforeSlotUpdated, $afterAddon: $afterSlotUpdated } = this.getAddons();

        assert.strictEqual($beforeSlotUpdated.text(), '', 'before addon cleared');
        assert.strictEqual($afterSlotUpdated.text(), '', 'after addon cleared');
    });

    QUnit.test('should remove addons on widget dispose', function(assert) {
        const instance = this.createEditor();

        const { $beforeAddon, $afterAddon } = this.getAddons();

        assert.strictEqual($beforeAddon.length, 1, 'before addon exists');
        assert.strictEqual($afterAddon.length, 1, 'after addon exists');

        instance.dispose();

        const { $beforeAddon: $beforeSlotRemoved, $afterAddon: $afterSlotRemoved } = this.getAddons();

        assert.strictEqual($beforeSlotRemoved.length, 0, 'before addon removed');
        assert.strictEqual($afterSlotRemoved.length, 0, 'after addon removed');
    });

    QUnit.test('should render fieldAddons but not fieldTemplate if both provided', function(assert) {
        const instance = this.createEditor({
            fieldTemplate: (data, container) => $('<div>').dxTextBox({ value: 'Custom' }).appendTo(container)
        });

        const $inputs = this.$container.find(`.${TEXT_EDITOR_INPUT_CLASS}`);

        const { $beforeAddon, $afterAddon } = this.getAddons();

        assert.strictEqual($beforeAddon.text(), 'before - test');
        assert.strictEqual($afterAddon.text(), 'after - test');
        assert.strictEqual($inputs.length, 1, 'only editor input is present');
        assert.strictEqual($inputs.val(), instance.option('value'), 'input shows editor value');
    });

    QUnit.test('addons should keep the width of their content', function(assert) {
        this.createEditor();

        const { beforeAddon, afterAddon } = this.getAddons();

        [beforeAddon, afterAddon].forEach((addon) => {
            const { flexGrow, flexShrink } = window.getComputedStyle(addon);

            assert.strictEqual(flexGrow, '0', 'flex-grow');
            assert.strictEqual(flexShrink, '0', 'flex-shrink');
        });
    });

    QUnit.module('if both fieldAddons and fieldTemplate are provided', {
        beforeEach: function() {
            this.createEditor({
                placeholder: 'placeholder',
                fieldTemplate: (data, container) => $('<div>').dxTextBox({ value: 'Custom' }).appendTo(container)
            });
        },
    }, () => {
        QUnit.test('should render buttons inside the text editor container', function(assert) {
            const $buttonsContainer = this.$container.find(`.${TEXT_EDITOR_BUTTONS_CONTAINER_CLASS}`);

            assert.ok($buttonsContainer.parent().hasClass(TEXT_EDITOR_CONTAINER_CLASS));
        });

        QUnit.test('should render the placeholder', function(assert) {
            assert.strictEqual(this.$container.find('.dx-placeholder').length, 1);
        });

        QUnit.test('should not render the field template wrapper', function(assert) {
            assert.strictEqual(this.$container.find(`.${DROP_DOWN_EDITOR_FIELD_TEMPLATE_WRAPPER}`).length, 0);
        });
    });

    QUnit.test('should handle string templates using integrationOptions', function(assert) {
        this.createEditor({
            fieldAddons: { beforeTemplate: 'customBefore', afterTemplate: 'customAfter' },
            integrationOptions: {
                templates: {
                    customBefore: { render: ({ container, model }) => $(container).text(`customBefore - ${model}`) },
                    customAfter: { render: ({ container, model }) => $(container).text(`customAfter - ${model}`) },
                }
            }
        });

        const { $beforeAddon, $afterAddon } = this.getAddons();

        assert.strictEqual($beforeAddon.text(), 'customBefore - test', 'before content is correct');
        assert.strictEqual($afterAddon.text(), 'customAfter - test', 'after content is correct');
    });

    QUnit.test('should pass correct values to fieldAddons render-functions', function(assert) {
        const beforeSpy = sinon.spy((data, element) => {
            assert.strictEqual(data, 'test', 'beforeTemplate: data is value');
            assert.strictEqual($(element).hasClass(DROP_DOWN_EDITOR_BEFORE_FIELD_ADDON), true, 'beforeTemplate: element is addon');
        });

        const afterSpy = sinon.spy((data, element) => {
            assert.strictEqual(data, 'test', 'afterTemplate: data is value');
            assert.strictEqual($(element).hasClass(DROP_DOWN_EDITOR_AFTER_FIELD_ADDON), true, 'afterTemplate: element is addon');
        });

        this.createEditor({
            fieldAddons: { beforeTemplate: beforeSpy, afterTemplate: afterSpy },
        });

        assert.strictEqual(beforeSpy.calledOnce, true, 'beforeTemplate called once');
        assert.strictEqual(afterSpy.calledOnce, true, 'afterTemplate called once');
    });

    QUnit.test('should pass correct values to fieldAddons render-functions with integrationOptions', function(assert) {
        const beforeSpy = sinon.spy(({ container, model }) => {
            assert.strictEqual(model, 'test', 'before: model is value');
            assert.strictEqual($(container).hasClass(DROP_DOWN_EDITOR_BEFORE_FIELD_ADDON), true, 'before: container is addon');
        });

        const afterSpy = sinon.spy(({ container, model }) => {
            assert.strictEqual(model, 'test', 'after: model is value');
            assert.strictEqual($(container).hasClass(DROP_DOWN_EDITOR_AFTER_FIELD_ADDON), true, 'after: container is addon');
        });

        this.createEditor({
            fieldAddons: { beforeTemplate: 'customBefore', afterTemplate: 'customAfter' },
            integrationOptions: {
                templates: {
                    customBefore: { render: beforeSpy },
                    customAfter: { render: afterSpy },
                }
            }
        });

        assert.strictEqual(beforeSpy.calledOnce, true, 'before.render called');
        assert.strictEqual(afterSpy.calledOnce, true, 'after.render called');
    });
});

QUnit.module('options', () => {
    QUnit.test('acceptCustomValue', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            acceptCustomValue: false,
            valueChangeEvent: 'change keyup'
        });

        const $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
        keyboardMock($input).type('test');

        assert.equal($dropDownEditor.dxDropDownEditor('option', 'value'), '', 'value is not set');
        assert.equal($input.val(), '', 'text is not rendered');
    });

    [false, true].forEach((openOnFieldClick) => {
        QUnit.test(`appearance with openOnFieldClick = ${openOnFieldClick}`, function(assert) {
            const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({ openOnFieldClick });
            const $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
            const isPointerCursor = $input.css('cursor') === 'pointer';

            assert.strictEqual($dropDownEditor.hasClass('dx-dropdowneditor-field-clickable'), openOnFieldClick, `special css class is ${openOnFieldClick ? '' : 'not'} attached`);
            assert.strictEqual(isPointerCursor, openOnFieldClick, `input should ${openOnFieldClick ? '' : 'not'} have the pointer cursor`);
        });
    });

    QUnit.test('openOnFieldClick', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            openOnFieldClick: true
        });

        const dropDownEditor = $dropDownEditor.dxDropDownEditor('instance');
        const $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);

        $input.trigger('dxclick');
        assert.equal(dropDownEditor.option('opened'), true, 'opened by field click');

        dropDownEditor.option({
            opened: false,
            openOnFieldClick: false
        });

        $input.trigger('dxclick');
        assert.equal(dropDownEditor.option('opened'), false, 'not opened by field click');
    });

    QUnit.testInActiveWindow('focus editor in the case when \'openOnFieldClick\' is false', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            openOnFieldClick: false
        });

        const $input = $dropDownEditor.find('.dx-texteditor-input');

        $input.trigger('dxclick');

        assert.ok($dropDownEditor.hasClass('dx-state-focused'), 'editor is focused on click');
    });

    QUnit.test('DropDownEditor doesn\'t opened on field click when it located in element with disabled state', function(assert) {
        const dropDownEditor = $('#dropDownEditorLazy')
            .wrap('<div class=\'dx-state-disabled\'>')
            .dxDropDownEditor({ openOnFieldClick: true })
            .dxDropDownEditor('instance');

        $('#dropDownEditorLazy input').trigger('dxclick');

        assert.notOk(dropDownEditor.option('opened'), 'DropDownEditor isn\'t opened');
    });

    QUnit.test('DropDownButton state after drop readOnly editor\'s state', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            readOnly: true
        });

        const dropDownEditor = $dropDownEditor.dxDropDownEditor('instance');
        dropDownEditor.option('readOnly', false);

        const dropDownButton = $dropDownEditor.find('.dx-dropdowneditor-button').dxButton('instance');

        assert.equal(dropDownButton.option('disabled'), false, 'dropDownButton is not disabled');
    });

    QUnit.test('input is not editable after changed readOnly state', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            items: ['one', 'two', 'three'],
            acceptCustomValue: false,
            readOnly: true
        });

        const $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
        const instance = $dropDownEditor.dxDropDownEditor('instance');

        instance.option('value', 'one');
        instance.option('readOnly', false);

        keyboardMock($input).type('b');

        assert.equal($input.val(), 'one', 'value is not changed');
    });
});

QUnit.module('popup integration', () => {
    QUnit.module('overlay content width', () => {
        QUnit.test('should be equal to the editor width when dropDownOptions.width in not defined', function(assert) {
            const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                opened: true,
            });

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            assert.strictEqual($overlayContent.outerWidth(), $dropDownEditor.outerWidth(), 'overlay content width is correct');
        });

        QUnit.test('should be equal to the editor width when dropDownOptions.width in not defined after editor width runtime change', function(assert) {
            const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                opened: true,
            });
            const instance = $dropDownEditor.dxDropDownEditor('instance');

            instance.option('width', 153);

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);

            assert.strictEqual($overlayContent.outerWidth(), $dropDownEditor.outerWidth(), 'overlay content width is correct');
        });

        QUnit.test('should be equal to content width if dropDownOptions.width is set to auto', function(assert) {
            const contentWidth = 500;
            const dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    width: 'auto'
                }
            }).dxDropDownEditor('instance');

            dropDownEditor._renderPopupContent = function() {
                return $('<div>')
                    .css({ width: contentWidth })
                    .appendTo(dropDownEditor._popup.$content());
            };
            dropDownEditor.open();

            const $popupContent = $(`.${POPUP_CONTENT_CLASS}`);
            assert.strictEqual($popupContent.width(), contentWidth, 'overlay content width is correct');
        });

        QUnit.test('should be equal to dropDownOptions.width if it\'s defined', function(assert) {
            const overlayContentWidth = 500;
            $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    width: overlayContentWidth
                },
                opened: true
            });

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            assert.strictEqual($overlayContent.outerWidth(), overlayContentWidth, 'overlay content width is correct');
        });

        QUnit.test('should be equal to dropDownOptions.width even after editor input width change', function(assert) {
            const overlayContentWidth = 500;
            const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    width: overlayContentWidth
                },
                opened: true
            });
            const instance = $dropDownEditor.dxDropDownEditor('instance');

            instance.option('width', 300);

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            assert.strictEqual($overlayContent.outerWidth(), overlayContentWidth, 'overlay content width is correct');
        });

        QUnit.test('should be equal to wrapper width if dropDownOptions.width is set to 100%', function(assert) {
            $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    width: '100%'
                },
                opened: true
            });

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            const $overlayWrapper = $(`.${OVERLAY_WRAPPER_CLASS}`);
            assert.strictEqual($overlayContent.outerWidth(), $overlayWrapper.outerWidth(), 'overlay content width is correct');
        });

        QUnit.test('should be calculated relative to wrapper when dropDownOptions.width is percent', function(assert) {
            $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    width: '50%'
                },
                opened: true
            });

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            const $overlayWrapper = $(`.${OVERLAY_WRAPPER_CLASS}`);
            assert.roughEqual($overlayContent.outerWidth(), $overlayWrapper.outerWidth() / 2, 0.1, 'overlay content width is correct');
        });

        QUnit.test('should be calculated relative to wrapper after editor width runtime change', function(assert) {
            const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                width: 600,
                dropDownOptions: {
                    width: '50%'
                },
                opened: true
            });
            const instance = $dropDownEditor.dxDropDownEditor('instance');

            instance.option('width', 700);

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            const $overlayWrapper = $(`.${OVERLAY_WRAPPER_CLASS}`);
            assert.roughEqual($overlayContent.outerWidth(), $overlayWrapper.outerWidth() / 2, 0.1, 'overlay content width is correct');
        });

        QUnit.test('should be equal to editor input width even when dropDownOptions.container is defined', function(assert) {
            const $container = $('<div>')
                .css({ width: 150 })
                .appendTo('#qunit-fixture');

            const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    container: $container
                },
                opened: true
            });

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);

            assert.strictEqual($overlayContent.outerWidth(), $dropDownEditor.outerWidth(), 'width is correct');
        });

        QUnit.test('should be equal to editor input width even when dropDownOptions.position.of is specified', function(assert) {
            const $container = $('<div>')
                .css({ width: 150 })
                .appendTo('#qunit-fixture');

            const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    position: { of: $container }
                },
                opened: true
            });

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);

            assert.strictEqual($overlayContent.outerWidth(), $dropDownEditor.outerWidth(), 'width is correct');
        });

        QUnit.test('should be calculated relative to position.of when dropDownOptions.position.of is specified', function(assert) {
            const $container = $('<div>')
                .css({ width: 150 })
                .appendTo('#qunit-fixture');

            $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    width: '100%',
                    position: { of: $container }
                },
                opened: true
            });

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);

            assert.strictEqual($overlayContent.outerWidth(), $container.outerWidth(), 'width is correct');
        });

        QUnit.test('should be calculated relative to container when dropDownOptions.container is specified', function(assert) {
            const $container = $('<div>')
                .css({ width: 150 })
                .appendTo('#qunit-fixture');

            $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    width: '100%',
                    position: { of: 'window' },
                    container: $container
                },
                opened: true
            });

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);

            assert.strictEqual($overlayContent.outerWidth(), $container.outerWidth(), 'width is correct');
        });

        QUnit.test('dropDownOptions should get options from Popup after render', function(assert) {
            const dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                opened: true,
            }).dxDropDownEditor('instance');

            const { dropDownOptions } = dropDownEditor.option();


            assert.strictEqual(dropDownOptions.visible, true, 'dropDownOptions includes visible option from Popup');
            assert.strictEqual(dropDownOptions.disabled, false, 'dropDownOptions includes disabled option from Popup');
        });

        QUnit.test('Should cache dropDownOptions from user in _cached_dropDownOptions on init', function(assert) {
            const dropDownOptions = { showTitle: true };
            const dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                opened: true,
                dropDownOptions,
            }).dxDropDownEditor('instance');

            const { _cached_dropDownOptions } = dropDownEditor.option();

            assert.deepEqual(_cached_dropDownOptions, dropDownOptions, 'initial dropDownOptions are cached in _cached_dropDownOptions');
        });

        QUnit.test('Should cache updated dropDownOptions from user in _cached_dropDownOptions on runtime change', function(assert) {
            const dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                opened: true,
            }).dxDropDownEditor('instance');

            dropDownEditor.option('dropDownOptions', { width: 123 });

            const { _cached_dropDownOptions } = dropDownEditor.option();

            assert.deepEqual(_cached_dropDownOptions, { width: 123, showTitle: false }, 'updated dropDownOptions are cached in _cached_dropDownOptions');
        });

        QUnit.test('_cached_dropDownOptions cache should be updated correctly after partial dropDownOptions update', function(assert) {
            const dropDownOptions = {
                showTitle: false,
                position: {
                    my: 'left',
                    at: 'right',
                    of: '#dropDownEditorLazy',
                }
            };
            const dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                opened: true,
                dropDownOptions,
            }).dxDropDownEditor('instance');

            dropDownEditor.option('dropDownOptions.position.my', 'top');

            const { _cached_dropDownOptions } = dropDownEditor.option();
            dropDownOptions.position.my = 'top';

            assert.deepEqual(_cached_dropDownOptions, dropDownOptions, 'updated part of dropDownOptions is cached in _cached_dropDownOptions');
        });

        QUnit.test('should be updated on window resize to match current editor width when dropDownOptions.width is not defined', function(assert) {
            const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                width: 500,
                opened: true,
            });

            $dropDownEditor.css('width', '300px');
            resizeCallbacks.fire();

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            assert.strictEqual($overlayContent.outerWidth(), $dropDownEditor.outerWidth(), 'popup width matches editor width after resize');
        });

        QUnit.test('should not be overridden on window resize when dropDownOptions.width is specified', function(assert) {
            const overlayContentWidth = 500;
            $('#dropDownEditorLazy').dxDropDownEditor({
                width: 300,
                dropDownOptions: {
                    width: overlayContentWidth
                },
                opened: true,
            });

            resizeCallbacks.fire();

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            assert.strictEqual($overlayContent.outerWidth(), overlayContentWidth, 'popup width is preserved after resize');
        });
    });

    QUnit.module('overlay content height', () => {
        QUnit.test('should be equal to content height if dropDownOptions.height is not specified', function(assert) {
            const contentHeight = 500;
            const dropDownEditor = $('#dropDownEditorLazy')
                .dxDropDownEditor()
                .dxDropDownEditor('instance');

            dropDownEditor._renderPopupContent = function() {
                return $('<div>')
                    .css({ height: contentHeight })
                    .appendTo(dropDownEditor._popup.$content());
            };
            dropDownEditor.open();

            const $popupContent = $(`.${POPUP_CONTENT_CLASS}`);
            assert.strictEqual($popupContent.height(), contentHeight, 'overlay content height is correct');
        });

        QUnit.test('should be equal to content height if dropDownOptions.height is not specified even after editor height change', function(assert) {
            const contentHeight = 500;
            const dropDownEditor = $('#dropDownEditorLazy')
                .dxDropDownEditor()
                .dxDropDownEditor('instance');

            dropDownEditor._renderPopupContent = function() {
                return $('<div>')
                    .css({ height: contentHeight })
                    .appendTo(dropDownEditor._popup.$content());
            };
            dropDownEditor.open();

            dropDownEditor.option('height', 300);

            const $popupContent = $(`.${POPUP_CONTENT_CLASS}`);
            assert.strictEqual($popupContent.height(), contentHeight, 'overlay content height is correct');
        });

        QUnit.test('should be equal to content height if dropDownOptions.height is set to auto', function(assert) {
            const contentHeight = 500;
            const dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    height: 'auto'
                }
            }).dxDropDownEditor('instance');

            dropDownEditor._renderPopupContent = function() {
                return $('<div>')
                    .css({ height: contentHeight })
                    .appendTo(dropDownEditor._popup.$content());
            };
            dropDownEditor.open();

            const $popupContent = $(`.${POPUP_CONTENT_CLASS}`);
            assert.strictEqual($popupContent.height(), contentHeight, 'overlay content height is correct');
        });

        QUnit.test('should be equal to dropDownOptions.height if it is specified', function(assert) {
            const overlayContentHeight = 500;
            $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    height: overlayContentHeight
                },
                opened: true
            });

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            assert.strictEqual($overlayContent.outerHeight(), overlayContentHeight, 'overlay content height is correct');
        });

        QUnit.test('should be equal to dropDownOptions.height even after editor height change', function(assert) {
            const overlayContentHeight = 500;
            const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    height: overlayContentHeight
                },
                opened: true
            });
            const instance = $dropDownEditor.dxDropDownEditor('instance');

            instance.option('height', 300);

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            assert.strictEqual($overlayContent.outerHeight(), overlayContentHeight, 'overlay content height is correct');
        });

        QUnit.test('should be equal to wrapper height if dropDownOptions.height is set to 100%', function(assert) {
            $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    height: '100%'
                },
                opened: true
            });

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            const $overlayWrapper = $(`.${OVERLAY_WRAPPER_CLASS}`);
            assert.strictEqual($overlayContent.outerHeight(), $overlayWrapper.outerHeight(), 'overlay content height is correct');
        });

        QUnit.test('should be calculated relative to wrapper when dropDownOptions.height is percent', function(assert) {
            $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    height: '50%'
                },
                opened: true
            });

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            const $overlayWrapper = $(`.${OVERLAY_WRAPPER_CLASS}`);
            assert.roughEqual($overlayContent.outerHeight(), $overlayWrapper.outerHeight() / 2, 0.1, 'overlay content height is correct');
        });

        QUnit.test('should be calculated relative to wrapper after editor height runtime change', function(assert) {
            const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                height: 600,
                dropDownOptions: {
                    height: '50%'
                },
                opened: true
            });
            const instance = $dropDownEditor.dxDropDownEditor('instance');

            instance.option('height', 700);

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            const $overlayWrapper = $(`.${OVERLAY_WRAPPER_CLASS}`);
            assert.roughEqual($overlayContent.outerHeight(), $overlayWrapper.outerHeight() / 2, 0.1, 'overlay content height is correct');
        });

        QUnit.test('should be calculated relative to dropDownOptions.position.of if it is specified (T1106785)', function(assert) {
            $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    height: '50%',
                    position: { of: window },
                },
                opened: true
            });

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            assert.roughEqual($overlayContent.outerHeight(), $(window).height() / 2, 0.1, 'overlay content height is correct');
        });

        QUnit.test('should be calculated relative to dropDownOptions.container if it is specified', function(assert) {
            const $container = $('<div>')
                .css({ height: 150 })
                .appendTo('#qunit-fixture');

            $('#dropDownEditorLazy').dxDropDownEditor({
                dropDownOptions: {
                    height: '50%',
                    container: $container,
                    position: { of: window },
                },
                opened: true
            });

            const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
            assert.roughEqual($overlayContent.outerHeight(), $container.outerHeight() / 2, 0.1, 'overlay content height is correct');
        });
    });

    QUnit.test('popup should be repositioned after height option runtime change', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            opened: true
        });
        const instance = $dropDownEditor.dxDropDownEditor('instance');

        instance.option('height', 300);

        const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);
        const overlayContentRect = $overlayContent.get(0).getBoundingClientRect();
        const editorRect = $dropDownEditor.get(0).getBoundingClientRect();

        assert.roughEqual(overlayContentRect.top, editorRect.bottom, 1.01, 'top position is correct');
        assert.roughEqual(overlayContentRect.left, editorRect.left, 1.01, 'left position is correct');
    });

    QUnit.test('popup should be closed on resize if the editor is hidden (T1133813)', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            opened: true
        });
        const instance = $dropDownEditor.dxDropDownEditor('instance');

        $dropDownEditor.css('display', 'none');

        assert.strictEqual(instance.option('opened'), true, 'popup is opened');

        resizeCallbacks.fire();

        assert.strictEqual(instance.option('opened'), false, 'popup is closed');
    });

    QUnit.test('onPopupInitialized', function(assert) {
        assert.expect(1);

        $('#dropDownEditorLazy').dxDropDownEditor({
            onPopupInitialized(e) {
                assert.equal(e.popup.NAME, 'dxPopup', 'initialized event is fired for popup');
            },
            opened: true
        });
    });

    QUnit.test('showTitle option', function(assert) {
        const dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            dropDownOptions: { showTitle: true },
            opened: true
        }).dxDropDownEditor('instance');

        assert.equal($('.dx-overlay-content .dx-popup-title').length, 1, 'popup title is rendered');

        dropDownEditor.close();
        dropDownEditor.option('dropDownOptions.showTitle', false);
        dropDownEditor.open();

        assert.equal($('.dx-overlay-content .dx-popup-title').length, 0, 'popup title is not rendered');
    });

    QUnit.test('popup should have correct class if it is flipped', function(assert) {
        const $dropDownEditor = $('<div>').appendTo('#qunit-fixture');
        try {
            $dropDownEditor.css({ position: 'fixed', bottom: 0 });
            $dropDownEditor.dxDropDownEditor({
                opened: true
            });

            const $popupContent = $('.dx-overlay-content');

            assert.ok($popupContent.hasClass('dx-dropdowneditor-overlay-flipped'), 'flipped class was added');
        } finally {
            $dropDownEditor.remove();
        }
    });

    QUnit.test('the popup \'fullScreen\' option should be overridden (T295450)', function(assert) {
        Overlay.defaultOptions({
            options: {
                fullScreen: true
            }
        });

        const $dropDownEditor = $('<div>').dxDropDownEditor({
            opened: true
        }).appendTo('#qunit-fixture');

        try {
            const popup = $dropDownEditor.find('.dx-popup').dxPopup('instance');

            assert.equal(popup.option('fullScreen'), false, 'the popup \'fullScreen\' is still false');
        } finally {
            Overlay.defaultOptions({
                options: {
                    fullScreen: false
                }
            });
            $dropDownEditor.remove();
        }
    });

    QUnit.module('ios tests', {
        beforeEach: function() {
            this.clock = sinon.useFakeTimers();
            this._savedDevice = devices.current();
            devices.current({ platform: 'ios' });

            const getWrapperClasses = (element) => {
                return Array.from(element._popup.$wrapper()[0].classList);
            };

            this.hasClass = (element, className) => {
                return getWrapperClasses(element).includes(className);
            };
        },
        afterEach: function() {
            this.clock.restore();
            devices.current(this._savedDevice);
        }
    }, () => {
        QUnit.test('Drop down popup wrapper has overlay and custom classes if the "wrapperAttr.class" property is added to "dropDownOptions" on init on iOS (T1118164)', function(assert) {
            const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                openOnFieldClick: true,
                dropDownOptions: {
                    wrapperAttr: {
                        class: CUSTOM_CLASS,
                    },
                },
            });

            const $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
            const dropDownEditor = $dropDownEditor.dxDropDownEditor('instance');

            $input.trigger('dxclick');

            assert.strictEqual(this.hasClass(dropDownEditor, DROP_DOWN_EDITOR_OVERLAY), true, 'drop down popup wrapper has overlay class');
            assert.strictEqual(this.hasClass(dropDownEditor, CUSTOM_CLASS), true, 'drop down popup wrapper has custom class');
        });

        QUnit.test('Drop down popup wrapper has overlay and custom classes if the "wrapperAttr.class" property is added to "dropDownOptions" after init on iOS (T1118164)', function(assert) {
            const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
                openOnFieldClick: true,
            });

            const $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
            const dropDownEditor = $dropDownEditor.dxDropDownEditor('instance');

            this.clock.tick(500);

            dropDownEditor.option('dropDownOptions.wrapperAttr.class', CUSTOM_CLASS);

            $input.trigger('dxclick');

            assert.strictEqual(this.hasClass(dropDownEditor, DROP_DOWN_EDITOR_OVERLAY), true, 'drop down popup wrapper has overlay class');
            assert.strictEqual(this.hasClass(dropDownEditor, CUSTOM_CLASS), true, 'drop down popup wrapper has custom class');
        });
    });

    QUnit.test('popup rerender should not provoke deprecation logs (T1129836)', function(assert) {
        const dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({ opened: true }).dxDropDownEditor('instance');
        const logStub = sinon.stub(errors, 'log');

        try {
            dropDownEditor.option('dropDownOptions', { showTitle: true });
            dropDownEditor._renderPopup();

            assert.strictEqual(logStub.callCount, 0);
        } finally {
            logStub.restore();
        }
    });
});

QUnit.module('popup buttons', {
    beforeEach() {
        fx.off = true;
        this.$dropDownEditor = $('<div id="dropDownEditor"></div>')
            .appendTo('#qunit-fixture');
        this.dropDownEditor = this.$dropDownEditor.dxDropDownEditor({
            applyValueMode: 'useButtons',
            dropDownOptions: { showTitle: true }
        }).dxDropDownEditor('instance');
    },
    reinitFixture(options) {
        this.$dropDownEditor.remove();
        this.dropDownEditor = null;
        this.$dropDownEditor = $('<div id="dropDownEditor"></div>')
            .appendTo('#qunit-fixture');
        this.dropDownEditor = this.$dropDownEditor.dxDropDownEditor(options)
            .dxDropDownEditor('instance');
    },
    afterEach() {
        this.$dropDownEditor.remove();
        this.dropDownEditor = null;
        fx.off = false;
    }
}, () => {
    QUnit.test('applyValueMode option should affect on buttons rendering inside popup', function(assert) {
        if(!devices.current().ios) {
            this.reinitFixture({
                dropDownOptions: { showTitle: false },
                applyValueMode: 'useButtons' });
        }

        this.dropDownEditor.open();

        assert.ok($('.dx-overlay-content .dx-button').length > 0, 'buttons are rendered');

        this.dropDownEditor.option('applyValueMode', 'instantly');
        this.dropDownEditor.close();
        this.dropDownEditor.open();

        assert.equal($('.dx-overlay-content .dx-button').length, 0, 'no buttons are rendered');
    });

    QUnit.test('OK/Cancel button should be shown dependent on applyValueMode option (T184179)', function(assert) {
        this.reinitFixture({ applyValueMode: 'instantly' });
        this.dropDownEditor.open();

        const $applyButton = $('.dx-popup-done.dx-button');
        const $cancelButton = $('.dx-popup-cancel.dx-button');

        assert.ok(!$applyButton.length);
        assert.ok(!$cancelButton.length);
    });

    QUnit.test('Render apply button', function(assert) {
        this.dropDownEditor.open();

        const $applyButton = $('.dx-popup-done.dx-button').eq(0);
        assert.equal($applyButton.length, 1);
        assert.equal($applyButton.find('.dx-button-text').text(), 'OK');
    });

    QUnit.test('Render apply button with custom text', function(assert) {
        this.reinitFixture({
            applyButtonText: 'Apply',
            applyValueMode: 'useButtons',
            dropDownOptions: { showTitle: true }
        });
        this.dropDownEditor.open();

        const $applyButton = $('.dx-popup-done.dx-button').eq(0);
        assert.equal($applyButton.find('.dx-button-text').text(), 'Apply');
    });

    QUnit.test('Apply button text changing', function(assert) {
        this.dropDownEditor.open();
        this.dropDownEditor.option({ applyButtonText: 'Apply', applyValueMode: 'useButtons' });

        const $applyButton = $('.dx-popup-done.dx-button').eq(0);
        assert.equal($applyButton.find('.dx-button-text').text(), 'Apply');
    });

    QUnit.test('Render cancel button', function(assert) {
        this.dropDownEditor.open();

        const $cancelButton = $('.dx-popup-cancel.dx-button').eq(0);
        assert.equal($cancelButton.length, 1);
        assert.equal($cancelButton.find('.dx-button-text').text(), 'Cancel');
    });

    QUnit.test('Render cancel button with custom text', function(assert) {
        this.reinitFixture({
            cancelButtonText: 'Discard',
            applyValueMode: 'useButtons',
            dropDownOptions: { showTitle: true }
        });
        this.dropDownEditor.open();

        const $cancelButton = $('.dx-popup-cancel.dx-button').eq(0);
        assert.equal($cancelButton.find('.dx-button-text').text(), 'Discard');
    });

    QUnit.test('Cancel button text changing', function(assert) {
        this.dropDownEditor.open();
        this.dropDownEditor.option({ cancelButtonText: 'Discard', applyValueMode: 'useButtons' });

        const $cancelButton = $('.dx-popup-cancel.dx-button').eq(0);
        assert.equal($cancelButton.find('.dx-button-text').text(), 'Discard');
    });

    QUnit.test('Clicking on buttons should close dropDown popup', function(assert) {
        this.dropDownEditor.open();

        const $applyButton = $('.dx-popup-done.dx-button').eq(0);
        const $cancelButton = $('.dx-popup-cancel.dx-button').eq(0);

        $applyButton.trigger('dxclick');
        assert.ok(!this.dropDownEditor.option('opened'), 'dropDown is closed after click on apply button');

        $cancelButton.trigger('dxclick');
        assert.ok(!this.dropDownEditor.option('opened'), 'dropDown is closed after click on cancel button');
    });

    QUnit.test('\'buttonsLocation\' option', function(assert) {
        this.reinitFixture({ applyValueMode: 'useButtons', buttonsLocation: 'bottom after' });

        this.dropDownEditor.open();
        assert.equal($('.dx-popup-bottom .dx-toolbar-after .dx-button').length, 2, 'buttons are rendered in \'toolbar-after\'');

        this.dropDownEditor.close();
        this.dropDownEditor.option('buttonsLocation', 'bottom before');
        this.dropDownEditor.open();
        assert.equal($('.dx-popup-bottom .dx-toolbar-before .dx-button').length, 2, 'buttons are rendered in \'toolbar-before\'');
    });
});

QUnit.module('actions', {
    beforeEach() {
        fx.off = true;
    },
    afterEach() {
        fx.off = false;
    }
}, () => {
    QUnit.test('onContentReady should fire when widget is readOnly', function(assert) {
        let contentReadyFired = 0;

        $('#dropDownEditorLazy').dxDropDownEditor({
            readOnly: true,
            onContentReady() {
                contentReadyFired++;
            },
            deferRendering: false
        });

        assert.equal(contentReadyFired, 1, 'content ready fired once');
    });

    QUnit.test('onOpened should fire when widget is readonly', function(assert) {
        const onOpenedActionStub = sinon.stub();
        const onClosedActionStub = sinon.stub();

        const dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            readOnly: true,
            onOpened: onOpenedActionStub,
            onClosed: onClosedActionStub,
            deferRendering: false
        }).dxDropDownEditor('instance');

        dropDownEditor.open();
        assert.ok(onOpenedActionStub.called, 'onOpened action was fired');

        dropDownEditor.close();
        assert.ok(onClosedActionStub.called, 'onClosed action was fired');
    });

    QUnit.test('onOpened should fire when widget is disabled', function(assert) {
        const onOpenedActionStub = sinon.stub();
        const onClosedActionStub = sinon.stub();

        const dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({
            disabled: true,
            onOpened: onOpenedActionStub,
            onClosed: onClosedActionStub
        }).dxDropDownEditor('instance');

        dropDownEditor.open();
        assert.ok(onOpenedActionStub.called, 'onOpened action was fired');

        dropDownEditor.close();
        assert.ok(onClosedActionStub.called, 'onClosed action was fired');
    });
});

QUnit.module('aria accessibility', () => {
    QUnit.test('Overlay content must have correct aria-label attribute', function(assert) {
        $('#dropDownEditorLazy').dxDropDownEditor({ opened: true });

        const $overlayContent = $(`.${OVERLAY_CONTENT_CLASS}`);

        assert.strictEqual($overlayContent.attr('aria-label'), OVERLAY_CONTENT_LABEL, 'aria-label on element is correct');
    });

    QUnit.test('aria-owns should be removed when popup is not visible', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({ opened: true });
        const instance = $dropDownEditor.dxDropDownEditor('instance');

        assert.notEqual($dropDownEditor.attr('aria-owns'), undefined, 'owns exists');
        assert.equal($dropDownEditor.attr('aria-owns'), $(`.${POPUP_CONTENT}`).attr('id'), 'aria-owns points to popup\'s content id');

        instance.close();

        assert.strictEqual($dropDownEditor.attr('aria-owns'), undefined, 'owns does not exist');
    });

    QUnit.test('aria-expanded property on input', function(assert) {
        const $dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({ opened: true });
        const $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
        const instance = $dropDownEditor.dxDropDownEditor('instance');

        assert.equal($input.attr('aria-expanded'), 'true', 'aria-expanded property on opened');

        instance.option('opened', false);
        assert.equal($input.attr('aria-expanded'), 'false', 'aria-expanded property on closed');
    });

    [
        { attribute: 'aria-required', value: 'true' },
        { attribute: 'aria-haspopup', value: 'true' },
        { attribute: 'aria-autocomplete', value: 'none' },
    ].forEach(({ attribute, value }) => {
        QUnit.test(`component with fieldTemplate should have proper ${attribute} attribute after interaction (T1230696, T1230971)`, function(assert) {
            const $dropDownEditor = $('#dropDownEditorSecond').dxDropDownEditor({
                dataSource: ['one', 'two', 'three'],
                fieldTemplate: (data) => {
                    return $('<div>').dxTextBox({ value: data });
                },
                valueChangeEvent: 'keyup',
            }).dxValidator({
                validationRules: [ { type: 'required' } ]
            });
            let $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);

            assert.strictEqual($input.attr(attribute), value, `initial render should have ${attribute} attribute set to ${value}`);

            keyboardMock($input)
                .type('a');

            $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
            assert.strictEqual($input.attr(attribute), value, `${attribute} attribute should remain ${value} after typing`);

            keyboardMock($input)
                .caret(1)
                .press('backspace');

            $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
            assert.strictEqual($input.attr(attribute), value, `${attribute} attribute should remain ${value} after deleting`);
        });
    });

    QUnit.test('component with fieldTemplate should have proper role attribute after interaction (T1230635)', function(assert) {
        const $dropDownEditor = $('#dropDownEditorSecond').dxDropDownEditor({
            dataSource: ['one', 'two', 'three'],
            fieldTemplate: (data) => {
                return $('<div>').dxTextBox({ value: data });
            },
            valueChangeEvent: 'keyup',
        });
        let $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);

        assert.strictEqual($input.attr('role'), 'combobox', 'initial render should have role attribute set to combobox');

        keyboardMock($input)
            .type('a');

        $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);

        assert.strictEqual($input.attr('role'), 'combobox', 'role attribute should retain to combobox after typing');

        keyboardMock($input)
            .caret(1)
            .press('backspace');

        $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);

        assert.strictEqual($input.attr('role'), 'combobox', 'role attribute should remain assigned to the combobox after deleting');
    });

    [
        { label: 'Label' },
        { label: 'Label', inputAttr: { 'aria-label': 'Label' } },
        { label: undefined },
        { label: '' },
    ].forEach((options) => {
        QUnit.test(`component with fieldTemplate should have proper aria-labelledby attribute, options: ${JSON.stringify(options)} (T1230635)`, function(assert) {
            const $dropDownEditor = $('#dropDownEditorSecond').dxDropDownEditor({
                dataSource: ['one', 'two', 'three'],
                fieldTemplate: (data) => {
                    return $('<div>').dxTextBox({ value: data });
                },
                valueChangeEvent: 'keyup',
                ...options
            });
            let $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);
            const $label = $dropDownEditor.find(`.${TEXT_EDITOR_LABEL_CLASS}`);

            const expectedAriaLabeledByValue = !options.inputAttr && options.label ? $label.attr('id') : undefined;

            assert.strictEqual($input.attr('aria-labelledby'), expectedAriaLabeledByValue, 'aria-labelledby attribute value after initialization');

            keyboardMock($input)
                .type('a');

            $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);

            assert.strictEqual($input.attr('aria-labelledby'), expectedAriaLabeledByValue, 'aria-labelledby attribute value after typing');

            keyboardMock($input)
                .caret(1)
                .press('backspace');

            $input = $dropDownEditor.find(`.${TEXT_EDITOR_INPUT_CLASS}`);

            assert.strictEqual($input.attr('aria-labelledby'), expectedAriaLabeledByValue, 'aria-labelledby attribute value after deleting');
        });
    });

    QUnit.module('aria-controls', {}, () => {
        const attrName = 'aria-controls';
        const deferRenderings = [true, false];

        deferRenderings.forEach(deferRendering => {
            QUnit.test(`'aria-controls' should be set if deferRendering="${deferRendering}"`, function(assert) {
                const dropDownEditor = $('#dropDownEditorLazy').dxDropDownEditor({ deferRendering }).dxDropDownEditor('instance');
                const $input = $(dropDownEditor.field());
                const hasAttr = () => $input[0].hasAttribute(attrName);

                assert.strictEqual(hasAttr(), !deferRendering, `${attrName} attribute has ${deferRendering ? 'not' : ''} been set`);

                dropDownEditor.open();
                const popupId = $(dropDownEditor.content()).attr('id');

                assert.strictEqual($input.attr(attrName), popupId, `input has correct ${attrName} attribute`);
                assert.ok(hasAttr(), `${attrName} attribute has been set`);

                dropDownEditor.close();
                assert.strictEqual($input.attr(attrName), popupId, `input has correct ${attrName} attribute`);
                assert.ok(hasAttr(), `${attrName} attribute has been set`);
            });
        });
    });
});

QUnit.module('Memory Leaks', {
    beforeEach: function() {
        this.$element = $('<div>').appendTo('#qunit-fixture');
        this.getButton = (instance, name) => instance._buttonCollection.buttons.find(button => button.name === name);
    },
    afterEach: function() {
        this.$element.remove();
    }
}, () => {
    QUnit.test('should clear popup and template references on dispose', function(assert) {
        const instance = this.$element.dxDropDownEditor({
            opened: true,
            fieldTemplate: () => {
                return $('<div>').dxTextBox({ value: 'Custom Field' });
            },
        }).dxDropDownEditor('instance');

        assert.notStrictEqual(instance._$templateWrapper, undefined, '_$templateWrapper exists before dispose');
        assert.notStrictEqual(instance.content(), null, 'content() returns popup content before dispose');
        assert.notStrictEqual(instance._popup, undefined, '_popup instance exists before dispose');
        assert.notStrictEqual(instance._$popup, undefined, '_$popup element exists before dispose');

        instance.dispose();

        assert.strictEqual(instance._$templateWrapper, undefined, '_$templateWrapper is undefined after dispose');
        assert.strictEqual(instance.content(), null, 'content() returns null after dispose');
        assert.strictEqual(instance._popup, undefined, '_popup is undefined after dispose');
        assert.strictEqual(instance._$popup, undefined, '_$popup is undefined after dispose');
    });

    [
        'editor',
        '$container',
        'instance',
        '$placeMarker',
    ].forEach((property) => {
        QUnit.test(`DropDownButton should clear ${property} reference on dispose`, function(assert) {
            const instance = this.$element.dxDropDownEditor({
                showDropDownButton: property !== '$placeMarker',
            }).dxDropDownEditor('instance');

            const dropDownButton = this.getButton(instance, 'dropDown');

            assert.notStrictEqual(dropDownButton[property], property === '$placeMarker' ? null : undefined, `button has ${property} reference before dispose`);

            instance.dispose();

            assert.strictEqual(dropDownButton[property], null, `button.${property} is null after dispose`);
        });
    });
});
