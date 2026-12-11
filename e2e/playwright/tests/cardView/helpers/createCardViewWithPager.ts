import type { Page } from '@playwright/test';
import { createWidget } from '../../../helpers/createWidget';

export const createCardViewWithPager = async (
  page: Page,
  config: Record<string, unknown> = {},
): Promise<void> => {
  const dataSource = Array.from({ length: 20 }, (_, i) => ({ text: i.toString(), value: i }));

  await createWidget(page, 'dxCardView', {
    dataSource,

    // TODO: resolve the situation when colums are not set in config
    // There is the 'Maximum call stack size exceeded' error in this case
    columns: [
      'text',
      'value',
    ],
    paging: {
      pageSize: 2,
      pageIndex: 5,
    },
    pager: {
      showPageSizeSelector: true,
      allowedPageSizes: [2, 3, 4],
      showInfo: true,
      showNavigationButtons: true,
    },
    ...config,
  });
};
