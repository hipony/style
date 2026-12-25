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
| `tokens.css` | the color tokens of both themes, the type roles, and the sizes, as `--h-*` custom properties |
| `prose.css` | the text of a page: the classes `h-prose` and `h-title` |
| `code.css` | inline code, code panes, color swatches, and the token and diff line classes `hl-*` |
| `table.css` | the table in its box: the classes `h-table-box`, `h-cell-right`, and `h-cell-center` |
| `callout.css` | the frame with a label: the classes `h-callout` and `h-callout-label` |
| `page.css` | the background of a page: the class `h-page` |
| `header.css` | the header bar and the theme toggle: the classes `h-header`, `h-header-title`, `h-theme-toggle`, and `h-theme-square` |
| `contents.css` | the contents rail: the classes `h-contents`, `h-contents-label`, and `h-contents-sub` |
| `theme.js` | the script that switches and stores the theme |
| `tokens.json` | the color tokens of both themes as hex values, and the class names of highlighted code |

The CSS reads the attribute `data-theme` on `<html>`: `light` or `dark`.
Without the attribute, the page follows the system theme.

To override a token in your project, declare it in a `:root` rule. The rule
applies in both themes, because the selectors of the library have no
specificity.

If you import the split files, keep the order of `hipony.css`: `fonts.css`,
`tokens.css`, `prose.css`, `code.css`, `table.css`, `callout.css`, `page.css`,
`header.css`, `contents.css`. A later file can override a rule of an earlier
file.

## Components

A component is a class and its HTML markup. No rule matches an element outside a
component, so the library does not change the rest of your page.

| Class | Element | Purpose |
|---|---|---|
| `h-prose` | a container, for example `<main>` or `<article>` | sets the body text, and styles the headings, links, bold text, lists, quotes, section rules, and code in it |
| `h-title` | `<h1>` | the title of a page, inside or outside `h-prose` |
| `h-wide` | `<pre>` in `h-prose` | a code pane that is wider than the text column |
| `h-swatch` | `<code>` | a color name with a diamond of the color `--h-swatch` before it |
| `h-table-box` | `<div>` around one `<table>` | styles the table, and scrolls when the table is too wide |
| `h-cell-right`, `h-cell-center` | `<th>` or `<td>` in `h-table-box` | aligns a cell |
| `h-callout` | `<div>` | a frame around a remark, inside or outside `h-prose` |
| `h-callout-label` | `<span>`, the first child of `h-callout` | the word in the top line of the frame |
| `h-page` | `<body>` | the page background with the paper wash, the focus outline, and the selection color |
| `h-header` | `<header>` | the bar at the top of a page |
| `h-header-title` | `<span>` or `<a>` in `h-header` | the title in the bar; a long title ends with an ellipsis |
| `h-theme-toggle` | `<button>` | the button that switches the theme, with `theme.js` |
| `h-theme-square` | `<span>` in `h-theme-toggle` | the square that the button shows |
| `h-contents` | `<nav>` | the contents rail, left of the text column |
| `h-contents-label` | `<p>` in `h-contents` | the label above the entries |
| `h-contents-sub` | `<li>` in `h-contents` | an entry of the second level |
| `hl-*` | `<span>` in `<pre><code>` | a token or a line of highlighted code, inside or outside `h-prose` |

Each rule of the library has the specificity of one class. To override a rule,
write one class of your own and load it after the library.

### Prose

The container sets no width. Set the width in your page.

```html
<main class="h-prose">
  <h1 class="h-title">The page title</h1>
  <p>A paragraph with <strong>bold text</strong> and a <a href="/notes">link</a>.</p>
  <h2>A section</h2>
  <ul>
    <li>An item</li>
  </ul>
  <blockquote>
    <p>A quote</p>
  </blockquote>
  <hr>
  <p>The next part.</p>
</main>
```

```css
main {
  max-width: var(--h-measure);
  margin-inline: auto;
}
```

A block of text has the space `--h-block` below it, also inside a `<div>` or a
`<section>`. Inside a list item, a quote, or a callout, a heading, a paragraph, a
quote, and a `<pre>` keep the style of the browser. Lists keep their marks there,
and a section rule keeps its asterisks.

### Code

A `<pre>` in `h-prose` is a pane, and a long line scrolls in it. In a list item,
a quote, or a callout, it has no pane. A pane with `h-wide` has the width
`--h-code-width`. The pane is centered on the text column. Below a window width
of 796 px, the pane stays in the column. Do not use `h-wide` on a page that has
content beside the column, because the pane covers it.

```html
<pre class="h-wide"><code><span class="hl-keyword">fn</span> <span class="hl-function">main</span><span class="hl-punctuation">()</span></code></pre>
<p>The accent is <code class="h-swatch" style="--h-swatch: #ff90bc">#ff90bc</code>.</p>
```

