import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';

const OPTIONS = ['componentFolder', 'indices', 'theme', 'timezone', 'kind', 'concurrency', 'test'];

// playwright.config.ts reads the kind: a functional job takes the functional files, a screenshot job the others.
const KINDS = ['functional', 'screenshot'];

// playwright.config.ts writes there unless DX_REPORTS_DIR or --output says otherwise.
const ARTIFACTS_DIR = 'artifacts';

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Everything this runner does not know about goes to "playwright test" untouched, so
// "pnpm run test --headed --repeat-each 3" behaves exactly as the Playwright CLI would.
function parseArgs(argv) {
    const values = {};
    const rest = [];

    for(let i = 0; i < argv.length; i += 1) {
        const arg = argv[i];
        const [flag, inlineValue] = arg.startsWith('--') ? arg.slice(2).split(/=(.*)/s) : [];

        if(OPTIONS.includes(flag)) {
            if(inlineValue === undefined) {
                i += 1;
                values[flag] = argv[i];
            } else {
                values[flag] = inlineValue;
            }
        } else {
            rest.push(arg);
        }
    }

    return { values, rest };
}

const { values, rest } = parseArgs(process.argv.slice(2));

function parseShard(indices) {
    const parts = indices.split('/');
    const [current, total] = parts.map((part) => Number(part));

    const isShard = parts.length === 2
        && Number.isInteger(current) && Number.isInteger(total) && current >= 1 && total >= 1;

    if(!isShard) {
        console.error(`❌ Invalid --indices: ${indices}. Pass it as "current/total", for example --indices 1/4.`);
        process.exit(1);
    }

    return `${current}/${total}`;
}

const shard = values.indices && parseShard(values.indices);

if(values.kind !== undefined && !KINDS.includes(values.kind)) {
    console.error(`❌ Invalid --kind: ${values.kind}. Pass ${KINDS.join(' or ')}.`);
    process.exit(1);
}

function getPlaywrightArgs(theme, outputDir) {
    const args = [];

    if(values.componentFolder) {
        // Playwright runs the files that match any of the paths.
        args.push(...values.componentFolder.split(',').map((folder) => `tests/${folder}/`));
    }

    if(shard) {
        args.push(`--shard=${shard}`);
    }

    if(values.concurrency) {
        args.push(`--workers=${values.concurrency}`);
    }

    if(outputDir) {
        args.push(`--output=${outputDir}`);
    }

    if(values.test) {
        // Playwright greps the title with the tags appended, so the name can only be bounded by
        // whitespace, not anchored. Escaping matters: test names here carry ticket numbers in braces.
        args.push('--grep', `(^|\\s)${escapeRegExp(values.test)}(\\s|$)`);
    } else if(theme && !values.componentFolder) {
        // A job that names a theme instead of a folder runs the whole suite in that theme. So it
        // takes only the tests that opted into it with a "@<theme>" tag — the etalons of the rest
        // are recorded in the default theme. The tag ends at a space, otherwise "@material.blue.light"
        // would also pick up the tests tagged "@material.blue.light.compact".
        args.push('--grep', `@${escapeRegExp(theme)}(\\s|$)`);
    }

    return [...args, ...rest];
}

function runPlaywright({ theme, timezone }, { outputDir, env = {} } = {}) {
    const { status } = spawnSync(
        'playwright',
        ['test', ...getPlaywrightArgs(theme, outputDir)],
        {
            stdio: 'inherit',
            shell: process.platform === 'win32',
            env: {
                ...process.env,
                ...theme && { THEME: theme },
                ...timezone && { TIMEZONE: timezone },
                ...values.kind && { TEST_KIND: values.kind },
                ...env,
            },
        },
    );

    return status ?? 1;
}

// "--theme a,b" and "--timezone a,b" run the tests once per value, one after another, so one job
// can take several short runs. The timezone is fixed for the whole Playwright process.
const split = (value) => (value ? value.split(',') : [undefined]);
const runs = split(values.theme).flatMap((theme) => split(values.timezone).map((timezone) => ({ theme, timezone })));

if(runs.length === 1) {
    process.exit(runPlaywright(runs[0]));
}

// Every run clears its output when it starts, so each run writes to folders of its own. Then the
// reports of all runs come together where a single run leaves them, for the CI steps that upload them.
const testResultsDir = path.join(ARTIFACTS_DIR, 'test-results');
const runReportsDir = path.join(ARTIFACTS_DIR, 'runs');
const blobReportDir = path.join(ARTIFACTS_DIR, 'blob-report');
const collectedEtalonsDir = path.join(ARTIFACTS_DIR, 'collected-etalons');
const flakyReportFile = path.join(ARTIFACTS_DIR, 'flaky-report.json');

[testResultsDir, runReportsDir, blobReportDir, collectedEtalonsDir, flakyReportFile]
    .forEach((target) => fs.rmSync(target, { recursive: true, force: true }));

let exitCode = 0;
const flakyCandidates = [];

runs.forEach((run) => {
    const label = [run.theme, run.timezone].filter(Boolean).join('-').replace(/[^\w.-]+/g, '-');
    const reportsDir = path.join(runReportsDir, label);
    const blobName = `${(process.env.PLAYWRIGHT_BLOB_OUTPUT_NAME ?? 'report').replace(/\.zip$/, '')}-${label}.zip`;

    console.log(`\n▶ ${label}`);
    const status = runPlaywright(run, {
        outputDir: path.join(testResultsDir, label),
        env: { DX_REPORTS_DIR: reportsDir, PLAYWRIGHT_BLOB_OUTPUT_NAME: blobName },
    });
    exitCode ||= status;

    const blobReport = path.join(reportsDir, 'blob-report', blobName);
    if(fs.existsSync(blobReport)) {
        fs.mkdirSync(blobReportDir, { recursive: true });
        fs.renameSync(blobReport, path.join(blobReportDir, blobName));
    }

    // Copied rather than moved: the run printed its own folder in the command that applies them.
    const collectedEtalons = path.join(reportsDir, 'collected-etalons');
    if(fs.existsSync(collectedEtalons)) {
        fs.cpSync(collectedEtalons, collectedEtalonsDir, { recursive: true });
    }

    const flakyReport = path.join(reportsDir, 'flaky-report.json');
    if(fs.existsSync(flakyReport)) {
        flakyCandidates.push(...JSON.parse(fs.readFileSync(flakyReport, 'utf8')).candidates);
    }
});

if(flakyCandidates.length > 0) {
    fs.writeFileSync(flakyReportFile, `${JSON.stringify({ candidates: flakyCandidates }, null, 2)}\n`);
}

process.exit(exitCode);
