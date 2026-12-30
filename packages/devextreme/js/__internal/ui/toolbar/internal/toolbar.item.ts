import type { Item } from '@js/ui/toolbar';
import type { ItemExtraOption } from '@ts/ui/collection/item';
import CollectionItem from '@ts/ui/collection/item';
import type ToolbarBase from '@ts/ui/toolbar/toolbar.base';

class ToolbarItem extends CollectionItem<Item> {
  _options!: ItemExtraOption<Item> & {
    owner: ToolbarBase;
  };

  _renderDisabled(value: boolean | undefined, oldValue?: boolean): void {
    super._renderDisabled(value, oldValue);
    this._restoreTabStop();
  }

  _renderVisible(value: boolean | undefined, oldValue?: boolean): void {
    super._renderVisible(value, oldValue);
    this._restoreTabStop();
  }

  _restoreTabStop(): void {
    // The first call comes from the constructor, when the item is not in the Toolbar yet
    const isRendered = this._$element.parent().length > 0;

    if (isRendered) {
      this._options.owner._restoreRovingTabIndex();
    }
  }
}

export default ToolbarItem;
