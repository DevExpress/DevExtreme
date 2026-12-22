// The Content Security Policy of the demo pages: a strict base and what each demo, widget or
// framework needs on top of it. The screenshot tests (testing/common.spec.ts) open the pages with it.

const CSP_BASE_DIRECTIVES = {
  'default-src': ["'none'"],
  'script-src': ["'self'", 'https://esm.sh', 'https://cdnjs.cloudflare.com', 'https://cdn.jsdelivr.net'],
  'style-src': ["'self'", 'https://maxcdn.bootstrapcdn.com'],
  'img-src': ["'self'"],
  'font-src': ["'self'"],
  'connect-src': ["'self'", 'https://js.devexpress.com', 'https://demos.devexpress.com'],
  'worker-src': ["'self'"],
  'frame-src': ["'self'"],
  'object-src': ["'none'"],
  'base-uri': ["'none'"],
  'form-action': ["'self'"],
  'frame-ancestors': ["'none'"],
};

// The material themes import their fonts from Google Fonts, as the Security Considerations guide says.
const MATERIAL_STYLE_SRC = ['https://fonts.googleapis.com'];

const DEMO_OPENAI_CONNECT_SRC = ['https://public-api.devexpress.com'];

const CSP_DEMO_ALLOWLIST = {
  'Button/Icons': {
    'font-src': ['https://maxcdn.bootstrapcdn.com'],
  },
  // Azure Maps SDK: inline styles, blob workers, data: images, font glyphs.
  Map: {
    'script-src': ['https://atlas.microsoft.com'],
    'connect-src': ['https://atlas.microsoft.com'],
    'worker-src': ['blob:'],
    'img-src': ['data:'],
    'font-src': ['https://atlas.microsoft.com'],
    'style-src-elem': ["'self'", "'unsafe-inline'"],
  },
  // An Azure map with markers adds blob: images, and the demo with routes gets inline style attributes
  // too. The marker icon is hosted on js.devexpress.com. The check on the CI agent passes without
  // these entries, a local run does not.
  'Map/Markers': {
    'img-src': ['blob:', 'https://js.devexpress.com'],
  },
  'Map/Routes': {
    'img-src': ['blob:'],
    'style-src-attr': ["'unsafe-inline'"],
  },
  'Map/OpenStreetMapProvider': {
    'img-src': ['https://tiles-eu.stadiamaps.com'],
    'connect-src': ['https://api-eu.stadiamaps.com'],
  },
  'DataGrid/CollaborativeEditing': {
    'connect-src': ['wss://js.devexpress.com'],
  },
  'Charts/SignalRService': {
    'connect-src': ['wss://js.devexpress.com'],
  },
  'Charts/SpiderWeb': {
    'font-src': ['https://fonts.gstatic.com'],
  },
  'Common/ListsOverview': {
    'img-src': ['data:'],
  },
  'CardView/WebAPIService': {
    'img-src': ['data:'],
  },
  'DataGrid/SignalRService': {
    'connect-src': ['wss://js.devexpress.com'],
    // Country-flag glyphs are painted via a data: CSS background (all frameworks).
    'img-src': ['data:'],
  },
  'Scheduler/SignalRService': {
    'connect-src': ['wss://js.devexpress.com'],
  },
  'DataGrid/ExcelJSExportImages': {
    'img-src': ['data:'],
  },
  'DataGrid/InfiniteScrolling': {
    'img-src': ['data:'],
  },
  'DataGrid/LocalReordering': {
    'img-src': ['data:'],
  },
  'DataGrid/Cell': {
    'img-src': ['data:'],
  },
  'DataGrid/PDFExportImages': {
    'img-src': ['data:'],
  },
  'DataGrid/RemoteCRUDOperations': {
    'img-src': ['data:'],
  },
  'DataGrid/RemoteGrouping': {
    'img-src': ['data:'],
  },
  'DataGrid/RemoteReordering': {
    'img-src': ['data:'],
  },
  'DataGrid/RemoteVirtualScrolling': {
    'img-src': ['data:'],
  },
  'DataGrid/SemanticSearch': {
    'img-src': ['data:'],
  },
  'DataGrid/VirtualScrolling': {
    'img-src': ['data:'],
  },
  'DataGrid/WebAPIService': {
    'img-src': ['data:'],
  },
  'TreeList/FocusedRow': {
    'img-src': ['data:'],
  },
  // The screenshot test reloads the data, and the grid shows a data: image while it loads.
  'TreeList/LoadDataOnDemand': {
    'img-src': ['data:'],
  },
  'TreeList/WebAPIService': {
    'img-src': ['data:'],
  },
  Gantt: {
    'img-src': ['data:'],
  },
  'Gantt/TaskTemplate': {
    'style-src-attr': ["'unsafe-inline'"],
  },
  Diagram: {
    'img-src': ['data:'],
    'font-src': ['https://maxcdn.bootstrapcdn.com'],
  },
  FileManager: {
    'img-src': ['data:'],
  },
  'Resizable/Overview': {
    'img-src': ['data:'],
  },
  'Scheduler/GoogleCalendarIntegration': {
    'connect-src': ['https://www.googleapis.com'],
  },
  'DataGrid/AIAssistant': {
    'connect-src': DEMO_OPENAI_CONNECT_SRC,
  },
  'DataGrid/AIColumns': {
    'connect-src': DEMO_OPENAI_CONNECT_SRC,
  },
  'DataGrid/AIPoweredDetailView': {
    'connect-src': DEMO_OPENAI_CONNECT_SRC,
  },
  'Form/SmartPaste': {
    'connect-src': DEMO_OPENAI_CONNECT_SRC,
  },
  'HtmlEditor/AITextEditing': {
    'connect-src': DEMO_OPENAI_CONNECT_SRC,
  },
  'Chat/AIAndChatbotIntegration': {
    'connect-src': DEMO_OPENAI_CONNECT_SRC,
  },
  'Chat/PageLevelAIAssistant': {
    'connect-src': DEMO_OPENAI_CONNECT_SRC,
  },
  'Chat/MessageStreaming': {
    'connect-src': DEMO_OPENAI_CONNECT_SRC,
  },
  'Chat/PromptSuggestions': {
    'connect-src': DEMO_OPENAI_CONNECT_SRC,
  },
  'Chat/ToolCallVisualization': {
    'connect-src': DEMO_OPENAI_CONNECT_SRC,
  },
  'Chat/ReasoningVisualization': {
    'connect-src': DEMO_OPENAI_CONNECT_SRC,
  },
  'Scheduler/CellTemplates': {
    'img-src': ['data:'],
  },
  'Gauges/Overview': {
    'img-src': ['data:'],
  },
  'ScrollView/Overview': {
    'img-src': ['data:'],
  },
  'Common/FormsOverview': {
    'img-src': ['data:'],
  },
  'Scheduler/Overview': {
    'img-src': ['data:'],
  },
  'TreeList/BatchEditing': {
    'img-src': ['data:'],
  },
  'TreeList/CellEditing': {
    'img-src': ['data:'],
  },
  'TreeList/MultipleSorting': {
    'img-src': ['data:'],
  },
  'TreeList/SearchPanel': {
    'img-src': ['data:'],
  },
  'TreeList/Overview': {
    'img-src': ['data:'],
  },
  'TreeList/FixedAndStickyColumns': {
    'img-src': ['data:'],
  },
  'TreeList/AIColumns': {
    'connect-src': DEMO_OPENAI_CONNECT_SRC,
  },
};

