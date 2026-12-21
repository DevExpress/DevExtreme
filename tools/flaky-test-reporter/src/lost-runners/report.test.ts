import { makeZip } from '../primitives/zip.test.utils';
import { AggregateInput, aggregate, buildFailedReport, collect, parseRecord } from './report';
import { job, record } from './record.test.utils';
import { LostRunnersRecord } from './types';

function input(
  records: LostRunnersRecord[],
  overrides: Partial<AggregateInput> = {},
): AggregateInput {
  return {
    repo: 'o/r',
    artifact: 'lost-runners',
    windowHours: 72,
    from: new Date('2026-09-01T00:00:00Z'),
    to: new Date('2026-09-04T00:00:00Z'),
    recordsUnreadable: 0,
    records,
    ...overrides,
  };
}

describe('parseRecord', () => {
  it('reads a record of the current schema version', () => {
    expect(parseRecord(JSON.stringify(record(1)))).toEqual(record(1));
  });

  it('rejects a record of another schema version', () => {
    expect(() => parseRecord(JSON.stringify(record(1, { schemaVersion: 2 })))).toThrow(
      'unsupported schema version: 2',
    );
    expect(() => parseRecord('null')).toThrow('unsupported schema version');
  });

  it('throws on malformed JSON', () => {
    expect(() => parseRecord('{')).toThrow();
  });
});

describe('aggregate', () => {
  it('counts the lost jobs and the runs they belong to', () => {
    const report = aggregate(
      input([
        record(1, { jobs: [job(10), job(11)] }),
        record(1, { run: { attempt: 2 }, jobs: [job(12)] }),
        record(2),
      ]),
    );

    expect(report).toMatchObject({ succeeded: true, jobs: 4, runs: 2 });
    expect(report.records).toHaveLength(3);
  });

  it('keeps the later record when a run attempt was checked twice', () => {
    const report = aggregate(input([record(1, { rerun: 'dry-run' }), record(1)]));

    expect(report).toMatchObject({ jobs: 1, runs: 1, reruns: { requested: 1 } });
  });

  it('groups the losses by workflow, the most lost jobs first', () => {
    const report = aggregate(
      input([
        record(1, { run: { workflow: 'Lint' } }),
        record(2, { jobs: [job(20, { completedAt: '2026-09-02T08:00:00Z' }), job(21)] }),
        record(3, { jobs: [job(30, { completedAt: '2026-09-03T08:00:00Z' })] }),
        record(3, { run: { attempt: 2 } }),
      ]),
    );

    expect(report.workflows).toEqual([
      { workflow: 'QUnit tests', jobs: 4, runs: 2, lastSeen: '2026-09-03T08:00:00Z' },
      { workflow: 'Lint', jobs: 1, runs: 1, lastSeen: '2026-09-01T10:12:00Z' },
    ]);
  });

  it('counts what was done about the run attempts, and why some were left alone', () => {
    const report = aggregate(
      input([
        record(1),
        record(2),
        record(3, { rerun: 'skipped', skipReason: 'merge-queue' }),
        record(4, { rerun: 'skipped', skipReason: 'outdated-commit' }),
        record(5, { rerun: 'skipped', skipReason: 'merge-queue' }),
        record(6, { rerun: 'failed', error: 'nope' }),
      ]),
    );

    expect(report.reruns).toEqual({ requested: 2, skipped: 3, failed: 1 });
    expect(report.skipReasons).toEqual({ 'merge-queue': 2, 'outdated-commit': 1 });
  });

  it('counts the lost jobs by runner labels and by conclusion', () => {
    const report = aggregate(
      input([
        record(1, {
          jobs: [job(10), job(11, { conclusion: 'cancelled' })],
        }),
        record(2, { jobs: [job(20, { labels: ['devextreme-shr2-ondemand'] })] }),
      ]),
    );

    expect(report.runnerLabels).toEqual({ 'devextreme-shr2': 2, 'devextreme-shr2-ondemand': 1 });
    expect(report.conclusions).toEqual({ failure: 2, cancelled: 1 });
  });

  it('counts the lost jobs whose runner was stopped with a signal', () => {
    const report = aggregate(
      input([
        record(1, { jobs: [job(10), job(11, { shutdown: true })] }),
        record(2, { jobs: [job(20, { shutdown: false })] }),
      ]),
    );

    expect(report.shutdowns).toBe(1);
  });

  it('lists the run attempts newest first', () => {
    const report = aggregate(
      input([
        record(1, { jobs: [job(10, { completedAt: '2026-09-02T00:00:00Z' })] }),
        record(2, { jobs: [job(20, { completedAt: '2026-09-03T00:00:00Z' })] }),
        record(3, { jobs: [job(30, { completedAt: '2026-09-01T00:00:00Z' })] }),
      ]),
    );

    expect(report.records.map(({ run }) => run.id)).toEqual([2, 1, 3]);
  });

  it('reports an empty window without failing', () => {
    expect(aggregate(input([], { recordsUnreadable: 2 }))).toMatchObject({
      succeeded: true,
      windowHours: 72,
      from: '2026-09-01T00:00:00.000Z',
      to: '2026-09-04T00:00:00.000Z',
      recordsUnreadable: 2,
      jobs: 0,
      runs: 0,
      reruns: {},
      workflows: [],
      records: [],
    });
  });
});

