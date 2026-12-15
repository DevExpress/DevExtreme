require('bundles/modules/core');

QUnit.test('DevExpress has no VERSION field', function(assert) {
    assert.ok(DevExpress.assertDevExtremeVersion, 'bundle filled the namespace');
    assert.notOk('VERSION' in DevExpress);
});
