import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  FullConfig, Reporter, Suite, TestResult, TestStep,
} from '@playwright/test/reporter';

interface EtalonCollectorOptions {
  outputDir: string;
  repositoryRoot: string;
}

// A failed screenshot comparison of one attempt, read from its attachments.
export interface Shot {
  // The attachment base: the etalon's name, or `<name>-1` for the second shot of that name.
  name: string;
  // The etalon's repository path, from the `-expected` attachment.
  etalon?: string;
  picture?: { file: string; hash: string };
  settled: boolean;
}

export type Attempt = Shot[];

// One test: its repetitions (`--repeat-each`), each with its attempts in retry order.
export interface TestRecord {
  title: string;
  // The folder of its test file. The snapshot path template places the etalons by it, so two
  // folders can each have an etalon of one name.
  folder?: string;
  repetitions: Attempt[][];
  // Its shots by etalon name, without `.png`: the most shots of that name one attempt took.
  shots?: Map<string, number>;
  // The names of its shots that matched their etalon in some attempt.
  matched?: Set<string>;
}

// A screenshot comparison, read from its step.
export interface Comparison {
  // The etalon's name, without `.png`.
  name: string;
  matched: boolean;
}

// An etalon that more than one shot compares with.
export interface SharedEtalon {
  // The etalon's name, with `.png`.
  name: string;
  // The tests that take it; a test that takes it more than once in an attempt says how many times.
  tests: string[];
}

export interface NamedShot {
  shot: string;
  test: string;
  reason: string;
}

export interface Decision {
  // The etalon's repository path → the picture to collect for it.
  collected: Map<string, string>;
  named: NamedShot[];
}

export interface ReportInput {
  collected: number;
  outputDir: string;
  // The command that applies the collected etalons, for a run outside GitHub Actions.
  applyCommand?: string;
  named: NamedShot[];
  shared: SharedEtalon[];
  errors: string[];
}

export interface ReportEnvironment {
  githubActions: boolean;
  stepSummary?: string;
  write: (text: string) => void;
}

const SUFFIXES = ['-expected.png', '-actual.png', '-previous.png'];
const SUMMARY_ROWS = 500;
const SUMMARY_ERRORS = 10;
// The line formatMatcherMessage adds when the matcher timed out.
const TIMED_OUT = /^Timeout: +\d+ms$/m;
// The matcher text of a comparison's step; callMatcherAsStep titles the step `Expect "<text>"`,
// the text escaped as a JSON string.
const COMPARISON = /^(?:soft )?toHaveScreenshot\((.+)\)$/;

const sha256 = (file: string): string => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

const sameBytes = (a: string, b: string): boolean => fs.readFileSync(a).equals(fs.readFileSync(b));

const errorMessage = (error: unknown): string => (
  error instanceof Error ? error.message : String(error)
);

const isFirst = (shot: Shot): boolean => shot.etalon?.endsWith(`/${shot.name}.png`) ?? false;

const escapeWorkflowCommand = (value: string): string => value
  .replace(/%/g, '%25')
  .replace(/\r/g, '%0D')
  .replace(/\n/g, '%0A');

const escapeTableCell = (value: string): string => value.replace(/[\\|]/g, '\\$&').replace(/\s*\n\s*/g, ' ');

// One shell word; inside single quotes only a quote needs care.
export const shellWord = (value: string): string => (
  /^[\w./-]+$/.test(value) ? value : `'${value.replaceAll("'", "'\\''")}'`
);

const suffixOf = (name: string): string | undefined => SUFFIXES
  .find((candidate) => name.endsWith(candidate));

// The shots whose matcher timed out. With a picture, it never got two equal frames in a row;
// after a single mismatching frame it attaches no -previous, so the error of the shot's step is
// the only sign. Without a picture, the screenshot could not be taken.
function timedOutShots(steps: TestStep[], shots = new Set<string>()): Set<string> {
  steps.forEach((step) => {
    if (TIMED_OUT.test(step.error?.message ?? '')) {
      step.attachments.forEach(({ name }) => {
        const suffix = suffixOf(name);
        if (suffix) {
          shots.add(name.slice(0, -suffix.length));
        }
      });
    }
    timedOutShots(step.steps, shots);
  });
  return shots;
}

const matcherText = (title: string): string => {
  try {
    return String(JSON.parse(title.slice('Expect '.length)));
  } catch {
    return '';
  }
};

// The etalon a shot of the test compares with.
const etalonOf = (test: TestRecord, name: string): string => `${test.folder ?? ''}\u0000${name}`;