describe('buildFailedReport', () => {
  it('carries the failure reason in an otherwise empty report', () => {
    const options = { repo: 'o/r', artifact: 'lost-runners', windowHours: 72, token: 't' };

    expect(buildFailedReport(options, new Error('403 Forbidden'))).toMatchObject({
      succeeded: false,
      error: '403 Forbidden',
      jobs: 0,
      records: [],
    });
  });
});

describe('collect', () => {
  const realFetch = global.fetch;
  const options = { repo: 'o/r', artifact: 'lost-runners', windowHours: 72, token: 't' };

  function mockArtifacts(files: Record<number, Record<string, string>>): void {
    const createdAt = new Date().toISOString();

    global.fetch = jest.fn(async (request: Parameters<typeof fetch>[0]) => {
      const { pathname } = new URL(String(request));
      const download = /\/actions\/artifacts\/(\d+)\/zip$/.exec(pathname);

      if (download) {
        return new Response(new Uint8Array(makeZip(files[Number(download[1])])), { status: 200 });
      }
      return new Response(
        JSON.stringify({
          artifacts: Object.keys(files).map((id) => ({
            id: Number(id),
            name: 'lost-runners',
            expired: false,
            created_at: createdAt,
            workflow_run: { repository_id: 7, head_repository_id: 7 },
          })),
        }),
        { status: 200 },
      );
    }) as unknown as typeof fetch;
  }

  beforeEach(() => {
    jest.spyOn(console, 'log').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
    global.fetch = realFetch;
  });

  it('reads the record of every artifact', async () => {
    mockArtifacts({
      1: { 'lost-runners.json': JSON.stringify(record(1)) },
      2: { 'lost-runners.json': JSON.stringify(record(2, { jobs: [job(20), job(21)] })) },
    });

    await expect(collect(options)).resolves.toMatchObject({
      succeeded: true,
      jobs: 3,
      runs: 2,
      recordsUnreadable: 0,
    });
  });

  it('counts a record it cannot read and goes on', async () => {
    mockArtifacts({
      1: { 'lost-runners.json': JSON.stringify(record(1)) },
      2: { 'other.json': '{}' },
      3: { 'lost-runners.json': JSON.stringify(record(3, { schemaVersion: 2 })) },
    });

    await expect(collect(options)).resolves.toMatchObject({ jobs: 1, recordsUnreadable: 2 });
    expect(console.error).toHaveBeenCalledWith('warning: artifact 2: holds no lost-runners.json');
  });
});
