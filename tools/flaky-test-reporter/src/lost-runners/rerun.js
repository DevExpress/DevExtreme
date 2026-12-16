// Loaded by .github/workflows/lost_runner_rerun.yml through actions/github-script, straight
// from a sparse checkout: plain CommonJS with no dependencies, so the job needs no install.

const fs = require('node:fs');
const path = require('node:path');

const RECORD_FILENAME = 'lost-runners.json';
const SCHEMA_VERSION = 1;
/** Two automatic reruns at most: the third attempt of a run is final. */
const MAX_RUN_ATTEMPT = 3;
/** What a runner writes to the job log when it is stopped in the middle of the job. */
const SHUTDOWN_LOG_LINE = '##[error]The runner has received a shutdown signal';

/**
 * A runner that dies mid-job never reports its step as finished, so GitHub closes the job
 * with a step still in progress. A job that failed or was cancelled on a live runner has
 * every step closed.
 */
function isLostRunnerJob(job) {
  return job.status === 'completed' && job.steps.some((step) => step.status === 'in_progress');
}

/**
 * A stopped runner closes the step it was in as cancelled, or as failed when the signal
 * ended the process of the step first.
 */
function findStoppedStep(job) {
  return (
    job.steps.find((step) => step.conclusion === 'cancelled')
    ?? job.steps.find((step) => step.conclusion === 'failure')
  );
}

/**
 * A runner that is stopped with a signal closes its steps and ends the job as failed or
 * cancelled, so the job looks like one that did not pass for its own reasons. Only the
 * job log says that the runner was stopped.
 */
async function isShutDownRunnerJob({ github, owner, repo, job }) {
  if (job.status !== 'completed' || !findStoppedStep(job)) return false;

  try {
    const { data: log } = await github.rest.actions.downloadJobLogsForWorkflowRun({
      owner,
      repo,
      job_id: job.id,
    });

    return log.includes(SHUTDOWN_LOG_LINE);
  } catch (error) {
    // The job left no log, or the log has expired.
    if (error.status === 404 || error.status === 410) return false;
    throw error;
  }
}

function toRecordJob(job, step, shutdown) {
  return {
    id: job.id,
    name: job.name,
    url: job.html_url,
    conclusion: job.conclusion,
    runner: job.runner_name,
    labels: job.labels,
    step: step.name,
    shutdown,
    startedAt: job.started_at,
    completedAt: job.completed_at,
  };
}

/** The jobs whose runner died or was stopped, as they go to the record. */
async function findLostJobs({ github, owner, repo, jobs }) {
  const lostJobs = [];

  // One log at a time: a cancelled run can have dozens of jobs to check.
  for (const job of jobs) {
    if (isLostRunnerJob(job)) {
      const step = job.steps.find(({ status }) => status === 'in_progress');

      lostJobs.push(toRecordJob(job, step, false));
    } else if (await isShutDownRunnerJob({ github, owner, repo, job })) {
      lostJobs.push(toRecordJob(job, findStoppedStep(job), true));
    }
  }

  return lostJobs;
}

/** Why the run must not be rerun, or `undefined` when it can be. */
async function findSkipReason({ github, owner, repo, run }) {
  // A failed check has already removed the pull request from the queue; a rerun does not put it back.
  if (run.event === 'merge_group') return 'merge-queue';
  if (run.run_attempt >= MAX_RUN_ATTEMPT) return 'attempt-limit';

  if (run.event.startsWith('pull_request')) {
    // The run payload lists no pull requests for a fork, so they are looked up by the head branch.
    const pulls = await github.paginate(github.rest.pulls.list, {
      owner,
      repo,
      state: 'open',
      head: `${run.head_repository.owner.login}:${run.head_branch}`,
      per_page: 100,
    });

    if (pulls.length === 0) return 'pull-request-closed';
    // Workflows share a concurrency group per pull request, so rerunning an older commit
    // would cancel the run of the current one.
    if (!pulls.some((pull) => pull.head.sha === run.head_sha)) return 'outdated-commit';
  }

  // Someone may have rerun the run by hand while this workflow was starting.
  const latest = await github.rest.actions.getWorkflowRun({ owner, repo, run_id: run.id });
  if (latest.data.run_attempt !== run.run_attempt) return 'already-rerun';

  return undefined;
}

