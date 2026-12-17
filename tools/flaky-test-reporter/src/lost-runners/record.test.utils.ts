import { LostJob, LostRunnersRecord } from './types';

export function job(id: number, overrides: Partial<LostJob> = {}): LostJob {
  return {
    id,
    name: `job ${id}`,
    url: `https://github.com/o/r/actions/runs/1/job/${id}`,
    conclusion: 'failure',
    runner: `aws-i-${id}`,
    labels: ['devextreme-shr2'],
    step: 'Build',
    startedAt: '2026-09-01T10:00:00Z',
    completedAt: '2026-09-01T10:12:00Z',
    ...overrides,
  };
}

type RecordOverrides = Partial<Omit<LostRunnersRecord, 'run'>> & {
  run?: Partial<LostRunnersRecord['run']>;
};

export function record(runId: number, overrides: RecordOverrides = {}): LostRunnersRecord {
  const { run, ...rest } = overrides;
  const attempt = run?.attempt ?? 1;

  return {
    schemaVersion: 1,
    run: {
      id: runId,
      attempt,
      workflow: 'QUnit tests',
      event: 'pull_request',
      headBranch: 'fix',
      headSha: `sha-${runId}`,
      url: `https://github.com/o/r/actions/runs/${runId}/attempts/${attempt}`,
      ...run,
    },
    rerun: 'requested',
    jobs: [job(runId * 10)],
    ...rest,
  };
}
