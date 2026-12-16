const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { isLostRunnerJob, rerunLostRunnerJobs } = require('./rerun');

const SHUTDOWN_LOG = [
  '2026-09-01T10:11:58.1000000Z ok 12 - renders',
  '2026-09-01T10:11:59.2000000Z ##[error]The runner has received a shutdown signal. This can happen when the runner service is stopped, or a manually started runner is canceled.',
  '2026-09-01T10:12:00.3000000Z ##[error]The operation was canceled.',
].join('\n');
const CANCEL_LOG = '2026-09-01T10:12:00.3000000Z ##[error]The operation was canceled.';

function step(name, status = 'completed', conclusion = 'success') {
  return { name, status, conclusion: status === 'completed' ? conclusion : null };
}

function job(id, overrides = {}) {
  return {
    id,
    name: `job ${id}`,
    html_url: `https://github.com/o/r/actions/runs/1/job/${id}`,
    status: 'completed',
    conclusion: 'success',
    runner_name: `aws-i-${id}`,
    labels: ['devextreme-shr2'],
    started_at: '2026-09-01T10:00:00Z',
    completed_at: '2026-09-01T10:12:00Z',
    steps: [step('Set up job'), step('Build')],
    ...overrides,
  };
}

function lostJob(id, overrides = {}) {
  return job(id, {
    conclusion: 'failure',
    steps: [step('Set up job'), step('Build', 'in_progress'), step('Upload', 'pending')],
    ...overrides,
  });
}

function stoppedJob(id, overrides = {}) {
  return job(id, {
    conclusion: 'failure',
    steps: [
      step('Set up job'),
      step('Build', 'completed', 'cancelled'),
      step('Upload', 'completed', 'skipped'),
    ],
    ...overrides,
  });
}

function httpError(status) {
  return Object.assign(new Error(`HTTP ${status}`), { status });
}

function workflowRun(overrides = {}) {
  return {
    id: 1,
    name: 'QUnit tests',
    run_attempt: 1,
    event: 'pull_request',
    conclusion: 'failure',
    head_branch: 'fix',
    head_sha: 'sha-current',
    head_repository: { owner: { login: 'fork-owner' } },
    html_url: 'https://github.com/o/r/actions/runs/1',
    ...overrides,
  };
}

function pull(sha) {
  return { number: 7, head: { sha } };
}

let recordDir;

beforeEach(() => {
  recordDir = fs.mkdtempSync(path.join(os.tmpdir(), 'lost-runners-'));
});

afterEach(() => {
  fs.rmSync(recordDir, { recursive: true, force: true });
});

function setup({
  run = workflowRun(),
  jobs = [],
  logs = {},
  pulls = [pull('sha-current')],
  latestAttempt = run.run_attempt,
  dispatched = false,
}) {
  const listJobs = Symbol('listJobsForWorkflowRunAttempt');
  const listPulls = Symbol('pulls.list');
  const github = {
    rest: {
      actions: {
        downloadJobLogsForWorkflowRun: jest.fn(async ({ job_id: jobId }) => {
          const log = logs[jobId] ?? CANCEL_LOG;

          if (log instanceof Error) throw log;
          return { data: log };
        }),
        getWorkflowRun: jest.fn(async () => ({ data: { ...run, run_attempt: latestAttempt } })),
        listJobsForWorkflowRunAttempt: listJobs,
        reRunJobForWorkflowRun: jest.fn(async () => ({})),
        reRunWorkflowFailedJobs: jest.fn(async () => ({})),
      },
      pulls: { list: listPulls },
    },
    paginate: jest.fn(async (endpoint) => (endpoint === listJobs ? jobs : pulls)),
  };
  const summary = {};
  for (const method of ['addHeading', 'addRaw', 'addTable']) {
    summary[method] = jest.fn(() => summary);
  }
  summary.write = jest.fn(async () => summary);
  const core = { info: jest.fn(), setOutput: jest.fn(), setFailed: jest.fn(), summary };
  const context = {
    repo: { owner: 'o', repo: 'r' },
    payload: dispatched ? {} : { workflow_run: run },
  };

  return {
    github,
    core,
    listJobs,
    listPulls,
    run: (options = {}) =>
      rerunLostRunnerJobs({
        github,
        context,
        core,
        runId: run.id,
        dryRun: false,
        recordDir,
        ...options,
      }),
  };
}

