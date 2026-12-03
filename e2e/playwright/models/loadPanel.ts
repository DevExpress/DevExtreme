import type { WidgetName } from './types';
import Overlay from './overlay';

export default class LoadPanel extends Overlay {
  name: WidgetName = 'dxLoadPanel';

  public getShadowWidth(): Promise<number> {
    return this.getWrapper().evaluate((wrapper: HTMLElement) => wrapper.offsetWidth);
  }

  public getShadowHeight(): Promise<number> {
    return this.getWrapper().evaluate((wrapper: HTMLElement) => wrapper.offsetHeight);
  }

  public getShadowOffset(): Promise<{ left: number; top: number }> {
    return this.getWrapper().evaluate((wrapper) => ($(wrapper) as any).offset());
  }
}
