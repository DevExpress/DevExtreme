/* eslint-disable func-names */
/* eslint-disable @typescript-eslint/no-use-before-define */

import '@ts/viz/tree_map/api';
import '@ts/viz/tree_map/states';

import { expand } from '@ts/viz/core/helpers';
import { normalizeEnum as _normalizeEnum } from '@ts/viz/core/utils';
import { buildRectAppearance } from '@ts/viz/tree_map/common';
import Node from '@ts/viz/tree_map/node';
import TreeMapBase from '@ts/viz/tree_map/tree_map.base';

const proto = TreeMapBase.prototype;
const nodeProto = Node.prototype;

const MODE_NONE = 0;
const MODE_SINGLE = 1;
const MODE_MULTIPLE = 2;

const STATE_CODE = 2;

proto._eventsMap.onSelectionChanged = { name: 'selectionChanged' };

expand(proto._handlers, 'calculateAdditionalStates', (states, options) => {
  states[2] = options.selectionStyle ? buildRectAppearance(options.selectionStyle) : {};
});

nodeProto.statesMap[2] = STATE_CODE;
nodeProto.statesMap[3] = STATE_CODE;
nodeProto.additionalStates.push(2);

expand(proto, '_onNodesCreated', function (this: TreeMapBase) {
  this._selectionList.length = 0;
});

expand(proto, '_extendProxyType', function (this: TreeMapBase, proxyProto) {
  // eslint-disable-next-line @typescript-eslint/no-this-alias -- for nested functions
  const that = this;

  proxyProto.select = function (this: Pick<Node, '_id'>, state): void {
    that._selectNode(this._id, !!state);
  };
  proxyProto.isSelected = function (this: Pick<Node, '_id'>): boolean {
    return that._selectionList.includes(this._id);
  };
  that._selectionList = [];
});

TreeMapBase.addChange({
  code: 'SELECTION_MODE',
  handler(this: TreeMapBase) {
    const option = _normalizeEnum(this._getOption('selectionMode', true));
    const selectionList = this._selectionList;
    /* eslint-disable-next-line @typescript-eslint/init-declarations --
       pop() is typed number | undefined */
    let tmp;

    let mode = MODE_SINGLE;
    if (option === 'none') {
      mode = MODE_NONE;
    } else if (option === 'multiple') {
      mode = MODE_MULTIPLE;
    }
    if (mode === MODE_SINGLE && selectionList.length > 1) {
      tmp = selectionList.pop();
      this.clearSelection();
      selectionList.push(tmp);
    } else if (mode === MODE_NONE) {
      this.clearSelection();
    }
    this._selectionMode = mode;
  },
  isThemeDependent: true,
  isOptionChange: true,
  option: 'selectionMode',
});

expand(proto, '_applyTilesAppearance', function (this: TreeMapBase) {
  if (this._selectionList.length) {
    bringSelectedTilesToForeground(this._nodes, this._selectionList);
  }
});

const tileToFront = [leafToFront, groupToFront];

function bringSelectedTilesToForeground(nodes, selectionList): void {
  const ii = selectionList.length;

  for (let i = 0; i < ii; i += 1) {
    const node = nodes[selectionList[i]];
    tileToFront[Number(node.isNode())](node.tile);
  }
}

function leafToFront(content): void {
  content.toForeground();
}

function groupToFront(content): void {
  content.outer.toForeground();
  content.inner.toForeground();
}

proto._applySelectionState = function (this: TreeMapBase, index, state): void {
  const node = this._nodes[index];

  node.setState(STATE_CODE, state);
  this._eventTrigger('selectionChanged', { node: node.proxy });
};

proto._selectNode = function (this: TreeMapBase, index, state): void {
  /* eslint-disable-next-line @typescript-eslint/init-declarations --
     pop() is typed number | undefined */
  let tmp;

  if (this._selectionMode !== MODE_NONE) {
    this._context.suspend();
    const selectionList = this._selectionList;
    const k = selectionList.indexOf(index);
    if (state && k === -1) {
      if (this._selectionMode === MODE_SINGLE && selectionList.length) {
        tmp = selectionList.pop();
        this._applySelectionState(tmp, false);
      }
      selectionList.push(index);
      this._applySelectionState(index, true);
    } else if (!state && k >= 0) {
      selectionList.splice(k, 1);
      this._applySelectionState(index, false);
    }
    this._context.resume();
  }
};

proto.clearSelection = function (this: TreeMapBase): void {
  const selectionList = this._selectionList;
  const ii = selectionList.length;

  if (this._selectionMode !== MODE_NONE) {
    this._context.suspend();
    for (let i = 0; i < ii; i += 1) {
      this._applySelectionState(selectionList[i], false);
    }
    selectionList.length = 0;
    this._context.resume();
  }
};
