/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/no-shadow */
/* eslint-disable @typescript-eslint/init-declarations */

import '@ts/viz/tree_map/api';

import type { dxTreeMapNode } from '@js/viz/tree_map';
import { expand } from '@ts/viz/core/helpers';
import type Node from '@ts/viz/tree_map/node';
import TreeMapBase from '@ts/viz/tree_map/tree_map.base';

const proto = TreeMapBase.prototype;

proto._eventsMap.onDrill = { name: 'drill' };

expand(proto, '_extendProxyType', function (this: TreeMapBase, proto) {
  // eslint-disable-next-line @typescript-eslint/no-this-alias -- for nested functions
  const that = this;

  proto.drillDown = function (this: Pick<Node, '_id'>): void {
    that._drillToNode(this._id);
  };
});

expand(proto, '_onNodesCreated', function (this: TreeMapBase) {
  this._drilldownIndex = -1;
});

proto._drillToNode = function (this: TreeMapBase, index): void {
  let node;

  if (this._drilldownIndex !== index) {
    node = this._nodes[index] || this._root;
    if (node.nodes) {
      this._drilldownIndex = index;
      this._topNode = node;
      this._context.suspend();
      this._context.change(['MAX_DEPTH', 'NODES_RESET']);
      this._context.resume();
      this._eventTrigger('drill', { node: node.proxy });
    }
  }
};

proto.resetDrillDown = function (this: TreeMapBase): TreeMapBase {
  this._drillToNode(-1);
  return this;
};

proto.drillUp = function (this: TreeMapBase): TreeMapBase {
  this._drillToNode(this._topNode.parent._id || -1);
  return this;
};

proto.getCurrentNode = function (this: TreeMapBase): dxTreeMapNode {
  return this._topNode.proxy as dxTreeMapNode;
};
