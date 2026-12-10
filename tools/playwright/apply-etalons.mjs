// Applies an e2e or apps folder of etalons, each at its path in the repository's e2e/ or apps/ (the
// demos), to this checkout: a container run's collected etalons or the unpacked playwright-etalons
// artifact. A PR run controls what it uploads, so the folder is untrusted: only regular PNG files
// with printable ASCII names at an etalon path of this checkout are written, every file is checked
// before any is written, and nothing from the folder is run.
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

const USAGE = 'Usage: pnpm run apply-etalons <e2e or apps folder>';
// The checkout this script belongs to, whatever the current folder.
const CHECKOUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// The test folders, with how many folders lie between a test folder and its etalons at least.
const TEST_FOLDERS = [
  { prefix: ['e2e', 'playwright', 'tests'], minDepth: 1 },
  { prefix: ['apps', 'demos', 'testing'], minDepth: 0 },
];
const ETALONS = 'etalons';

const NOT_ETALON_PATH = 'not an etalon path in the checkout';
const CASE_CLASH = 'case clash';
const NOT_REGULAR = 'a link or a special file';
const NOT_ASCII = 'a name outside printable ASCII';

// Printable ASCII only: macOS file systems fold case fully (the long s lands on `s`, the sharp s on
// `ss`, a ligature on its letters) and equate the Unicode forms of one letter, which no check here
// could follow on every platform.
const ASCII_NAME = /^[\x20-\x7e]+$/;
// Names come from the folder, so an escape sequence in one must not reach the terminal, and a name
// must not pass for another's escape: the backslash is escaped too.
const printable = (text) => text.replace(/[^\x20-\x7e]|\\/gu, (char) => `\\u{${char.codePointAt(0).toString(16)}}`);

// The folder stands for a top folder of the repository, whatever its name (Finder unpacks a second
// copy of the artifact as `e2e 2`): apps/ when it holds demos/, e2e/ otherwise.
const topFolderOf = (name) => (TEST_FOLDERS.find(({ prefix }) => prefix[1] === name) ?? TEST_FOLDERS[0]).prefix[0];

const byPath = (a, b) => {
  if (a.relative === b.relative) {
    return 0;
  }
  return a.relative < b.relative ? -1 : 1;
};

// One level at a time, so that no link is followed: a link named *.png is listed, a link to a
// folder is not entered.
function walk(folder) {
  const found = [];
  const visit = (dir, segments) => {
    fs.readdirSync(dir, { withFileTypes: true }).forEach((entry) => {
      const entrySegments = [...segments, entry.name];
      if (entry.isDirectory()) {
        visit(path.join(dir, entry.name), entrySegments);
      } else if (entry.name.endsWith('.png')) {
        const repositorySegments = [topFolderOf(entrySegments[0]), ...entrySegments];
        found.push({
          segments: repositorySegments,
          relative: repositorySegments.join('/'),
          source: path.join(dir, entry.name),
          regular: entry.isFile(),
        });
      }
    });
  };
  visit(folder, []);
  return found.sort(byPath);
}

