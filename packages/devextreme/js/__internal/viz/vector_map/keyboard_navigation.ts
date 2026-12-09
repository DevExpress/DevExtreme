import messageLocalization from '@ts/core/localization/message';
import { isDefined } from '@ts/core/utils/type';
import type { EngineEvent } from '@ts/events/core/events_engine';
import { drawOutlineFocusRing, drawRectFocusRing, fitFocusRingBox } from '@ts/viz/core/focus_ring';
import { ItemKeyboardNavigation } from '@ts/viz/core/item_keyboard_navigation';
import {
  describePosition,
  getStrokeHalfWidth,
  joinPhrases,
  joinSentences,
} from '@ts/viz/core/keyboard_navigation';
import type { SvgElementInstance } from '@ts/viz/core/renderers/renderer';
import { parseScalar } from '@ts/viz/core/utils';
import type { MapLayerElementInstance, MapLayerInstance } from '@ts/viz/vector_map/map_layer';

const AREA_LAYER_TYPE = 'area';
const ELEMENT_KEYS = ['leftArrow', 'rightArrow', 'home', 'end'];
const LAYER_KEYS = ['upArrow', 'downArrow'];
const ZOOM_IN_KEYS = ['+', '='];
const ZOOM_OUT_KEYS = ['minus'];
const PAN_STEP = 50;
const PAN_SHIFTS: Record<string, number[]> = {
  leftArrow: [-PAN_STEP, 0],
  rightArrow: [PAN_STEP, 0],
  upArrow: [0, -PAN_STEP],
  downArrow: [0, PAN_STEP],
};

export class VectorMapKeyboardNavigation extends ItemKeyboardNavigation<MapLayerElementInstance> {
  private focusedLayerIndex = 0;

  private elementIndexByLayer: number[] = [];

  private hoveredElement: MapLayerElementInstance | null = null;

  private outlineRingClip: SvgElementInstance | null = null;

  private offProjection: (() => void) | null = null;

  dispose(): void {
    this.offProjection?.();
    this.offProjection = null;
    super.dispose();
  }

  protected getDefaultLabel(): string {
    return messageLocalization.format('vizVectorMap-defaultLabel');
  }

  protected getRoleDescription(): string {
    return messageLocalization.format('vizVectorMap-roleDescription');
  }

  protected getInstructions(): string {
    return messageLocalization.format('vizVectorMap-instructions');
  }

  private getLayers(): MapLayerInstance[] {
    const layers = (this.widget._layerCollection?.items() ?? []) as MapLayerInstance[];
    return layers.filter((layer) => layer._handles.length > 0);
  }

  private getLayerOf(element: MapLayerElementInstance): MapLayerInstance | undefined {
    return this.getLayers().find((layer) => layer._handles.includes(element));
  }

  private getLayerElement(layer: MapLayerInstance, layerIndex: number): MapLayerElementInstance {
    const elements = layer._handles;
    return elements[Math.min(this.elementIndexByLayer[layerIndex] ?? 0, elements.length - 1)];
  }

  protected update(): void {
    this.offProjection?.();
    this.offProjection = this.widget._projection.on({
      center: (): void => { this.redrawFocusRing(); },
      zoom: (): void => { this.redrawFocusRing(); },
      screen: (): void => { this.redrawFocusRing(); },
    });
    super.update();
  }

  protected isNavigationKey(keyName: string, keyboardEvent: KeyboardEvent): boolean {
    return !keyboardEvent.shiftKey && [...ELEMENT_KEYS, ...LAYER_KEYS].includes(keyName);
  }

  protected handleExtraKey(
    event: EngineEvent,
    keyName: string,
    keyboardEvent: KeyboardEvent,
  ): boolean {
    const projection = this.widget._projection;
    const isZoomKey = ZOOM_IN_KEYS.includes(keyName) || ZOOM_OUT_KEYS.includes(keyName);
    if (isZoomKey && parseScalar(this.widget._getOption('zoomingEnabled', true), true)) {
      event.preventDefault();
      projection.changeScaledZoom(ZOOM_IN_KEYS.includes(keyName) ? 1 : -1);
      return true;
    }
    const panShift = keyboardEvent.shiftKey ? PAN_SHIFTS[keyName] : undefined;
    if (panShift && parseScalar(this.widget._getOption('panningEnabled', true), true)) {
      event.preventDefault();
      projection.beginMoveCenter();
      projection.moveCenter(panShift);
      projection.endMoveCenter();
      return true;
    }
    return false;
  }

