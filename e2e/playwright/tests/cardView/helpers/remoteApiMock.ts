import type { MockedRequest } from '../../../helpers/apiMock';

export const remoteData = new Array(10)
  .fill(null)
  .map((_, idx) => ({
    id: idx, A: `A_${idx}`, B: `B_${idx}`, C: `C_${idx}`,
  }));

export const remoteDataGroupedByA = new Array(10)
  .fill(null)
  .map((_, idx) => ({
    key: `A_${idx}`,
    items: null,
  }));

export const remoteApiMock: MockedRequest[] = [{
  url: /\/api\/data\?.*group=.*filter=.*A_11/,
  body: {
    data: remoteDataGroupedByA.filter((item) => item.key.includes('A_11')),
  },
}, {
  url: /\/api\/data\?.*group=.*filter=.*A_1/,
  body: {
    data: remoteDataGroupedByA.filter((item) => item.key.includes('A_1')),
  },
}, {
  url: /\/api\/data\?.*group=/,
  body: {
    data: remoteDataGroupedByA,
  },
}, {
  url: /\/api\/data/,
  body: {
    data: remoteData,
  },
}];

export const remoteApiIdGroupMock: MockedRequest[] = [{
  url: /\/api\/data\?.*group=/,
  body: {
    data: [
      { key: 0, items: null },
      { key: 5, items: null },
    ],
  },
}, {
  url: /\/api\/data/,
  body: {
    data: remoteData,
  },
}];