// Every segment is looked up in its parent's listing, because macOS file systems ignore case: an
// existence check would let tests/DATAGRID/ land in tests/dataGrid/ and X.png overwrite x.png.
function createPlacer() {
  const listings = new Map();
  const listing = (dir) => {
    if (!listings.has(dir)) {
      listings.set(dir, fs.readdirSync(dir, { withFileTypes: true }));
    }
    return listings.get(dir);
  };
  // What earlier files of the folder create, by lower-case path: two names that differ only in
  // case would land in one file on macOS.
  const created = new Map();
  const clashesWithCreated = (target) => {
    const known = created.get(target.toLowerCase());
    return known !== undefined && known !== target;
  };

  return ({ segments }) => {
    if (!segments.every((segment) => ASCII_NAME.test(segment))) {
      return { reason: NOT_ASCII };
    }
    const etalonsIndex = segments.length - 2;
    const isEtalonPath = segments[etalonsIndex] === ETALONS
      && segments[etalonsIndex + 1] !== '.png'
      && TEST_FOLDERS.some(({ prefix, minDepth }) => etalonsIndex >= prefix.length + minDepth
        && prefix.every((segment, index) => segments[index] === segment)
        && segments.slice(prefix.length, etalonsIndex).every((segment) => segment !== ETALONS));
    if (!isEtalonPath) {
      return { reason: NOT_ETALON_PATH };
    }

    let dir = CHECKOUT;
    for (let index = 0; index < segments.length; index += 1) {
      const name = segments[index];
      const isFile = index === segments.length - 1;
      const entries = listing(dir);
      const entry = entries.find((candidate) => candidate.name === name);

      if (!entry) {
        // The listing gives the same answer on every platform; the file system also finds a
        // non-ASCII name of the checkout that its case folding equates with this one.
        if (entries.some((candidate) => candidate.name.toLowerCase() === name.toLowerCase())
          || fs.lstatSync(path.join(dir, name), { throwIfNoEntry: false })) {
          return { reason: CASE_CLASH };
        }
        if (!isFile && index !== etalonsIndex) {
          return { reason: NOT_ETALON_PATH };
        }
        const target = path.join(dir, ...segments.slice(index));
        const newFolder = isFile ? undefined : path.join(dir, name);
        if (clashesWithCreated(target) || (newFolder && clashesWithCreated(newFolder))) {
          return { reason: CASE_CLASH };
        }
        created.set(target.toLowerCase(), target);
        if (newFolder) {
          created.set(newFolder.toLowerCase(), newFolder);
        }
        return { target, newFolder };
      }

      if (isFile) {
        return entry.isFile() ? { target: path.join(dir, name), exists: true } : { reason: NOT_ETALON_PATH };
      }
      if (!entry.isDirectory()) {
        return { reason: NOT_ETALON_PATH };
      }
      dir = path.join(dir, name);
    }
  };
}

function plan(folder) {
  const place = createPlacer();
  const groups = {
    replaced: [], created: [], upToDate: [], notApplied: [],
  };

  walk(folder).forEach((file) => {
    if (!file.regular) {
      groups.notApplied.push({ ...file, reason: NOT_REGULAR });
      return;
    }
    // Every file is read, the ones not applied too, so an unreadable one stops the call before
    // anything is written.
    const bytes = fs.readFileSync(file.source);
    const placed = place(file);
    if (placed.reason) {
      groups.notApplied.push({ ...file, reason: placed.reason });
    } else if (!placed.exists) {
      groups.created.push({ ...file, ...placed, bytes });
    } else if (fs.readFileSync(placed.target).equals(bytes)) {
      groups.upToDate.push(file);
    } else {
      groups.replaced.push({ ...file, ...placed, bytes });
    }
  });

  return groups;
}

const printGroup = (title, files, line = (file) => file.relative) => {
  if (files.length > 0) {
    process.stdout.write(`${title} (${files.length}):\n${files.map((file) => `  ${printable(line(file))}\n`).join('')}`);
  }
};

function apply(folder) {
  process.stdout.write(`Applying ${printable(folder)} to ${printable(CHECKOUT)}\n`);
  const groups = plan(folder);
  const toWrite = [...groups.replaced, ...groups.created].sort(byPath);
  const written = [];

  try {
    toWrite.forEach((file) => {
      if (file.newFolder) {
        fs.mkdirSync(file.newFolder, { recursive: true });
      }
      fs.writeFileSync(file.target, file.bytes);
      written.push(file);
    });
  } catch (error) {
    printGroup('Written before the error', written);
    if (written.length === 0) {
      process.stdout.write('Nothing was written before the error.\n');
    }
    // A failed write can leave the file truncated, and an error of the write itself carries no path.
    throw new Error(`writing ${toWrite[written.length].relative}: ${error.message}`, { cause: error });
  }

  printGroup('Replaced', groups.replaced);
  printGroup('Created', groups.created);
  printGroup('Already up to date', groups.upToDate);
  printGroup('Not applied', groups.notApplied, (file) => `${file.relative}: ${file.reason}`);
  if (toWrite.length === 0) {
    process.stdout.write('Nothing applied.\n');
  }
}

function main(args) {
  if (args.length !== 1 || !args[0] || args[0].startsWith('-')) {
    process.stderr.write(`${USAGE}\n`);
    return 1;
  }
  try {
    const folder = path.resolve(args[0]);
    if (!fs.statSync(folder).isDirectory()) {
      throw new Error(`${folder} is not a folder`);
    }
    apply(folder);
    return 0;
  } catch (error) {
    process.stderr.write(`Error: ${printable(error.message)}\n`);
    return 1;
  }
}

// Not process.exit(): it drops the output a pipe has not taken yet, the list of written files too.
process.exitCode = main(process.argv.slice(2));
