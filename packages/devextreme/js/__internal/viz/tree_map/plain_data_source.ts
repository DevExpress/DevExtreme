/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/no-use-before-define */

import type { ThemeValue } from '@ts/viz/core/base_theme_manager';
import type { ProcessedDataItems } from '@ts/viz/tree_map/tree_map.base';
import TreeMapBase from '@ts/viz/tree_map/tree_map.base';

const proto = TreeMapBase.prototype;

proto._optionChangesMap.idField = 'NODES_CREATE';
proto._optionChangesMap.parentField = 'NODES_CREATE';

proto._processDataSourceItems = function (
  this: TreeMapBase,
  items: ThemeValue[],
): ProcessedDataItems {
  const struct = {};
  const idField = this._getOption('idField', true);
  const parentField = this._getOption('parentField', true);
  const rootNodes: ThemeValue[] = [];
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let tmpItems;
  // eslint-disable-next-line @typescript-eslint/init-declarations -- set in the loop below
  let item;

  if (!idField || !parentField || items.length === 0) {
    return { items, isPlain: false };
  }

  for (const currentItem of items) {
    const parentId = currentItem[parentField];
    if (parentId) {
      struct[parentId] = struct[parentId] || { items: [] };
      tmpItems = struct[parentId].items;
    } else {
      tmpItems = rootNodes;
    }
    tmpItems.push(currentItem);
  }

  treeFiller({ struct, idField }, rootNodes);

  for (item of Object.keys(struct)) {
    if (struct[item]) {
      rootNodes.push(struct[item]);
    }
  }

  return { items: rootNodes, isPlain: true };
};

function treeFiller(context, items): void {
  const { struct } = context;

  for (const currentItem of items) {
    const id = currentItem[context.idField];
    if (struct[id]) {
      currentItem.items = struct[id].items;
      struct[id] = null;
      treeFiller(context, currentItem.items);
    }
  }
}
