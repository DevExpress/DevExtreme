import { DETAILS_SUMMARY, countFitting } from '../markdown';
import { lostAt } from './report';
import { LostRunnersRecord, LostRunnersReport } from './types';

export const DEFAULT_TITLE = 'Lost Runners';

function buildStatus(report: LostRunnersReport): string {
  if (!report.succeeded) {
    return `⚠️ collection failed: ${report.error ?? 'unknown error'}`;
  }
  if (report.jobs === 0) {
    return `✅ no lost runners in ${report.windowHours}h`;
  }
  return `⚠️ ${report.jobs} job(s) in ${report.runs} run(s) lost their runner in ${report.windowHours}h`;
}

function formatCounts(counts: Record<string, number>): string {
  return Object.entries(counts)
    .sort(([nameA, a], [nameB, b]) => b - a || nameA.localeCompare(nameB))
    .map(([name, count]) => `${name} ${count}`)
    .join(', ');
}

function renderTotals(report: LostRunnersReport): string[] {
  return [
    `**Reruns:** ${formatCounts(report.reruns)}`,
    ...(Object.keys(report.skipReasons).length > 0
      ? [`**Skipped Because:** ${formatCounts(report.skipReasons)}`]
      : []),
    `**Runners:** ${formatCounts(report.runnerLabels)}`,
    `**Job Conclusions:** ${formatCounts(report.conclusions)}`,
    `**Runner Shut Down:** ${report.shutdowns} of ${report.jobs} job(s)`,
  ];
}

function renderTable(report: LostRunnersReport): string[] {
  return [
    ``,
    `| Workflow | Lost jobs | Runs | Last seen |`,
    `|---|---|---|---|`,
    ...report.workflows.map(
      ({ workflow, jobs, runs, lastSeen }) => `| ${workflow} | ${jobs} | ${runs} | ${lastSeen} |`,
    ),
  ];
}

function renderRecord(record: LostRunnersRecord): string {
  const { run } = record;
  const attempt = run.attempt > 1 ? `, attempt ${run.attempt}` : '';
  const reason = record.skipReason ? ` (${record.skipReason})` : '';

  return [
    `- [${run.workflow} #${run.id}${attempt}](${run.url})`,
    `${record.jobs.length} job(s)`,
    `rerun: ${record.rerun}${reason}`,
    lostAt(record),
  ].join(' · ');
}

function leftOutNote(count: number): string {
  return `**Note:** ${count} more run(s) left out to keep the issue within its size limit.`;
}

/** The report stays within maxChars, leaving out the oldest runs that do not fit. */
export function renderMarkdown(
  report: LostRunnersReport,
  title = DEFAULT_TITLE,
  maxChars = Number.POSITIVE_INFINITY,
): string {
  const heading = [
    `## ${title}`,
    ``,
    `**Status:** ${buildStatus(report)}`,
    `**Window:** ${report.windowHours}h (${report.from} → ${report.to})`,
  ];

  if (report.recordsUnreadable > 0) {
    heading.push(`**Records Unreadable:** ${report.recordsUnreadable}`);
  }

  const entries = report.records.map(renderRecord);
  const hasLosses = entries.length > 0;
  const totals = hasLosses ? renderTotals(report) : [];
  const table = hasLosses ? renderTable(report) : [];
  // Collapsed so the section stays short - the table above is the summary.
  const listStart = hasLosses ? [``, `<details>`, `<summary>${DETAILS_SUMMARY}</summary>`, ``] : [];
  const listEnd = hasLosses ? [``, `</details>`] : [];

  const shown = countFitting(
    [...heading, ...totals, ...table, ...listStart, ...listEnd],
    entries,
    maxChars,
    leftOutNote,
  );
  // Above the table: a line right under a table would become its row.
  const note = shown < entries.length ? [leftOutNote(entries.length - shown)] : [];
  const list = shown > 0 ? [...listStart, ...entries.slice(0, shown), ...listEnd] : [];

  return [...heading, ...totals, ...note, ...table, ...list].join('\n');
}
