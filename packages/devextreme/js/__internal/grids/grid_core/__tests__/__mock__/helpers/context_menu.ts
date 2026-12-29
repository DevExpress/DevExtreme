import { jest } from '@jest/globals';
import type { ContextMenuPreparingEvent } from '@js/ui/data_grid';
import type { GridContextMenuItem } from '@ts/grids/grid_core/views/types';

interface GridInstance {
  element: () => HTMLElement;
  option: (name: string, value: unknown) => void;
}

export const openContextMenu = (
  instance: GridInstance,
  target: Element | null | undefined,
): GridContextMenuItem[] => {
  if (!target) {
    throw new Error('The context menu target is not rendered');
  }

  const onContextMenuPreparing = jest.fn<(e: ContextMenuPreparingEvent) => void>();

  instance.option('onContextMenuPreparing', onContextMenuPreparing);
  target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));

  if (!onContextMenuPreparing.mock.calls.length) {
    throw new Error('The context menu is not requested');
  }

  return (onContextMenuPreparing.mock.calls[0][0].items ?? []) as GridContextMenuItem[];
};

export const openHeaderContextMenu = (
  instance: GridInstance,
  caption: string,
): GridContextMenuItem[] => {
  const headerCells = Array.from(instance.element().querySelectorAll('.dx-header-row > td'));

  return openContextMenu(
    instance,
    headerCells.find((cell) => cell.textContent === caption),
  );
};
