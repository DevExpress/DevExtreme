import type { ToolbarPreparingEvent } from '@js/ui/data_grid';
import type { ToolbarItem } from '@ts/grids/grid_core/header_panel/types';

export interface ToolbarPreparingTracker {
  onToolbarPreparing: (e: ToolbarPreparingEvent) => void;
  getCallCount: () => number;
  resetCallCount: () => void;
  getItems: () => ToolbarItem[];
  getItem: (name: string) => ToolbarItem | undefined;
  getItemNames: () => (string | undefined)[];
}

export const trackToolbarPreparing = (
  customizeItems?: (items: ToolbarItem[]) => void,
): ToolbarPreparingTracker => {
  let callCount = 0;
  let lastItems: ToolbarItem[] = [];

  return {
    onToolbarPreparing: (e): void => {
      const items = (e.toolbarOptions.items ?? []) as ToolbarItem[];

      callCount += 1;
      customizeItems?.(items);
      lastItems = [...items];
    },
    getCallCount: (): number => callCount,
    resetCallCount: (): void => {
      callCount = 0;
    },
    getItems: (): ToolbarItem[] => lastItems,
    getItem: (name): ToolbarItem | undefined => lastItems.find((item) => item.name === name),
    getItemNames: (): (string | undefined)[] => lastItems.map((item) => item.name),
  };
};

export const moveToolbarItemToBefore = (name: string) => (items: ToolbarItem[]): void => {
  const item = items.find((toolbarItem) => toolbarItem.name === name);

  if (item) {
    item.location = 'before';
  }
};
