export const FLAKY_TESTS_REPORT_FILENAME = 'flaky-tests-report.json';

/** `passed`: the test passed on a retry, so it is genuinely flaky. `failed`: it failed every attempt. */
export type FlakyVerdict = 'passed' | 'failed';

/**
 * `flaky-candidates.json` as produced by the merge-artifacts job of `playwright_tests.yml`.
 * One file per workflow run.
 */
export interface FlakyCandidate {
  test: string;
  sourceJob: string;
  theme: string;
  componentFolder: string;
  timezone: string;
  platform: string;
  verdict: FlakyVerdict;
  baseBranch?: string;
}

/** A test tagged `@unstable` that ran in one job of the run, flaky or not. */
export interface QuarantinedRun {
  test: string;
  baseBranch?: string;
}

export interface FlakyCandidatesFile {
  schemaVersion: number;
  candidates: FlakyCandidate[];
  quarantined?: QuarantinedRun[];
}

export interface QuarantinedTest {
  test: string;
  /** Runs in the window the test ran in. */
  runs: number;
  /** Of those, the runs it failed all attempts in: a broken test rather than a flaky one. */
  failedRuns: number;
  /** The rest of the runs it passed only on a retry in. Neither means the tag can likely go. */
  flakyRuns: number;
}

/** Run metadata the collector attaches to every candidate it reads. */
export interface RunInfo {
  id: number;
  runNumber: number;
  headSha: string;
  event: string;
  createdAt: string;
  htmlUrl: string;
}

export interface AggregatedTest {
  test: string;
  /** How many times the test was forwarded as a flaky candidate in the window. */
  occurrences: number;
  /** Occurrences that passed on a retry — genuinely flaky. */
  flakyConfirmed: number;
  /** Occurrences that failed all attempts — more likely a real regression. */
  failedAllAttempts: number;
  /** Distinct head commits the test flaked on. The strongest flakiness signal. */
  distinctShas: number;
  jobs: string[];
  themes: string[];
  platforms: string[];
  firstSeen: string;
  lastSeen: string;
  runUrls: string[];
}

export interface FlakyTestsReport {
  succeeded: boolean;
  error?: string;
  generatedAt: string;
  windowHours: number;
  branch: string;
  from: string;
  to: string;
  repo: string;
  workflow: string;
  artifact: string;
  runsScanned: number;
  runsWithCandidates: number;
  runsUnreadable: number;
  totalCandidates: number;
  /** True when `tests` was capped, so the report is not the full picture. */
  truncated: boolean;
  tests: AggregatedTest[];
  quarantined: QuarantinedTest[];
}
