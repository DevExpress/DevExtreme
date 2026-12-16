export type RerunOutcome = 'requested' | 'dry-run' | 'skipped' | 'failed';

export interface LostJob {
  id: number;
  name: string;
  url: string;
  /** `failure`: the runner stopped answering. `cancelled`: the job reached its time limit first. */
  conclusion: string;
  runner: string;
  labels: string[];
  /** The step the runner died in. */
  step: string;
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
  workflows: WorkflowLosses[];
  /** Newest first. */
  records: LostRunnersRecord[];
}
