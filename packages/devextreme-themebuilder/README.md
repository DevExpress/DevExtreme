# DevExtreme ThemeBuilder

This package powers the [DevExtreme ThemeBuilder](https://js.devexpress.com/Documentation/Guide/Themes_and_Styles/ThemeBuilder/). Use the ThemeBuilder on the ([web](https://devexpress.github.io/ThemeBuilder/) or in the [command line](https://js.devexpress.com/Documentation/Guide/Common/DevExtreme_CLI/#ThemeBuilder)) to create custom DevExtreme themes.

## Bootstrap variables

Pass a `.scss` file as `inputFile` to apply Bootstrap colors, border radii, and fonts to a DevExtreme theme. ThemeBuilder compiles the file against the installed `bootstrap` package and supports Bootstrap 5 and Bootstrap 6 (alpha).

- `bootstrapVersion: 5`: the file sets Bootstrap 5 Sass variables, for example `$primary: #123456;`.
- `bootstrapVersion: 6`: the file configures Bootstrap 6 with `@use "bootstrap" with (...)` or overrides its tokens, for example `:root { --primary-base: #123456; }`. Colors are converted to sRGB. Dark base themes use the dark values of `light-dark()`.
- No `bootstrapVersion`: ThemeBuilder uses the major version of the installed `bootstrap` package.

To keep both versions in one project, install Bootstrap 6 under the `bootstrap6` alias:

```
npm install bootstrap@5 bootstrap6@npm:bootstrap@6.0.0-alpha.2
```
