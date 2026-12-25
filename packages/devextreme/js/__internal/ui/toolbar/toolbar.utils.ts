import type { dxElementWrapper } from '@js/core/renderer';
import $ from '@js/core/renderer';
import type { Item } from '@js/ui/toolbar';
import { getComponentInstance } from '@ts/core/utils/public_component';
import { isElementVisible } from '@ts/core/utils/selectors';
import type Widget from '@ts/core/widget/widget';
import { INVISIBLE_STATE_CLASS, WIDGET_CLASS } from '@ts/core/widget/widget';
import { BUTTON_GROUP_CLASS } from '@ts/ui/button_group';
import {
  DROP_DOWN_MENU_BUTTON_CLASS,
  LOOKUP_CLASS,
  MENU_CLASS,
  NATIVE_FOCUSABLE_SELECTOR,
  TEXTEDITOR_CLASS,
  TOOLBAR_COMPONENTS_SELECTOR,
  TOOLBAR_HIDDEN_ITEM,
  TOOLBAR_ITEMS,
} from '@ts/ui/toolbar/constants';
import type ToolbarMenuList from '@ts/ui/toolbar/internal/toolbar.menu.list';
import type Toolbar from '@ts/ui/toolbar/toolbar';

function resolveFocusTarget(
  instance: Widget,
): dxElementWrapper | undefined {
  const $focusTarget = instance._focusTarget?.() ?? $(instance.element());
  const $buttonGroup = $focusTarget.find(`.${BUTTON_GROUP_CLASS}`).first();

  return $buttonGroup.length ? $buttonGroup : $focusTarget;
}

// The content of a hidden container has no layout, so its visibility is determined by classes.
export function filterVisible(
  $elements: dxElementWrapper,
  $container: dxElementWrapper,
): dxElementWrapper {
  const $visibleElements = $elements.filter((_index, element) => isElementVisible(element));

  if ($visibleElements.length || isElementVisible($container.get(0))) {
    return $visibleElements;
  }

  const hiddenElements = $container.find(`.${INVISIBLE_STATE_CLASS}, .${TOOLBAR_HIDDEN_ITEM}`).toArray();
  const visibleElements = $elements.toArray().filter(
    (element) => !hiddenElements.some((hiddenElement) => hiddenElement.contains(element)),
  );

  return $(visibleElements);
}

export function getFirstVisible(
  $elements: dxElementWrapper,
  $item: dxElementWrapper,
): dxElementWrapper {
  const $visibleElements = filterVisible($elements, $item);

  return ($visibleElements.length ? $visibleElements : $elements).first();
}

export function isItemContentHidden($item: dxElementWrapper): boolean {
  if ($item.hasClass(DROP_DOWN_MENU_BUTTON_CLASS)) {
    return false;
  }

  const $components = $item.find(TOOLBAR_COMPONENTS_SELECTOR);
  const $content = $components.length ? $components : $item.find(NATIVE_FOCUSABLE_SELECTOR);

  return $content.length > 0 && !filterVisible($content, $item).length;
}

export function getOuterComponents($container: dxElementWrapper): Widget[] {
  const outerElements: Element[] = [];

  $container.find(`.${WIDGET_CLASS}`).toArray().forEach((element) => {
    const lastOuterElement = outerElements[outerElements.length - 1];

    if (!lastOuterElement?.contains(element)) {
      outerElements.push(element);
    }
  });

  return outerElements
    .map((element) => getComponentInstance<Widget>($(element)))
    .filter((component) => component !== undefined);
}

export function getItemComponentInstance($item: dxElementWrapper): Widget | undefined {
  const $component = getFirstVisible($item.find(TOOLBAR_COMPONENTS_SELECTOR), $item);
  return $component.length ? getComponentInstance<Widget>($component) : undefined;
}

export function getItemFocusTarget($item: dxElementWrapper): dxElementWrapper | undefined {
  if ($item.hasClass(DROP_DOWN_MENU_BUTTON_CLASS)) {
    return $item;
  }

  const $components = $item.find(TOOLBAR_COMPONENTS_SELECTOR);

  if (!$components.length) {
    const $nativeFocusable = getFirstVisible($item.find(NATIVE_FOCUSABLE_SELECTOR), $item);
    return $nativeFocusable.length ? $nativeFocusable : undefined;
  }

  const $component = getFirstVisible($components, $item);
  const itemInstance = getComponentInstance<Widget>($component);

  if (!itemInstance) {
    return undefined;
  }

  if ($component.hasClass(MENU_CLASS)) {
    return $item;
  }
  if ($component.hasClass(TEXTEDITOR_CLASS) && !$component.hasClass(LOOKUP_CLASS)) {
    return $(itemInstance.element());
  }

  return resolveFocusTarget(itemInstance);
}

export function restoreLookupTabIndex($container: dxElementWrapper): void {
  $container.find(`.${LOOKUP_CLASS}`).toArray().forEach((element) => {
    const lookup = getComponentInstance<Widget>($(element));

    if (lookup?._isFocusable()) {
      lookup._renderFocusTarget();
    }
  });
}

export function toggleItemFocusableElementTabIndex(
  context: Toolbar | ToolbarMenuList | undefined,
  item: Item,
): void {
  if (!context) return;

  const $item = context._findItemElementByItem(item);
  if (!$item.length) {
    return;
  }

  const itemData = context._getItemData($item);
  const { disabled } = context.option();
  const isItemNotFocusable = !!(itemData.options?.disabled || itemData.disabled || disabled);

  const { widget } = itemData;

  if (widget && TOOLBAR_ITEMS.includes(widget)) {
    const $component = $item.find(widget.toLowerCase().replace('dx', '.dx-'));
    if ($component.length) {
      const itemInstance = getComponentInstance<Widget>($component);

      if (!itemInstance) {
        return;
      }

      const $focusTarget = resolveFocusTarget(itemInstance);

      const tabIndex = itemData.options?.tabIndex;
      $focusTarget?.attr('tabIndex', isItemNotFocusable ? -1 : (tabIndex ?? 0));
    }
  }
}
