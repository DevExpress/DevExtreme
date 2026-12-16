import { renderMarkdown } from './markdown';
import { AggregateInput, aggregate } from './report';
import { job, record } from './record.test.utils';
import { LostRunnersRecord, LostRunnersReport } from './types';

function makeReport(
  records: LostRunnersRecord[] = [record(1)],
  overrides: Partial<AggregateInput> = {},
): LostRunnersReport {
  return aggregate({
    repo: 'o/r',
    artifact: 'lost-runners',
    windowHours: 72,
    from: new Date('2026-09-01T00:00:00Z'),
    to: new Date('2026-09-04T00:00:00Z'),
    recordsUnreadable: 0,
    records,
    ...overrides,
  });
}

function fiveRuns(): LostRunnersRecord[] {
  return Array.from({ length: 5 }, (_, i) =>
    record(i + 1, { jobs: [job(i, { completedAt: `2026-09-0${5 - i}T00:00:00Z` })] }),
  );
}

describe('status line', () => {
  it('reports a clean window', () => {
    const description = renderMarkdown(makeReport([]));

    expect(description).toBe(
      [
        '## Lost Runners',
        '',
        '**Status:** ✅ no lost runners in 72h',
        '**Window:** 72h (2026-09-01T00:00:00.000Z → 2026-09-04T00:00:00.000Z)',
      ].join('\n'),
    );
  });

  it('surfaces a failed collection rather than reporting it as clean', () => {
    const report = { ...makeReport([]), succeeded: false, error: '403 Forbidden' };

    expect(renderMarkdown(report)).toContain('**Status:** ⚠️ collection failed: 403 Forbidden');
  });

  it('counts the lost jobs and the runs they belong to', () => {
    const report = makeReport([record(1, { jobs: [job(10), job(11)] }), record(2)]);

    expect(renderMarkdown(report)).toContain(
      '**Status:** ⚠️ 3 job(s) in 2 run(s) lost their runner in 72h',
    );
  });
});

describe('renderMarkdown', () => {
  it('renders the given heading', () => {
    expect(renderMarkdown(makeReport(), 'Runners')).toMatch(/^## Runners\n/);
  });

  it('sums up the reruns, the runners and the job conclusions, the largest count first', () => {
    const description = renderMarkdown(
      makeReport([
        record(1, { rerun: 'dry-run', jobs: [job(10), job(11, { conclusion: 'cancelled' })] }),
        record(2, { rerun: 'dry-run' }),
        record(3, { jobs: [job(30, { labels: ['devextreme-shr2-ondemand'], shutdown: true })] }),
        record(4, {
          rerun: 'skipped',
          skipReason: 'merge-queue',
          jobs: [job(40, { shutdown: false })],
        }),
      ]),
    );

    expect(description).toContain('**Reruns:** dry-run 2, requested 1, skipped 1');
    expect(description).toContain('**Skipped Because:** merge-queue 1');
    expect(description).toContain('**Runners:** devextreme-shr2 4, devextreme-shr2-ondemand 1');
    expect(description).toContain('**Job Conclusions:** failure 4, cancelled 1');
    expect(description).toContain('**Runner Shut Down:** 1 of 5 job(s)');
  });

  it('says nothing about skipped reruns when there are none', () => {
    expect(renderMarkdown(makeReport())).not.toContain('Skipped Because');
  });

  it('gives every workflow a table row', () => {
    const description = renderMarkdown(
      makeReport([
        record(1, { jobs: [job(10), job(11)] }),
        record(2, { run: { workflow: 'Lint' } }),
      ]),
    );

    expect(description).toContain(
      [
        '| Workflow | Lost jobs | Runs | Last seen |',
        '|---|---|---|---|',
        '| QUnit tests | 2 | 1 | 2026-09-01T10:12:00Z |',
        '| Lint | 1 | 1 | 2026-09-01T10:12:00Z |',
      ].join('\n'),
    );
  });

  it('lists the run attempts behind a details block', () => {
    const description = renderMarkdown(
      makeReport([
        record(1, { jobs: [job(10), job(11)] }),
        record(2, {
          run: { attempt: 2 },
          rerun: 'skipped',
          skipReason: 'outdated-commit',
          jobs: [job(20, { completedAt: '2026-09-02T00:00:00Z' })],
        }),
      ]),
    );

    expect(description.split('<details>')[1]).toBe(
      [
        '',
        '<summary>•••</summary>',
        '',
        '- [QUnit tests #2, attempt 2](https://github.com/o/r/actions/runs/2/attempts/2) · 1 job(s)'
          + ' · rerun: skipped (outdated-commit) · 2026-09-02T00:00:00Z',
        '- [QUnit tests #1](https://github.com/o/r/actions/runs/1/attempts/1) · 2 job(s)'
          + ' · rerun: requested · 2026-09-01T10:12:00Z',
        '',
        '</details>',
      ].join('\n'),
    );
  });

  it('stays within the given length, leaving out the oldest runs', () => {
    const records = fiveRuns();
    // Four runs fit only without the note, which takes room too.
    const maxChars = renderMarkdown(makeReport(records.slice(0, 4))).length;
    const description = renderMarkdown(makeReport(records), undefined, maxChars);

    expect(description.length).toBeLessThanOrEqual(maxChars);
    expect(description).toContain('[QUnit tests #3]');
    expect(description).not.toContain('[QUnit tests #4]');
    // The totals still cover every run.
    expect(description).toContain('5 job(s) in 5 run(s)');
    // A line right under a table would become its row, so the note goes above it.
    expect(description).toContain(
      '**Note:** 2 more run(s) left out to keep the issue within its size limit.\n\n| Workflow |',
    );
  });

  it('lists every run and adds no note when they fit the length exactly', () => {
    const full = renderMarkdown(makeReport(fiveRuns()));

    expect(renderMarkdown(makeReport(fiveRuns()), undefined, full.length)).toBe(full);
  });

  it('keeps the totals and the note when no run fits', () => {
    const shortest = renderMarkdown(makeReport(fiveRuns().slice(0, 1))).length - 1;
    const description = renderMarkdown(makeReport(fiveRuns()), undefined, shortest);

    expect(description).toContain('| QUnit tests | 5 | 5 |');
    expect(description).toContain('**Note:** 5 more run(s) left out');
    expect(description).not.toContain('<details>');
  });

  it('rejects a length the totals do not fit in', () => {
    expect(() => renderMarkdown(makeReport(fiveRuns()), undefined, 100)).toThrow(
      '--max-chars 100 leaves no room',
    );
    expect(() => renderMarkdown(makeReport([]), undefined, 50)).toThrow(
      '--max-chars 50 leaves no room',
    );
  });

  it('mentions unreadable records only when there are some', () => {
    expect(renderMarkdown(makeReport())).not.toContain('Records Unreadable');
    expect(renderMarkdown(makeReport([], { recordsUnreadable: 3 }))).toContain(
      '**Records Unreadable:** 3',
    );
  });
});
