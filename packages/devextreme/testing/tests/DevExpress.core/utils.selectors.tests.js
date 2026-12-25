import $ from 'jquery';
import { focusable, isElementVisible, tabbable } from '__internal/core/utils/selectors';

const HIDDEN = { visibility: 'hidden' };
const VISIBLE = { visibility: 'visible' };

const assertVisibility = (assert, element, expected) => {
    assert.strictEqual(isElementVisible(element), expected, 'isElementVisible');
    assert.strictEqual(focusable(0, element), expected, 'focusable');
    assert.strictEqual(tabbable(0, element), expected, 'tabbable');
};

QUnit.module('element visibility', () => {
    [
        { name: 'no hiding styles', expected: true },
        { name: 'element with display: none', element: { display: 'none' }, expected: false },
        { name: 'parent with display: none', parent: { display: 'none' }, expected: false },
        { name: 'element with visibility: hidden', element: HIDDEN, expected: false },
        { name: 'parent with visibility: hidden', parent: HIDDEN, expected: false },
        { name: 'grandparent with visibility: hidden', grandparent: HIDDEN, expected: false },
        { name: 'element with visibility: visible in a parent with visibility: hidden', parent: HIDDEN, element: VISIBLE, expected: false },
        { name: 'parent with visibility: visible in a grandparent with visibility: hidden', grandparent: HIDDEN, parent: VISIBLE, expected: true },
    ].forEach(({ name, grandparent = {}, parent = {}, element = {}, expected }) => {
        QUnit.test(name, function(assert) {
            const $grandparent = $('<div>').css(grandparent).appendTo('#qunit-fixture');
            const $parent = $('<div>').css(parent).appendTo($grandparent);
            const $element = $('<button>').text('button').css(element).appendTo($parent);

            assertVisibility(assert, $element.get(0), expected);
        });
    });

    [
        { name: 'no hiding styles', expected: true },
        { name: 'host with visibility: hidden', host: HIDDEN, expected: false },
        { name: 'element with visibility: visible in a host with visibility: hidden', host: HIDDEN, element: VISIBLE, expected: true },
    ].forEach(({ name, host = {}, element = {}, expected }) => {
        QUnit.test(`element directly inside a ShadowRoot: ${name}`, function(assert) {
            const $host = $('<div>').css(host).appendTo('#qunit-fixture');
            const shadowRoot = $host.get(0).attachShadow({ mode: 'open' });
            const $element = $('<button>').text('button').css(element).appendTo(shadowRoot);

            assertVisibility(assert, $element.get(0), expected);
        });
    });

    QUnit.test('detached element', function(assert) {
        const $element = $('<button>').text('button');

        assertVisibility(assert, $element.get(0), false);
    });

    QUnit.test('root element', function(assert) {
        assert.strictEqual(isElementVisible(document.documentElement), true);
    });
});
