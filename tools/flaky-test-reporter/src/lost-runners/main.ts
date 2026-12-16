import { CommonArgs, checkCommonArgs, createParser, readToken, writeOutput } from '../cli';
import { DEFAULT_TITLE, renderMarkdown } from './markdown';
import { CollectOptions, buildFailedReport, collect } from './report';
import { LostRunnersReport } from './types';

export interface CliArgs extends CommonArgs {
  title: string;
}

export function parseArgs(argv: string[]): CliArgs {
  return createParser(argv)
    .option('title', { type: 'string', default: DEFAULT_TITLE, nargs: 1 })
    .parseSync();
}

export async function runCli(argv: string[] = process.argv.slice(2)): Promise<LostRunnersReport> {
  const args = parseArgs(argv);
  const token = readToken();

  checkCommonArgs(args);

  const options: CollectOptions = {
    repo: args.repo,
    artifact: args.artifact,
    windowHours: args.windowHours,
    token,
  };

  let report: LostRunnersReport;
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
    `Found ${report.jobs} lost job(s) in ${report.runs} run(s)`
      + (report.recordsUnreadable > 0 ? ` (${report.recordsUnreadable} record(s) unreadable)` : ''),
  );

  return report;
}

if (require.main === module) {
  runCli().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
