import { expect } from '@playwright/test';
import type GridBase from '../../../models/dataGrid/gridBase';

// A virtual grid loads and renders the rows of a new scroll position a moment after the scroll.
export const waitForScrollRender = async (grid: GridBase): Promise<void> => {
  await expect.poll(() => grid.isReady()).toBe(true);
  await expect.poll(() => grid.isViewportRowsRenderPending()).toBe(false);
};
