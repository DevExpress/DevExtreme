let nextDataKey = 1;

export function generateDataKey(): string {
  const dataKey = `vectormap-data-${nextDataKey}`;
  nextDataKey += 1;
  return dataKey;
}

/// #DEBUG
// eslint-disable-next-line @typescript-eslint/naming-convention -- name used by the tests
export function _TESTS_resetDataKey(): void {
  nextDataKey = 1;
}
/// #ENDDEBUG
