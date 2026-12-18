/* eslint-disable spellcheck/spell-checker */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import type { TestResult, TestStep } from '@playwright/test/reporter';
import {
  comparisons, decide, readAttempt, report, sharedEtalons, shellWord,
} from './etalonCollector';
import type {
  NamedShot, SharedEtalon, Shot, TestRecord,
} from './etalonCollector';

const ETALON = 'e2e/playwright/tests/grid/etalons/Grid.png';

const failed = (hash: string, shot: Partial<Shot> = {}): Shot => ({
  name: 'Grid',
  etalon: ETALON,
  picture: { file: `/results/${hash}.png`, hash },
  settled: true,
  ...shot,
});

const repeated = (hash: string, shot: Partial<Shot> = {}): Shot => failed(hash, { name: 'Grid-1', ...shot });

// Each repetition is a list of attempts; an attempt lists the shots that failed in it.
const testOf = (...repetitions: Shot[][][]): TestRecord => ({ title: 'grid.spec.ts › Grid', repetitions });

const temporaryFolder = (prefix: string): string => fs
  .mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), prefix));

const reasonOf = (tests: TestRecord[], shot = ETALON): string | undefined => decide(tests).named
  .find((named) => named.shot === shot)?.reason;

test.describe('decide', () => {
  test('collects a shot that failed every attempt with one picture', () => {
    const cases = [
      testOf([[failed('a')], [failed('a')]]),
      testOf([[failed('a')], [failed('a')], [failed('a')]]),
      testOf([[failed('a')], [failed('a')]], [[failed('a')], [failed('a')]]),
    ];

    cases.forEach((tested) => {
      const { collected, named } = decide([tested]);

      expect(collected).toEqual(new Map([[ETALON, '/results/a.png']]));
      expect(named).toEqual([]);
    });
  });

  test('collects each etalon at its own path', () => {
    const fluent = 'e2e/playwright/tests/dataGrid/common/etalons/Grid (fluent.blue.light).png';
    const berlin = 'e2e/playwright/tests/scheduler/timezones/etalons/Week (fluent-next.blue.light) (Europe-Berlin).png';
    const shotOf = (etalon: string, hash: string): Shot => failed(hash, {
      name: path.basename(etalon, '.png'), etalon,
    });

    const { collected } = decide([
      testOf([[shotOf(fluent, 'a')], [shotOf(fluent, 'a')]]),
      { title: 'week.spec.ts › Week', repetitions: [[[shotOf(berlin, 'b')], [shotOf(berlin, 'b')]]] },
    ]);

    expect(collected).toEqual(new Map([[fluent, '/results/a.png'], [berlin, '/results/b.png']]));
  });

  test('names an attempt without a picture', () => {
    const cases = [
      testOf([[], [failed('a')]]),
      testOf([[failed('a')], [], [failed('a')]]),
      testOf([[]], [[failed('a')], [failed('a')]]),
      testOf([[failed('a', { picture: undefined })], [failed('a')]]),
      testOf([[failed('a', { picture: undefined })], [failed('a', { picture: undefined })]]),
    ];

    cases.forEach((tested) => {
      expect(decide([tested]).collected.size).toBe(0);
      expect(reasonOf([tested])).toBe('an attempt without a picture');
    });
  });

  test('names attempts that differ in any byte', () => {
    const tested = testOf([[failed('a')], [failed('b')]]);

    expect(decide([tested]).collected.size).toBe(0);
    expect(reasonOf([tested])).toBe('attempts differ');
  });

  test('names one attempt', () => {
    expect(reasonOf([testOf([[failed('a')]])])).toBe('one attempt');
  });

  test('names a repeated shot and decides the etalon by its first shot', () => {
    const onlyRepeated = decide([testOf([[repeated('a')], [repeated('a')]])]);

    expect(onlyRepeated.collected.size).toBe(0);
    expect(onlyRepeated.named).toEqual([
      { shot: 'Grid-1', test: 'grid.spec.ts › Grid', reason: 'repeated shot of Grid' },
    ]);

    const both = decide([testOf([[failed('a'), repeated('b')], [failed('a'), repeated('b')]])]);

    expect(both.collected).toEqual(new Map([[ETALON, '/results/a.png']]));
    expect(both.named.map(({ reason }) => reason)).toEqual(['repeated shot of Grid']);

    const matchedOnRetry = decide([testOf([[failed('a'), repeated('b')], [failed('a')]])]);

    expect(matchedOnRetry.collected).toEqual(new Map([[ETALON, '/results/a.png']]));
    expect(matchedOnRetry.named).toEqual([]);
  });

  test('names a shot that never settled', () => {
    const unsettled = testOf([[failed('a', { settled: false })], [failed('a')]]);

    expect(decide([unsettled]).collected.size).toBe(0);
    expect(reasonOf([unsettled])).toBe('not settled');

    const unsettledRepeated = testOf([
      [failed('a'), repeated('b', { settled: false })],
      [failed('a'), repeated('b', { settled: false })],
    ]);

    expect(decide([unsettledRepeated]).collected).toEqual(new Map([[ETALON, '/results/a.png']]));

    const matchedOnRetry = testOf([[failed('a', { settled: false })], []]);

    expect(decide([matchedOnRetry])).toEqual({ collected: new Map(), named: [] });

    const newUnsettled = testOf([[failed('a', { name: 'New', etalon: undefined, settled: false })]]);

    expect(decide([newUnsettled]).named).toEqual([
      { shot: 'New', test: 'grid.spec.ts › Grid', reason: 'not settled' },
    ]);
  });

  test('does not name a shot that matched in its last attempt', () => {
    const other = failed('c', { name: 'Other', etalon: 'e2e/playwright/tests/grid/etalons/Other.png' });
    const cases = [
      testOf([[failed('a')], []]),
      testOf([[failed('a')], [other]]),
      testOf([[failed('a')], [failed('a')], []]),
    ];

    cases.forEach((tested) => {
      expect(decide([tested]).collected.has(ETALON)).toBe(false);
      expect(reasonOf([tested])).toBeUndefined();
    });
  });

  test('names an etalon that another shot of its name matched', () => {
    const changed = testOf([[failed('a')], [failed('a')]]);
    const unchanged: TestRecord = {
      title: 'grid.spec.ts › Grid (virtual)', repetitions: [[[]]], matched: new Set(['Grid']),
    };
    const laterShotMatched: TestRecord = { ...testOf([[failed('a')], [failed('a')]]), matched: new Set(['Grid']) };

    [[changed, unchanged], [laterShotMatched]].forEach((tests) => {
      const { collected, named } = decide(tests);

      expect(collected.size).toBe(0);
      expect(named).toEqual([{ shot: ETALON, test: 'grid.spec.ts › Grid', reason: 'another shot matched it' }]);
    });
  });

  test('keeps etalons of one name in different folders apart', () => {
    const changed: TestRecord = { ...testOf([[failed('a')], [failed('a')]]), folder: '/repo/tests/grid' };
    const unchanged: TestRecord = {
      title: 'other.spec.ts › Grid', folder: '/repo/tests/other', repetitions: [[[]]], matched: new Set(['Grid']),
    };

    expect(decide([changed, unchanged]).collected).toEqual(new Map([[ETALON, '/results/a.png']]));
    expect(reasonOf([changed, { ...unchanged, folder: '/repo/tests/grid' }])).toBe('another shot matched it');
  });

  test('decides an etalon that two tests failed by both', () => {
    const virtual = (hash: string): TestRecord => ({
      title: 'grid.spec.ts › Grid (virtual)', repetitions: [[[failed(hash)], [failed(hash)]]],
    });
    const standard = testOf([[failed('a')], [failed('a')]]);

    expect(decide([standard, virtual('a')]).collected).toEqual(new Map([[ETALON, '/results/a.png']]));
    expect(reasonOf([standard, virtual('b')])).toBe('attempts differ');
  });

  test('gives the first reason that applies', () => {
    expect(reasonOf([testOf([[failed('a', { settled: false })]])])).toBe('not settled');
    expect(reasonOf([testOf([[failed('a', { settled: false })], [failed('b')]])])).toBe('not settled');
    expect(reasonOf([testOf([[failed('a')], [], [failed('b')]])])).toBe('an attempt without a picture');
  });
});

