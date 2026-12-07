/* eslint-disable spellcheck/spell-checker */
import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const SCRIPT = 'tools/playwright/apply-etalons.mjs';
const GRID = 'e2e/playwright/tests/grid/etalons';
const EDITORS = 'e2e/playwright/tests/editors/etalons';
const DEMOS = 'apps/demos/testing/etalons';
const DEMO_GRID = 'apps/demos/testing/widgets/datagrid/etalons';
// Root reads and writes through any mode, as the container runs.
const asRoot = process.getuid?.() === 0;

let root = '';
let checkout = '';
let input = '';

const write = (base: string, relative: string, content: string): string => {
  const file = path.join(base, relative);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content);
  return file;
};

const sha256 = (content: string | Buffer): string => crypto.createHash('sha256').update(content).digest('hex');

const read = (relative: string): string => fs.readFileSync(path.join(checkout, relative), 'utf8');

// The script takes the e2e folder of the collected etalons or of the artifact.
const e2eOf = (folder: string): string => path.join(folder, 'e2e');

// The script resolves the checkout from its own path, so each case runs a copy of it.
const apply = (
  args: string[],
  cwd = path.join(checkout, 'e2e/playwright'),
): { status: number | null; stdout: string; stderr: string } => {
  const script = path.join(checkout, SCRIPT);
  const { status, stdout, stderr } = spawnSync(process.execPath, [script, ...args], {
    cwd, encoding: 'utf8', timeout: 30000,
  });
  return { status, stdout, stderr };
};

// Stands in for git status, which the container image does not have: every entry with its type,
// and a file with the hash of its content.
const snapshot = (base: string): string[] => {
  const entries: string[] = [];
  const visit = (dir: string): void => {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
      const full = path.join(dir, entry.name);
      const relative = path.relative(base, full);
      if (entry.isDirectory()) {
        entries.push(`${relative}/`);
        visit(full);
      } else if (entry.isSymbolicLink()) {
        entries.push(`${relative} -> ${fs.readlinkSync(full)}`);
      } else {
        entries.push(`${relative} ${sha256(fs.readFileSync(full))}`);
      }
    });
  };
  visit(base);
  return entries.sort();
};

const makeWritable = (dir: string): void => {
  fs.chmodSync(dir, 0o755);
  fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      makeWritable(full);
    } else if (entry.isFile()) {
      fs.chmodSync(full, 0o644);
    }
  });
};

test.beforeEach(() => {
  root = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'apply-etalons-'));
  checkout = path.join(root, 'checkout');
  input = path.join(root, 'input');
  write(checkout, SCRIPT, fs.readFileSync(path.join(__dirname, 'apply-etalons.mjs'), 'utf8'));
  write(checkout, `${GRID}/a.png`, 'a');
  write(checkout, `${GRID}/b.png`, 'b');
  write(checkout, 'e2e/playwright/tests/grid/grid.spec.ts', '');
  write(checkout, 'e2e/playwright/tests/editors/editors.spec.ts', '');
  fs.mkdirSync(input);
});

test.afterEach(() => {
  makeWritable(root);
  fs.rmSync(root, { recursive: true, force: true });
});

test('replaces, creates and reports what is up to date; a second call changes nothing', () => {
  write(input, `${GRID}/a.png`, 'a2');
  write(input, `${GRID}/b.png`, 'b');
  write(input, `${GRID}/c.png`, 'c');
  write(input, `${EDITORS}/d.png`, 'd');

  const first = apply([e2eOf(input)]);

  expect(first.status, first.stderr).toBe(0);
  expect(first.stdout).toBe([
    `Applying ${e2eOf(input)} to ${checkout}`,
    'Replaced (1):',
    `  ${GRID}/a.png`,
    'Created (2):',
    `  ${EDITORS}/d.png`,
    `  ${GRID}/c.png`,
    'Already up to date (1):',
    `  ${GRID}/b.png`,
    '',
  ].join('\n'));
  expect([`${GRID}/a.png`, `${GRID}/c.png`, `${EDITORS}/d.png`].map(read)).toEqual(['a2', 'c', 'd']);

  const applied = snapshot(checkout);
  const second = apply([e2eOf(input)]);

  expect(second.status, second.stderr).toBe(0);
  expect(second.stdout).toContain('Already up to date (4):');
  expect(second.stdout).toContain('Nothing applied.');
  expect(snapshot(checkout)).toEqual(applied);

  // Whatever its name: Finder unpacks a second copy of the artifact as `e2e 2`.
  const secondCopy = path.join(root, 'e2e 2');
  fs.cpSync(e2eOf(input), secondCopy, { recursive: true });
  const renamed = apply([secondCopy]);

  expect(renamed.status, renamed.stderr).toBe(0);
  expect(renamed.stdout).toContain('Already up to date (4):');

  // The folder that holds e2e/, as `gh run download -D` makes it.
  const wrongLevel = apply([input]);

  expect(wrongLevel.status, wrongLevel.stderr).toBe(0);
  expect(wrongLevel.stdout).toContain('  e2e/e2e/playwright/tests/grid/etalons/a.png: not an etalon path in the checkout\n');
  expect(wrongLevel.stdout).toContain('Nothing applied.');
  expect(snapshot(checkout)).toEqual(applied);
});

