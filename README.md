# hipony-style

The shared visual system of the hipony projects: design tokens, fonts, and
components as plain CSS and small JavaScript modules, with no framework.

The colors come from the palette of
[Magnolia Theme](https://github.com/hipony/magnolia-theme). This repository
holds no color value of its own.

Status: under construction. There is no release yet.

## Install

The library is a git dependency that names a tag. It needs no build step,
because `dist/` is committed. Replace `<tag>` with a release tag.

With npm:

```sh
npm install "github:hipony/style#<tag>"
```

npm 12 refuses git dependencies by default. Put this line into the `.npmrc` of
your project, so that npm takes the git dependencies that your `package.json`
names:

```ini
allow-git=root
```

With Bun, which needs no setting:

```sh
bun add "github:hipony/style#<tag>"
```

Then import a file of `dist/` by its name.

```css
@import "hipony-style/hipony.css";
```

`tokens.css` names the font families but does not declare them. `fonts.css`
declares them.

## Content of `dist/`

| File | Content |
|---|---|
| `hipony.css` | every layer in one file, with no `@import` |
| `fonts.css` | the font faces; their files are in `fonts/`, each family with its license text |
| `tokens.css` | the color tokens of both themes and the type roles, as `--h-*` custom properties |
| `tokens.json` | the color tokens of both themes as hex values, and the class names of highlighted code |

The CSS reads the attribute `data-theme` on `<html>`: `light` or `dark`.
Without the attribute, the page follows the system theme.

To override a token in your project, declare it in a `:root` rule. The rule
applies in both themes, because the selectors of the library have no
specificity.

## Change a color

`src/colors.json` maps each token to a color for the light and the dark theme.
Change a mapping there. A value has one of these forms:

- `"text"`: a color name of the Magnolia palette
- `"--text"`: the value of another token
- `"text 6%"` or `"--text 6%"`: one of these two with an alpha
- `"transparent"`

The files of `dist/` are generated. After a change, run the build and the tests,
and commit `dist/` together with the source:

```sh
npm ci
npm run dist
npm test
```

## License

The code is under the MIT license, see [LICENSE](LICENSE).

The font files in `dist/fonts/` are under the SIL Open Font License 1.1. The
families are Gilda Display, Arapey, Crimson Pro, Bodoni Moda, IBM Plex Sans
Condensed, Spectral SC, and JetBrains Mono. The license text of each family is
`dist/fonts/OFL-<family>.txt`.
