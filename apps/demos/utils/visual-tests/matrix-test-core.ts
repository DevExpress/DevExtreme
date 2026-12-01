import { readFileSync, existsSync, writeFileSync } from 'fs';
import { join } from 'path';
import { THEME } from './helpers/theme-utils';

interface TestMask {
  product: RegExp;
  demo: RegExp;
  framework: RegExp;
}

interface ExplicitTests {
  masks: TestMask[];
}

interface ChangedFile {
  filename: string;
}

interface Settings {
  concurrency: number | undefined;
  targetFramework: string | undefined;
  total: number | undefined;
  current: number | undefined;
  verbose: boolean | undefined;
  demoExpr: RegExp | undefined;
  demoFilesExpr: RegExp | undefined;
  commonEtalonsExpr: RegExp | undefined;
  manualEtalonsExpr: RegExp | undefined;
  explicitTests: ExplicitTests | undefined;
  explicitTestArgs: string[] | undefined;
  ignoreChangesPathPatterns: RegExp[] | undefined;
}

type SkippedTest = string | { demo: string; themes: string[] };

type SkippedTests = Record<string, Record<string, SkippedTest[]>>;

export const FRAMEWORKS: Record<string, string> = {
  jquery: 'jQuery',
  react: 'React',
  vue: 'Vue',
  angular: 'Angular',
};

export const settings: Settings = {
  concurrency: undefined,
  targetFramework: undefined,
  total: undefined,
  current: undefined,
  verbose: undefined,
  demoExpr: undefined,
  demoFilesExpr: undefined,
  commonEtalonsExpr: undefined,
  manualEtalonsExpr: undefined,
  explicitTests: undefined,
  explicitTestArgs: undefined,
  ignoreChangesPathPatterns: undefined,
};

export function shouldRunTestExplicitlyInternal(framework: string, product: string, demo: string): boolean {
  return settings.explicitTests.masks.some((x) => x.framework.test(framework)
    && x.demo.test(demo)
    && x.product.test(product));
}

function patternGroupFromValues(product: string | undefined, demo: string | undefined, framework: string | undefined): TestMask {
  const escapeRegExp = (string: string): string => string.replace(/[.*+?^${}()|[\]\\-]/g, '\\$&');
  const wrap = (x: string | undefined): RegExp => RegExp(x ? escapeRegExp(x) : '.*', 'i');
  return {
    product: wrap(product),
    demo: wrap(demo),
    framework: wrap(framework),
  };
}

export const injectStyle = (style: string): string => `
  var style = document.createElement('style');
  style.innerHTML = \`${style}\`;
  document.getElementsByTagName('head')[0].appendChild(style);
`;

function getInterestProcessArgs(): string[] {
  return settings.explicitTestArgs ?? process.argv.slice(2);
}

export function getExplicitTestsFromArgs(): ExplicitTests | undefined {
  const result: ExplicitTests = { masks: [] };
  getInterestProcessArgs().forEach((argument) => {
    const parts = argument.split('-');
    // @ts-expect-error types error
    result.masks.push(patternGroupFromValues(...parts));
  });
  return result.masks.length ? result : undefined;
}

export function getChangedFiles(): ChangedFile[] | false | '' {
  const changedFilesPath = process.env.CHANGEDFILEINFOSPATH;
  return changedFilesPath
    && existsSync(changedFilesPath)
    // @ts-expect-error types error
    && JSON.parse(readFileSync(changedFilesPath));
}

export function globalReadFrom<T = string>(
  basePath: string,
  relativePath: string,
  mapCallback: ((content: string) => T) | null,
): string | T | null {
  const absolute = join(basePath, relativePath);
  if (existsSync(absolute)) {
    const result = readFileSync(absolute, 'utf8');
    return (mapCallback && result && mapCallback(result)) || result;
  }
  return null;
}

