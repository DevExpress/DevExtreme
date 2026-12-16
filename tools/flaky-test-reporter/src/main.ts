import { CommonArgs, checkCommonArgs, createParser, readToken, writeOutput } from './cli';
import { DEFAULT_TITLE, renderMarkdown } from './markdown';
import { CollectOptions, MAX_TESTS, buildFailedReport, collect } from './report';
import { FlakyTestsReport } from './types';

export interface CliArgs extends CommonArgs {
  workflow: string;
  branch: string;
  title: string;
  maxTests: number;
}

export function parseArgs(argv: string[]): CliArgs {
  return (
    createParser(argv)
      .option('workflow', { type: 'string', demandOption: true, nargs: 1 })
      .option('branch', { type: 'string', demandOption: true, nargs: 1 })
      // Each report in the issue body needs its own heading.
      .option('title', { type: 'string', default: DEFAULT_TITLE, nargs: 1 })
      .option('max-tests', { type: 'number', default: MAX_TESTS, nargs: 1 })
      .parseSync()
  );
}

export async function runCli(argv: string[] = process.argv.slice(2)): Promise<FlakyTestsReport> {
  const args = parseArgs(argv);
  const token = readToken();

  checkCommonArgs(args);
  if (!Number.isInteger(args.maxTests) || args.maxTests <= 0) {
    throw new Error(`--max-tests must be a positive integer, got: ${args.maxTests}`);
  }

  const options: CollectOptions = {
    repo: args.repo,
    workflow: args.workflow,
    artifact: args.artifact,
    branch: args.branch,
    windowHours: args.windowHours,
    token,
    maxTests: args.maxTests,
  };

  // Never fail for data reasons: a broken sweep still writes a report saying so, so the
  // repository check it feeds keeps running.
  let report: FlakyTestsReport;
  try {
    report = await collect(options);
  } catch (error) {
    console.error(`Collection failed: ${error instanceof Error ? error.message : String(error)}`);
    report = buildFailedReport(options, error);
  }

  writeOutput(args.outJson, `${JSON.stringify(report, null, 2)}\n`, 'Report');
  writeOutput(
    args.outMarkdown,
    `${renderMarkdown(report, args.title, args.maxChars)}\n`,
    'Markdown',
  );
  console.log(
    `Found ${report.tests.length} flaky test(s) in ${report.runsWithCandidates} of ${report.runsScanned} scanned run(s)`
      + ` (${report.totalCandidates} occurrence(s)`
      + (report.runsUnreadable > 0 ? `, ${report.runsUnreadable} run(s) unreadable` : '')
      + (report.truncated ? ', list truncated' : '')
      + ')',
  );

  return report;
}

if (require.main === module) {
  runCli().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
