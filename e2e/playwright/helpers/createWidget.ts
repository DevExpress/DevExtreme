import type { Page } from '@playwright/test';
import type { WidgetName, WidgetOptions } from '../models/types';
import { DEFAULT_SELECTOR } from './const';
import { resetPageState } from './testPageUtils';

export interface CreateWidgetOptions<TArg = undefined> {
  disableFxAnimation?: boolean;
  arg?: TArg;
}

type WidgetConfig<TWidgetName> = TWidgetName extends keyof WidgetOptions
  ? WidgetOptions[TWidgetName]
  : object;

export const createWidget = async <TWidgetName extends WidgetName, TArg = undefined>(
  page: Page,
  widgetName: TWidgetName,
  widgetOptions: WidgetConfig<TWidgetName>
    | ((arg: TArg) => WidgetConfig<TWidgetName> | Promise<WidgetConfig<TWidgetName>>),
  selector: string = DEFAULT_SELECTOR,
  { disableFxAnimation = true, arg }: CreateWidgetOptions<TArg> = {},
): Promise<void> => {
  // Handlers cannot pass through the "page.evaluate" arguments, so a configuration with them
  // arrives as a factory that Playwright runs in the page.
  const options = typeof widgetOptions === 'function'
    ? await page.evaluateHandle(widgetOptions as (value: any) => unknown, arg)
    : widgetOptions;

  await page.evaluate(({
    name, widgetConfig, elementSelector, disableAnimation,
  }) => {
    (window as any).DevExpress.fx.off = disableAnimation;
    (window as any).widget = ($(elementSelector) as any)[name](widgetConfig)[name]('instance');
  }, {
    name: widgetName,
    widgetConfig: options,
    elementSelector: selector,
    disableAnimation: disableFxAnimation,
  });
};

// Brings the page back to what a test starts from, so one test can create a widget several times:
// disposes the widget of the last createWidget call, puts an empty element with the same id in
// place of its element, and resets the focus, the selection and the mouse.
export const disposeWidget = async (page: Page): Promise<void> => {
  await page.evaluate(() => {
    const { widget } = window as any;

    if (!widget) {
      return;
    }

    const element: HTMLElement = widget.$element().get(0);
    const emptyElement = document.createElement(element.tagName);

    emptyElement.id = element.id;
    widget.dispose();
    (window as any).widget = undefined;
    element.replaceWith(emptyElement);
  });

  await resetPageState(page);
};
