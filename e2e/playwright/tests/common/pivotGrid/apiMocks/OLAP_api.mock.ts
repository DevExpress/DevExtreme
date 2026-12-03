import type { Page } from '@playwright/test';
import dimensions from './OLAP_dimensions_response';
import levels from './OLAP_levels_response';
import hierarchies from './OLAP_hierarchies_response';
import measures from './OLAP_measures_response';
import measureGroups from './OLAP_measure_groups_response';
import count from './OLAP_count_response';
import countColumnsOnly from './OLAP_count_columns_only_response';
import data from './OLAP_data_response';
import dataOffset from './OLAP_data_offset_response';
import dataColumnsOnly from './OLAP_data_columns_only_response';

interface XmlaResponse {
  matches: (requestBody: string) => boolean;
  body: string;
}

export const OFFSET_ROWS_REQUEST = /set \[DX_columns] as Subset\(.*, 0, \d*\) set \[DX_rows] as Subset\(.*, \d{2,}, \d*\) SELECT/;

const XMLA_RESPONSES: XmlaResponse[] = [
  {
    matches: (requestBody) => requestBody.includes('<RequestType>MDSCHEMA_DIMENSIONS</RequestType>'),
    body: dimensions,
  },
  {
    matches: (requestBody) => requestBody.includes('<RequestType>MDSCHEMA_MEASURES</RequestType>'),
    body: measures,
  },
  {
    matches: (requestBody) => requestBody.includes('<RequestType>MDSCHEMA_HIERARCHIES</RequestType>'),
    body: hierarchies,
  },
  {
    matches: (requestBody) => requestBody.includes('<RequestType>MDSCHEMA_LEVELS</RequestType>'),
    body: levels,
  },
  {
    matches: (requestBody) => requestBody.includes('<RequestType>MDSCHEMA_MEASUREGROUPS</RequestType>'),
    body: measureGroups,
  },
  {
    matches: (requestBody) => /set \[DX_columns] as Subset\(.*, 0, \d*\) set \[DX_rows] as Subset\(.*, 0, \d*\) SELECT/.test(requestBody),
    body: data,
  },
  {
    matches: (requestBody) => /as COUNT\(\[DX_columns]\) .* as COUNT\(\[DX_rows]\) SELECT/.test(requestBody),
    body: count,
  },
  {
    matches: (requestBody) => OFFSET_ROWS_REQUEST.test(requestBody),
    body: dataOffset,
  },
  {
    matches: (requestBody) => /set \[DX_columns] as Subset\(.*, 0, \d*\) SELECT/.test(requestBody),
    body: dataColumnsOnly,
  },
  {
    matches: (requestBody) => requestBody.includes('as COUNT([DX_columns]) SELECT'),
    body: countColumnsOnly,
  },
];

export const mockOLAPApi = async (page: Page): Promise<void> => {
  await page.route('**/api/data', async (route) => {
    const request = route.request();

    if (request.method() === 'OPTIONS') {
      await route.fulfill({
        status: 200,
        headers: {
          'access-control-allow-headers': 'Origin, Content-Type, Accept',
          'access-control-allow-origin': '*',
          'access-control-request-method': 'POST',
          allow: 'OPTIONS, TRACE, GET, HEAD, POST',
        },
      });
      return;
    }

    const requestBody = request.postData() ?? '';
    const response = request.method() === 'POST'
      ? XMLA_RESPONSES.find(({ matches }) => matches(requestBody))
      : undefined;

    if (!response) {
      await route.fallback();
      return;
    }

    await route.fulfill({
      status: 200,
      headers: { 'access-control-allow-origin': '*', 'content-type': 'text/xml' },
      body: response.body,
    });
  });
};