// The screenshot comparisons of an attempt, in the order they ran. A match leaves no attachment,
// only a step without an error.
export function comparisons(steps: TestStep[], found: Comparison[] = []): Comparison[] {
  steps.forEach((step) => {
    const comparison = step.category === 'expect' && step.title.startsWith('Expect "')
      ? COMPARISON.exec(matcherText(step.title))
      : null;
    if (comparison) {
      found.push({ name: path.basename(comparison[1], '.png'), matched: !step.error });
    }
    comparisons(step.steps, found);
  });
  return found;
}

// The etalons that more than one shot compares with: shots of several tests, or two shots of one
// attempt. Each shot needs an etalon of its own.
export function sharedEtalons(tests: TestRecord[]): SharedEtalon[] {
  const takers = new Map<string, { name: string; users: { title: string; count: number }[] }>();
  tests.forEach((test) => {
    test.shots?.forEach((count, name) => {
      const etalon = etalonOf(test, name);
      const { users } = takers.get(etalon) ?? { users: [] };
      takers.set(etalon, { name, users: [...users, { title: test.title, count }] });
    });
  });
  return [...takers.values()]
    .filter(({ users }) => users.length > 1 || users[0].count > 1)
    .map(({ name, users }) => ({
      name: `${name}.png`,
      tests: users.map(({ title, count }) => (count > 1 ? `${title} (${count} shots)` : title)),
    }));
}

export function readAttempt(result: TestResult, repositoryRoot: string): Attempt {
  const parts = new Map<string, { expected?: string; actual?: string; previous?: boolean }>();
  const timedOut = timedOutShots(result.steps);

  result.attachments.forEach(({ name, path: file }) => {
    const suffix = suffixOf(name);
    if (!file || !suffix) {
      return;
    }
    const base = name.slice(0, -suffix.length);
    const part = parts.get(base) ?? {};
    if (suffix === '-expected.png') {
      part.expected = file;
    } else if (suffix === '-actual.png') {
      part.actual = file;
    } else {
      part.previous = true;
    }
    parts.set(base, part);
  });

  const shots: Attempt = [];
  parts.forEach(({ expected, actual, previous }, name) => {
    const settled = !previous && !(actual && timedOut.has(name));
    // handleMissing writes one buffer to both files. A shot that never settled can end on a frame
    // equal to the etalon, which is why it does not count as missing.
    if (settled && expected && actual && sameBytes(expected, actual)) {
      return;
    }
    shots.push({
      name,
      etalon: expected && path.relative(repositoryRoot, expected).split(path.sep).join('/'),
      picture: actual ? { file: actual, hash: sha256(actual) } : undefined,
      settled,
    });
  });

  return shots;
}

export function decide(tests: TestRecord[]): Decision {
  const collected = new Map<string, string>();
  const named: NamedShot[] = [];
  const failingTests = new Map<string, Set<TestRecord>>();
  const matched = new Set(tests.flatMap((test) => [...test.matched ?? []]
    .map((name) => etalonOf(test, name))));

  tests.forEach((test) => {
    test.repetitions.flat(2).filter(isFirst).forEach(({ etalon }) => {
      const failing = failingTests.get(etalon!) ?? new Set<TestRecord>();
      failing.add(test);
      failingTests.set(etalon!, failing);
    });
  });

  failingTests.forEach((failingSet, etalon) => {
    const failing = [...failingSet];
    const firstShotIn = (attempt: Attempt): Shot | undefined => attempt
      .find((shot) => shot.etalon === etalon && isFirst(shot));
    const shots = failing.flatMap((test) => test.repetitions.flat().map(firstShotIn));
    const oneAttempt = failing.some((test) => test.repetitions.flat().length < 2);
    const hashes = new Set(shots.map((shot) => shot?.picture?.hash));

    if (!oneAttempt && hashes.size === 1 && shots.every((shot) => shot?.settled && shot.picture)) {
      // A shot of the etalon that matched, in another test or later in this one: the picture would
      // break it. The failing tests share the etalon, so they share the folder.
      if (matched.has(etalonOf(failing[0], path.basename(etalon, '.png')))) {
        named.push({ shot: etalon, test: failing[0].title, reason: 'another shot matched it' });
      } else {
        collected.set(etalon, shots[0]!.picture!.file);
      }
      return;
    }

    // Only a failure the run shows is named: a shot that matched in its last attempt has a right
    // etalon.
    const shown = failing.find((test) => test.repetitions
      .some((attempts) => attempts.length > 0 && firstShotIn(attempts[attempts.length - 1])));
    if (!shown) {
      return;
    }

    let reason = 'attempts differ';
    if (shots.some((shot) => shot && !shot.settled)) {
      reason = 'not settled';
    } else if (oneAttempt) {
      reason = 'one attempt';
    } else if (shots.some((shot) => !shot?.picture)) {
      reason = 'an attempt without a picture';
    }
    named.push({ shot: etalon, test: shown.title, reason });
  });

  const seen = new Set<string>();
  tests.forEach((test) => {
    test.repetitions.forEach((attempts) => {
      (attempts[attempts.length - 1] ?? []).forEach((shot) => {
        const reason = shot.etalon === undefined
          ? 'not settled'
          : !isFirst(shot) && `repeated shot of ${path.basename(shot.etalon, '.png')}`;
        const key = `${shot.name}\u0000${test.title}`;
        if (reason && !seen.has(key)) {
          seen.add(key);
          named.push({ shot: shot.name, test: test.title, reason });
        }
      });
    });
  });

  return { collected, named };
}

