import { AggregatedTest, FlakyTestsReport } from './types';

/**
 * A candidate that passed on a retry is genuinely flaky. One that failed every attempt is
 * far more likely a real regression, so the two are never summed into one number.
 */
function countConfirmed(report: FlakyTestsReport): number {
  return report.tests.filter((test) => test.flakyConfirmed > 0).length;
}

function buildStatus(report: FlakyTestsReport): string {
  if (!report.succeeded) {
    return `⚠️ collection failed: ${report.error ?? 'unknown error'}`;
  }
  if (report.tests.length === 0) {
    return `✅ no flaky candidates in ${report.windowHours}h`;
  }
  const confirmed = countConfirmed(report);
  const regressions = report.tests.length - confirmed;
  // Saying "0 flaky" while candidates failed every attempt reads like a clean window, when
  // in fact those are the likely regressions.
  const parts = [`${confirmed} flaky`];
  if (regressions > 0) {
    parts.push(`${regressions} failed every attempt`);
  }

  return `⚠️ ${parts.join(', ')} in ${report.windowHours}h (${report.totalCandidates} occurrence(s))`;
}

function formatList(values: string[]): string {
  return values.length > 0 ? values.join(', ') : '—';
}

export const DETAILS_SUMMARY = '\u2022\u2022\u2022';

/** Run pages are addressed by id, which is the last segment of the run URL. */
function runLink(url: string): string {
  const id = url.split('/').pop() ?? url;
  return `[#${id}](${url})`;
}

function renderTest(test: AggregatedTest): string[] {
  return [
    ``,
    `#### \`${test.test}\``,
    ``,
    // Collapsed so a long candidate list stays scannable - the headings alone are the summary.
    `<details>`,
    `<summary>${DETAILS_SUMMARY}</summary>`,
    ``,
    `| Occurrences | Flaky | Failed all attempts | Distinct commits |`,
    `|---|---|---|---|`,
    `| ${test.occurrences} | ${test.flakyConfirmed} | ${test.failedAllAttempts} | ${test.distinctShas} |`,
    ``,
    `**First seen:** ${test.firstSeen} · **Last seen:** ${test.lastSeen}`,
    `**Jobs:** ${formatList(test.jobs)}`,
    `**Themes:** ${formatList(test.themes)}`,
    `**Platforms:** ${formatList(test.platforms)}`,
    // One link per run, not per occurrence: a single run can flag the same test in
    // several matrix jobs, so occurrences >= runs.
    `**Runs:**`,
    ``,
    ...test.runUrls.map((url) => `- ${runLink(url)}`),
    ``,
    `</details>`,
  ];
}

export const DEFAULT_TITLE = 'Flaky Test Candidates';

function leftOutNote(count: number): string {
  return `**Note:** ${count} more test(s) left out to keep the issue within its size limit.`;
}

/**
 * How many entries fit into maxChars together with the header. The entries come most
 * important first, so the ones that do not fit are dropped from the end, and a note says how many.
 */
export function countFitting(
  header: string[],
  entries: string[],
  maxChars: number,
  note: (leftOut: number) => string,
): number {
  const fits = (lines: string[]): boolean => lines.join('\n').length <= maxChars;

  if (fits([...header, ...entries])) {
    return entries.length;
  }
  if (!fits([...header, note(entries.length)])) {
    throw new Error(`--max-chars ${maxChars} leaves no room for the report's heading`);
  }
  let shown = entries.length - 1;
  while (
    shown > 0
    && !fits([...header, note(entries.length - shown), ...entries.slice(0, shown)])
  ) {
    shown -= 1;
  }
  return shown;
}

/** The report stays within maxChars, leaving out the tests that do not fit. */
export function renderMarkdown(
  report: FlakyTestsReport,
  title = DEFAULT_TITLE,
  maxChars = Number.POSITIVE_INFINITY,
): string {
  const parts = [
    `## ${title}`,
    ``,
    `**Status:** ${buildStatus(report)}`,
    `**Window:** ${report.windowHours}h (${report.from} → ${report.to})`,
    `**Runs Scanned:** ${report.runsScanned} (${report.runsWithCandidates} with candidates)`,
  ];

  if (report.runsUnreadable > 0) {
    parts.push(`**Runs Unreadable:** ${report.runsUnreadable}`);
  }
  if (report.truncated) {
    parts.push(`**Note:** the test list was capped — more tests flaked than listed.`);
  }

  const entries = report.tests.map((test) => renderTest(test).join('\n'));
  const shown = countFitting(parts, entries, maxChars, leftOutNote);
  if (shown < entries.length) {
    parts.push(leftOutNote(entries.length - shown));
  }

  return [...parts, ...entries.slice(0, shown)].join('\n');
}
