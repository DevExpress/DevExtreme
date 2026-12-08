import BootstrapExtractor from '../../src/modules/bootstrap-extractor';
import bootstrap6meta from '../../src/data/bootstrap-metadata/bootstrap6-metadata';

const extract = async (input: string, colorScheme?: string): Promise<Record<string, string>> => {
  const items = await new BootstrapExtractor(input, 6, colorScheme).extract();
  return Object.fromEntries(items.map(({ key, value }) => [key, value]));
};

describe('BootstrapExtractor (bootstrap 6)', () => {
  test('extract defaults', async () => {
    const values = await extract('');

    expect(Object.keys(values)).toEqual(Object.keys(bootstrap6meta).map((key) => `$${key}`));
    expect(Object.values(values).filter((value) => /var\(|light-dark\(|color-mix\(|oklch\(|rem/.test(value))).toEqual([]);
    expect(values).toMatchObject({
      '$base-font-family': expect.stringMatching(/^-apple-system, BlinkMacSystemFont, "Segoe UI"/),
      '$base-accent': '#0089d7',
      '$base-bg': 'white',
      '$base-border-radius': '8px',
      '$base-border-radius-large': '12px',
      '$button-border-radius': '8px',
      '$texteditor-focused-border-color': '#6fc8ff',
      '$pager-page-selected-bg': '#0089d7',
      '$overlay-border-color': 'rgba(23, 26, 29, 0.15)',
    });
  });

  test('extract the dark palette for a dark base theme', async () => {
    const values = await extract('', 'dark');

    expect(values).toMatchObject({
      '$base-accent': '#0089d7',
      '$base-bg': '#080a0c',
      '$base-text-color': '#f1f2f3',
    });
  });

  test.each([
    '@use "bootstrap" with',
    '@use \'bootstrap/scss/bootstrap\' with',
    '@use "~bootstrap/scss/bootstrap" with',
    '@use "../node_modules/bootstrap/scss/bootstrap" with',
    '@forward "bootstrap" with',
  ])('extract a customized module: %s', async (rule) => {
    const values = await extract(`${rule} (
      $radius: .75rem,
      $root-tokens: (--link-color: #123456),
      $form-control-tokens: (--control-bg: #abcdef),
      $pagination-tokens: (--pagination-active-bg: var(--missing, var(--link-color)))
    );`);

    expect(values).toMatchObject({
      '$base-link-color': '#123456',
      '$base-border-radius': '12px',
      '$texteditor-bg': '#abcdef',
      '$pager-page-selected-bg': '#123456',
    });
  });

  test('extract CSS overrides, including --bs- prefixed ones', async () => {
    const values = await extract(`@use "sass:math";
      :root { --bs-link-color: var(--bs-success-base); --radius-5: #{math.div(1rem, 4)}; }
      .form-control { --control-bg: #abcdef; }
      .btn-solid { --btn-border-radius: 0; }`);

    expect(values).toMatchObject({
      '$base-link-color': '#00aa67',
      '$base-border-radius': '4px',
      '$button-border-radius': '4px',
      '$texteditor-bg': '#abcdef',
    });
  });

  test.each([
    ['color-mix(in oklch, #000, #fff)', '#636363'],
    ['color-mix(in oklch, #000, #fff 75%)', '#aeaeae'],
    ['color-mix(in oklch, #000 25%, #fff 75%)', '#aeaeae'],
    ['color-mix(in oklch, #000 10%, #fff 30%)', '#aeaeae'],
    ['color-mix(#000, #fff)', '#636363'],
  ])('resolve %s', async (value, expected) => {
    const values = await extract(`:root { --link-color: ${value}; }`);
    expect(values['$base-link-color']).toBe(expected);
  });

  test('reject Bootstrap 5 variables', () => expect(extract('$primary: #123456;'))
    .rejects
    .toThrow('The file sets the Bootstrap 5 variable $primary, which Bootstrap 6 does not read.'));

  test('reject circular tokens', () => expect(extract('@use "bootstrap" with ($root-tokens: (--link-color: var(--link-color)));'))
    .rejects
    .toThrow('Circular Bootstrap token: --link-color'));

  test('reject missing tokens', () => expect(extract('@use "bootstrap" with ($root-tokens: (--body-font-family: null));'))
    .rejects
    .toThrow('Missing Bootstrap token: --body-font-family'));

  test('reject unknown imports', () => expect(extract('@use "bootstrap-variables";'))
    .rejects
    .toThrow("Can't find stylesheet to import."));
});