export function report(
  {
    collected, outputDir, applyCommand, named, shared, errors,
  }: ReportInput,
  { githubActions, stepSummary, write }: ReportEnvironment,
): void {
  const failed = collected > 0 || named.length > 0 || errors.length > 0;
  if (!failed && shared.length === 0) {
    return;
  }

  const lines: string[] = [];
  // First, so that the run shows them until they are gone, whatever else it collects.
  if (shared.length > 0) {
    lines.push(`Shared etalons (${shared.length}): each shot needs an etalon of its own.`);
    shared.forEach(({ name, tests }) => lines.push(`  ${name}`, ...tests.map((test) => `    ${test}`)));
  }
  if (failed) {
    lines.push(`Etalons: ${collected} collected into ${path.relative(process.cwd(), outputDir) || '.'}.`);
  }
  // On CI the files go to the playwright-etalons artifact instead.
  if (collected > 0 && applyCommand && !githubActions) {
    lines.push(`  Apply them: ${applyCommand}`);
  }
  if (named.length > 0) {
    lines.push(`Etalons not collected (${named.length}):`);
    named.forEach(({ shot, test, reason }) => lines.push(`  ${shot}: ${reason}`, `    ${test}`));
  }
  errors.forEach((error) => lines.push(`Etalon collection failed: ${error}`));
  write(`${lines.join('\n')}\n`);

  const notCollectedShown = named.length > 0 || errors.length > 0;
  if (!githubActions || (!notCollectedShown && shared.length === 0)) {
    return;
  }

  // One warning per kind and job: a step keeps 10 of them, too few to name every shot of a Chrome
  // bump.
  const warnings: string[] = [];
  if (shared.length > 0) {
    warnings.push(`::warning title=Shared etalons::${escapeWorkflowCommand(`${shared.length} ${shared.length === 1 ? 'etalon is' : 'etalons are'} shared by more than one shot; the job summary lists them.`)}`);
  }
  // An error can come before the shots are named, so the count is given only when there is one.
  const notCollected = named.length > 0
    ? `${named.length} failed ${named.length === 1 ? 'shot was' : 'shots were'} not collected; the job summary lists them.`
    : '';
  const incomplete = 'The playwright-etalons artifact may miss this job\'s etalons.';
  if (errors.length > 0) {
    warnings.push(`::warning title=Etalon collection failed::${escapeWorkflowCommand([`${errors[0]}.`, incomplete, notCollected].filter(Boolean).join(' '))}`);
  } else if (named.length > 0) {
    warnings.push(`::warning title=Etalons not collected::${escapeWorkflowCommand(notCollected)}`);
  }
  write(`${warnings.join('\n')}\n`);

  if (!stepSummary) {
    return;
  }

  const summary: string[] = [];
  if (shared.length > 0) {
    summary.push('## Shared etalons', '', 'Each shot needs an etalon of its own.', '', '| Etalon | Tests |', '|---|---|');
    shared.slice(0, SUMMARY_ROWS).forEach(({ name, tests }) => {
      summary.push(`| ${escapeTableCell(name)} | ${tests.map(escapeTableCell).join('<br>')} |`);
    });
    if (shared.length > SUMMARY_ROWS) {
      summary.push('', `And ${shared.length - SUMMARY_ROWS} more; the job log lists them.`);
    }
    summary.push('');
  }
  if (notCollectedShown) {
    summary.push('## Etalons not collected', '');
  }
  if (errors.length > 0) {
    summary.push(`**Etalon collection failed.** ${incomplete}`, '');
    errors.slice(0, SUMMARY_ERRORS).forEach((error) => summary.push(`- ${escapeTableCell(error)}`));
    if (errors.length > SUMMARY_ERRORS) {
      summary.push(`- And ${errors.length - SUMMARY_ERRORS} more; the job log lists them.`);
    }
    summary.push('');
  }
  if (named.length > 0) {
    summary.push('| Etalon | Test | Reason |', '|---|---|---|');
    named.slice(0, SUMMARY_ROWS).forEach(({ shot, test, reason }) => {
      summary.push(`| ${escapeTableCell(shot)} | ${escapeTableCell(test)} | ${escapeTableCell(reason)} |`);
    });
    if (named.length > SUMMARY_ROWS) {
      summary.push('', `And ${named.length - SUMMARY_ROWS} more; the job log lists them.`);
    }
  }
  fs.appendFileSync(stepSummary, `${summary.join('\n')}\n`);
}

