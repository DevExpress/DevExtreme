import { AggregatedTest, FlakyTestsReport, QuarantinedTest } from './types';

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

const DETAILS_SUMMARY = '\u2022\u2022\u2022';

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

function renderTagSuggestion(report: FlakyTestsReport): string[] {
  const quarantined = new Set(report.quarantined.map((test) => test.test));
  const untagged = report.tests.filter(
    (test) => test.flakyConfirmed > 0 && !quarantined.has(test.test),
  );

  if (untagged.length === 0) {
    return [];
  }

  return [
    ``,
    `<details>`,
    `<summary>Suggested \`@unstable\` tags (${untagged.length})</summary>`,
    ``,
    ...untagged.map((test) => `- \`${test.test}\``),
    ``,
    `</details>`,
  ];
}

function renderQuarantinedTest(test: QuarantinedTest): string {
  const outcomes = [
    test.failedRuns > 0 ? `failed all attempts in ${test.failedRuns}` : '',
    test.flakyRuns > 0 ? `flaked in ${test.flakyRuns}` : '',
  ].filter(Boolean);

  return outcomes.length > 0
    ? `- \`${test.test}\`: ${outcomes.join(' and ')} of ${test.runs} runs`
    : `- \`${test.test}\`: no flakes or failures in ${test.runs} runs, the tag can likely go`;
}

export function renderMarkdown(report: FlakyTestsReport): string {
  const parts = [
    `## Flaky Test Candidates`,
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

  if (report.tests.length > 0) {
    parts.push(...renderTagSuggestion(report), ...report.tests.flatMap(renderTest));
  }

  if (report.quarantined.length > 0) {
    parts.push(
      ``,
      `### Quarantined (\`@unstable\`)`,
      ``,
      ...report.quarantined.map(renderQuarantinedTest),
    );
  }

  return parts.join('\n');
}