test('applies the apps folder of the demo etalons, whatever its name', () => {
  write(checkout, `${DEMOS}/a.png`, 'a');
  write(checkout, 'apps/demos/testing/common.spec.ts', '');
  write(checkout, 'apps/demos/testing/widgets/datagrid/datagrid.spec.ts', '');
  write(input, `${DEMOS}/a.png`, 'a2');
  write(input, `${DEMOS}/b.png`, 'b');
  write(input, `${DEMO_GRID}/c.png`, 'c');
  const misplaced = [
    'apps/demos/etalons/x.png',
    `${DEMOS}/sub/x.png`,
    'apps/demos/testing/nope/etalons/x.png',
    'apps/demos/x.png',
  ];
  misplaced.forEach((relative) => write(input, relative, 'x'));
  const apps = path.join(input, 'apps');
  const demos = path.join(checkout, 'apps/demos');

  const first = apply([apps], demos);

  expect(first.status, first.stderr).toBe(0);
  expect(first.stdout).toBe([
    `Applying ${apps} to ${checkout}`,
    'Replaced (1):',
    `  ${DEMOS}/a.png`,
    'Created (2):',
    `  ${DEMOS}/b.png`,
    `  ${DEMO_GRID}/c.png`,
    `Not applied (${misplaced.length}):`,
    ...misplaced.map((relative) => `  ${relative}: not an etalon path in the checkout`),
    '',
  ].join('\n'));
  expect([`${DEMOS}/a.png`, `${DEMOS}/b.png`, `${DEMO_GRID}/c.png`].map(read)).toEqual(['a2', 'b', 'c']);

  const secondCopy = path.join(root, 'apps 2');
  fs.cpSync(apps, secondCopy, { recursive: true });
  const renamed = apply([secondCopy], demos);

  expect(renamed.status, renamed.stderr).toBe(0);
  expect(renamed.stdout).toContain('Already up to date (3):');
  expect(renamed.stdout).toContain('Nothing applied.');
});

test('lists what is not at an etalon path, ignores other files and runs nothing', () => {
  const misplaced = [
    'e2e/playwright/tests/nope/etalons/x.png',
    'e2e/playwright/tests/grid/x.png',
    'e2e/playwright/tests/etalons/x.png',
    `${GRID}/sub/x.png`,
    `${GRID}/etalons/x.png`,
    `${GRID}/.png`,
    'e2e/playwright/x.png',
    'e2e/x.png',
  ];
  misplaced.forEach((relative) => write(input, relative, 'x'));
  const marker = path.join(root, 'ran');
  write(input, 'e2e/package.json', JSON.stringify({ scripts: { postinstall: `touch ${marker}` } }));
  fs.chmodSync(write(input, 'e2e/.husky/pre-commit', `#!/bin/sh\ntouch ${marker}\n`), 0o755);
  write(input, 'e2e/README.md', '# x');
  write(input, 'e2e/.github/workflows/x.yml', 'on: push');
  write(input, `${GRID}/notes.txt`, 'x');
  write(input, `${GRID}/a.png.txt`, 'x');
  const checkoutBefore = snapshot(checkout);
  const inputBefore = snapshot(input);

  const result = apply([e2eOf(input)]);

  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain(`Not applied (${misplaced.length}):`);
  misplaced.forEach((relative) => {
    expect(result.stdout).toContain(`  ${relative}: not an etalon path in the checkout\n`);
  });
  expect(result.stdout).toContain('Nothing applied.');
  expect(result.stdout).not.toMatch(/package\.json|pre-commit|README|x\.yml|notes|a\.png\.txt/);
  expect(snapshot(checkout)).toEqual(checkoutBefore);
  expect(snapshot(input)).toEqual(inputBefore);
  expect(fs.existsSync(marker)).toBe(false);
});

