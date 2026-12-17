import { parseArgs } from './main';

const flags = [
  '--repo',
  'o/r',
  '--artifact',
  'lost-runners',
  '--window-hours',
  '72',
  '--out-json',
  'report.json',
  '--out-markdown',
  'report.md',
];

describe('parseArgs', () => {
  it('parses the flags', () => {
    expect(parseArgs(['--', ...flags, '--max-chars', '4000'])).toMatchObject({
      repo: 'o/r',
      artifact: 'lost-runners',
      windowHours: 72,
      outJson: 'report.json',
      outMarkdown: 'report.md',
      maxChars: 4000,
    });
  });

  it('keeps the default heading unless given', () => {
    expect(parseArgs(flags).title).toBe('Lost Runners');
    expect(parseArgs([...flags, '--title', 'Runners']).title).toBe('Runners');
  });

  it('rejects a flag of the flaky tests report', () => {
    expect(() => parseArgs([...flags, '--workflow', 'w.yml'])).toThrow();
  });

  it('rejects a missing required flag', () => {
    expect(() => parseArgs(['--repo', 'o/r'])).toThrow(/Missing required argument/i);
  });
});
