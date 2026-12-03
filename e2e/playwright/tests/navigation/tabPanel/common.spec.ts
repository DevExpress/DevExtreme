import type { Position } from 'devextreme/common';
import type { Item } from 'devextreme/ui/tab_panel';
import { test } from '../../../fixtures';
import { DEFAULT_SELECTOR } from '../../../helpers/const';
import { createWidget } from '../../../helpers/createWidget';
import { appendElementTo, insertStylesheetRulesToPage, setAttribute } from '../../../helpers/domUtils';
import { testScreenshot } from '../../../helpers/screenshots';
import TabPanel from '../../../models/tabPanel';

const TABS_RIGHT_NAV_BUTTON_CLASS = 'dx-tabs-nav-button-right';
const TABS_LEFT_NAV_BUTTON_CLASS = 'dx-tabs-nav-button-left';

test.describe('TabPanel_common', () => {
  ['with scrolling', 'without scrolling'].forEach((mode) => {
    const testName = `TabPanel borders ${mode}`;

    test(testName, async ({ page }) => {
      const dataSource: Item[] = [
        {
          title: 'John Heart',
          text: 'John Heart',
        }, {
          title: 'Olivia Peyton',
          text: 'Olivia Peyton',
        }, {
          title: 'Robert Reagan',
          text: 'Robert Reagan',
        }, {
          title: 'Greta Sims',
          text: 'Greta Sims',
        }, {
          title: 'Olivia Peyton',
          text: 'Olivia Peyton',
        },
      ];

      await createWidget(page, 'dxTabPanel', (options: { dataSource: Item[]; width: number }) => ({
        ...options,
        itemTemplate: (_: Item, __: number, itemElement: JQuery) => {
          ($('<div>').css('marginTop', '10px') as any)
            .dxTabs({
              items: [
                {
                  title: 'John Heart',
                  text: 'John Heart',
                }, {
                  title: 'Olivia Peyton',
                  text: 'Olivia Peyton',
                }, {
                  title: 'Robert Reagan',
                  text: 'Robert Reagan',
                }, {
                  title: 'Greta Sims',
                  text: 'Greta Sims',
                }, {
                  title: 'Olivia Peyton',
                  text: 'Olivia Peyton',
                },
              ],
              width: 300,
              showNavButtons: true,
            })
            .appendTo(itemElement);
        },
        height: 120,
        showNavButtons: true,
      }), DEFAULT_SELECTOR, { arg: { dataSource, width: mode === 'with scrolling' ? 300 : 900 } });

      await testScreenshot(page, `${testName}.png`, { element: DEFAULT_SELECTOR });
    });
  });

  test('TabPanel text-overflow with tabsPosition left', async ({ page }) => {
    const dataSource: Item[] = [
      { icon: 'user', text: 'John Heart', title: 'John Heart' },
      { icon: 'user', text: 'Marina Elizabeth Thomas Grace Sophia', title: 'Mariya Elizabeth Thomas Grace Sophia' },
      { icon: 'user', text: 'Robert Reagan', title: 'Robert Reagan' },
      { icon: 'user', text: 'Greta Sims', title: 'Greta Sims' },
    ];

    await createWidget(page, 'dxTabPanel', {
      dataSource,
      width: 600,
      height: 250,
      tabsPosition: 'left',
      showNavButtons: true,
    });

    await testScreenshot(page, 'TabPanel text-overflow when tabsPosition is left.png', { element: DEFAULT_SELECTOR });

    await setAttribute(page, '.dx-tabs-wrapper', 'style', 'max-width: 130px;');

    await testScreenshot(page, 'TabPanel text-overflow when tabs wrapper width is limited.png', { element: DEFAULT_SELECTOR });
  });

  test('TabPanel focus borders after change selectedIndex in runtime', async ({ page }) => {
    const dataSource: Item[] = [
      {
        title: 'John Heart',
        text: 'John Heart',
      }, {
        title: 'Olivia Peyton',
        text: 'Olivia Peyton',
      }, {
        title: 'Robert Reagan',
        text: 'Robert Reagan',
      }, {
        title: 'Greta Sims',
        text: 'Greta Sims',
      }, {
        title: 'Olivia Peyton',
        text: 'Olivia Peyton',
      },
    ];

    await createWidget(page, 'dxTabPanel', {
      dataSource,
      height: 120,
      width: 300,
    });

    const tabPanel = new TabPanel(page, DEFAULT_SELECTOR);
    await tabPanel.option('selectedIndex', 1);

    await testScreenshot(page, 'TabPanel focus borders.png', { element: DEFAULT_SELECTOR });
  });

  test('TabPanel navigation buttons hover', async ({ page }) => {
    const dataSource: Item[] = [
      {
        title: 'John Heart',
        text: 'John Heart',
      }, {
        title: 'Olivia Peyton',
        text: 'Olivia Peyton',
      }, {
        title: 'Robert Reagan',
        text: 'Robert Reagan',
      }, {
        title: 'Greta Sims',
        text: 'Greta Sims',
      }, {
        title: 'Olivia Peyton',
        text: 'Olivia Peyton',
      },
    ];

    await createWidget(page, 'dxTabPanel', {
      dataSource,
      height: 120,
      width: 400,
      showNavButtons: true,
      selectedIndex: 2,
    });

    const rightNavButton = page.locator(`.${TABS_RIGHT_NAV_BUTTON_CLASS}`);
    await rightNavButton.click();
    await rightNavButton.hover();

    await testScreenshot(page, 'TabPanel right navigation button hovered.png', { element: DEFAULT_SELECTOR });

    const leftNavButton = page.locator(`.${TABS_LEFT_NAV_BUTTON_CLASS}`);
    await leftNavButton.hover();

    await testScreenshot(page, 'TabPanel left navigation button hovered.png', { element: DEFAULT_SELECTOR });
  });

  (['top', 'right', 'bottom', 'left'] as const).forEach((tabsPosition) => {
    const testName = `TabPanel without focus,tabsPosition=${tabsPosition}`;

    test(testName, async ({ page }) => {
      await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'tabpanel');
      await appendElementTo(page, DEFAULT_SELECTOR, 'div', 'tabpanel-rtl');
      await setAttribute(page, DEFAULT_SELECTOR, 'style', 'display: flex; gap: 40px; flex-direction: column; width: fit-content;');

      const dataSource: Item[] = [
        {
          title: 'John Heart',
          text: 'John Heart',
        }, {
          title: 'Olivia Peyton',
          text: 'Olivia Peyton',
        }, {
          title: 'Robert Reagan',
          text: 'Robert Reagan',
        }, {
          title: 'Greta Sims',
          text: 'Greta Sims',
        }, {
          title: 'Olivia Peyton',
          text: 'Olivia Peyton',
        },
      ];

      const tabPanelOptions = {
        dataSource,
        height: 250,
        width: 450,
        tabsPosition,
      };

      await createWidget(page, 'dxTabPanel', tabPanelOptions, '#tabpanel');
      await createWidget(page, 'dxTabPanel', { ...tabPanelOptions, rtlEnabled: true }, '#tabpanel-rtl');

      await testScreenshot(page, `${testName}.png`, { element: DEFAULT_SELECTOR });
    });
  });

  test('TabPanel item focus when clicking on multiview', async ({ page }) => {
    const dataSource: Item[] = [
      {
        title: 'John Heart',
        text: 'John Heart',
      }, {
        title: 'Olivia Peyton',
        text: 'Olivia Peyton',
      }, {
        title: 'Robert Reagan',
        text: 'Robert Reagan',
      }, {
        title: 'Greta Sims',
        text: 'Greta Sims',
      }, {
        title: 'Olivia Peyton',
        text: 'Olivia Peyton',
      },
    ];

    await createWidget(page, 'dxTabPanel', {
      dataSource,
      height: 250,
      width: 450,
    });

    const tabPanel = new TabPanel(page, DEFAULT_SELECTOR);
    await tabPanel.multiView.element.click();
    await testScreenshot(page, 'TabPanel item focus when clicking on multiview.png', { element: DEFAULT_SELECTOR });
  });

  const positions: Position[] = ['top', 'left', 'right', 'bottom'];

  positions.forEach((tabsPosition) => {
    test(`TabPanel border appearance when it placed inside the content of TabPanel with=${tabsPosition}`, async ({ page }) => {
      await insertStylesheetRulesToPage(page, '.dx-tabpanel { margin: 10px }');

      const dataSource: Item[] = [
        {
          title: 'John Heart',
          text: 'John Heart',
        }, {
          title: 'Olivia Peyton',
          text: 'Olivia Peyton',
        },
      ];

      await createWidget(page, 'dxTabPanel', (arg: {
        dataSource: Item[];
        tabsPosition: Position;
        positions: Position[];
      }) => ({
        dataSource: arg.dataSource,
        height: 700,
        width: 500,
        tabsPosition: arg.tabsPosition,
        selectedIndex: 1,
        deferRendering: true,
        itemTemplate: () => {
          const $container = $('<div>');

          arg.positions.forEach((position) => {
            const $tabPanel = ($('<div>') as any).dxTabPanel({
              height: 120,
              tabsPosition: position,
              dataSource: arg.dataSource,
            });

            $container.append($tabPanel);

            $container.append($('<hr>'));
          });

          return $container;
        },
      }), DEFAULT_SELECTOR, { arg: { dataSource, tabsPosition, positions } });

      await testScreenshot(page, `Nested TabPanel borders appearance,tabsPos=${tabsPosition}.png`, { element: DEFAULT_SELECTOR });
    });
  });

  test('TabPanel tabs min-width', async ({ page }) => {
    const dataSource: Item[] = [
      { text: 'ok', title: 'ok' },
      { icon: 'comment' },
      { icon: 'user' },
      { icon: 'money' },
      { text: 'ok', title: 'ok', icon: 'search' },
      { text: 'alignright', title: 'alignright', icon: 'alignright' },
    ];

    await createWidget(page, 'dxTabPanel', {
      dataSource,
      height: 250,
      width: 900,
    });

    await testScreenshot(page, 'TabPanel tabs min-width.png', { element: DEFAULT_SELECTOR });
  });

  (['left', 'right'] as const).forEach((tabsPosition) => {
    test(`TabPanel should be shown correctly even if there is only one tab (tabsPosition=${tabsPosition})`, async ({ page }) => {
      const dataSource: Item[] = [
        {
          title: 'John Heart',
          text: 'John Heart',
        },
      ];

      await createWidget(page, 'dxTabPanel', {
        dataSource,
        height: 120,
        width: 300,
        tabsPosition,
      });

      await testScreenshot(page, `TabPanel with single tab, tabPosition=${tabsPosition}.png`, { element: DEFAULT_SELECTOR });
    });
  });
});
