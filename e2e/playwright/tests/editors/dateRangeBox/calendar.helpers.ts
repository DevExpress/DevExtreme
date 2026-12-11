import type { Page } from '@playwright/test';
import { expect } from '@playwright/test';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo, setAttribute } from '../../../helpers/domUtils';
import type Calendar from '../../../models/calendar';

type CellCounts = [cells: number, startCells: number, endCells: number];

export const expectRangeCells = async (
  calendar: Calendar,
  [selectedCells, selectedStartCells, selectedEndCells]: CellCounts,
  [hoveredCells, hoveredStartCells, hoveredEndCells]: CellCounts,
): Promise<void> => {
  await expect(calendar.getSelectedRangeCells()).toHaveCount(selectedCells);
  await expect(calendar.getSelectedRangeStartCell()).toHaveCount(selectedStartCells);
  await expect(calendar.getSelectedRangeEndCell()).toHaveCount(selectedEndCells);
  await expect(calendar.getHoveredRangeCells()).toHaveCount(hoveredCells);
  await expect(calendar.getHoveredRangeStartCell()).toHaveCount(hoveredStartCells);
  await expect(calendar.getHoveredRangeEndCell()).toHaveCount(hoveredEndCells);
};

export const createDateRangeBox = async (
  page: Page,
  containerStyle: string,
  options: object,
): Promise<void> => {
  await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'dateRangeBox');
  await setAttribute(page, DEFAULT_SELECTOR, 'style', containerStyle);

  await createWidget(page, 'dxDateRangeBox', options, '#dateRangeBox');
};