// Collects the etalons of the shots that failed the same way in every attempt, at their repository
// paths, so that their e2e or apps folder can be applied as it is.
export default class EtalonCollector implements Reporter {
  private readonly options: EtalonCollectorOptions;

  private configDir = '';

  private outputDir = '';

  private repositoryRoot = '';

  private rootSuite?: Suite;

  private beginError?: string;

  constructor(options: EtalonCollectorOptions) {
    this.options = options;
  }

  onBegin(config: FullConfig, suite: Suite): void {
    this.rootSuite = suite;
    try {
      // The same base the built-in reporters resolve their output paths against.
      this.configDir = path.dirname(config.configFile ?? '');
      this.outputDir = path.resolve(this.configDir, this.options.outputDir);
      this.repositoryRoot = path.resolve(this.configDir, this.options.repositoryRoot);
      fs.rmSync(this.outputDir, { recursive: true, force: true });
    } catch (error) {
      this.beginError = errorMessage(error);
    }
  }

  onEnd(): void {
    const errors: string[] = [];
    let collected = 0;
    // The top folder of the repository the etalons lie in, the folder apply-etalons takes: e2e/, or
    // apps/ for the demos.
    let topFolder = '';
    let named: NamedShot[] = [];
    let shared: SharedEtalon[] = [];

    if (this.beginError) {
      errors.push(this.beginError);
    } else {
      try {
        const tests = new Map<string, Required<TestRecord>>();
        this.rootSuite?.allTests().forEach((test) => {
          // The title path leaves out the repetition, so the repetitions of a test group together.
          const key = test.titlePath().join('\u0000');
          const record: Required<TestRecord> = tests.get(key) ?? {
            title: test.titlePath().slice(2).join(' › '),
            folder: path.dirname(test.location.file),
            repetitions: [],
            shots: new Map(),
            matched: new Set(),
          };
          const attempts = test.results.map((result) => readAttempt(result, this.repositoryRoot));
          record.repetitions.push(attempts);
          test.results.forEach((result) => {
            const counts = new Map<string, number>();
            comparisons(result.steps).forEach(({ name, matched }) => {
              counts.set(name, (counts.get(name) ?? 0) + 1);
              if (matched) {
                record.matched.add(name);
              }
            });
            counts.forEach((count, name) => {
              record.shots.set(name, Math.max(count, record.shots.get(name) ?? 0));
            });
          });
          tests.set(key, record);
        });

        shared = sharedEtalons([...tests.values()]);
        const decision = decide([...tests.values()]);
        named = decision.named;
        decision.collected.forEach((picture, etalon) => {
          if (etalon.startsWith('..') || path.isAbsolute(etalon)) {
            errors.push(`${etalon} is outside the repository`);
            return;
          }
          try {
            const target = path.join(this.outputDir, etalon);
            fs.mkdirSync(path.dirname(target), { recursive: true });
            fs.copyFileSync(picture, target);
            collected += 1;
            [topFolder] = etalon.split('/');
          } catch (error) {
            errors.push(`${etalon}: ${errorMessage(error)}`);
          }
        });
      } catch (error) {
        errors.push(errorMessage(error));
      }
    }

    // pnpm runs the script from the package folder, the config's; the container sees another
    // absolute path than the host.
    const folder = path.relative(this.configDir, path.join(this.outputDir, topFolder));
    const applyCommand = `pnpm run apply-etalons ${shellWord(folder)}`;

    try {
      report({
        collected, outputDir: this.outputDir, applyCommand, named, shared, errors,
      }, {
        githubActions: process.env.GITHUB_ACTIONS === 'true',
        stepSummary: process.env.GITHUB_STEP_SUMMARY,
        write: (text) => process.stdout.write(text),
      });
    } catch (error) {
      // A reporter that throws fails the run; the collection must never change the run's result.
      process.stdout.write(`Etalon collection failed: ${errorMessage(error)}\n`);
    }
  }
}
