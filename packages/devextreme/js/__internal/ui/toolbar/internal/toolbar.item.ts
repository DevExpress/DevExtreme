import type { Item } from '@js/ui/toolbar';
import type { ItemExtraOption } from '@ts/ui/collection/item';
import CollectionItem from '@ts/ui/collection/item';
import type ToolbarBase from '@ts/ui/toolbar/toolbar.base';

class ToolbarItem extends CollectionItem<Item> {
  _options!: ItemExtraOption<Item> & {
    owner: ToolbarBase;
  };

  _renderDisabled(value: boolean | undefined, oldValue?: boolean): void {
    this._options.owner._updateItemState(() => super._renderDisabled(value, oldValue));
  }

  _renderVisible(value: boolean | undefined, oldValue?: boolean): void {
    this._options.owner._updateItemState(() => super._renderVisible(value, oldValue));
  }
}

export default ToolbarItem;