function expectNoRerun(github) {
  expect(github.rest.actions.reRunJobForWorkflowRun).not.toHaveBeenCalled();
  expect(github.rest.actions.reRunWorkflowFailedJobs).not.toHaveBeenCalled();
}

function readRecord() {
  return JSON.parse(fs.readFileSync(path.join(recordDir, 'lost-runners.json'), 'utf-8'));
}

describe('isLostRunnerJob', () => {
  it('takes a completed job with a step still in progress', () => {
    expect(isLostRunnerJob(lostJob(1))).toBe(true);
    expect(isLostRunnerJob(lostJob(1, { conclusion: 'cancelled' }))).toBe(true);
  });

  it('leaves a job that failed or was cancelled with every step closed', () => {
    expect(isLostRunnerJob(job(1, { conclusion: 'failure' }))).toBe(false);
    expect(isLostRunnerJob(job(1, { conclusion: 'cancelled' }))).toBe(false);
    expect(isLostRunnerJob(job(1, { conclusion: 'skipped', steps: [] }))).toBe(false);
  });

  it('leaves a job that is still running', () => {
    expect(isLostRunnerJob(lostJob(1, { status: 'in_progress', conclusion: null }))).toBe(false);
  });
});

describe('rerunLostRunnerJobs', () => {
  it('does nothing when no job lost its runner', async () => {
    const { github, core, run } = setup({ jobs: [job(1), job(2, { conclusion: 'failure' })] });

    await expect(run()).resolves.toBeUndefined();

    expectNoRerun(github);
    expect(core.setOutput).not.toHaveBeenCalled();
    expect(fs.readdirSync(recordDir)).toEqual([]);
  });

  it('reruns a single lost job alone, leaving the other failed jobs of the run', async () => {
    const { github, core, run } = setup({
      jobs: [job(1, { conclusion: 'failure' }), lostJob(2)],
    });

    await run();

    expect(github.rest.actions.reRunJobForWorkflowRun).toHaveBeenCalledWith({
      owner: 'o',
      repo: 'r',
      job_id: 2,
    });
    expect(github.rest.actions.reRunWorkflowFailedJobs).not.toHaveBeenCalled();
    expect(readRecord()).toEqual({
      schemaVersion: 1,
      run: {
        id: 1,
        attempt: 1,
        workflow: 'QUnit tests',
        event: 'pull_request',
        headBranch: 'fix',
        headSha: 'sha-current',
        url: 'https://github.com/o/r/actions/runs/1/attempts/1',
      },
      rerun: 'requested',
      jobs: [
        {
          id: 2,
          name: 'job 2',
          url: 'https://github.com/o/r/actions/runs/1/job/2',
          conclusion: 'failure',
          runner: 'aws-i-2',
          labels: ['devextreme-shr2'],
          step: 'Build',
          shutdown: false,
          startedAt: '2026-09-01T10:00:00Z',
          completedAt: '2026-09-01T10:12:00Z',
        },
      ],
    });
    expect(core.setOutput).toHaveBeenCalledWith(
      'record',
      path.join(recordDir, 'lost-runners.json'),
    );
  });

  it.each([
    ['failed with the step cancelled', {}],
    [
      'failed with the step failed',
      { steps: [step('Set up job'), step('Build', 'completed', 'failure')] },
    ],
    ['cancelled with the step cancelled', { conclusion: 'cancelled' }],
  ])('reruns a job of a runner stopped with a signal that %s', async (_, overrides) => {
    const { github, run } = setup({
      jobs: [job(1), stoppedJob(2, overrides)],
      logs: { 2: SHUTDOWN_LOG },
    });

    await run();

    expect(github.rest.actions.reRunJobForWorkflowRun).toHaveBeenCalledWith({
      owner: 'o',
      repo: 'r',
      job_id: 2,
    });
    expect(readRecord().jobs).toEqual([
      expect.objectContaining({
        id: 2,
        conclusion: stoppedJob(2, overrides).conclusion,
        step: 'Build',
        shutdown: true,
      }),
    ]);
  });

  it('leaves a job that was stopped for another reason', async () => {
    const { github, run } = setup({
      jobs: [stoppedJob(1), stoppedJob(2, { conclusion: 'cancelled' })],
    });

    await expect(run()).resolves.toBeUndefined();

    expectNoRerun(github);
    expect(fs.readdirSync(recordDir)).toEqual([]);
  });

  it('reads the log only of a job with a cancelled or failed step', async () => {
    const { github, run } = setup({
      jobs: [
        job(1),
        lostJob(2),
        stoppedJob(3),
        job(4, { conclusion: 'cancelled', runner_name: null, steps: [] }),
        stoppedJob(5, { status: 'in_progress', conclusion: null }),
      ],
    });

    await run();

    expect(github.rest.actions.downloadJobLogsForWorkflowRun.mock.calls).toEqual([
      [{ owner: 'o', repo: 'r', job_id: 3 }],
    ]);
  });

  it.each([404, 410])('leaves a job whose log request ends with %d', async (status) => {
    const { github, run } = setup({ jobs: [stoppedJob(1)], logs: { 1: httpError(status) } });

    await expect(run()).resolves.toBeUndefined();

    expectNoRerun(github);
  });

  it('fails when the log cannot be read for another reason', async () => {
    const { github, run } = setup({ jobs: [stoppedJob(1)], logs: { 1: httpError(500) } });

    await expect(run()).rejects.toThrow('HTTP 500');

    expectNoRerun(github);
  });

  it('looks the pull request up by the head branch of the fork', async () => {
    const { github, listPulls, run } = setup({ jobs: [lostJob(1)] });

    await run();

    expect(github.paginate).toHaveBeenCalledWith(listPulls, {
      owner: 'o',
      repo: 'r',
      state: 'open',
      head: 'fork-owner:fix',
      per_page: 100,
    });
  });

  it('reruns the failed jobs of the run when several lost their runner', async () => {
    const { github, run } = setup({
      jobs: [lostJob(1), job(2), lostJob(3, { conclusion: 'cancelled' })],
    });

    await run();

    expect(github.rest.actions.reRunWorkflowFailedJobs).toHaveBeenCalledWith({
      owner: 'o',
      repo: 'r',
      run_id: 1,
    });
    expect(github.rest.actions.reRunJobForWorkflowRun).not.toHaveBeenCalled();
    expect(readRecord().jobs.map(({ id, conclusion }) => [id, conclusion])).toEqual([
      [1, 'failure'],
      [3, 'cancelled'],
    ]);
  });

  it('reruns the failed jobs of the run when one runner died and another was stopped', async () => {
    const { github, run } = setup({
      jobs: [lostJob(1), stoppedJob(2)],
      logs: { 2: SHUTDOWN_LOG },
    });

    await run();

    expect(github.rest.actions.reRunWorkflowFailedJobs).toHaveBeenCalled();
    expect(readRecord().jobs.map(({ id, shutdown }) => [id, shutdown])).toEqual([
      [1, false],
      [2, true],
    ]);
  });

  it.each([
    ['a newer commit was pushed', { pulls: [pull('sha-newer')] }, 'outdated-commit'],
    ['the pull request is closed', { pulls: [] }, 'pull-request-closed'],
    [
      'the run belongs to the merge queue',
      { run: workflowRun({ event: 'merge_group' }) },
      'merge-queue',
    ],
    ['it is the third attempt', { run: workflowRun({ run_attempt: 3 }) }, 'attempt-limit'],
    ['the run was rerun by hand meanwhile', { latestAttempt: 2 }, 'already-rerun'],
  ])('records the jobs and leaves the run alone when %s', async (_, options, skipReason) => {
    const { github, run } = setup({ jobs: [lostJob(1)], ...options });

    await run();

    expectNoRerun(github);
    expect(readRecord()).toMatchObject({ rerun: 'skipped', skipReason, jobs: [{ id: 1 }] });
  });

  it('reruns the second attempt', async () => {
    const { github, run } = setup({ jobs: [lostJob(1)], run: workflowRun({ run_attempt: 2 }) });

    await run();

    expect(github.rest.actions.reRunJobForWorkflowRun).toHaveBeenCalled();
    expect(readRecord().run).toMatchObject({
      attempt: 2,
      url: 'https://github.com/o/r/actions/runs/1/attempts/2',
    });
  });

  it('reruns a push run without looking for a pull request', async () => {
    const { github, listPulls, run } = setup({
      jobs: [lostJob(1)],
      run: workflowRun({ event: 'push' }),
      pulls: [],
    });

    await run();

    expect(github.rest.actions.reRunJobForWorkflowRun).toHaveBeenCalled();
    expect(github.paginate).not.toHaveBeenCalledWith(listPulls, expect.anything());
  });

  it('only records what it would rerun in a dry run', async () => {
    const { github, run } = setup({ jobs: [lostJob(1)] });

    await run({ dryRun: true });

    expectNoRerun(github);
    expect(readRecord().rerun).toBe('dry-run');
  });

  it('keeps the skip reason in a dry run', async () => {
    const { run } = setup({ jobs: [lostJob(1)], pulls: [pull('sha-newer')] });

    await run({ dryRun: true });

    expect(readRecord()).toMatchObject({ rerun: 'skipped', skipReason: 'outdated-commit' });
  });

  it('records a refused rerun and fails the job', async () => {
    const { github, core, run } = setup({ jobs: [lostJob(1)] });
    github.rest.actions.reRunJobForWorkflowRun.mockRejectedValue(new Error('already running'));

    await run();

    expect(readRecord()).toMatchObject({ rerun: 'failed', error: 'already running' });
    expect(core.setFailed).toHaveBeenCalledWith(expect.stringContaining('already running'));
  });

  it('checks the attempt of the event, and the latest attempt when started by hand', async () => {
    const fromEvent = setup({ jobs: [lostJob(1)], latestAttempt: 2 });
    await fromEvent.run();
    expect(fromEvent.github.paginate).toHaveBeenCalledWith(
      fromEvent.listJobs,
      expect.objectContaining({ run_id: 1, attempt_number: 1 }),
    );

    const byHand = setup({ jobs: [lostJob(1)], latestAttempt: 2, dispatched: true });
    await byHand.run();
    expect(byHand.github.paginate).toHaveBeenCalledWith(
      byHand.listJobs,
      expect.objectContaining({ run_id: 1, attempt_number: 2 }),
    );
    expect(byHand.github.rest.actions.reRunJobForWorkflowRun).toHaveBeenCalled();
  });

  it('writes the lost jobs to the job summary, with the markup in their names escaped', async () => {
    const { core, run } = setup({ jobs: [lostJob(1, { name: 'build <b>&</b> test' })] });

    await run();

    expect(core.summary.addTable).toHaveBeenCalledWith([
      expect.any(Array),
      [
        '<a href="https://github.com/o/r/actions/runs/1/job/1">build &#60;b&#62;&#38;&#60;/b&#62; test</a>',
        'aws-i-1',
        'Build',
      ],
    ]);
    expect(core.summary.write).toHaveBeenCalled();
  });
});