// Overrides for one framework: what its demos load or run that the demos of the other frameworks do not.
const CSP_FRAMEWORK_ALLOWLIST = {
  jQuery: {
    'Map/OpenStreetMapProvider': {
      'style-src-elem': ['https://cdn.jsdelivr.net'],
    },
    FilterBuilder: { 'font-src': ['https://maxcdn.bootstrapcdn.com'] },
    // globalize/message.js uses new Function() internally
    'Localization/UsingGlobalize': {
      'script-src': ["'unsafe-eval'"],
    },
    // Inline <script type="module"> to import remark/rehype from esm.sh
    'HtmlEditor/MarkdownSupport': {
      'script-src': ["'unsafe-inline'"],
    },
    // AI demos: inline <script type="module"> imports the OpenAI SDK; jQuery has no nonce.
    'DataGrid/AIAssistant': {
      'script-src': ["'unsafe-inline'"],
    },
    'DataGrid/AIColumns': {
      'script-src': ["'unsafe-inline'"],
    },
    'DataGrid/AIPoweredDetailView': {
      'script-src': ["'unsafe-inline'"],
    },
    // The OpenAI SDK additionally uses eval() in this demo.
    'Form/SmartPaste': {
      'script-src': ["'unsafe-inline'", "'unsafe-eval'"],
    },
    'HtmlEditor/AITextEditing': {
      'script-src': ["'unsafe-inline'"],
    },
    'Chat/AIAndChatbotIntegration': {
      'script-src': ["'unsafe-inline'"],
    },
    'Chat/PageLevelAIAssistant': {
      'script-src': ["'unsafe-inline'"],
    },
    'Chat/MessageStreaming': {
      'script-src': ["'unsafe-inline'"],
    },
    'Chat/PromptSuggestions': {
      'script-src': ["'unsafe-inline'"],
    },
    'Chat/ToolCallVisualization': {
      'script-src': ["'unsafe-inline'"],
    },
    'Chat/ReasoningVisualization': {
      'script-src': ["'unsafe-inline'"],
    },
    'TreeList/AIColumns': {
      'script-src': ["'unsafe-inline'"],
    },
  },
  Angular: {
    FilterBuilder: { 'font-src': ['https://maxcdn.bootstrapcdn.com'] },
    // globalize/message.js uses new Function() internally
    'Localization/UsingGlobalize': { 'script-src': ["'unsafe-eval'"] },
  },
  React: {
    'Slider/Overview': {
      'font-src': ['https://maxcdn.bootstrapcdn.com'],
    },
    'Sortable/Customization': {
      'font-src': ['https://maxcdn.bootstrapcdn.com'],
    },
    'TagBox/Grouping': {
      'font-src': ['https://maxcdn.bootstrapcdn.com'],
    },
    'SelectBox/Grouping': {
      'font-src': ['https://maxcdn.bootstrapcdn.com'],
    },
    'SelectBox/SearchAndEditing': {
      'font-src': ['https://maxcdn.bootstrapcdn.com'],
    },
    Calendar: { 'font-src': ['https://maxcdn.bootstrapcdn.com'] },
    CheckBox: { 'font-src': ['https://maxcdn.bootstrapcdn.com'] },
    'DateRangeBox/Overview': { 'font-src': ['https://maxcdn.bootstrapcdn.com'] },
    Form: { 'font-src': ['https://maxcdn.bootstrapcdn.com'] },
    'Lookup/Templates': { 'font-src': ['https://maxcdn.bootstrapcdn.com'] },
    // globalize/message.js uses new Function() internally
    'Localization/UsingGlobalize': { 'script-src': ["'unsafe-eval'"] },
  },
  Vue: {
    'SelectBox/Grouping': {
      'font-src': ['https://maxcdn.bootstrapcdn.com'],
    },
    Calendar: { 'font-src': ['https://maxcdn.bootstrapcdn.com'] },
    CheckBox: { 'font-src': ['https://maxcdn.bootstrapcdn.com'] },
    Form: { 'font-src': ['https://maxcdn.bootstrapcdn.com'] },
    'Lookup/Templates': { 'font-src': ['https://maxcdn.bootstrapcdn.com'] },
    'Slider/Overview': { 'font-src': ['https://maxcdn.bootstrapcdn.com'] },
    'Sortable/Customization': { 'font-src': ['https://maxcdn.bootstrapcdn.com'] },
    'TagBox/Grouping': { 'font-src': ['https://maxcdn.bootstrapcdn.com'] },
    'SelectBox/SearchAndEditing': { 'font-src': ['https://maxcdn.bootstrapcdn.com'] },
    // globalize/message.js uses new Function() internally
    'Localization/UsingGlobalize': { 'script-src': ["'unsafe-eval'"] },
  },
};

