import { join } from 'path';
import type { Page, Route } from '@playwright/test';
import { azureMapsStub, azureRouteDirections } from '../../../testing/apiMocks/azureMaps';
import type { MockRequest } from '../../../testing/apiMocks/types';
import { getCrossOriginHeaders, widgetsGalleryHandlers } from '../../../testing/apiMocks/widgetsGalleryHandlers';
import { xmlaRules } from '../../../testing/apiMocks/xmlaRules';

const GOOGLE_FONTS = /^https:\/\/fonts\.googleapis\.com\//;
const AZURE_MAPS = 'atlas.microsoft.com';
const MARKER_ICON = 'https://js.devexpress.com/Demos/WidgetsGallery/JSDemos/images/maps/map-marker.png';
const LOCAL_MARKER_ICON = join(__dirname, '..', '..', '..', 'images', 'maps', 'map-marker.png');

// The handlers compare the method in lower case.
const toMockRequest = (route: Route): MockRequest => {
  const request = route.request();

  return {
    url: request.url(),
    method: request.method().toLowerCase(),
    body: request.postData() ?? undefined,
    headers: request.headers(),
  };
};

export async function mockApi(page: Page): Promise<void> {
  await page.route('**/*', async (route) => {
    const request = toMockRequest(route);
    const handler = widgetsGalleryHandlers.find((x) => x.matches(request));

    if (handler) {
      await route.fulfill({
        status: 200,
        headers: { ...getCrossOriginHeaders(request), 'content-type': 'application/json' },
        body: JSON.stringify(handler.respond(request)),
      });
      return;
    }

    const xmlaRule = xmlaRules.find((x) => x.matches(request));

    if (xmlaRule) {
      await route.fulfill({ status: 200, headers: xmlaRule.headers, body: xmlaRule.body });
      return;
    }

    await route.fallback();
  });

  // Material themes import Roboto from Google Fonts; without it they use the font installed on the machine.
  await page.route(GOOGLE_FONTS, (route) => route.fulfill({ contentType: 'text/css' }));
}

// The Map demos load the Azure Maps SDK, and the SDK asks its service for the map. The demo gets a
// stand-in for the SDK and for the routing service, and the marker icon from the local copy, so the
// test does not depend on the live services.
export async function mockMapServices(page: Page): Promise<void> {
  const headers = { 'access-control-allow-origin': '*' };

  await page.route((url) => url.hostname === AZURE_MAPS, async (route) => {
    const { pathname } = new URL(route.request().url());

    if (pathname.endsWith('/atlas.min.js')) {
      await route.fulfill({ contentType: 'text/javascript', body: `(${azureMapsStub.toString()})();` });
    } else if (pathname.endsWith('/atlas.min.css')) {
      await route.fulfill({ contentType: 'text/css', headers, body: '' });
    } else if (pathname === '/route/directions/json') {
      await route.fulfill({ contentType: 'application/json', headers, body: JSON.stringify(azureRouteDirections) });
    } else {
      await route.fallback();
    }
  });

  await page.route(MARKER_ICON, (route) => route.fulfill({ path: LOCAL_MARKER_ICON }));
}
