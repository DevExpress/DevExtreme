import type { Page } from '@playwright/test';
import { DEFAULT_SELECTOR } from '../../../../helpers/const';
import { testScreenshot } from '../../../../helpers/screenshots';
import Scheduler from '../../../../models/scheduler';

export const getScreenshotName = (testModuleName: string, screenshotName: string): string => `${testModuleName}__${screenshotName}.png`;

export const screenshotTestFunc = async (
  page: Page,
  testModuleName: string,
  screenshotName: string,
  schedulerSelector = DEFAULT_SELECTOR,
): Promise<void> => {
  const scheduler = new Scheduler(page, schedulerSelector);

  await testScreenshot(
    page,
    getScreenshotName(testModuleName, screenshotName),
    { element: scheduler.workSpace },
  );
};
