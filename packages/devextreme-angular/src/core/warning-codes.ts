const WARNING_CODES = {
  LEGACY_CONFIG_COMPONENT_USED: {
    code: 'W3001',
    template: 'You are using the legacy {legacySelector} configuration component. Please upgrade to '
      + 'our new {replacement} configuration component. Upgrade instructions:\n\n'
      + '  https://js.devexpress.com/Angular/Documentation/Guide/Common/DevExtreme_CLI/#Migrate_to_Named_Configuration_Components',
  },
  SERVER_RENDERING_TIMEOUT_EXPIRED: {
    code: 'W3002',
    template: 'Server rendering stopped waiting for {widget} to load data after {timeout} ms. '
      + 'The server HTML may not contain this data. To wait longer, provide a greater DX_SERVER_RENDERING_TIMEOUT value.',
  },
} as const;

export type WarningId = keyof typeof WARNING_CODES;
export type WarningDefinition = typeof WARNING_CODES[WarningId];

export default WARNING_CODES;
