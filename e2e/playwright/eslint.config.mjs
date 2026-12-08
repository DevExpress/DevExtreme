/* eslint-disable spellcheck/spell-checker */
import noOnlyTests from 'eslint-plugin-no-only-tests';
import tsParser from '@typescript-eslint/parser';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import stylistic from '@stylistic/eslint-plugin';
import spellCheckConfig from 'eslint-config-devextreme/spell-check';
import typescriptConfig from 'eslint-config-devextreme/typescript';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const restrictedSyntax = [{
  selector: "CallExpression[callee.property.name='waitForTimeout'], CallExpression[callee.name='setTimeout'], CallExpression[callee.object.name=/^(window|globalThis)$/][callee.property.name='setTimeout']",
  message: 'Wait for the state the next step needs, not for time.',
}, {
  selector: "Property[key.name='force'][value.value=true]",
  message: 'A forced action skips the checks a user action would pass. Make the target reachable.',
}, {
  selector: "CallExpression[callee.property.name='toPass']",
  message: 'Use a retrying assertion on the value itself (expect(locator), expect.poll).',
}, {
  selector: "CallExpression[callee.object.name!=/^(window|globalThis)$/][callee.property.name=/^(setTimeout|setDefaultTimeout|setDefaultNavigationTimeout)$/], CallExpression[callee.object.name='test'][callee.property.name='slow']",
  message: 'Do not raise a timeout. Find what the test is waiting for.',
}, {
  selector: "Property[key.name='timeout']",
  message: 'Do not raise a timeout. If this is a widget option, disable the rule on this line and say so.',
}, {
  selector: "CallExpression[callee.object.name='test'][callee.property.name='use'] > ObjectExpression > Property[key.name='theme']",
  message: 'Do not pin the theme: the CI job defines it. A test of one theme takes onlyTheme(theme) from fixtures.ts.',
}];

const FUNCTIONAL = 'Functional files run in the default theme only: put a test that takes screenshots or depends on the theme in a visual file.';
const A11Y = 'Accessibility checks run in the accessibility jobs, in every theme of their list: put the test in tests/accessibility.';
const HELPER = 'Only *Screenshots.ts helpers are kept out of functional files: move the screenshot code to a *Screenshots.ts helper.';

const FUNCTIONAL_TESTS = ['tests/**/functional.spec.ts', 'tests/**/*.functional.spec.ts'];
const ACCESSIBILITY_FILES = ['tests/accessibility/**', 'helpers/accessibility/**'];
const SCREENSHOT_HELPERS = ['helpers/screenshots.ts', '**/*Screenshots.ts'];

const accessibilityImport = { regex: '(^|/)accessibility/', message: A11Y };

// A later block's options replace an earlier block's for the same rule: each block lists all its patterns.
const restrictImports = (...patterns) => ({ 'no-restricted-imports': ['error', { patterns }] });

export default [
  {
    ignores: [
      'artifacts/**',
      'node_modules/**',
    ],
  },
  ...spellCheckConfig,
  {
    plugins: {
      'no-only-tests': noOnlyTests,
    },
    settings: {
      'import/resolver': {
        node: {
          extensions: ['.js', '.mjs', '.ts'],
        },
      },
    },
  },
  ...typescriptConfig.map((config) => ({
    ...config,
    files: ['**/*.ts'],
  })),
  {
    files: ['**/*.ts'],
    plugins: {
      '@stylistic': stylistic,
    },
    languageOptions: {
      parser: tsParser,
      sourceType: 'module',
      parserOptions: {
        project: './tsconfig.json',
        tsconfigRootDir: __dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', {
        ignoreRestSiblings: true,
        caughtErrors: 'none',
      }],
      'class-methods-use-this': 'warn',
      'no-only-tests/no-only-tests': 'error',
      'no-await-in-loop': 'off',
      'no-restricted-globals': 'off',
      'no-restricted-syntax': 'off',
      'require-await': 'off',
      '@typescript-eslint/require-await': 'off',
      'import/no-extraneous-dependencies': 'off',
      'import/prefer-default-export': 'off',
      '@typescript-eslint/no-explicit-any': 'off',
      '@typescript-eslint/explicit-function-return-type': ['error', { allowExpressions: true }],
      '@typescript-eslint/no-unsafe-return': 'off',
      '@typescript-eslint/no-non-null-assertion': 'off',
      '@stylistic/no-extra-parens': 'off',
    },
  },
  {
    files: ['**/*.ts'],
    ignores: [
      'playwright.config.ts',
    ],
    rules: {
      'no-restricted-syntax': ['error', ...restrictedSyntax],
    },
  },
  {
    files: ['**/*.ts'],
    ignores: ACCESSIBILITY_FILES,
    rules: restrictImports(accessibilityImport),
  },
  // Helpers and models: one that takes screenshots is a *Screenshots.ts helper, which functional files cannot import.
  {
    files: ['**/*.ts'],
    ignores: ['**/*.spec.ts', ...SCREENSHOT_HELPERS, ...ACCESSIBILITY_FILES],
    rules: restrictImports(accessibilityImport, { regex: '(^|/)\\w*screenshots$', message: HELPER }),
  },
  {
    files: FUNCTIONAL_TESTS,
    rules: {
      ...restrictImports(
        accessibilityImport,
        { regex: '(^|/)(\\w*screenshots|helpers/themeUtils)$', message: FUNCTIONAL },
        { regex: '(^|/)fixtures$', importNames: ['onlyTheme'], message: FUNCTIONAL },
      ),
      'no-restricted-syntax': ['error', ...restrictedSyntax, {
        selector: "CallExpression:matches([callee.name='test'], [callee.object.name='test']) > ObjectExpression > Property[key.name='tag']",
        message: FUNCTIONAL,
      }, {
        selector: ":function > ObjectPattern > Property[key.name='theme']",
        message: FUNCTIONAL,
      }],
    },
  },
];