test('follows no link, in the folder or in the checkout', () => {
  const outside = write(root, 'outside/a.png', 'outside');
  write(root, 'outside-folder/c.png', 'c');
  write(root, 'outside-tests/etalons/x.png', 'x');
  fs.mkdirSync(path.join(input, GRID), { recursive: true });
  fs.symlinkSync(outside, path.join(input, GRID, 'a.png'));
  fs.symlinkSync(path.join(root, 'outside-folder'), path.join(input, GRID, 'linked'));
  fs.symlinkSync(path.join(root, 'outside-tests'), path.join(input, 'e2e/playwright/tests/linked'));
  fs.symlinkSync(path.join(checkout, 'e2e/playwright/tests/grid'), path.join(checkout, 'e2e/playwright/tests/alias'));
  fs.symlinkSync(outside, path.join(checkout, GRID, 'l.png'));
  write(input, 'e2e/playwright/tests/alias/etalons/a.png', 'a2');
  write(input, `${GRID}/l.png`, 'l');
  const checkoutBefore = snapshot(checkout);

  const result = apply([e2eOf(input)]);

  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain(`  ${GRID}/a.png: a link or a special file\n`);
  expect(result.stdout).toContain('  e2e/playwright/tests/alias/etalons/a.png: not an etalon path in the checkout\n');
  expect(result.stdout).toContain(`  ${GRID}/l.png: not an etalon path in the checkout\n`);
  expect(result.stdout).not.toMatch(/c\.png|x\.png/);
  expect(snapshot(checkout)).toEqual(checkoutBefore);
  expect(fs.readFileSync(outside, 'utf8')).toBe('outside');
});

test('lists a case clash with the checkout', () => {
  write(input, 'e2e/playwright/tests/GRID/etalons/a.png', 'x');
  const otherInput = path.join(root, 'other-input');
  write(otherInput, `${GRID}/A.png`, 'x');
  const checkoutBefore = snapshot(checkout);

  const folderClash = apply([e2eOf(input)]);
  const fileClash = apply([e2eOf(otherInput)]);

  expect(folderClash.status, folderClash.stderr).toBe(0);
  expect(folderClash.stdout).toContain('  e2e/playwright/tests/GRID/etalons/a.png: case clash\n');
  expect(fileClash.status, fileClash.stderr).toBe(0);
  expect(fileClash.stdout).toContain(`  ${GRID}/A.png: case clash\n`);
  expect(snapshot(checkout)).toEqual(checkoutBefore);
});

test('lists a case clash among new files', () => {
  write(input, `${GRID}/N.png`, 'upper');
  write(input, `${GRID}/n.png`, 'lower');
  test.skip(fs.readdirSync(path.join(input, GRID)).length < 2, 'the file system ignores case: N.png and n.png are one file');

  const result = apply([e2eOf(input)]);

  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain(`Created (1):\n  ${GRID}/N.png\n`);
  expect(result.stdout).toContain(`  ${GRID}/n.png: case clash\n`);
});

test('lists a name that the file system folds into a non-ASCII one of the checkout, file or folder, and follows no link', () => {
  const outside = write(root, 'outside.png', 'outside');
  write(checkout, `${GRID}/\u017f.png`, 'long s');
  fs.symlinkSync(outside, path.join(checkout, GRID, '\ufb01.png'));
  const outsideFolder = path.join(root, 'outside-folder');
  fs.mkdirSync(outsideFolder);
  fs.symlinkSync(outsideFolder, path.join(checkout, 'e2e/playwright/tests/editors/etalon\u017f'));
  write(input, `${GRID}/s.png`, 's');
  write(input, `${GRID}/fi.png`, 'fi');
  write(input, `${EDITORS}/d.png`, 'd');
  // Only the listing decides where the file system is case-sensitive: there both are new files.
  const folds = fs.existsSync(path.join(checkout, GRID, 's.png'));
  const checkoutBefore = snapshot(checkout);

  const result = apply([e2eOf(input)]);

  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain(folds
    ? `Not applied (3):\n  ${EDITORS}/d.png: case clash\n  ${GRID}/fi.png: case clash\n  ${GRID}/s.png: case clash\n`
    : `Created (3):\n  ${EDITORS}/d.png\n  ${GRID}/fi.png\n  ${GRID}/s.png\n`);
  expect(fs.readFileSync(outside, 'utf8')).toBe('outside');
  expect(fs.readdirSync(outsideFolder)).toEqual([]);
  expect(read(`${GRID}/\u017f.png`)).toBe('long s');
  if (folds) {
    expect(snapshot(checkout)).toEqual(checkoutBefore);
  }
});

