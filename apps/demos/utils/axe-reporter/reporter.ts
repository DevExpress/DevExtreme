import mustache from 'mustache';
import { join } from 'path';
import {
  writeFileSync,
  readFileSync,
  mkdirSync,
  existsSync,
} from 'fs';
import type AxeBuilder from '@axe-core/playwright';

type AxeResults = Awaited<ReturnType<AxeBuilder['analyze']>>;

type AxeViolation = AxeResults['violations'][number];

type ReportedNode = Pick<AxeViolation['nodes'][number], 'html' | 'target' | 'failureSummary'>;

type ReportedViolation = Pick<AxeViolation, 'id' | 'impact' | 'tags' | 'description' | 'helpUrl'> & {
  nodes: ReportedNode[];
};

const reportDir = './testing/artifacts/axe-reports';
const template = readFileSync(join(__dirname, 'template.md'), { encoding: 'utf8' });

function replaceBase64(html: string): string {
  return html.replace(/data:image\/png;base64.+"/, '..."');
}

function simplifyResults(r: AxeResults): ReportedViolation[] {
  return r.violations.map(({
    id, impact, tags, description, helpUrl, nodes,
  }) => ({
    id,
    impact,
    tags,
    description,
    helpUrl,
    nodes: nodes.map(({ html, target, failureSummary }) => ({
      html: replaceBase64(html),
      target,
      failureSummary,
    })),
  }));
}

export function createMdReport({ testName, results }: { testName: string; results: AxeResults }): void {
  const mdString = mustache?.render(template, { testName, results: simplifyResults(results) }) || '';

  if (!existsSync(reportDir)) {
    mkdirSync(reportDir, { recursive: true });
  }

  writeFileSync(join(reportDir, `${testName}.md`), mdString);
}
