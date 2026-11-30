/* istanbul ignore file */

const fs = require('fs');

const helper = require('../../visual-tests/matrix-test-core.ts');

const productDemoFramework = [{ filename: 'Demos/Accordion/Overview/Angular/index.json' }];
const productDemo = [{ filename: 'Demos/Accordion/Overview/visualtestrc.json' }];
const productDemoDescription = [{ filename: 'Demos/Accordion/Overview/description.md' }];
const stubPath = [{ filename: 'stub' }];
const manualScreenPath = [{ filename: 'testing/widgets/datagrid/etalons/image.png' }];
const manualTestPath = [{ filename: 'testing/widgets/datagrid/sometest.spec.ts' }];

// A change either narrows the run to the demos it touches or runs every demo.
function selectDemo(demoUrl) {
  if (!helper.settings.explicitTests) {
    return 'all';
  }

  return helper.shouldRunTestExplicitly(demoUrl) ? 'run' : 'skip';
}

function updateChanges(value, options) {
  fs.writeFileSync('changed-files.json', JSON.stringify(value));
  helper.updateConfig({
    ...options,
    verbose: false,
  });
}

describe('Matrix test core tests', () => {
  beforeAll(() => {
    process.env.CI_ENV = 'true';
    process.env.CHANGEDFILEINFOSPATH = 'changed-files.json';
  });

  test('Product-Demo-Framework change test', () => {
    updateChanges(productDemoFramework);
    expect(selectDemo('http://127.0.0.1:8080/Demos/Accordion/Overview/Angular/')).toBe('run');
    expect(selectDemo('http://127.0.0.1:8080/Demos/Accordion/Overview/Jquery/')).toBe('run');
  });

  test('Product-Demo change test', () => {
    updateChanges(productDemo);
    expect(selectDemo('http://127.0.0.1:8080/Demos/Accordion/Overview/Angular/')).toBe('run');
    expect(selectDemo('http://127.0.0.1:8080/Demos/Accordion/Overview/Jquery/')).toBe('run');
    expect(selectDemo('http://127.0.0.1:8080/Demos/Accordion/Another/Jquery/')).toBe('skip');
  });

  test('Do nothing on description.md change test', () => {
    updateChanges(productDemoDescription);
    expect(selectDemo('http://127.0.0.1:8080/Demos/Accordion/Overview/Angular/')).toBe('skip');
    expect(selectDemo('http://127.0.0.1:8080/Demos/Accordion/Overview/Jquery/')).toBe('skip');
  });

  test('Run all on unknown change test', () => {
    updateChanges(stubPath);
    expect(selectDemo('http://127.0.0.1:8080/Demos/Accordion/Overview/Angular/')).toBe('all');
    expect(selectDemo('http://127.0.0.1:8080/Demos/Accordion/Overview/Jquery/')).toBe('all');
  });

  test('Run manual test on manual etalon change', () => {
    try {
      updateChanges(manualScreenPath);
      expect(helper.shouldRunTestExplicitlyInternal('jQuery', 'DataGrid', 'SomeDemo')).toBe(true);
    } finally {
      helper.updateConfig();
    }
  });

  test('Not run manual test on manual etalon change for another widget', () => {
    try {
      updateChanges(manualScreenPath);
      expect(helper.shouldRunTestExplicitlyInternal('jQuery', 'Scheduler', 'SomeDemo')).toBe(false);
    } finally {
      helper.updateConfig();
    }
  });

  test('Run manual test on demo change', () => {
    try {
      updateChanges(productDemo);
      expect(helper.shouldRunTestExplicitlyInternal('jQuery', 'Accordion', 'Overview')).toBe(true);
    } finally {
      helper.updateConfig();
    }
  });

  test('Not run manual test on another demo change', () => {
    try {
      updateChanges(productDemo);
      expect(helper.shouldRunTestExplicitlyInternal('jQuery', 'Accordion', 'AnotherDemo')).toBe(false);
    } finally {
      helper.updateConfig();
    }
  });

  test('Run manual test on manual test change', () => {
    try {
      updateChanges(manualTestPath);
      expect(helper.shouldRunTestExplicitlyInternal('jQuery', 'DataGrid', 'SomeDemo')).toBe(true);
    } finally {
      helper.updateConfig();
    }
  });
});