The token classes are `hl-comment`, `hl-keyword`, `hl-control`, `hl-operator`,
`hl-string`, `hl-escape`, `hl-constant`, `hl-function`, `hl-type`,
`hl-parameter`, `hl-preprocessor`, `hl-tag`, `hl-attribute`, and
`hl-punctuation`.

Each line of a diff is an `hl-line`, with `hl-add`, `hl-del`, or `hl-meta` for
its kind. The `hl-marker` holds the sign of the line, or a space. Write one line
break between two lines.

```html
<pre><code><span class="hl-line hl-meta">@@ -1,2 +1,2 @@</span>
<span class="hl-line hl-del"><span class="hl-marker">-</span><span class="hl-function">npm</span> install</span>
<span class="hl-line hl-add"><span class="hl-marker">+</span><span class="hl-function">npm</span> ci</span>
<span class="hl-line"><span class="hl-marker"> </span><span class="hl-function">npm</span> test</span></code></pre>
```

### Table

The box reaches 12 px past the text column on each side, so the text of the
cells starts at the edge of the column. It stays in the column below a window width
of 720 px, and in a list item, a quote, or a callout.

```html
<div class="h-table-box">
  <table>
    <thead>
      <tr><th>Font</th><th class="h-cell-center">Italic</th><th class="h-cell-right">Size</th></tr>
    </thead>
    <tbody>
      <tr><td>Arapey</td><td class="h-cell-center">yes</td><td class="h-cell-right">30 px</td></tr>
      <tr><td>Crimson Pro</td><td class="h-cell-center">yes</td><td class="h-cell-right">21 px</td></tr>
    </tbody>
  </table>
</div>
```

### Callout

The label comes first. Each other block is a direct child of the callout.

```html
<div class="h-callout">
  <span class="h-callout-label">Note</span>
  <p>A remark that stands beside the text.</p>
  <ul>
    <li>An item</li>
  </ul>
</div>
```

### Page and header

`h-page` sets no text font and no text color. Use `h-prose` for the text.

```html
<body class="h-page">
  <header class="h-header">
    <span class="h-header-title">The name of the site</span>
    <button class="h-theme-toggle" type="button" aria-label="Switch the theme"><span class="h-theme-square"></span></button>
  </header>
  <main class="h-prose">...</main>
</body>
```

### Theme script

`theme.js` makes each `h-theme-toggle` switch the theme, also a toggle that
enters the page later. It writes the attribute `data-theme` on `<html>`, and it
stores the choice in `localStorage` under the key `theme`. Without a stored
choice, it writes nothing, so the page follows the system theme.

Load the script once, in one of two ways. As a plain script in `<head>`, it
applies the stored choice before the first paint:

```html
<script src="theme.js"></script>
```

In an app with a bundler, import it:

```js
import "hipony-style/theme.js";
```

A page can also write `data-theme` with a script of its own. Do not load
`theme.js` on such a page.

### Contents

The rail stands left of the code width, so it never covers an `h-wide` pane. It
shows from a window width of 1412 px, and it does not show in print. Entries
that are longer than the window scroll inside the rail.

Your page must set `aria-current="location"` on the current entry. When the
reader scrolls, your page must move the attribute to the new current entry.

```html
<nav class="h-contents" aria-label="Contents">
  <p class="h-contents-label">Contents</p>
  <ol>
    <li><a href="#install" aria-current="location">Install</a></li>
    <li class="h-contents-sub"><a href="#npm">With npm</a></li>
    <li><a href="#test">Test</a></li>
  </ol>
</nav>
```

### Sizes

| Token | Value | Value at 640 px and narrower |
|---|---|---|
| `--h-measure`: the width of the text column | `42rem` | the same |
| `--h-code-width`: the width of a wide code pane | `min(60rem, 100vw - 32px)` | the same |
| `--h-header-bar`: the height of the header bar | `64px` | `56px` |
| `--h-block`: the space below a block of text | `1.3125rem` | `1.6875rem` |

A media query cannot read a token. The table box, the `h-wide` pane, and the
contents rail use fixed window widths that fit the default `--h-measure` and
`--h-code-width`. If you override one of these two, check the three components
at each window width. With a larger `--h-code-width`, the rail can start outside
the window.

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

## Test

`npm test` runs the Node tests and then the browser tests. The browser tests
need the Firefox of Playwright. Install it once, and again after an update of
Playwright:

```sh
npx playwright install firefox
```

`specimen/index.html` shows each component with its markup. Open it from the
disk. The browser tests compare it with the screenshots in
`tests/browser/shots/`.

After an intended change of a component or of the specimen page, build `dist/`
and write the screenshots again:

```sh
npm run dist
npm run shots
```

Look at each changed screenshot before you commit it.

## License

The code is under the MIT license, see [LICENSE](LICENSE).

The font files in `dist/fonts/` are under the SIL Open Font License 1.1. The
families are Gilda Display, Arapey, Crimson Pro, Bodoni Moda, IBM Plex Sans
Condensed, Spectral SC, and JetBrains Mono. The license text of each family is
`dist/fonts/OFL-<family>.txt`.