  protected getFirstItem(): MapLayerElementInstance | undefined {
    return this.getLayers()[0]?._handles[0];
  }

  protected getNextItem(
    current: MapLayerElementInstance,
    keyName: string,
  ): MapLayerElementInstance | undefined {
    const layers = this.getLayers();
    const layerIndex = layers.findIndex((layer) => layer._handles.includes(current));
    const elements = layers[layerIndex]._handles;
    const index = elements.indexOf(current);
    switch (keyName) {
      case 'rightArrow':
        return elements[Math.min(index + 1, elements.length - 1)];
      case 'leftArrow':
        return elements[Math.max(index - 1, 0)];
      case 'home':
        return elements[0];
      case 'end':
        return elements[elements.length - 1];
      case 'downArrow': {
        const nextLayerIndex = Math.min(layerIndex + 1, layers.length - 1);
        return this.getLayerElement(layers[nextLayerIndex], nextLayerIndex);
      }
      case 'upArrow': {
        const previousLayerIndex = Math.max(layerIndex - 1, 0);
        return this.getLayerElement(layers[previousLayerIndex], previousLayerIndex);
      }
      default:
        return undefined;
    }
  }

  protected restoreFocusedItem(): MapLayerElementInstance | null {
    const layers = this.getLayers();
    const layerIndex = Math.min(this.focusedLayerIndex, layers.length - 1);
    return layerIndex >= 0 ? this.getLayerElement(layers[layerIndex], layerIndex) : null;
  }

  protected showItem(item: MapLayerElementInstance): void {
    const layers = this.getLayers();
    const layer = this.getLayerOf(item);
    this.focusedLayerIndex = layer ? layers.indexOf(layer) : 0;
    this.elementIndexByLayer[this.focusedLayerIndex] = layer ? layer._handles.indexOf(item) : 0;
    this.clearElementHover();
    item.setHovered(true);
    this.hoveredElement = item;
    const tooltip = this.widget._tooltip;
    if (tooltip.isEnabled()) {
      const rect = this.getRootRelativeRect(item._fig.root.element);
      const offset = this.widget._renderer.getRootOffset();
      const x = offset.left + rect.x + rect.width / 2;
      const y = offset.top + rect.y + rect.height / 2;
      tooltip.show(item.proxy, { x, y, offset: 0 }, { target: item.proxy });
    }
  }

  private clearElementHover(): void {
    if (this.hoveredElement?._ctx) {
      this.hoveredElement.setHovered(false);
    }
    this.hoveredElement = null;
  }

  protected hideItem(): void {
    this.clearElementHover();
    this.widget._tooltip.hide();
  }

  protected removeFocusRing(): void {
    super.removeFocusRing();
    this.outlineRingClip?.dispose();
    this.outlineRingClip = null;
  }

  protected drawItemFocusRing(item: MapLayerElementInstance, group: SvgElementInstance): void {
    const colors = this.getFocusRingColors();
    const figure = item._fig.root;
    if (item._ctx.layer.type === AREA_LAYER_TYPE) {
      group.append(item._ctx.root);
      figure.toForeground();
      this.outlineRingClip = drawOutlineFocusRing(
        this.getRenderer(),
        group,
        figure.element.getAttribute('d') ?? '',
        figure.element.getBBox(),
        colors,
        getStrokeHalfWidth(figure),
      );
      return;
    }
    drawRectFocusRing(
      this.getRenderer(),
      group,
      fitFocusRingBox(this.getGraphicBox(figure), this.widget._canvas),
      colors,
    );
  }

  protected activateItem(item: MapLayerElementInstance, event: EngineEvent): void {
    const layer = this.getLayerOf(item);
    layer?.raiseClick(layer._handles.indexOf(item), event);
  }

  protected describeItem(item: MapLayerElementInstance): string {
    const { proxy } = item;
    const label = proxy.text
      || proxy.attribute(item._ctx.settings?.label?.dataField)
      || proxy.attribute('name');
    return joinPhrases([
      isDefined(label) ? String(label) : undefined,
      item.isSelected() ? messageLocalization.format('vizChart-selected') : undefined,
      describePosition(this.getLayerOf(item)?._handles ?? [], item),
    ]);
  }

  protected describeWidget(): string {
    const layers = this.getLayers()
      .map((layer) => messageLocalization.format(
        'vizVectorMap-layerElements',
        layer.proxy.name,
        layer._handles.length,
      ))
      .join('; ');
    return joinSentences([
      this.getTitle(),
      layers ? messageLocalization.format('vizVectorMap-layers', layers) : undefined,
    ]);
  }
}
