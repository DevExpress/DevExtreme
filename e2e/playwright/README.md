# Component E2E tests (Playwright)

End-to-end tests for DevExtreme components. They run on [Playwright](https://playwright.dev/) and
use the system Google Chrome (`channel: 'chrome'`), so no browser download is needed.

While the migration is in progress, `e2e/testcafe-devextreme` stays the source of truth: this
package holds the tests that are already migrated, and its workflow runs the same matrix so both
runs stay comparable.

## Run locally

```bash
pnpm install --frozen-lockfile
pnpm exec nx build devextreme-scss
pnpm exec nx build devextreme -c testing

cd e2e/playwright
pnpm run test                                            # everything, fluent.blue.light
pnpm run test --componentFolder common/pivotGrid         # one component folder
pnpm run test --theme material.blue.light                # tests tagged with the theme
pnpm run test --indices 1/4 --concurrency 5              # one shard, five workers
pnpm run test --test "PivotGrid markup"                  # one test by name
pnpm run test --componentFolder scheduler/timezones --timezone Europe/Berlin,America/Los_Angeles
```

The runner takes the flags the TestCafe one takes (`--componentFolder`, `--indices`, `--theme`,
`--concurrency`, `--test`) plus `--timezone`, and passes everything else straight to
`playwright test`, so `pnpm run test --headed --repeat-each 3` works too. `--test` matches the name
as a whole word, not as a regular expression. The static server for the test page starts on its own.

`--theme` and `--timezone` take a comma-separated list: the tests run once per value, one run after
another. The results of each run go to `artifacts/test-results/<run>`, and the reports of all runs
come together in `artifacts`, as after one run.

## Screenshots

`testScreenshot` shoots the whole viewport unless the call names an `element`, the way the TestCafe
comparer did. Etalons live in `etalons/` next to the test and carry the theme in the file name —
`PivotGrid markup (fluent.blue.light).png` — the same convention the TestCafe run uses.

A mismatch does not stop the test: `testScreenshot` compares with `expect.soft`, so the test takes
every shot and fails at its end with each mismatch listed, as TestCafe's `compareResults.isValid()`
at the end of a test did. A port drops that final check.

An element shot takes the box of the element. The TestCafe one took its scroll size, so what
overflowed the element — a popup rendered into it, a validation message beside it — was in the
picture. Pass `withOverflow: true` when the test is about that content:

```ts
await testScreenshot(page, 'DateBox popup.png', { element: DEFAULT_SELECTOR, withOverflow: true });
```

The pixel budget follows the renderer: the agent and the container draw the same pixels and are
both judged strictly (`maxDiffPixels` 0, `threshold` 0.1), the UI mode included: no pixel may drift
beyond the per-pixel threshold, which is what the TestCafe comparer enforced. A run on the host is
lenient (0.05 / 0.2) because its comparison is not trustworthy anyway — see below.

Run the screenshot tests in the container and nowhere else. The etalons are Linux renders, and a
macOS or Windows one differs in text metrics — the image comes out a different size, which no
tolerance can absorb. The same goes for writing them:

```bash
docker/run.sh                       # verify
docker/run.sh --update-snapshots    # rewrite the etalons of the tests that ran
```

A verify run that fails has already collected the etalons of its stable failures:
[apply them](#update-etalons) rather than record again.

### Etalons of a migrated test

The etalons here are recorded anew, not copied from `e2e/testcafe-devextreme`: the two runners
crop and render differently, so a TestCafe image is not a valid reference for this suite.

It is still the check of the port. Recording writes whatever the test reached, and a verify run
compares against that same file, so neither notices a test that shot the wrong state. Before
deleting the TestCafe etalon, compare the new one with it: the same picture, within the per-pixel
threshold. Six differences are expected:

- A scrollbar. This suite shows it, TestCafe cut it off, so a viewport shot of a page that
  overflows comes out up to 15 px larger, with the scrollbar in the extra strip.
- Anything under a TestCafe mask (`<name>_mask.png` next to the etalon, black where ignored).
- Single antialiased pixels on the edges of shapes that sit on fractional coordinates. The TestCafe
  comparer ignored antialiasing (looks-same, `ignoreAntialiasing`, tolerance 5), so its etalon
  could drift there unnoticed; this suite compares them strictly.
- The crop of an element shot. TestCafe took `getBoundingClientRect` widened to the element's
  `scrollWidth`/`scrollHeight`, so a hidden descendant that sticks out (an invalid message under the
  last editor) made its image taller; Playwright takes the box alone and rounds a fractional size
  up, so an image can come out a row taller or several rows shorter. The common area is identical.
- A whole color shifted by a few units (an editor border 205 → 203 in fluent-next). The tolerance
  above let a later theme change or a Chrome update through without a new TestCafe etalon (`git log`
  of the etalon shows how old it is: a toolbar popup last shot several Chrome versions back has its
  shadow and text a few units darker, and its icon glyphs lack the colored subpixel antialiasing
  the current Chrome draws, up to 67 units off at their edges); every other pixel of that color
  shifts the same way, and only the text antialiasing around it changes besides.
- A popup that opens at the pointer, such as a context menu, up to 2 px off. TestCafe clicked at the
  element's rounded position plus half its rounded `offsetWidth`/`offsetHeight`, Playwright clicks
  the exact center. When the popup opens to the left of the pointer, the pointer stays just outside
  it, and the element under the pointer shows its `:hover` background, which the TestCafe etalon
  lacks. A probe that clicks at TestCafe's point gets the TestCafe image, apart from that hover.

Anything else, a block of pixels or a moved edge, means the test reached a different state; find
out why rather than accept the image.

**Masks.** `testScreenshot` takes no mask, and the usual reason for one is gone:
`toHaveScreenshot` stops CSS animations (an infinite one at its first frame) and hides the caret.
Port a masked test without its mask, then run it strictly in the container a few times in a row
(`--repeat-each 10`). If it is stable, delete the mask with the TestCafe etalon. If it is not, make
the state deterministic (stop the animation, fix the data or the clock) rather than hide it.

Migrating a test means, in one PR: port the test, record its etalon here, and delete the TestCafe
test together with its etalon. The two sets must never cover the same case at once — a stale pair
left behind gets updated by whoever touches the component next and starts asserting a render
nobody checks.

### Record etalons on a Mac

The image is `linux/amd64`, the platform of the CI agent. On Apple Silicon it runs through Rosetta;
under QEMU emulation Chrome is several times slower. [Colima](https://github.com/abiosoft/colima)
gives the `docker` CLI a free runtime that uses Rosetta:

```bash
softwareupdate --install-rosetta --agree-to-license
brew install colima docker docker-buildx
colima start --vm-type vz --vz-rosetta --cpu 4 --memory 8
docker run --rm --platform linux/amd64 ubuntu:24.04 uname -m   # prints x86_64
```

4 CPUs and 8 GB are enough for a component folder: `docker/run.sh` takes half the cores, so two
workers. Give the VM more for a larger run (`colima stop`, then `colima start --cpu 8 --memory 12`).
After a reboot, `colima start` brings it back with the same settings.

The container uses the host's `node_modules` and DevExtreme build, so build first and rebuild after
a source change. Then, from `e2e/playwright`, record and verify the etalons of the folder in both
themes the CI jobs run:

```bash
pnpm exec nx build devextreme-scss              # from the repository root
pnpm exec nx build devextreme -c testing

docker/run.sh tests/editors/selectBox/ --update-snapshots
THEME=fluent-next.blue.light docker/run.sh tests/editors/selectBox/ --update-snapshots

docker/run.sh tests/editors/selectBox/
THEME=fluent-next.blue.light docker/run.sh tests/editors/selectBox/
```

Put the path before `--update-snapshots`: the flag takes an optional mode, and a path right after
it is read as one (`argument 'tests/…' is invalid`). The first run builds the image and takes a few
minutes. Look through the new files before committing them, as with etalons from CI. When a verify
run fails, [apply what it collected](#locally) instead of recording again.

A missing etalon is not collected: Playwright writes it straight to its path in `tests/`, where it
shows up as a new file, and prints "A snapshot doesn't exist at …, writing actual." The test does
not fail on it and keeps its retry, so its changed shots are collected in the same run.

### Update etalons

A run that fails collects the picture of every shot that failed the same way in both attempts,
at the etalon's repository path. Apply their `e2e` folder from `e2e/playwright`:

```bash
pnpm run apply-etalons <e2e folder>
```

The script writes only PNG files at an etalon path of this checkout and prints what it replaced,
created, found up to date or did not apply. Look through the changes before committing them — an
etalon is only as right as the render it captured. The collector and the script live in
`tools/playwright`, shared with the demo screenshot tests; apply their `apps` folder from
`apps/demos` (see `apps/demos/README.md`).

A failed shot that was not collected is named with the reason, in the output of a local run and in
the job summary on CI:

- not settled: the page kept changing until the screenshot timed out; fix the test;
- one attempt: the test was not retried (`--retries 0`, or the run was stopped);
- an attempt without a picture: in some attempt the shot matched or could not be taken;
- attempts differ: the render is unstable; run it again, and fix the test if it stays so;
- another shot matched it: a shot of the same name, in another test or later in this one, still
  matches the etalon; find out why the two render differently;
- repeated shot of `<name>`: the test takes two shots of one name; give the second its own.

Every run lists first the shared etalons: those that more than one shot compares with, in several
tests (a test generated in a loop that keeps one shot name) or twice in one. Each shot needs an
etalon of its own: give it a name with what makes it differ, such as the option the loop varies.
Until then, an update of the etalon for one shot can break the other.

#### Locally

A container run collects into `artifacts/collected-etalons` and prints the command that applies
them. The next run empties the folder, so apply it after each run: fluent, then fluent-next.

```bash
docker/run.sh tests/editors/selectBox/
pnpm run apply-etalons artifacts/collected-etalons/e2e

THEME=fluent-next.blue.light docker/run.sh tests/editors/selectBox/
pnpm run apply-etalons artifacts/collected-etalons/e2e
```

Apply only container runs on this checkout's Chrome version: they render as CI does. A run with
another `TIMEZONE` or browser size than its CI job collects pictures at real etalon paths too; do
not apply it. A `--ui` session, or a run given its own `--reporter`, neither collects nor empties
the folder.

#### From CI

For a bulk update (a Chrome bump, a runner change), or without Docker, take the etalons from CI.
Each job collects into the `playwright-etalons` artifact, together with the new etalons Playwright
wrote (the job fails on those). Download it outside the repository, with `gh` or from the run
page, and apply its `e2e` folder:

```bash
gh run download <run-id> -n playwright-etalons -D ~/Downloads/playwright-etalons-<run-id>
pnpm run apply-etalons ~/Downloads/playwright-etalons-<run-id>/e2e

pnpm run apply-etalons ~/Downloads/e2e   # or the zip from the run page, unpacked
```

The run page warns, per job, how many etalons are shared and how many failed shots were not
collected; the job summary lists them, the shared etalons first.

On the host, run such tests with `--ignore-snapshots`: a host run writes missing etalons too, and a
macOS or Windows render must not end up among them.

## Themes

The job defines the theme, and an etalon is named after it. Every folder runs in `fluent.blue.light`
and in `fluent-next.blue.light` (the `- fluent-next` jobs), so a screenshot test needs a
`(fluent-next.blue.light)` etalon next to its `(fluent.blue.light)` one; `accessibility` also runs
in the dark and Material themes. The `generic + material` job runs the whole suite in
`generic.light`, `material.blue.light` and `material.blue.light.compact`, and each of these runs
takes only the tests tagged with its theme — the same opt-in the TestCafe `meta.themes` gives:

```ts
test('PivotGrid renders its areas', { tag: ['@generic.light'] }, async ({ page }) => {
```

Tag a test when its result does not depend on the theme, or when it has an etalon for that theme.

A tag adds a theme to the ones a test runs in. A test or a group that belongs to one theme only
takes `onlyTheme` from `fixtures.ts` in place of the details:

```ts
test.describe('generic.light', onlyTheme('generic.light'), () => {
  // …
});

test('Chat suggestions in light and dark modes', onlyTheme('fluent-next.blue.light'), async ({ page }) => {
```

It tags the test with the theme, which brings it into the run of that theme, and the
`skipOtherThemes` fixture skips it wherever the theme of the job is from another family: in the
folder jobs for a generic or Material test, in the fluent one for a fluent-next test. The skip
happens before the page opens. Do not write the tag and a `test.skip` by `theme` by hand, and do
not wrap `onlyTheme` in a method on `test`: Playwright takes the location of a test from the caller
of `test()`, so every test would point at `fixtures.ts`.

Do not set the theme with `test.use({ theme })`. It overrides the job's theme, so the test runs in
the pinned theme in both folder jobs, twice with the same result, and never in the job of that
theme. `test.use` is for the browser size and the optional libraries of the test page:

```ts
test.use({ browserSize: [900, 600] });               // this file runs in a 900x600 window

test.describe('narrow layout', () => {
  test.use({ browserSize: [400, 800] });             // only this block
});

test.use({ libraries: ['quill'] });                  // HtmlEditor: 'quill'; Gantt: 'gantt'; AI: 'aiIntegration'
```

The size defaults to `1200x800`. The page loads no optional library by default: every test opens it,
and few need one. `tests/container.html` adds the listed ones in the order DevExtreme needs (Quill
and Gantt before `dx.all.js`, which reads them once while it loads), so a library cannot be added
to an open page with `page.addScriptTag`.

To run a test in another theme locally, pass the theme with the test: `pnpm run test --theme generic.light --test "<name>"`, or `THEME=generic.light docker/run.sh`.

## Run in the CI environment

The container takes Node from `.node-version` and Chrome from the version the workflow installs;
dependencies and the DevExtreme build come from the host.

```bash
docker/run.sh                       # the whole suite, as CI runs it
docker/run.sh --ui                  # then open http://localhost:9323
docker/run.sh --workers=3           # the concurrency of a particular job
```

The screenshot budget is the strict one, but the run takes half the cores rather than the eight a
CI agent gets: that many browsers starve each other on a developer machine, and a timing-sensitive
test then fails for a reason that does not exist on CI.

Open the UI on `localhost` — the address Playwright prints, `0.0.0.0`, is not a secure origin and
its trace viewer will not load there.

## Read a failed CI run

```bash
gh run download <run-id> -n playwright-report-common -D ci-report
gh run download <run-id> -n playwright-traces-common -D ci-traces
pnpm exec playwright show-report ci-report
pnpm exec playwright show-trace ci-traces/<test-name>/trace.zip --port 0
```

The trace holds every action with a screencast of the page, the network and the console, and a
failed screenshot comparison uploads its `-expected`, `-actual` and `-diff` images alongside. So a
failure that only happens on CI can be diagnosed without reproducing it. The trace has no DOM
snapshots: taking them before and after every action made the tests about a third slower.

On CI a failed test runs once more, in a new browser, and the traces artifact keeps its failed run.
A missing etalon does not fail its test: on CI and in the container Playwright writes what it
rendered (`updateSnapshots: 'missing'`), and the job fails on the new etalon instead. The test
keeps its retry, which compares against the etalon just written. What a retry that passes means is
in [Flaky tests](#flaky-tests).

## Flaky tests

A test that passes only on its retry is flaky. It does not fail the job, but it is not forgotten
either:

- the job annotates it ("Flaky test"), and `tools/playwright/flakyReporter.ts` records it;
- the run summary lists the flaky tests of every job, and the run keeps them in its
  `flaky-candidates` artifact;
- `repository-check.yml` adds those up over 72 hours in the repository monitor issue, the tests that
  flaked most often first.

No number of flaky tests fails the job: a flaky test is rarely related to the PR it flaked in, and
two of them in one job are mostly chance. Look through the annotations of your PR, though — a test
that flaked in the area you changed may be flaky because of the change.

Every test gets the same single retry; none is marked as unstable. A TestCafe test marked
`meta({ unstable: true })` or listed in its `quarantine.json` is ported like any other.

## Writing a test

```ts
import { expect, test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { testScreenshot } from '../../../helpers/screenshots';
import PivotGrid from '../../../models/pivotGrid';

test('PivotGrid renders', async ({ page }) => {
    await createWidget(page, 'dxPivotGrid', { dataSource: { store: [] } });

    const pivotGrid = new PivotGrid(page, DEFAULT_SELECTOR);

    await expect(pivotGrid.element).toBeVisible();
    await testScreenshot(page, 'PivotGrid markup.png', { element: DEFAULT_SELECTOR });
});
```

`page` arrives ready: the container page is open, the theme requested by `--theme` is applied, the
viewport is 1200×800 and the widgets of the previous test are disposed.

| TestCafe                        | here                                          |
|---------------------------------|-----------------------------------------------|
| `Selector`                      | `Locator` (`models/`)                         |
| `ClientFunction`                | `page.evaluate` / `locator.evaluate`          |
| `devextreme-screenshot-comparer`| `testScreenshot` on top of `toHaveScreenshot` |
| `RequestMock`                   | `mockApi` on top of `page.route`              |
| `mockdate`                      | `mockDate` on top of `page.clock`             |
| machine timezone on the agent   | `TIMEZONE` → the browser context              |
| `t.typeText`                    | a click, then `pressSequentially` (Typing)    |
| `t.pressKey('ctrl+a')`          | `page.keyboard.press('Control+a')`            |
| `t.expect(selector.value)`      | `expect(locator).toHaveValue`                 |
| `t.expect(widget.option('x'))`  | `expect.poll(() => widget.option('x'))`       |
| `.before(...)` of a test        | the first lines of the test                   |
| `meta({ browserSize })`         | `test.use({ browserSize })`                   |
| `.page('container-extended…')`  | `test.use({ libraries: ['quill'] })`          |
| `meta({ runInTheme })`          | `onlyTheme('generic.light')`                  |
| `meta({ themes })`              | `{ tag: ['@generic.light'] }`                 |

## Porting a TestCafe test

Port a test one to one: the same steps, the same checks, the same screenshot names. A title changes
only when it repeats in the file, which Playwright rejects: add the loop parameters to it.

**`runInTheme`.** In TestCafe, it was a filter, not a setting: the test ran only in the job whose
theme matched — usually one of the whole-suite theme jobs — and the folder jobs skipped it. Port it
as the same filter, a skip for every other theme, plus the theme's tag when no folder job runs that
theme, as for generic and Material (see [Themes](#themes)). The test then renders the same theme as
before, so its etalons keep their names. Not `test.use({ theme })`: that runs the test in the pinned
theme in both folder jobs and never in the run of that theme.

**Typing.** `fill` sets the value at once and sends no key events, so masked, numeric and date
editors do not react to it. Type with `pressSequentially`, and press keys under their Playwright
names: `Enter`, `Escape`, `ArrowLeft`, `Control+a`.

`t.typeText` did more than type. It clicked the element unless the element already had the focus,
put the caret at the end of the value (`replace: true` selected the whole value instead), and only
then sent the keys. `pressSequentially` alone focuses the element without a click, so a widget that
reacts to the pointer (a grid moving its focused cell) never sees it, and the caret stays where the
browser puts it, which can be the start of the value. Port it as all three steps.

**Checks.** TestCafe retried `t.expect(selector.value)`; here only `expect(locator)` and
`expect.poll` retry. `expect(await locator.inputValue()).toBe(x)` reads the value once and fails
whenever the page is a moment late.

**Waiting.** A step waits for the state it needs, never for time. `helpers/`, `models/` and the
test folders migrated under this rule (see `eslint.config.mjs`) may not use `waitForTimeout`,
`setTimeout`, `force: true`, `toPass`, a `timeout` option or a call that raises a timeout
(`test.setTimeout`, `page.setDefaultTimeout`).

**Animations.** `show()` of an overlay returns a promise that resolves when the show animation ends,
and both runners wait for it, so `await popup.show()` needs nothing after it. A widget created
visible with animations on returns nothing to wait for: count its `onShown` calls on `window` and
wait for the count with `page.waitForFunction`.

**Images.** `toHaveScreenshot` compares the first picture that stays the same over two shots, and an
image that is still loading can stay the same. Before such a shot, wait until every `img` in it is
`complete`.

**Clicks.** A click is a real one: it lands on the topmost element at that point and fails when
that is not the target. TestCafe delivered a click to a covered element anyway, so a test that
relied on it needs the target made reachable, not the check switched off.

**Scrolling before a click.** TestCafe scrolled the whole target into view before a click;
Playwright scrolls only as far as the click point. When the target does not fit in the window or
sticks out of it, the focus then scrolls the page after the click, and a drop-down closes on that
scroll — sometimes before the next step, sometimes after it. Scroll the target into view first.
The native `scrollIntoView` with `block: 'nearest'` is enough when only the click needs the target
in view; it stops at the edge, though. When a screenshot or a position-dependent step (a submenu
placed by collision) needs the page where TestCafe left it, use `scrollIntoView(locator)` from
`helpers/dragUtils`: it repeats the TestCafe algorithm, margin included.

**Page errors.** A test fails on an uncaught error in the page, as it did in TestCafe. A test whose
TestCafe version ended with `expect(true).ok()` checks exactly that and needs no assertion.

**Old models.** A model in `packages/testcafe-models` that the ported tests used goes in the same
PR, but only after a search proves nothing else uses it: grep all of `e2e/` and `packages/` for its
import path, since other tests and other models import models too. A model still in use stays.

**Shared files.** The same goes for anything else in the TestCafe folder of the ported tests — a
data file, a helper: other tests import them by a relative path
(`accessibility/treeView.ts` takes `../navigation/treeView/data`). Grep `e2e/testcafe-devextreme`
for the file's path before deleting it or moving it here; a file still in use stays, and the port
takes a copy.