// The nonce allows the <style> elements that Angular (via ngCspNonce) and the screenshot tests add.
// The theme is the one the screenshot tests apply to the page; null leaves the theme of the demo.
function buildCspHeader(demoKey, { nonce = null, framework = null, theme = null } = {}) {
  const directives = {};
  for (const [key, values] of Object.entries(CSP_BASE_DIRECTIVES)) {
    directives[key] = [...values];
  }

  const widgetKey = demoKey && demoKey.split('/')[0];
  const frameworkList = framework && CSP_FRAMEWORK_ALLOWLIST[framework];

  const allowlists = [
    demoKey && CSP_DEMO_ALLOWLIST[demoKey],
    widgetKey && CSP_DEMO_ALLOWLIST[widgetKey],
    frameworkList && demoKey && frameworkList[demoKey],
    frameworkList && widgetKey && frameworkList[widgetKey],
  ].filter(Boolean);

  for (const allowlist of allowlists) {
    for (const [key, values] of Object.entries(allowlist)) {
      if (directives[key]) {
        directives[key].push(...values);
      } else {
        directives[key] = [...values];
      }
    }
  }

  // style-src-elem, where a demo sets it, replaces style-src for stylesheets and <style> elements.
  ['style-src', 'style-src-elem'].filter((key) => directives[key]).forEach((key) => {
    if (theme && theme.startsWith('material')) {
      directives[key].push(...MATERIAL_STYLE_SRC);
    }

    // A nonce turns 'unsafe-inline' off, so a directive that allows any inline style does not get it.
    if (nonce && !directives[key].includes("'unsafe-inline'")) {
      directives[key].push(`'nonce-${nonce}'`);
    }
  });

  const parts = Object.entries(directives)
    .map(([key, values]) => `${key} ${values.join(' ')}`);
  parts.push('report-uri /csp-report');
  return parts.join('; ');
}

const DEMO_PATH_RE = /\/Demos\/([^/]+)\/([^/]+)\/([^/]+)/;

function parseDemoPath(url) {
  const match = url.match(DEMO_PATH_RE);
  if (!match) return { demoKey: null, framework: null };
  return {
    demoKey: `${match[1]}/${match[2]}`,
    framework: match[3],
  };
}

module.exports = { buildCspHeader, parseDemoPath };
