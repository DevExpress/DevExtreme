import fs from 'node:fs';
import path from 'node:path';
import type {
  FullConfig, Reporter, Suite, TestCase,
} from '@playwright/test/reporter';
import { DEFAULT_THEME, readEnv } from '../helpers/const';

// The shape tools/flaky-test-reporter reads (FlakyCandidate there).
interface FlakyCandidate {
  test: string;
  sourceJob: string;
  theme: string;
  componentFolder: string;
  timezone: string;
  platform: string;
  verdict: 'passed';
  baseBranch?: string;
}

interface FlakyReporterOptions {
  outputFile: string;
}

// The title path starts with the root suite and the project; the file path that follows keeps two
// tests with the same title apart.
const getTestName = (test: TestCase): string => test.titlePath().slice(2).join(' › ');

const escapeWorkflowCommand = (value: string): string => value
  .replace(/%/g, '%25')
  .replace(/\r/g, '%0D')
  .replace(/\n/g, '%0A');

// A flaky test does not fail the job, so the annotation is what the PR author sees of it.
const annotateFlaky = (name: string): void => {
  if (process.env.GITHUB_ACTIONS === 'true') {
    process.stdout.write(`::warning title=Flaky test::${escapeWorkflowCommand(`${name} passed only on a retry.`)}\n`);
  }
};

export default class FlakyReporter implements Reporter {
  private outputFile: string;

  private rootSuite?: Suite;

  constructor({ outputFile }: FlakyReporterOptions) {
    this.outputFile = outputFile;
  }

  onBegin(config: FullConfig, suite: Suite): void {
    // The same base the built-in reporters resolve their output paths against.
    this.outputFile = path.resolve(path.dirname(config.configFile ?? ''), this.outputFile);
    this.rootSuite = suite;
  }

  onEnd(): void {
    const baseBranch = readEnv(process.env.FLAKY_REPORT_BASE_BRANCH, '').replace(/^refs\/heads\//, '') || undefined;
    const context = {
      sourceJob: readEnv(process.env.FLAKY_REPORT_JOB, ''),
      theme: readEnv(process.env.THEME, DEFAULT_THEME),
      componentFolder: readEnv(process.env.FLAKY_REPORT_COMPONENT_FOLDER, ''),
      timezone: readEnv(process.env.TIMEZONE, ''),
      platform: '',
      baseBranch,
    };

    const candidates = (this.rootSuite?.allTests() ?? [])
      .filter((test) => test.outcome() === 'flaky')
      .map((test): FlakyCandidate => {
        const name = getTestName(test);
        annotateFlaky(name);
        return { test: name, ...context, verdict: 'passed' };
      });

    if (candidates.length > 0) {
      fs.mkdirSync(path.dirname(this.outputFile), { recursive: true });
      fs.writeFileSync(this.outputFile, `${JSON.stringify({ candidates }, null, 2)}\n`);
    }
  }
}
