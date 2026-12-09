type Position = [number, number];

interface Control { onAdd?: () => HTMLElement; onRemove?: () => void }

// A stand-in for the Azure Maps SDK, served to the page in place of atlas.min.js. It has the members
// the Map widget calls, a map that is ready as soon as it is created, and the button of the style
// control, whose image the widget hides from screen readers. It draws no map.
export const azureMapsStub = (): void => {
  const noop = (): void => {};
  const collection = (): Record<string, () => void> => ({ add: noop, remove: noop });
  const getBounds = (positions: Position[]): number[] => [
    Math.min(...positions.map(([longitude]) => longitude)),
    Math.min(...positions.map(([, latitude]) => latitude)),
    Math.max(...positions.map(([longitude]) => longitude)),
    Math.max(...positions.map(([, latitude]) => latitude)),
  ];

  function createMap(container: HTMLElement, options: { style: string; zoom: number }): object {
    // A map has two controls of its own; the widget counts on them when it removes the ones it added.
    let controls: Control[] = [{}, {}];
    let camera = { bounds: [-74.1, 40.6, -73.8, 40.9], center: [-73.98, 40.75], zoom: options.zoom };
    let style = { style: options.style };

    return {
      events: {
        add: (name: string, callback: () => void): void => {
          if (name === 'ready') {
            callback();
          }
        },
        remove: noop,
      },
      getCamera: () => camera,
      setCamera: (value: object): void => { camera = { ...camera, ...value }; },
      getStyle: () => style,
      setStyle: (value: { style: string }): void => { style = value; },
      setUserInteraction: noop,
      resize: noop,
      dispose: noop,
      controls: {
        add: (added: Control[]): void => {
          controls = [...controls, ...added];
          added.forEach((control) => {
            const element = control.onAdd?.();

            if (element) {
              container.append(element);
            }
          });
        },
        remove: (removed: Control[]): void => {
          controls = controls.filter((control) => !removed.includes(control));
          removed.forEach((control) => control.onRemove?.());
        },
        getControls: () => controls,
      },
      markers: {
        add: (marker: { getElement: () => HTMLElement }): void => { container.append(marker.getElement()); },
        remove: (marker: { getElement: () => HTMLElement }): void => { marker.getElement().remove(); },
      },
      popups: collection(),
      layers: collection(),
      sources: collection(),
    };
  }

  function createStyleControl(): Control {
    const element = document.createElement('div');
    const button = document.createElement('button');
    const image = document.createElement('img');

    element.className = 'azure-maps-control-container';
    element.setAttribute('aria-label', 'Map Style Control');
    button.className = 'azure-maps-control-button curr-style';
    button.setAttribute('aria-label', 'Select Style');
    image.alt = 'Road';
    button.append(image, 'Road');
    element.append(button);

    return { onAdd: () => element, onRemove: () => element.remove() };
  }

  function createMarker(options: { htmlContent?: Node }): object {
    const element = document.createElement('div');

    if (options.htmlContent) {
      element.append(options.htmlContent);
    }

    return { getElement: () => element };
  }

  function createPopup(): object {
    let opened = false;

    return {
      open: (): void => { opened = true; },
      close: (): void => { opened = false; },
      isOpen: () => opened,
    };
  }

  function createControl(): Control {
    return {};
  }

  function createPosition(longitude: number, latitude: number): Position {
    return [longitude, latitude];
  }

  function createLineString(coordinates: Position[]): object {
    return { type: 'LineString', coordinates };
  }

  function createFeature(geometry: object, properties: object): object {
    return { geometry, properties };
  }

  function createBoundingBox(bounds: number[]): number[] {
    return [...bounds];
  }

  createBoundingBox.fromPositions = getBounds;
  createBoundingBox.merge = (first: number[], second: number[]): number[] => getBounds([
    [first[0], first[1]], [first[2], first[3]], [second[0], second[1]], [second[2], second[3]],
  ]);

  function createDataSource(): object {
    return { add: noop };
  }

  function createLineLayer(): object {
    return {};
  }

  // The widget creates each of these with "new": a function that returns an object can be called so.
  (window as unknown as { atlas: object }).atlas = {
    Map: createMap,
    HtmlMarker: createMarker,
    Popup: createPopup,
    control: {
      CompassControl: createControl,
      PitchControl: createControl,
      ZoomControl: createControl,
      StyleControl: createStyleControl,
    },
    data: {
      Position: createPosition,
      LineString: createLineString,
      Feature: createFeature,
      BoundingBox: createBoundingBox,
    },
    source: { DataSource: createDataSource },
    layer: { LineLayer: createLineLayer },
  };
};

// GET /route/directions/json: a route through the four locations of the Routes demo, not the data
// of the routing service.
export const azureRouteDirections = {
  routes: [{
    legs: [{
      points: [
        { latitude: 40.7825, longitude: -73.966111 },
        { latitude: 40.755833, longitude: -73.986389 },
        { latitude: 40.753889, longitude: -73.981389 },
        { latitude: 40.713474, longitude: -74.005536 },
      ],
    }],
  }],
};