export function applyTheme(html: string, theme: string): string {
  if (!theme || theme === THEME.generic) {
    return html;
  }

  return html
    .replace(/data-theme="[^"]+"/g, `data-theme="${theme}"`)
    .replace(/dx\.[^"]+\.css/g, `dx.${theme}.css`);
}

export function changeTheme(dirName: string, demoPath: string, theme: string): void {
  if (!theme || theme === THEME.generic) {
    return;
  }

  const updatedContent = globalReadFrom(dirName, demoPath, (data) => applyTheme(data, theme));

  const indexFilePath = join(dirName, demoPath);

  if (existsSync(indexFilePath)) {
    writeFileSync(indexFilePath, updatedContent, 'utf8');
  }
}

function getExplicitTestsInternal(): ExplicitTests | undefined {
  const changedFiles = getChangedFiles();

  if (!changedFiles) { return getExplicitTestsFromArgs(); }
  if (!Array.isArray(changedFiles)) {
    console.log('Running all tests. Changed files are not iterable: ', JSON.stringify(changedFiles));
  }

  const result: ExplicitTests = { masks: [] };

  for (const changedFile of changedFiles) {
    const fileName = changedFile.filename;

    if (settings.ignoreChangesPathPatterns.some((x) => x.test(fileName))) {
      // eslint-disable-next-line no-continue
      continue;
    }

    const parseResult = settings.demoExpr.exec(fileName)
      || settings.demoFilesExpr.exec(fileName)
      || settings.commonEtalonsExpr.exec(fileName)
      || settings.manualEtalonsExpr.exec(fileName);

    if (parseResult) {
      const groups = parseResult.groups || {};

      result.masks.push(patternGroupFromValues(
        groups.product,
        groups.demo,
        undefined,
      ));
    } else {
      if (settings.verbose) { console.log('Unable to parse changed file, running all tests: ', fileName); }
      return undefined;
    }
  }

  return result;
}
function getExplicitTests(): ExplicitTests | undefined {
  const result = getExplicitTestsInternal();
  if (result) {
    // @ts-expect-error types error
    const oldToJSON = RegExp.prototype.toJSON;
    try {
      // Necessary for JSON.stringify call: by default RegExps will produce an empty string.

      // @ts-expect-error types error
      // eslint-disable-next-line no-extend-native
      RegExp.prototype.toJSON = RegExp.prototype.toString;
      if (settings.verbose) { console.log('Test filters: \r\n', JSON.stringify(result, null, 2)); }
    } finally {
      // @ts-expect-error types error
      // eslint-disable-next-line no-extend-native
      RegExp.prototype.toJSON = oldToJSON;
    }
  }

  return result;
}

export function shouldRunFramework(currentFramework: string): boolean {
  return !currentFramework
    || !settings.targetFramework
    || currentFramework.toLowerCase() === settings.targetFramework.toLowerCase();
}

export function shouldRunTestAtIndex(testIndex: number): boolean {
  if (!settings.total) {
    return true;
  }

  const part = testIndex % settings.total;
  const currentPart = settings.current - 1;

  return part === currentPart;
}

export function shouldSkipDemo(framework: string, component: string, demoName: string, skippedTests: SkippedTests): boolean {
  const frameworkTests = skippedTests[framework];
  if (!frameworkTests) {
    return false;
  }

  const componentTests = frameworkTests[component];
  if (!componentTests) {
    return false;
  }

  for (const test of componentTests) {
    if (typeof test === 'string' && test === demoName) {
      return true;
    } if (typeof test !== 'string' && test.demo === demoName
      && test.themes.includes(process.env.THEME || THEME.generic)) {
      return true;
    }
  }

  return false;
}

export function shouldRunTestExplicitly(demoUrl: string): boolean {
  if (!settings.explicitTests) { return false; }

  const parts = demoUrl.split('/').filter((x) => x?.length);

  return shouldRunTestExplicitlyInternal(
    parts[parts.length - 1],
    parts[parts.length - 3],
    parts[parts.length - 2],
  );
}

export function getPortByIndex(testIndex: number): number {
  return testIndex % (settings.concurrency || 4);
}

export function updateConfig(customSettings?: Partial<Settings>): void {
  settings.verbose = true;
  settings.demoExpr = /Demos\/(?<product>\w+)\/(?<demo>\w+)\/(?<framework>angular|jquery|react|vue)\/.*/i;
  settings.demoFilesExpr = /Demos\/(?<product>\w+)\/(?<demo>\w+)\/(?<data>.*)/i;
  settings.commonEtalonsExpr = /testing\/etalons\/(?<product>\w+)-(?<demo>\w+)(?<suffix>.*).png/i;
  settings.manualEtalonsExpr = /testing\/widgets\/(?<product>\w+)\/.*/i;
  settings.concurrency = (process.env.CONCURRENCY && (+process.env.CONCURRENCY)) || 1;
  if (process.env.CONSTEL) {
    const match = process.env.CONSTEL.match(/(?<name>\w+)(?<parallel>\((?<current>\d+)\/(?<total>\d+)\))?/);
    if (match) {
      settings.targetFramework = match.groups.name;
      const parallelFilter = match.groups.parallel;
      if (parallelFilter) {
        settings.total = +match.groups.total;
        settings.current = +match.groups.current;
      }
    }
  }
  settings.ignoreChangesPathPatterns = [
    /mvcdemos.*/i,
    /netcoredemos.*/i,
    /menumeta.json/i,
    /.*.md/i,
  ];

  if (customSettings) {
    Object.assign(settings, customSettings);
  }

  settings.explicitTests = getExplicitTests();
}
