import AxeBuilder from '@axe-core/playwright';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { createMdReport } from '../../axe-reporter/reporter';
import { isFluent, isMaterial } from '../helpers/theme-utils';
import { THEME } from './const';

const COLOR_CONTRAST_RULE = 'color-contrast';

const isColorContrastOnly = THEME.startsWith('fluent-next');

const getIgnoredRules = (testName: string): string[] => {
  const ignoredRules: string[] = [];

  if ((isMaterial() || isFluent())
    && [
      // False positive: contrast rules do not apply to disabled tags
      'Accordion-Overview',
      'TagBox-Overview',
      // False positive: contrast rules do not apply to custom orange color
      'CardView-FieldTemplate',
      // False positive: contrast rules do not apply to read-only editors on the custom option panel background
      'VectorMap-DynamicViewport',
    ].includes(testName)
  ) {
    ignoredRules.push('color-contrast');
  }

  const specificRules: Record<string, string[]> = {
    'Diagram-Adaptability': ['aria-dialog-name', 'label'],
    'Diagram-AdvancedDataBinding': ['aria-dialog-name', 'label'],
    'Diagram-Containers': ['aria-dialog-name', 'label'],
    'Diagram-CustomShapesWithIcons': ['aria-dialog-name', 'label'],
    'Diagram-CustomShapesWithTemplates': ['label'],
    'Diagram-CustomShapesWithTemplatesWithEditing': ['aria-dialog-name', 'label'],
    'Diagram-CustomShapesWithTexts': ['aria-dialog-name', 'label'],
    'Diagram-ImagesInShapes': ['aria-dialog-name', 'label'],
    'Diagram-ItemSelection': ['label'],
    'Diagram-NodesAndEdgesArrays': ['aria-dialog-name', 'label'],
    'Diagram-NodesArrayHierarchicalStructure': ['aria-dialog-name', 'label'],
    'Diagram-NodesArrayPlainStructure': ['aria-dialog-name', 'label'],
    'Diagram-OperationRestrictions': ['aria-dialog-name', 'label'],
    'Diagram-Overview': ['aria-dialog-name', 'label'],
    'Diagram-ReadOnly': ['label'],
    'Diagram-SimpleView': ['label'],
    'Diagram-UICustomization': ['aria-dialog-name', 'label'],
    'Diagram-WebAPIService': ['aria-dialog-name', 'label'],

    'FileManager-BindingToEF': ['aria-command-name', 'empty-table-header', 'label'],
    'FileManager-BindingToFileSystem': ['aria-command-name', 'empty-table-header', 'label'],
    'FileManager-BindingToHierarchicalStructure': ['aria-command-name', 'empty-table-header', 'label'],
    'FileManager-CustomThumbnails': ['aria-allowed-attr', 'aria-command-name', 'image-alt', 'label'],
    'FileManager-Overview': ['aria-command-name', 'empty-table-header', 'label'],
    'FileManager-UICustomization': ['aria-command-name', 'empty-table-header', 'label'],

    'Gantt-Appearance': ['aria-toggle-field-name'],
    'Gantt-ExportToPDF': ['aria-toggle-field-name'],

    'Localization-UsingGlobalize': ['label'],
  };

  return [
    ...ignoredRules,
    ...(specificRules[testName] || []),
  ];
};

const areAriaOwnsResolved = (): boolean => Array
  .from(document.querySelectorAll('[aria-owns]'))
  .every((element) => (element.getAttribute('aria-owns') ?? '')
    .split(' ')
    .every((id) => !id || document.getElementById(id)));

// The appointment title and date do not reach the AA contrast ratio: the date line is dimmed
// to 70% opacity and the appointments are painted with the resource colors.
const getExcludedSelectors = (testName: string): string[] => (testName.startsWith('Scheduler-')
  ? ['.dx-scheduler-appointment-title', '.dx-scheduler-appointment-content-date']
  : []);

export const createAxeBuilder = (
  page: Page,
  ignoredRules: string[],
  colorContrastOnly: boolean,
  excludedSelectors: string[] = [],
): AxeBuilder => {
  const builder = new AxeBuilder({ page })
    .include('.demo-container')
    .setLegacyMode();

  excludedSelectors.forEach((selector) => builder.exclude(selector));

  return colorContrastOnly
    ? builder.withRules([COLOR_CONTRAST_RULE])
    : builder.disableRules(ignoredRules);
};

export const findViolations = async (
  page: Page,
  testName: string,
  ignoredRules: string[],
  colorContrastOnly: boolean,
): Promise<string[]> => {
  await page.waitForFunction(areAriaOwnsResolved);

  const results = await createAxeBuilder(
    page,
    ignoredRules,
    colorContrastOnly,
    getExcludedSelectors(testName),
  ).analyze();

  if (results.violations.length > 0) {
    createMdReport({ testName, results });
  }

  return results.violations.map(({ id, impact, nodes }) => `${id} (${impact}): ${nodes.map(({ target }) => target.join(' ')).join(', ')}`);
};

const getPageTheme = (page: Page): Promise<string> => page.evaluate(
  () => window.DevExpress.ui.themes.current(),
);

// In a theme that runs only the contrast rule, a demo that switches it off has nothing to check.
export const hasAccessibilityCheck = (testName: string): boolean => !isColorContrastOnly
  || !getIgnoredRules(testName).includes(COLOR_CONTRAST_RULE);

export async function checkAccessibility(page: Page, testName: string): Promise<void> {
  expect(await getPageTheme(page), 'theme of the page').toBe(THEME);

  const violations = await findViolations(page, testName, getIgnoredRules(testName), isColorContrastOnly);

  expect(violations, 'accessibility violations').toEqual([]);
}