test('lists a name outside printable ASCII and prints it escaped', () => {
  write(checkout, `${GRID}/s.png`, 's');
  // The long s lands on s.png on macOS; on Linux it would be a second file.
  write(input, `${GRID}/\u017f.png`, 'x');
  write(input, `${GRID}/caf\u00e9.png`, 'x');
  write(input, 'e2e/playwright/tests/gr\u00efd/etalons/a.png', 'x');
  // Would clear the line above and hide the rest of it.
  write(input, `${GRID}/\r\u001b[2K\u001b[1A\u001b[8m.png`, 'x');
  const checkoutBefore = snapshot(checkout);
  // An ASCII name that would print like the escaped café.png.
  write(input, `${GRID}/caf\\u{e9}.png`, 'x');

  const result = apply([e2eOf(input)]);

  expect(result.status, result.stderr).toBe(0);
  expect(result.stdout).toContain([
    'Created (1):',
    `  ${GRID}/caf\\u{5c}u{e9}.png`,
    'Not applied (4):',
    `  ${GRID}/\\u{d}\\u{1b}[2K\\u{1b}[1A\\u{1b}[8m.png: a name outside printable ASCII`,
    `  ${GRID}/caf\\u{e9}.png: a name outside printable ASCII`,
    `  ${GRID}/\\u{17f}.png: a name outside printable ASCII`,
    '  e2e/playwright/tests/gr\\u{ef}d/etalons/a.png: a name outside printable ASCII',
    '',
  ].join('\n'));
  expect(result.stdout).toMatch(/^[\x20-\x7e\n]*$/);
  expect(snapshot(checkout)).toEqual([...checkoutBefore, `${GRID}/caf\\u{e9}.png ${sha256('x')}`].sort());
});

test('finds its checkout from its own path, and reads a relative folder from the current one', () => {
  write(input, `${GRID}/a.png`, 'a2');

  const result = apply([e2eOf(path.basename(input))], root);

  expect(result.status, result.stderr).toBe(0);
  expect(read(`${GRID}/a.png`)).toBe('a2');
});

test('rejects bad arguments and writes nothing', () => {
  write(input, `${GRID}/a.png`, 'a2');
  const zip = write(root, 'playwright-etalons.zip', 'x');
  const checkoutBefore = snapshot(checkout);

  [[], [input, input], ['--help'], ['']].forEach((args) => {
    const result = apply(args);

    expect(result.status).toBe(1);
    expect(result.stderr).toBe('Usage: pnpm run apply-etalons <e2e or apps folder>\n');
  });
  [[path.join(root, 'missing'), 'ENOENT'], [zip, 'is not a folder']].forEach(([folder, error]) => {
    const result = apply([folder]);

    expect(result.status).toBe(1);
    expect(result.stderr).toContain(error);
  });
  expect(snapshot(checkout)).toEqual(checkoutBefore);
});

test('stops on an unreadable file or folder and writes nothing', () => {
  test.skip(asRoot, 'root reads through any mode');
  write(input, `${GRID}/a.png`, 'a2');
  fs.chmodSync(write(input, `${GRID}/z.png`, 'z'), 0o000);
  const checkoutBefore = snapshot(checkout);

  const unreadableFile = apply([e2eOf(input)]);

  expect(unreadableFile.status).toBe(1);
  expect(unreadableFile.stderr).toContain('EACCES');
  expect(snapshot(checkout)).toEqual(checkoutBefore);

  fs.chmodSync(path.join(input, GRID, 'z.png'), 0o644);
  write(input, `${EDITORS}/d.png`, 'd');
  fs.chmodSync(path.join(input, EDITORS), 0o000);

  const unreadableFolder = apply([e2eOf(input)]);

  expect(unreadableFolder.status).toBe(1);
  expect(unreadableFolder.stderr).toContain('EACCES');
  expect(snapshot(checkout)).toEqual(checkoutBefore);
});

test('stops at a failed write and lists what it wrote', () => {
  test.skip(asRoot, 'root writes through any mode');
  write(input, `${EDITORS}/d.png`, 'd');
  write(input, `${GRID}/c.png`, 'c');
  fs.chmodSync(path.join(checkout, GRID), 0o555);

  const result = apply([e2eOf(input)]);

  expect(result.status).toBe(1);
  expect(result.stdout).toContain(`Written before the error (1):\n  ${EDITORS}/d.png\n`);
  expect(result.stderr).toContain(`Error: writing ${GRID}/c.png: EACCES`);
  expect(read(`${EDITORS}/d.png`)).toBe('d');
  expect(fs.existsSync(path.join(checkout, GRID, 'c.png'))).toBe(false);
});
