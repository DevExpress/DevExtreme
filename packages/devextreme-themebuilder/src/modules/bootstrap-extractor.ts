import * as sass from 'sass-embedded';
import { promises as fs, existsSync, readFileSync } from 'fs';
import * as path from 'path';
import bootstrap5meta from '../data/bootstrap-metadata/bootstrap5-metadata';
import extractBootstrap6 from './bootstrap6-extractor';

interface BootstrapPackage {
  name: string;
  root: string;
  version: string;
}

export default class BootstrapExtractor {
  compiler: (input: string) => Promise<string>;

  sourceProcessor: () => Promise<string>;

  meta: { [key: string]: string };

  input: string;

  version: number;

  dark: boolean;

  package: BootstrapPackage;

  constructor(source: string, version?: number, colorScheme = '') {
    this.input = source;
    // Requests for Bootstrap 3 and 4 were served by Bootstrap 5 before Bootstrap 6 support.
    this.version = version > 5 ? Number(version) : version && 5;
    this.dark = colorScheme.includes('dark');
    this.meta = bootstrap5meta;
    this.compiler = BootstrapExtractor.sassRender;
    this.sourceProcessor = this.sassProcessor;
  }

  static getPackageNames(version: number): string[] {
    return version ? [`bootstrap${version}`, 'bootstrap'] : ['bootstrap'];
  }

  static resolvePackage(version: number): BootstrapPackage {
    const packages = BootstrapExtractor.getPackageNames(version)
      .map((name): BootstrapPackage => {
        try {
          // Bootstrap 6 does not export its package.json, so read it next to the resolved sources.
          const root = path.resolve(require.resolve(`${name}/scss/bootstrap.scss`), '..', '..');
          const { version: installed } = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8')) as BootstrapPackage;
          return { name, root, version: installed };
        } catch {
          return null;
        }
      })
      .filter(Boolean);
    const match = packages.find((pkg) => !version || parseInt(pkg.version, 10) === version);

    if (!match) {
      const found = packages.map((pkg) => `${pkg.name}@${pkg.version}`).join(', ') || 'none';
      const wanted = version ? `Bootstrap ${version}` : 'Bootstrap';
      const alias = version ? ` or under the "bootstrap${version}" alias` : '';
      throw new Error(`${wanted} is not installed (found: ${found}). Install it as "bootstrap"${alias}.`);
    }

    return match;
  }

  getPackage(): BootstrapPackage {
    this.package = this.package ?? BootstrapExtractor.resolvePackage(this.version);
    return this.package;
  }

  async getRootVariablesSass(): Promise<ConfigMetaItem[]> {
    const result: ConfigMetaItem[] = [];
    const cssPath = path.join(this.getPackage().root, 'dist', 'css', 'bootstrap.css');
    const content = await fs.readFile(cssPath, 'utf8');
    const rootVariables = new RegExp(':root(,.+?])? {.+?}', 's').exec(content)[0];

    const ruleRegex = /(--.+): (.+);/gm;
    let match = ruleRegex.exec(rootVariables);
    while (match !== null) {
      const key = match[1];
      const value = match[2];

      result.push({ key, value });

      match = ruleRegex.exec(rootVariables);
    }

    return result;
  }

  static async sassRender(input: string): Promise<string> {
    return new Promise((resolve, reject) => {
      sass.compileStringAsync(input, {
        silenceDeprecations: ['color-functions', 'global-builtin', 'if-function', 'import'],
      })
        .then((data) => resolve(data.css.toString()))
        .catch((error: sass.Exception) => reject(error.message));
    });
  }

  static convertRemToPx(cssValue: string): string {
    const remValueRegex = /(\d*?\.?\d+?)rem([;\s])?/g;
    const replaceHandler = (_match: string, value: string, separator: string): string => {
      const pixelsInRem = 16;
      const pxValue = Math.round(parseFloat(value) * pixelsInRem);
      return `${pxValue}px${separator || ''}`;
    };
    return cssValue.replace(remValueRegex, replaceHandler);
  }

  async readSassFile(fileName: string): Promise<string> {
    const filePath = this.getFilePath(fileName);
    return fs.readFile(filePath, 'utf8');
  }

  async sassProcessor(): Promise<string> {
    const functions = await this.readSassFile('_functions.scss');
    const variables = await this.readSassFile('_variables.scss');

    const variablesDarkFile = '_variables-dark.scss';

    let variablesDark = '';

    if (existsSync(this.getFilePath(variablesDarkFile))) {
      variablesDark = await this.readSassFile(variablesDarkFile);
    }

    const result = `${functions}
${variables}
${variablesDark}
${this.input}
${this.getSetterServiceCode('!default')}
${this.getCollectorServiceCode()}`;

    return this.removeImports(result);
  }

  removeImports(content: string): string {
    return content.replace(/^@import "variables-dark";.*$/gm, '');
  }

  getFilePath(fileName: string): string {
    return path.join(this.getPackage().root, 'scss', fileName);
  }

  getSetterServiceCode(postfix = ''): string {
    return Object.keys(this.meta)
      .map((key) => `${this.meta[key]}: dx-empty ${postfix};\n`)
      .join('');
  }

  getCollectorServiceCode(): string {
    const variables = Object.keys(this.meta)
      .map((key) => `${key}: ${this.meta[key]};`)
      .join('');

    return `dx-varibles-collector {${variables}}`;
  }

  async extract(): Promise<ConfigMetaItem[]> {
    const { root, version } = this.getPackage();
    const major = parseInt(version, 10);

    if (major === 6) {
      const items = await extractBootstrap6(this.input, path.join(root, 'scss'), this.dark);
      return items.map(({ key, value }) => ({
        key,
        value: BootstrapExtractor.convertRemToPx(value),
      }));
    }

    if (major !== 5) {
      throw new Error(`Bootstrap ${version} is not supported. Use Bootstrap 5 or 6.`);
    }

    const css = await this.compiler(await this.sourceProcessor());
    const serviceCodeRegex = /dx-varibles-collector\s{([\s\S]*)}/;
    const ruleRegex = /([\w-]*):\s(.*);/g;
    const serviceCode = serviceCodeRegex.exec(css)[1];
    const rootVariables = await this.getRootVariablesSass();
    const result: ConfigMetaItem[] = [];

    let match = ruleRegex.exec(serviceCode);
    while (match !== null) {
      const key = `$${match[1]}`;
      let valueMatch = match[2];

      if (valueMatch !== 'dx-empty') {
        if (valueMatch.startsWith('var')) {
          const cssVariableName = valueMatch.replace('var(', '').replace(')', '');
          valueMatch = rootVariables.find((item) => item.key === cssVariableName).value;
        }

        const value = BootstrapExtractor.convertRemToPx(valueMatch);
        result.push({ key, value });
      }

      match = ruleRegex.exec(serviceCode);
    }

    return result;
  }
}
