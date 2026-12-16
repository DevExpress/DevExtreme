import { renderMarkdown } from './markdown';
import { AggregatedTest, FlakyTestsReport } from './types';

function test_(overrides: Partial<AggregatedTest> = {}): AggregatedTest {
  return {
    test: 'DataGrid > sorting works',
    occurrences: 3,
    flakyConfirmed: 3,
    failedAllAttempts: 0,
    distinctShas: 3,
    jobs: ['grids / generic.light'],
    themes: ['generic.light'],
    platforms: ['desktop'],
    firstSeen: '2026-09-01T00:00:00Z',
    lastSeen: '2026-09-03T00:00:00Z',
    runUrls: ['https://github.com/o/r/actions/runs/1'],
    ...overrides,
  };
}

function makeReport(overrides: Partial<FlakyTestsReport> = {}): FlakyTestsReport {
  return {
    succeeded: true,
    generatedAt: '2026-09-03T00:00:00Z',
    windowHours: 48,
    branch: 'main',
    from: '2026-09-01T00:00:00Z',
    to: '2026-09-03T00:00:00Z',
    repo: 'DevExpress/devextreme',
    workflow: 'playwright_tests.yml',
    artifact: 'flaky-candidates',
    runsScanned: 180,
    runsWithCandidates: 4,
    runsUnreadable: 0,
    totalCandidates: 6,
    truncated: false,
    tests: [test_()],
    ...overrides,
  };
}

describe('status line', () => {
  it('reports a clean window', () => {
    expect(renderMarkdown(makeReport({ tests: [], totalCandidates: 0 }))).toContain(
      '✅ no flaky candidates in 48h',
    );
  });

  it('surfaces a failed collection rather than reporting it as clean', () => {
    const description = renderMarkdown(
      makeReport({ succeeded: false, error: '401 Unauthorized', tests: [], totalCandidates: 0 }),
    );

    expect(description).toContain('collection failed');
    expect(description).toContain('401 Unauthorized');
  });

  it('counts confirmed flakes separately from tests that only ever failed', () => {
    const description = renderMarkdown(
      makeReport({
        tests: [
          test_({ test: 'a', flakyConfirmed: 2, failedAllAttempts: 0 }),
          test_({ test: 'b', flakyConfirmed: 0, failedAllAttempts: 1 }),
        ],
      }),
    );

    expect(description).toContain('1 flaky, 1 failed every attempt in 48h');
  });
});

