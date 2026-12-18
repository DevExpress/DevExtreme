export type RerunOutcome = 'requested' | 'dry-run' | 'skipped' | 'failed';

export interface LostJob {
  id: number;
  name: string;
  url: string;
  /**
   * A runner that stopped answering: `failure`, or `cancelled` when the job reached its time
   * limit first. A runner stopped with a signal: `failure`, or `cancelled` when the step it
   * was in belongs to a composite action.
   */
  conclusion: string;
  runner: string;
  labels: string[];
  /** The step the runner died or was stopped in. */
  step: string;
  /** The runner was stopped with a signal and said so in the job log. Absent in older records. */
  shutdown?: boolean;
  startedAt: string;
  completedAt: string;
}

/** `lost-runners.json` as written by `rerun.js`: one file per run attempt that lost a runner. */
export interface LostRunnersRecord {
  schemaVersion: number;
  run: {
    id: number;
    attempt: number;
    workflow: string;
    event: string;
    headBranch: string;
    headSha: string;
    url: string;
  };
  rerun: RerunOutcome;
  skipReason?: string;
  error?: string;
  jobs: LostJob[];
}

export interface WorkflowLosses {
  workflow: string;
  jobs: number;
  runs: number;
  lastSeen: string;
}

export interface LostRunnersReport {
  succeeded: boolean;
  error?: string;
  generatedAt: string;
  windowHours: number;
  from: string;
  to: string;
  repo: string;
  artifact: string;
  recordsUnreadable: number;
  jobs: number;
  runs: number;
  /** Run attempts by what was done about them. */
  reruns: Record<string, number>;
  /** Run attempts left without a rerun, by reason. */
  skipReasons: Record<string, number>;
  /** Lost jobs by the labels of their runner. */
  runnerLabels: Record<string, number>;
  /** Lost jobs by their conclusion. */
  conclusions: Record<string, number>;
  /** Lost jobs whose runner was stopped with a signal. */
  shutdowns: number;
  workflows: WorkflowLosses[];
  /** Newest first. */
  records: LostRunnersRecord[];
}
