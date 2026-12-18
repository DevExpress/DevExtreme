import { GitHubOptions, downloadArtifactFile, listArtifacts } from '../primitives/github';
import { mapWithConcurrency, warn } from '../utils';
import { LostRunnersRecord, LostRunnersReport, WorkflowLosses } from './types';

const RECORD_FILENAME = 'lost-runners.json';
const SCHEMA_VERSION = 1;
const DOWNLOAD_CONCURRENCY = 8;

export function parseRecord(content: string): LostRunnersRecord {
  const record = JSON.parse(content) as LostRunnersRecord | null;

  if (record?.schemaVersion !== SCHEMA_VERSION) {
    throw new Error(`unsupported schema version: ${record?.schemaVersion}`);
  }
  return record;
}

/** When the last lost job of the run attempt ended. */
export function lostAt(record: LostRunnersRecord): string {
  return record.jobs.map((job) => job.completedAt).reduce((a, b) => (a > b ? a : b));
}

function countBy<T>(items: T[], key: (item: T) => string): Record<string, number> {
  const counts: Record<string, number> = {};

  for (const item of items) {
    counts[key(item)] = (counts[key(item)] ?? 0) + 1;
  }
  return counts;
}

export interface AggregateInput {
  repo: string;
  artifact: string;
  windowHours: number;
  from: Date;
  to: Date;
  recordsUnreadable: number;
  /** Oldest first: a later record of the same run attempt replaces the earlier one. */
  records: LostRunnersRecord[];
}

export function aggregate(input: AggregateInput): LostRunnersReport {
  const byAttempt = new Map<string, LostRunnersRecord>();
  for (const record of input.records) {
    byAttempt.set(`${record.run.id}/${record.run.attempt}`, record);
  }

  const records = [...byAttempt.values()].sort((a, b) => lostAt(b).localeCompare(lostAt(a)));
  const jobs = records.flatMap((record) => record.jobs);

  const byWorkflow = new Map<string, { jobs: number; runIds: Set<number>; lastSeen: string }>();
  for (const record of records) {
    const seen = lostAt(record);
    const losses = byWorkflow.get(record.run.workflow) ?? {
      jobs: 0,
      runIds: new Set(),
      lastSeen: seen,
    };

    losses.jobs += record.jobs.length;
    losses.runIds.add(record.run.id);
    if (seen > losses.lastSeen) losses.lastSeen = seen;
    byWorkflow.set(record.run.workflow, losses);
  }

  const workflows: WorkflowLosses[] = [...byWorkflow.entries()]
    .map(([workflow, losses]) => ({
      workflow,
      jobs: losses.jobs,
      runs: losses.runIds.size,
      lastSeen: losses.lastSeen,
    }))
    .sort((a, b) => b.jobs - a.jobs || a.workflow.localeCompare(b.workflow));

  return {
    succeeded: true,
    generatedAt: new Date().toISOString(),
    windowHours: input.windowHours,
    from: input.from.toISOString(),
    to: input.to.toISOString(),
    repo: input.repo,
    artifact: input.artifact,
    recordsUnreadable: input.recordsUnreadable,
    jobs: jobs.length,
    runs: new Set(records.map((record) => record.run.id)).size,
    reruns: countBy(records, (record) => record.rerun),
    skipReasons: countBy(
      records.flatMap((record) => record.skipReason ?? []),
      (reason) => reason,
    ),
    runnerLabels: countBy(jobs, (job) => job.labels.join(', ')),
    conclusions: countBy(jobs, (job) => job.conclusion),
    shutdowns: jobs.filter((job) => job.shutdown).length,
    workflows,
    records,
  };
}

export interface CollectOptions {
  repo: string;
  artifact: string;
  windowHours: number;
  token: string;
}

function windowOf(windowHours: number): { from: Date; to: Date } {
  const to = new Date();

  return { from: new Date(to.getTime() - windowHours * 60 * 60 * 1000), to };
}

export async function collect(options: CollectOptions): Promise<LostRunnersReport> {
  const { from, to } = windowOf(options.windowHours);
  const github: GitHubOptions = { repo: options.repo, token: options.token };

  const artifacts = await listArtifacts(github, options.artifact, from);
  artifacts.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  console.log(
    `Reading ${artifacts.length} "${options.artifact}" artifact(s) since ${from.toISOString()}`,
  );

  let recordsUnreadable = 0;

  // One bad record must never abort the sweep: it is counted and reported as data.
  const records = await mapWithConcurrency(
    artifacts,
    DOWNLOAD_CONCURRENCY,
    async (artifact): Promise<LostRunnersRecord[]> => {
      try {
        const content = await downloadArtifactFile(github, artifact.id, RECORD_FILENAME);
        if (content === null) {
          throw new Error(`holds no ${RECORD_FILENAME}`);
        }
        return [parseRecord(content)];
      } catch (error) {
        recordsUnreadable += 1;
        warn(`artifact ${artifact.id}: ${error instanceof Error ? error.message : String(error)}`);
        return [];
      }
    },
  );

  return aggregate({
    repo: options.repo,
    artifact: options.artifact,
    windowHours: options.windowHours,
    from,
    to,
    recordsUnreadable,
    records: records.flat(),
  });
}

/** A failed sweep still writes a report, so the repository check it feeds keeps running. */
export function buildFailedReport(options: CollectOptions, error: unknown): LostRunnersReport {
  const { from, to } = windowOf(options.windowHours);

  return {
    ...aggregate({
      repo: options.repo,
      artifact: options.artifact,
      windowHours: options.windowHours,
      from,
      to,
      recordsUnreadable: 0,
      records: [],
    }),
    succeeded: false,
    error: error instanceof Error ? error.message : String(error),
  };
}