describe('renderMarkdown', () => {
  it('renders the heading, window and run counts', () => {
    const description = renderMarkdown(makeReport());

    expect(description).toContain('## Flaky Test Candidates');
    expect(description).toContain('**Window:** 48h');
    expect(description).toContain('**Runs Scanned:** 180 (4 with candidates)');
  });

  it('renders the given heading', () => {
    expect(renderMarkdown(makeReport(), 'Flaky Demo Test Candidates')).toMatch(
      /^## Flaky Demo Test Candidates\n/,
    );
  });

  it('puts each test name in its own heading, so a pipe needs no escaping', () => {
    const description = renderMarkdown(
      makeReport({ tests: [test_({ test: 'DataGrid | column fixing' })] }),
    );

    expect(description).toContain('#### `DataGrid | column fixing`');
  });

  it('gives every test a numbers-only descriptor table', () => {
    const description = renderMarkdown(
      makeReport({
        tests: [
          test_({ occurrences: 4, flakyConfirmed: 3, failedAllAttempts: 1, distinctShas: 2 }),
        ],
      }),
    );

    expect(description).toContain(
      '| Occurrences | Flaky | Failed all attempts | Distinct commits |',
    );
    expect(description).toContain('| 4 | 3 | 1 | 2 |');
  });

  it('lists every candidate, not just the first few', () => {
    const tests = Array.from({ length: 20 }, (_, i) => test_({ test: `test ${i}` }));
    const description = renderMarkdown(makeReport({ tests }));

    for (const t of tests) expect(description).toContain(`#### \`${t.test}\``);
  });

  it('collapses every entry detail behind a details block, leaving only the heading', () => {
    const description = renderMarkdown(makeReport());
    const lines = description.split('\n');
    const heading = lines.findIndex((l) => l.startsWith('#### '));
    const open = lines.findIndex((l, i) => l === '<details>' && i > heading);
    const table = lines.findIndex((l) => l.startsWith('| Occurrences'));

    expect(description).toContain('<summary>\u2022\u2022\u2022</summary>');
    // Only the heading is visible; counts and context are both inside the block.
    expect(heading).toBeLessThan(open);
    expect(open).toBeLessThan(table);
    const block = description.split('<details>').at(-1) ?? '';
    expect(block).toContain('| Occurrences');
    expect(block).toContain('**First seen:**');
  });

  it('includes first and last seen in each entry', () => {
    const description = renderMarkdown(
      makeReport({
        tests: [test_({ firstSeen: '2026-09-01T00:00:00Z', lastSeen: '2026-09-03T00:00:00Z' })],
      }),
    );

    expect(description).toContain('**First seen:** 2026-09-01T00:00:00Z');
    expect(description).toContain('**Last seen:** 2026-09-03T00:00:00Z');
  });

  it('does not read as a clean window when every candidate failed all attempts', () => {
    const description = renderMarkdown(
      makeReport({
        totalCandidates: 2,
        tests: [test_({ flakyConfirmed: 0, failedAllAttempts: 2, occurrences: 2 })],
      }),
    );

    // "0 flaky" alone would look clean; the regression count has to be visible too.
    expect(description).toContain('0 flaky, 1 failed every attempt in 48h (2 occurrence(s))');
  });

  it('omits the regression clause when every candidate recovered', () => {
    expect(renderMarkdown(makeReport())).toContain('1 flaky in 48h');
  });

  it('stays within the given length, leaving out the least flaky tests', () => {
    const tests = Array.from({ length: 5 }, (_, i) => test_({ test: `test ${i}` }));
    // Four tests fit only without the note, which takes room too.
    const maxChars = renderMarkdown(makeReport({ tests: tests.slice(0, 4) })).length;
    const description = renderMarkdown(makeReport({ tests }), undefined, maxChars);

    expect(description.length).toBeLessThanOrEqual(maxChars);
    expect(description).toContain('#### `test 2`');
    expect(description).not.toContain('#### `test 3`');
    expect(description).toContain('**Note:** 2 more test(s) left out');
  });

  it('leaves out no more tests than it has to', () => {
    const tests = Array.from({ length: 5 }, (_, i) => test_({ test: `test ${i}` }));
    const maxChars = renderMarkdown(makeReport({ tests })).length - 1;
    const description = renderMarkdown(makeReport({ tests }), undefined, maxChars);

    expect(description.length).toBeLessThanOrEqual(maxChars);
    expect(description).toContain('#### `test 3`');
    expect(description).toContain('**Note:** 1 more test(s) left out');
  });

  it('keeps the heading and the note when no test fits', () => {
    const tests = Array.from({ length: 5 }, (_, i) => test_({ test: `test ${i}` }));
    const description = renderMarkdown(makeReport({ tests }), undefined, 400);

    expect(description.length).toBeLessThanOrEqual(400);
    expect(description).toContain('**Status:**');
    expect(description).not.toContain('#### ');
    expect(description).toContain('**Note:** 5 more test(s) left out');
  });

  it('rejects a length the heading and the note do not fit in', () => {
    const tests = Array.from({ length: 5 }, (_, i) => test_({ test: `test ${i}` }));
    // The shortest report: the heading and the note, without a test.
    const shortest = renderMarkdown(makeReport({ tests }), undefined, 400).length;

    expect(renderMarkdown(makeReport({ tests }), undefined, shortest)).toHaveLength(shortest);
    expect(() => renderMarkdown(makeReport({ tests }), undefined, shortest - 1)).toThrow(
      `--max-chars ${shortest - 1} leaves no room`,
    );
    expect(() => renderMarkdown(makeReport({ tests: [] }), undefined, 100)).toThrow(
      '--max-chars 100 leaves no room',
    );
  });

  it('lists every test and adds no note when they fit the length exactly', () => {
    const tests = Array.from({ length: 5 }, (_, i) => test_({ test: `test ${i}` }));
    const full = renderMarkdown(makeReport({ tests }));

    expect(renderMarkdown(makeReport({ tests }), undefined, full.length)).toBe(full);
  });

  it('says so when the list was capped', () => {
    expect(renderMarkdown(makeReport({ truncated: true }))).toContain('the test list was capped');
  });

  it('mentions unreadable runs only when there are some', () => {
    expect(renderMarkdown(makeReport())).not.toContain('Runs Unreadable');
    expect(renderMarkdown(makeReport({ runsUnreadable: 3 }))).toContain('**Runs Unreadable:** 3');
  });

  it('renders a clean window without any entries', () => {
    const description = renderMarkdown(makeReport({ tests: [], totalCandidates: 0 }));

    expect(description).toContain('✅ no flaky candidates');
    expect(description).not.toContain('<details>');
  });

  it('links every run, labelled by run id', () => {
    const description = renderMarkdown(
      makeReport({
        tests: [
          test_({
            runUrls: [
              'https://github.com/o/r/actions/runs/1',
              'https://github.com/o/r/actions/runs/2',
            ],
          }),
        ],
      }),
    );

    expect(description).toContain(
      [
        '**Runs:**',
        '',
        '- [#1](https://github.com/o/r/actions/runs/1)',
        '- [#2](https://github.com/o/r/actions/runs/2)',
      ].join('\n'),
    );
  });

  it('lists a single run as a one-item list, not inline', () => {
    const description = renderMarkdown(
      makeReport({ tests: [test_({ runUrls: ['https://github.com/o/r/actions/runs/9'] })] }),
    );

    expect(description).toContain(
      ['**Runs:**', '', '- [#9](https://github.com/o/r/actions/runs/9)'].join('\n'),
    );
  });
});