/**
 * A single lost job is rerun alone, which leaves a job that failed for a real reason as it is.
 * GitHub accepts one rerun request per attempt, so several lost jobs go as "Re-run failed jobs".
 */
async function requestRerun({ github, owner, repo, run, lostJobs }) {
  if (lostJobs.length === 1) {
    await github.rest.actions.reRunJobForWorkflowRun({ owner, repo, job_id: lostJobs[0].id });
  } else {
    await github.rest.actions.reRunWorkflowFailedJobs({ owner, repo, run_id: run.id });
  }
}

/** The completed attempt that triggered the workflow, or the latest attempt of a run given by hand. */
async function getRun({ github, context, owner, repo, runId }) {
  if (context.payload.workflow_run) return context.payload.workflow_run;

  const { data } = await github.rest.actions.getWorkflowRun({ owner, repo, run_id: runId });
  return data;
}

/** Job and step names come from the workflow file of the run, which a pull request can change. */
function escapeHtml(text) {
  return text.replace(/[&<>"]/g, (char) => `&#${char.charCodeAt(0)};`);
}

async function writeSummary(core, record) {
  const { run } = record;

  await core.summary
    .addHeading('Jobs that lost their runner', 2)
    .addRaw(
      `Run: <a href="${run.url}">${escapeHtml(run.workflow)} #${run.id}</a>, attempt ${run.attempt}. `
        + `Rerun: ${record.rerun}${record.skipReason ? ` (${record.skipReason})` : ''}.`,
      true,
    )
    .addTable([
      [
        { data: 'Job', header: true },
        { data: 'Runner', header: true },
        { data: 'Step', header: true },
      ],
      ...record.jobs.map((job) => [
        `<a href="${job.url}">${escapeHtml(job.name)}</a>`,
        job.runner,
        escapeHtml(job.step),
      ]),
    ])
    .write();
}

/**
 * Finds the jobs of a run attempt whose runner died or was stopped, reruns them when it is
 * safe to, and writes what it found and did to a record file.
 *
 * @returns the record, or `undefined` when no job lost its runner
 */
async function rerunLostRunnerJobs({ github, context, core, runId, dryRun, recordDir }) {
  const { owner, repo } = context.repo;
  const run = await getRun({ github, context, owner, repo, runId });

  const jobs = await github.paginate(github.rest.actions.listJobsForWorkflowRunAttempt, {
    owner,
    repo,
    run_id: run.id,
    attempt_number: run.run_attempt,
    per_page: 100,
  });
  const lostJobs = await findLostJobs({ github, owner, repo, jobs });

  if (lostJobs.length === 0) {
    core.info(`Run ${run.id}, attempt ${run.run_attempt}: no job lost its runner`);
    return undefined;
  }

  const record = {
    schemaVersion: SCHEMA_VERSION,
    run: {
      id: run.id,
      attempt: run.run_attempt,
      workflow: run.name,
      event: run.event,
      headBranch: run.head_branch,
      headSha: run.head_sha,
      url: `${run.html_url}/attempts/${run.run_attempt}`,
    },
    rerun: 'requested',
    jobs: lostJobs,
  };

  const skipReason = await findSkipReason({ github, owner, repo, run });

  if (skipReason) {
    record.rerun = 'skipped';
    record.skipReason = skipReason;
  } else if (dryRun) {
    record.rerun = 'dry-run';
  } else {
    try {
      await requestRerun({ github, owner, repo, run, lostJobs });
    } catch (error) {
      record.rerun = 'failed';
      record.error = error.message;
      core.setFailed(`Run ${run.id}: the rerun request failed: ${error.message}`);
    }
  }

  const recordPath = path.join(recordDir, RECORD_FILENAME);
  fs.mkdirSync(recordDir, { recursive: true });
  fs.writeFileSync(recordPath, `${JSON.stringify(record, null, 2)}\n`);
  core.setOutput('record', recordPath);

  core.info(
    `Run ${run.id}, attempt ${run.run_attempt}: ${lostJobs.length} job(s) lost their runner, rerun: ${record.rerun}`
      + (skipReason ? ` (${skipReason})` : ''),
  );
  await writeSummary(core, record);

  return record;
}

module.exports = {
  MAX_RUN_ATTEMPT,
  RECORD_FILENAME,
  SCHEMA_VERSION,
  isLostRunnerJob,
  rerunLostRunnerJobs,
};
