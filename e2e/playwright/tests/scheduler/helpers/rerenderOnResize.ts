import type { Page } from '@playwright/test';
import type { Properties } from 'devextreme/ui/scheduler';
import { createWidget } from '../../../helpers/createWidget';

export const createScheduler = async (page: Page, container: string, options?: Properties): Promise<void> => createWidget(page, 'dxScheduler', {
  currentDate: new Date(2020, 8, 7),
  startDayHour: 8,
  endDayHour: 20,
  cellDuration: 60,
  scrolling: {
    mode: 'virtual',
  },
  currentView: 'Timeline',
  views: [{
    type: 'timelineWorkWeek',
    name: 'Timeline',
    groupOrientation: 'vertical',
  }],
  dataSource: [{
    startDate: new Date(2020, 8, 7, 8),
    endDate: new Date(2020, 8, 7, 9),
    text: 'test',
  }],
  ...options,
}, container);
