import fs from 'node:fs';
import path from 'node:path';
import yargs from 'yargs';

export interface CommonArgs {
  repo: string;
  artifact: string;
  windowHours: number;
  outJson: string;
  outMarkdown: string;
  maxChars?: number;
}

/** A parser with the options every report takes; each report adds its own. */
export function createParser(argv: string[]) {
  // `pnpm run <script> -- --flag` forwards the separator itself, and yargs would then read
  // every option as a positional. Drop it so the tool parses the same however it is invoked.
  const args = argv[0] === '--' ? argv.slice(1) : argv;

  return (
    yargs(args)
      .strict()
      .version(false)
      .help(false)
      // Throw instead of calling process.exit, so a bad invocation is reported through the
      // single error path of the entry point. The fail handler also stops yargs dumping its
      // usage to stderr, which that error path would then repeat.
      .exitProcess(false)
      .fail((message, error) => {
        throw error ?? new Error(message);
      })
      .option('repo', { type: 'string', demandOption: true, nargs: 1 })
      .option('artifact', { type: 'string', demandOption: true, nargs: 1 })
      .option('window-hours', { type: 'number', demandOption: true, nargs: 1 })
      .option('out-json', { type: 'string', demandOption: true, nargs: 1 })
      .option('out-markdown', { type: 'string', demandOption: true, nargs: 1 })
      // Several reports go into one issue body, and together they must stay within its size limit.
      .option('max-chars', { type: 'number', nargs: 1 })
  );
}

export function checkCommonArgs(args: CommonArgs): void {
  if (!Number.isFinite(args.windowHours) || args.windowHours <= 0) {
    throw new Error(`--window-hours must be a positive number, got: ${args.windowHours}`);
  }
  if (args.maxChars !== undefined && (!Number.isInteger(args.maxChars) || args.maxChars <= 0)) {
    throw new Error(`--max-chars must be a positive integer, got: ${args.maxChars}`);
  }
}

export function readToken(): string {
  const token = process.env.GITHUB_TOKEN;

  if (!token) {
    throw new Error('GITHUB_TOKEN is not set');
  }
  return token;
}

export function writeOutput(outPath: string, contents: string, label: string): void {
  const resolved = path.resolve(outPath);
  fs.mkdirSync(path.dirname(resolved), { recursive: true });
  fs.writeFileSync(resolved, contents);
  console.log(`${label} written to: ${resolved}`);
}