test.describe('readAttempt', () => {
  let root = '';

  test.beforeAll(() => {
    root = temporaryFolder('etalon-attempt-');
  });

  test.afterAll(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  // A shot as the matcher reports it: the attachments on the result and on the shot's step,
  // with the step's error.
  const resultOf = (expected: string, actual: string | undefined, error?: string): TestResult => {
    const write = (name: string, body: string): string => {
      const file = path.join(root, name);
      fs.writeFileSync(file, body);
      return file;
    };
    const attachments = [
      { name: 'Grid-expected.png', contentType: 'image/png', path: write('Grid.png', expected) },
      ...actual === undefined ? [] : [
        { name: 'Grid-actual.png', contentType: 'image/png', path: write('Grid-actual.png', actual) },
      ],
    ];
    const step = {
      category: 'expect', error: error ? { message: error } : undefined, attachments, steps: [],
    };
    return { attachments, steps: [step] } as unknown as TestResult;
  };

  const different = 'expect(page).toHaveScreenshot(expected) failed\n\n  12 pixels (ratio 0.01 of all image pixels) are different.';
  const timedOut = 'expect(page).toHaveScreenshot(expected) failed\n\nTimeout: 5000ms\n  Timeout 5000ms exceeded.';

  test('reads a settled change', () => {
    expect(readAttempt(resultOf('a', 'b', different), root)).toEqual([{
      name: 'Grid', etalon: 'Grid.png', picture: { file: path.join(root, 'Grid-actual.png'), hash: expect.any(String) }, settled: true,
    }]);
  });

  test('marks a shot whose matcher timed out after one frame as not settled', () => {
    expect(readAttempt(resultOf('a', 'b', timedOut), root)).toMatchObject([{ name: 'Grid', settled: false }]);
  });

  test('keeps a timed-out shot without a picture apart from an unsettled one', () => {
    expect(readAttempt(resultOf('a', undefined, timedOut), root)).toEqual([{
      name: 'Grid', etalon: 'Grid.png', picture: undefined, settled: true,
    }]);
  });

  test('drops a missing etalon, but not a timed-out shot that ends on the etalon', () => {
    expect(readAttempt(resultOf('a', 'a'), root)).toEqual([]);
    expect(readAttempt(resultOf('a', 'a', timedOut), root)).toMatchObject([{ name: 'Grid', settled: false }]);
  });
});

test.describe('comparisons', () => {
  const stepOf = (title: string, error?: string, steps: unknown[] = []): unknown => ({
    category: 'expect', title, error: error ? { message: error } : undefined, steps,
  });

  test('reads the comparisons from their steps, nested ones too, in order', () => {
    const steps = [
      stepOf('Expect "soft toHaveScreenshot(Grid.png)"'),
      stepOf('Expect "soft toHaveScreenshot(Failed.png)"', 'failed'),
      { category: 'test.step', title: 'Scroll', steps: [stepOf('Expect "toHaveScreenshot(Grid \\"quoted\\".png)"')] },
      stepOf('Expect "toBeVisible"'),
      stepOf('Expect "not toHaveScreenshot(Not.png)"'),
      stepOf('Expect "broken'),
      stepOf('Expect "soft toHaveScreenshot(Grid.png)"'),
    ] as TestStep[];

    expect(comparisons(steps)).toEqual([
      { name: 'Grid', matched: true },
      { name: 'Failed', matched: false },
      { name: 'Grid "quoted"', matched: true },
      { name: 'Grid', matched: true },
    ]);
  });
});

test.describe('sharedEtalons', () => {
  const taking = (title: string, ...shots: [string, number][]): TestRecord => ({
    title, folder: '/repo/tests/grid', repetitions: [], shots: new Map(shots),
  });

  test('lists an etalon of several tests, and one a test takes twice in an attempt', () => {
    const tests = [
      taking('grid.spec.ts › Grid (standard)', ['Grid', 1], ['Own', 1]),
      taking('grid.spec.ts › Grid (virtual)', ['Grid', 1]),
      taking('grid.spec.ts › Scroll', ['Scroll', 2]),
      taking('grid.spec.ts › Not run'),
    ];

    expect(sharedEtalons(tests)).toEqual([
      { name: 'Grid.png', tests: ['grid.spec.ts › Grid (standard)', 'grid.spec.ts › Grid (virtual)'] },
      { name: 'Scroll.png', tests: ['grid.spec.ts › Scroll (2 shots)'] },
    ]);
  });

  test('does not list one name in different folders', () => {
    const other: TestRecord = { ...taking('other.spec.ts › Grid', ['Grid', 1]), folder: '/repo/tests/other' };

    expect(sharedEtalons([taking('grid.spec.ts › Grid', ['Grid', 1]), other])).toEqual([]);
  });
});

test.describe('report', () => {
  let folder = '';

  test.beforeAll(() => {
    folder = temporaryFolder('etalon-summary-');
  });

  test.afterAll(() => {
    fs.rmSync(folder, { recursive: true, force: true });
  });

  const namedShots = (count: number): NamedShot[] => Array.from({ length: count }, (_, index) => ({
    shot: `e2e/playwright/tests/grid/etalons/Grid ${index}.png`, test: 'grid.spec.ts › Grid', reason: 'attempts differ',
  }));

  const run = (
    named: NamedShot[],
    errors: string[] = [],
    shared: SharedEtalon[] = [],
  ): { output: string; summary: string } => {
    const stepSummary = path.join(folder, 'summary.md');
    fs.writeFileSync(stepSummary, '');
    let output = '';
    report({
      collected: 0, outputDir: 'collected', named, shared, errors,
    }, {
      githubActions: true, stepSummary, write: (text) => { output += text; },
    });
    return { output, summary: fs.readFileSync(stepSummary, 'utf8') };
  };

  const warnings = (output: string): string[] => output.split('\n').filter((line) => line.startsWith('::warning'));
  const rows = (summary: string): string[] => summary.split('\n').filter((line) => line.startsWith('| e2e/'));

  test('gives one warning per job and caps the summary at 500 rows', () => {
    const sixty = run(namedShots(60));

    expect(warnings(sixty.output)).toEqual([
      '::warning title=Etalons not collected::60 failed shots were not collected; the job summary lists them.',
    ]);
    expect(rows(sixty.summary)).toHaveLength(60);
    expect(sixty.output.split('\n').filter((line) => line.endsWith(': attempts differ'))).toHaveLength(60);

    const sixHundred = run(namedShots(600));

    expect(warnings(sixHundred.output)).toHaveLength(1);
    expect(rows(sixHundred.summary)).toHaveLength(500);
    expect(sixHundred.summary).toContain('And 100 more; the job log lists them.');
  });

  test('says that the collection failed', () => {
    const { output, summary } = run(namedShots(1), ['EACCES: permission denied']);

    expect(warnings(output)).toEqual([
      '::warning title=Etalon collection failed::EACCES: permission denied. The playwright-etalons artifact may miss this job\'s etalons. 1 failed shot was not collected; the job summary lists them.',
    ]);
    expect(output).toContain('Etalon collection failed: EACCES: permission denied');
    expect(summary).toContain('**Etalon collection failed.** The playwright-etalons artifact may miss this job\'s etalons.');
    expect(summary).toContain('- EACCES: permission denied');
  });

  test('gives no count before the shots are named, and caps the errors in the summary', () => {
    const errors = Array.from({ length: 15 }, (_, index) => `ENOSPC: no space left on device ${index}`);
    const { output, summary } = run([], errors);

    expect(warnings(output)).toEqual([
      '::warning title=Etalon collection failed::ENOSPC: no space left on device 0. The playwright-etalons artifact may miss this job\'s etalons.',
    ]);
    expect(output.split('\n').filter((line) => line.startsWith('Etalon collection failed:'))).toHaveLength(15);
    expect(summary.split('\n').filter((line) => line.startsWith('- ENOSPC'))).toHaveLength(10);
    expect(summary).toContain('- And 5 more; the job log lists them.');
  });

  test('says how to apply the collected etalons, outside GitHub Actions only', () => {
    const output = (githubActions: boolean): string => {
      let text = '';
      report({
        collected: 2, outputDir: 'collected', applyCommand: 'pnpm run apply-etalons artifacts/collected-etalons/e2e', named: [], shared: [], errors: [],
      }, {
        githubActions, write: (line) => { text += line; },
      });
      return text;
    };

    expect(output(false)).toContain('\n  Apply them: pnpm run apply-etalons artifacts/collected-etalons/e2e\n');
    expect(output(true)).not.toContain('Apply them');
  });

  test('lists the shared etalons first, until they are gone', () => {
    const shared: SharedEtalon[] = [
      { name: 'Grid.png', tests: ['grid.spec.ts › Grid (standard)', 'grid.spec.ts › Grid | virtual'] },
      { name: 'Scroll.png', tests: ['grid.spec.ts › Scroll (2 shots)'] },
    ];
    const alone = run([], [], shared);

    expect(alone.output).toBe([
      'Shared etalons (2): each shot needs an etalon of its own.',
      '  Grid.png',
      '    grid.spec.ts › Grid (standard)',
      '    grid.spec.ts › Grid | virtual',
      '  Scroll.png',
      '    grid.spec.ts › Scroll (2 shots)',
      '::warning title=Shared etalons::2 etalons are shared by more than one shot; the job summary lists them.',
      '',
    ].join('\n'));
    expect(alone.summary).toContain('| Grid.png | grid.spec.ts › Grid (standard)<br>grid.spec.ts › Grid \\| virtual |\n');
    expect(alone.summary).not.toContain('Etalons not collected');

    const withFailures = run(namedShots(1), [], shared.slice(0, 1));

    expect(withFailures.output.indexOf('Shared etalons (1)')).toBe(0);
    expect(warnings(withFailures.output)).toEqual([
      '::warning title=Shared etalons::1 etalon is shared by more than one shot; the job summary lists them.',
      '::warning title=Etalons not collected::1 failed shot was not collected; the job summary lists them.',
    ]);
    expect(withFailures.summary.indexOf('## Shared etalons')).toBe(0);
    expect(withFailures.summary).toContain('## Etalons not collected');
  });

  test('keeps the backslashes of a table cell', () => {
    const { summary } = run([{
      shot: 'e2e/playwright/tests/grid/etalons/Grid.png', test: 'grid.spec.ts › Grid \\| virtual', reason: 'attempts differ',
    }]);

    expect(rows(summary)).toEqual([
      '| e2e/playwright/tests/grid/etalons/Grid.png | grid.spec.ts › Grid \\\\\\| virtual | attempts differ |',
    ]);
  });

  test('prints nothing when there is nothing to say', () => {
    expect(run([]).output).toBe('');
  });

  test('quotes the folder of the apply command for the shell', () => {
    expect(shellWord('artifacts/collected-etalons')).toBe('artifacts/collected-etalons');
    ['../x y/it\'s', 'a$(id)`b`\\c"d', 'caf\u00e9', ''].forEach((word) => {
      const echoed = spawnSync('sh', ['-c', `printf %s ${shellWord(word)}`], { encoding: 'utf8' });

      expect(echoed.stdout).toBe(word);
    });
  });
});

test.describe('a real run', () => {
  test.describe.configure({ mode: 'serial' });

  const fixtureConfig = path.join(__dirname, 'collector-fixture', 'playwright.config.ts');
  const cli = require.resolve('@playwright/test/cli');
  const etalons = 'e2e/playwright/tests/fixture/etalons';
  let root = '';

  // The outer run's worker variables would steer the nested runner.
  const inheritedEnv = Object.fromEntries(Object.entries(process.env)
    .filter(([key]) => !/^(TEST_|PW_|PWTEST_|PLAYWRIGHT_|GITHUB_|NODE_OPTIONS$)/.test(key)));

  const runFixture = (
    args: string[],
    env: Record<string, string> = {},
  ): { status: number | null; output: string } => {
    const { status, stdout, stderr } = spawnSync(process.execPath, [cli, 'test', '-c', fixtureConfig, ...args], {
      cwd: path.dirname(fixtureConfig),
      encoding: 'utf8',
      env: { ...inheritedEnv, FIXTURE_ROOT: root, ...env },
      // spawnSync blocks the worker, so the test timeout cannot stop a nested run that hangs.
      timeout: 150000,
    });
    return { status, output: `${stdout}${stderr}` };
  };

  test.beforeAll(() => {
    root = temporaryFolder('etalon-collector-');
    const recorded = runFixture(['--update-snapshots'], { FIXTURE_PASS: 'record' });

    expect(recorded.status, recorded.output).toBe(0);
  });

  test.afterAll(() => {
    fs.rmSync(root, { recursive: true, force: true });
  });

  test('collects from real attachments', () => {
    const checked = runFixture([]);

    expect(checked.status, checked.output).toBe(1);
    expect(checked.output).toContain([
      'Shared etalons (2): each shot needs an etalon of its own.',
      '  shared.png',
      '    fixture.spec.ts › shared etalon, changed',
      '    fixture.spec.ts › shared etalon, unchanged',
      '  repeated.png',
      '    fixture.spec.ts › repeated shot (2 shots)',
      'Etalons: 2 collected into',
    ].join('\n'));
    expect(checked.output).toMatch(/Apply them: pnpm run apply-etalons \S*\/collected\/e2e\n/);
    expect(checked.output).toContain('Etalons not collected (5):');
    [
      `${etalons}/differ per attempt.png: attempts differ`,
      `${etalons}/shared.png: another shot matched it`,
      'fixture.spec.ts › shared etalon, changed',
      `${etalons}/never settles.png: not settled`,
      `${etalons}/missing element.png: an attempt without a picture`,
      'repeated-1: repeated shot of repeated',
      'fixture.spec.ts › differ per attempt',
    ].forEach((line) => expect(checked.output).toContain(line));
    expect(checked.output).not.toContain('pass on retry');
    expect(checked.output).not.toContain('new.png');
    expect(checked.output).not.toContain('::warning');

    const collected = path.join(root, 'collected', etalons);

    expect(fs.readdirSync(collected).sort()).toEqual(['changed.png', 'stable change.png']);
    ['changed.png', 'stable change.png'].forEach((name) => {
      const picture = fs.readFileSync(path.join(collected, name));

      expect(picture.equals(fs.readFileSync(path.join(root, etalons, name)))).toBe(false);
    });
    // The new etalon is written in place, and the test keeps its retry for the changed one.
    expect(fs.existsSync(path.join(root, etalons, 'new.png'))).toBe(true);
  });

  test('points the apply command at the apps folder for the demos', () => {
    const demoEtalons = 'apps/demos/testing/etalons';
    fs.mkdirSync(path.join(root, demoEtalons), { recursive: true });
    fs.copyFileSync(path.join(root, etalons, 'stable change.png'), path.join(root, demoEtalons, 'stable change.png'));

    const checked = runFixture(['--grep', 'stable change'], { FIXTURE_ETALONS: demoEtalons });

    expect(checked.status, checked.output).toBe(1);
    expect(checked.output).toMatch(/Apply them: pnpm run apply-etalons \S*\/collected\/apps\n/);
    expect(fs.readdirSync(path.join(root, 'collected', demoEtalons))).toEqual(['stable change.png']);
  });

  test('empties the folder on the next run', () => {
    const emptied = runFixture(['--grep', 'pass on retry']);

    expect(emptied.status, emptied.output).toBe(0);
    expect(emptied.output).not.toContain('Etalons');
    expect(fs.existsSync(path.join(root, 'collected'))).toBe(false);
  });

  test('reports a failed collection and keeps the exit code', () => {
    // Too long a folder name fails the emptying, also for root. The run passes on its retry, so a
    // collector that threw would turn its exit code to 1.
    const unwritable = runFixture(['--grep', 'pass on retry'], { FIXTURE_COLLECTED: path.join(root, 'x'.repeat(300)) });

    expect(unwritable.status, unwritable.output).toBe(0);
    expect(unwritable.output).toContain('Etalon collection failed:');
    expect(unwritable.output).toMatch(/too long/i);

    const blocker = path.join(root, 'blocker');
    fs.writeFileSync(blocker, '');
    const blocked = runFixture(['--grep', 'stable change'], { FIXTURE_COLLECTED: path.join(blocker, 'collected') });

    expect(blocked.output).toContain('Etalon collection failed:');
    expect(blocked.output).toContain('ENOTDIR');
  });
});
