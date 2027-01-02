# hipony-style

The shared visual system of the hipony projects: design tokens, fonts, and
components as plain CSS and small JavaScript modules, with no framework.

The colors come from the palette of
[Magnolia Theme](https://github.com/hipony/magnolia-theme). This repository
holds no color value of its own.

## Install

The library is a git dependency that names a tag. It needs no build step,
because `dist/` is committed.

With npm:

```sh
npm install "github:hipony/style#v1.8.0"
```

npm 12 refuses git dependencies by default. Put this line into the `.npmrc` of
your project, so that npm takes the git dependencies that your `package.json`
names:

```ini
allow-git=root
```

With Bun, which needs no setting:

```sh
bun add "github:hipony/style#v1.8.0"
```

To change the tag later with npm, write the new tag into your `package.json`, and
then run:

```sh
npm install --package-lock-only
npm ci
```

With `allow-git=root`, npm stops a plain `npm install` of the new tag with the
error `EALLOWGIT` when another tag is installed.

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
| `prose.css` | the text of a page: the classes `h-prose`, `h-title`, `h-rule`, and `h-letters` |
| `code.css` | inline code, code panes, their header, color swatches, and the token and diff line classes `hl-*`: the classes `h-code`, `h-code-*`, and `h-anchor` |
| `table.css` | the table in its box: the classes `h-table-box`, `h-table-dense`, `h-cell-right`, `h-cell-center`, and `h-cell-mark` |
| `callout.css` | the frame with a label: the classes `h-callout`, `h-callout-flat`, and `h-callout-label` |
| `page.css` | the background of a page: the class `h-page` |
| `header.css` | the header bar and the theme toggle: the classes `h-header`, `h-header-title`, `h-header-pinned`, `h-theme-toggle`, and `h-theme-square` |
| `contents.css` | the contents list: the classes `h-contents`, `h-contents-box`, `h-contents-label`, and `h-contents-sub` |
| `sigil.css` | two decorations: the sigil, with the classes `h-sigil` and `h-sigil-*`, and the glow, with the class `h-glow`; the class `h-opening` unfolds them |
| `spinner.css` | the loading spinner: the class `h-spinner` |
| `scene.css` | the background behind the content: the classes `h-grain`, `h-square`, `h-square-solid`, and `h-veil` |
| `note.css` | the footnotes: the classes `h-note`, `h-note-ref`, and `h-note-number` |
| `figure.css` | an image with its caption: the class `h-figure` |
| `chart.css` | the frame, the legend, and the marks of a chart in inline SVG: the classes `h-chart`, `h-chart-*`, and `h-cs-1` to `h-cs-6` |
| `tag.css` | the chip that names a tag: the classes `h-tag-chip` and `h-tag-rose`, `h-tag-gold`, `h-tag-jade`, `h-tag-sky`, `h-tag-lilac`, `h-tag-ember` |
| `button.css` | the button and the group of buttons: the classes `h-button`, `h-button-primary`, `h-button-small`, and `h-button-group` |
| `label.css` | the name above a group: the classes `h-section-label` and `h-section-label-center` |
| `field.css` | the field, the checkbox, and the radio of a form: the classes `h-field`, `h-field-error`, `h-input`, and `h-check` |
| `stat.css` | the key figure in a callout: the classes `h-stat-row`, `h-stat`, and `h-stat-note` |
| `link.css` | the link outside the text: the classes `h-quiet-link`, `h-quiet-link-back`, `h-pager`, and `h-pager-label` |
| `steps.css` | the numbered steps: the classes `h-steps` and `h-steps-across` |
| `task.css` | the state of some work: the classes `h-tasks`, `h-task-done`, `h-task-text`, and `h-progress` |
| `grain.webp` | the tile of the paper grain; a page loads it only when `h-grain` shows |
| `theme.js` | the script that switches and stores the theme |
| `chart.js` | the highlight of a chart column; see [Chart](#chart) |
| `copy.js` | the copy button of a code pane; see [Code](#code) |
| `steps.js` | the motion of the fill between two steps; see [Steps](#steps) |
| `tokens.json` | the color tokens of both themes as hex values, and the class names of highlighted code |
| `t3code/magnolia.json` | the theme for T3 Code, see [T3 Code theme](#t3-code-theme) |

The CSS reads the attribute `data-theme` on `<html>`: `light` or `dark`.
Without the attribute, the page follows the system theme.

To override a token in your project, declare it in a `:root` rule. The rule
applies in both themes, because the selectors of the library have no
specificity.

If you import the split files, keep the order of `hipony.css`: `fonts.css`,
`tokens.css`, `prose.css`, `button.css`, `code.css`, `table.css`, `callout.css`,
`page.css`, `header.css`, `contents.css`, `sigil.css`, `spinner.css`, `scene.css`,
`note.css`, `figure.css`, `chart.css`, `tag.css`. A later file can override a rule of an earlier file.

## Components

A component is a class and its HTML markup. No rule matches an element outside a
component, so the library does not change the rest of your page.

| Class | Element | Purpose |
|---|---|---|
| `h-prose` | a container, for example `<main>` or `<article>` | sets the body text, and styles the headings, links, bold text, lists, quotes, section rules, keys, details, terms, and code in it |
| `h-title` | `<h1>` | the title of a page, inside or outside `h-prose` |
| `h-rule` | `<hr>` | the section rule outside `h-prose`; in `h-prose`, each `<hr>` has this look without the class |
| `h-letters` | `<ol>` | a list whose entries have the letters a, b, c, inside or outside `h-prose` |
| `h-wide` | `<pre>`, `h-code`, `h-figure`, or `h-chart` in `h-prose` | a code pane, an image, or a chart that is wider than the text column |
| `h-code` | `<figure>` around one `<pre>` | a code pane with a header |
| `h-code-header` | `<figcaption>`, the first child of `h-code` | the row above the pane |
| `h-code-name`, `h-code-language` | `<span>` in `h-code-header` | the name of the file, and its language |
| `h-code-copy` | `h-button` in `h-code-header` | copies the code; it needs `copy.js` |
| `h-code-live` | `<span>` in `h-code-header` | the line in which a screen reader hears the result of a copy |
| `h-anchor` | `<a>` in `h-code-header` | a link to the block, in the left margin |
| `h-swatch` | `<code>` | a color name with a diamond of the color `--h-swatch` before it |
| `h-table-box` | `<div>` around one `<table>` | styles the table, and scrolls when the table is too wide |
| `h-table-dense` | `<table>` in `h-table-box` | tight cells and smaller text, for many columns or rows |
| `h-cell-right`, `h-cell-center` | `<th>` or `<td>` in `h-table-box` | aligns a cell |
| `h-cell-mark` | `<th>` or `<td>` in `h-table-box` | marks a cell with a tint |
| `h-callout` | `<div>` | a frame around a remark, inside or outside `h-prose` |
| `h-callout-flat` | `h-callout` | a callout with a solid fill, which stands out among framed ones |
| `h-callout-label` | `<span>`, the first child of `h-callout` | the word in the top line of the frame |
| `h-page` | `<body>` | the page background with the paper wash, the focus outline, and the selection color |
| `h-header` | `<header>` | the bar at the top of a page |
| `h-header-pinned` | `h-header` | a header whose toggle stays in the window while the page scrolls |
| `h-header-title` | `<span>` or `<a>` in `h-header` | the title in the bar; a long title ends with an ellipsis |
| `h-theme-toggle` | `<button>` | the button that switches the theme, with `theme.js` |
| `h-theme-square` | `<span>` in `h-theme-toggle` | the square that the button shows |
| `h-contents` | `<nav>` | the contents rail, left of the text column in a wide window |
| `h-contents-box` | `h-contents` | shows the list in a frame in the text flow when the window has no space for the rail |
| `h-contents-label` | `<p>` in `h-contents` | the label above the entries |
| `h-contents-sub` | `<li>` in `h-contents` | an entry of the second level |
| `h-sigil` | `<div>` | the sigil: a decoration of nested squares |
| `h-sigil-frame`, `h-sigil-heart` | `<i>` and `<div>` in `h-sigil` | the outer square, and the group of the inner squares |
| `h-sigil-diamond`, `h-sigil-hand`, `h-sigil-core` | `<i>` in `h-sigil-heart` | the faint diamond, the pink square, and the center square |
| `h-glow` | `<div>` | a soft ellipse of light, in the dark theme only |
| `h-opening` | an ancestor of `h-sigil` and `h-glow` | unfolds the sigil and the glow one time |
| `h-spinner` | `<div>` around one `<span>` | the loading spinner |
| `h-grain` | `<div>` | the paper grain, in the light theme on a screen only |
| `h-square` | `<div>` | the outline of a square that drifts slowly |
| `h-square-solid` | `h-square` | fills the square with the text color |
| `h-veil` | `<div>` | a band that softens the scene behind the text |
| `h-note-ref` | `<sup>` around one `<a>` | the mark of a footnote in the text |
| `h-note` | `<aside>` in `h-prose`, after the block with the mark | the footnote |
| `h-note-number` | `<a>` or `<span>`, the first child of `h-note` | the number of the footnote, and the way back to the text |
| `h-figure` | `<figure>` around an image | an image with its caption, inside or outside `h-prose` |
| `h-chart` | `<figure>` | a chart with its caption, inside or outside `h-prose` |
| `h-chart-beside` | `h-chart` | a chart with the legend at the right of the strip at every width |
| `h-chart-frame` | `<div>` in `h-chart` | the frame around the legend and the strip |
| `h-chart-legend` | `<div>` in `h-chart-frame` | the names of the series |
| `h-chart-legend-row` | `<div>` in `h-chart-legend` | one series |
| `h-chart-legend-key`, `h-chart-legend-name` | `<svg>` and `<span>` in `h-chart-legend-row` | the mark and the name of the series |
| `h-chart-strip` | `<div>` in `h-chart-frame` | holds the axis and the plot, and scrolls when the plot is too wide |
| `h-chart-axis`, `h-chart-plot` | `<svg>` in `h-chart-strip` | the values of the grid lines, and the plot |
| `h-chart-grid`, `h-chart-base` | `<line>` in `h-chart-plot` | a grid line, and the line at the value 0 |
| `h-chart-ref` | `<line>` in `h-chart-plot` | a reference line, such as a goal or a floor |
| `h-chart-ref-gap` | `<line>` right before `h-chart-ref`, at the same place | a gap that separates the reference line from the bars |
| `h-chart-ref-label` | `<text>` in `h-chart-plot` | the name of the reference line |
| `h-chart-mark` | an SVG shape | a bar or a marker |
| `h-chart-line` | `<path>` | the line of a series |
| `h-chart-pt` | `h-chart-mark` | the marker of a point on a line |
| `h-chart-pt-cross`, `h-chart-pt-ring` | `h-chart-pt` | a marker with no fill |
| `h-cs-1` to `h-cs-6` | `h-chart-mark` or `h-chart-line` | the color of the series |
| `h-chart-interactive` | `h-chart` | a chart whose columns the reader can select; it needs `chart.js` |
| `h-chart-band` | `<rect>`, the first child of `h-chart-plot` | the band behind the selected column |
| `h-chart-legend-title`, `h-chart-legend-value` | `<div>` in `h-chart-legend`, and `<span>` in `h-chart-legend-row` | the name of the column, and the value of the series in it |
| `h-chart-data` | `<table>` in `h-chart` | the values of the chart; it shows only to a screen reader |
| `h-chart-live` | `<p>` in `h-chart` | the line in which a screen reader hears the values of the column |
| `h-chart-focus`, `h-chart-dim` | set by `chart.js` | a chart with a selected column, and a mark or a label outside this column |
| `h-tag-chip` | `<span>` or `<button>` | a chip that names a tag |
| `h-tag-rose`, `h-tag-gold`, `h-tag-jade`, `h-tag-sky`, `h-tag-lilac`, `h-tag-ember` | `h-tag-chip` or `h-cell-mark` | the color of the chip or of the tint |
| `h-button` | `<button>` or `<a>` | an action |
| `h-button-primary` | `h-button` | the main action of a page |
| `h-button-small` | `h-button` | a small control, for example in the header of a block |
| `h-section-label` | a heading or `<p>` | a quiet name above a group, inside or outside `h-prose` |
| `h-section-label-center` | `h-section-label` | a name in the center, which divides two parts of a text |
| `h-field` | `<div>` | a field of a form: a `<label>`, an `h-input`, and an optional `h-field-error` |
| `h-input` | `<div>` in `h-field`, or alone | the frame of one `<input>` or `<select>`, with optional `<kbd>` elements after it |
| `h-field-error` | `<p>` in `h-field` | what is wrong with the value |
| `h-check` | `<label>` | a checkbox or a radio, which is the `<input>` in the label |
| `h-button-group` | `<div role="group">` | joined `<button>` elements for one choice of a few |
| `h-stat-row` | `<div>` | a row of callouts with one width, and as many in a line as fit |
| `h-stat` | `<p>` in `h-callout` | a large number; a `<small>` in it is the unit |
| `h-stat-note` | `<p>` after `h-stat` | what the number means |
| `h-quiet-link` | `<a>` | a link outside the text, with a diamond at the right |
| `h-quiet-link-back` | `h-quiet-link` | a link back, with the diamond at the left |
| `h-pager` | `<nav>` | one or two links with `rel="prev"` and `rel="next"` |
| `h-pager-label` | `<span>` in a link of `h-pager` | the small line above the title |
| `h-steps` | `<ol>` | numbered steps, each with a heading and a text |
| `h-steps-across` | `h-steps` | the steps beside each other, and below each other on a phone |
| `h-tasks` | `<ol>` or `<ul>` | a list that shows the state of some work |
| `h-task-done` | `<li>` in `h-tasks`, `<i>` in `h-progress` | a step that is done |
| `h-task-text` | `<span>` in a line of `h-tasks` | a short text at the right, for example a date |
| `h-progress` | `<span>` | the same state in one line, with an `<i>` for each step |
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
quote, a `<details>`, a `<dl>`, and a `<pre>` keep the style of the browser. Lists
keep their marks there, a section rule keeps its asterisks, and a `<kbd>` keeps its
look.

These elements need no class either:

```html
<p>Press <kbd>Ctrl</kbd> <kbd>K</kbd> to search.</p>
<details>
  <summary>A title that opens the text</summary>
  <p>The text.</p>
</details>
<dl>
  <dt>Term</dt>
  <dd>Its text, in the second column</dd>
</dl>
```

A pair of a `<dl>` can stand in a `<div>`.

Set these properties on the prose or on an ancestor:

| Property | Default | Meaning |
|---|---|---|
| `--h-block-above` | `var(--h-block)` | the space of the block above, which the top margin of a heading, a section rule, and a callout includes |
| `--h-band` | `var(--h-mark-band)` | the color of the band of bold text |

The top margins include the space of the block above. This works because the
margins of neighbors collapse. In a page where they do not collapse, for example
in a flex column, set `--h-block-above` to `0px`. Write the zero with its unit.

To animate the band, register `--h-band` as a color with `@property`. The default
of `--h-band` then does not apply, because a registered property has an initial
value. Set the property on your bold text.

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

A header above the pane gives the name of a file. Each part of the header is
optional. For example, a slide can show only the name.

```html
<figure class="h-code" id="twice">
  <figcaption class="h-code-header">
    <a class="h-anchor" href="#twice" aria-label="Link to this code"></a>
    <span class="h-code-name">twice.hpp</span>
    <span class="h-code-language">C++</span>
    <button class="h-button h-button-small h-code-copy" type="button">Copy</button>
    <span class="h-code-live" role="status"></span>
  </figcaption>
  <pre><code>...</code></pre>
</figure>
```

For a wide pane, write `h-wide` on the figure. The anchor hangs 32 px into the left
margin of the text.

The copy button needs the script `copy.js`. Without the script, leave the button
out, because it does nothing. Load the script once. It also serves a pane that
enters the page later.

```html
<script src="node_modules/hipony-style/dist/copy.js"></script>
```

In a project with a bundler, write `import "hipony-style/copy.js"`. The button shows
"Copied" for 1.5 seconds. It shows "Not copied" when the browser gives no access to
the clipboard, for example on a page over plain HTTP.

The token classes are `hl-comment`, `hl-keyword`, `hl-control`, `hl-operator`,
`hl-string`, `hl-escape`, `hl-constant`, `hl-function`, `hl-type`,
`hl-parameter`, `hl-preprocessor`, `hl-tag`, `hl-attribute`, and
`hl-punctuation`.

Assembly needs no class of its own. Write the operands and the comments in columns,
and use these classes:

| Part of a line | Class |
|---|---|
| mnemonic | `hl-keyword` |
| register | `hl-parameter` |
| label | `hl-function` |
| size of an operand, such as `DWORD PTR` | `hl-type` |
| number | `hl-constant` |
| operator in an address | `hl-operator` |
| comma, bracket, or colon | `hl-punctuation` |
| comment | `hl-comment` |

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
cells starts at the edge of the column. The box of a dense table reaches 8 px past
it. A box stays in the column below a window width of 720 px, and in a list item, a
quote, or a callout.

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

A table with the class `h-table-dense` has tight cells and smaller text. In a cell,
`<small>` is a second line.

```html
<div class="h-table-box">
  <table class="h-table-dense">
    ...
    <tr><td>Arapey</td><td class="h-cell-right">30 px<small>25 px in level three</small></td></tr>
  </table>
</div>
```

The class `h-cell-mark` marks a cell with a tint. The cell takes one of the color
classes of a tag chip, such as `h-tag-jade`. Without one, the tint has the accent
color. To build a heat scale, set the strength on each cell:

```html
<td class="h-cell-right h-cell-mark h-tag-jade">112</td>
<td class="h-cell-right h-cell-mark" style="--h-cell-strength: 30%">151</td>
```

| Property | Default | Meaning |
|---|---|---|
| `--h-cell-strength` | `18%` | the share of the color in the tint. The value needs its `%` |

Do not go above `44%`: the text is hard to read on a stronger tint in the dark
theme. Write a word or a value in each marked cell, because a reader can miss the
color, and forced colors drop it.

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

With the class `h-callout-flat`, the callout has a solid pink fill. Its label and its text
have the same place as in a framed callout, so the two forms line up in one row.

```html
<div class="h-callout h-callout-flat">
  <span class="h-callout-label">Result</span>
  <p>The one remark that must not be missed.</p>
</div>
```

Write only text in a flat callout. Highlighted code, a table, and a chart have colors
that are hard to read on the fill, so put them in a framed callout.

To name the entries of a list, for example the alternatives of a decision, use
`h-letters`. The browser writes the letters.

```html
<div class="h-callout">
  <span class="h-callout-label">Alternatives</span>
  <ol class="h-letters">
    <li>The first alternative</li>
    <li>The second alternative</li>
  </ol>
</div>
```

Set this property on the callout or on an ancestor:

| Property | Default | Meaning |
|---|---|---|
| `--h-callout-line` | `var(--h-text-second)` | the color of the frame line; the label and its band keep their colors. A flat callout does not read it |

### Key figure

```html
<div class="h-stat-row">
  <div class="h-callout">
    <span class="h-callout-label">GCC</span>
    <p class="h-stat">+15<small>%</small></p>
    <p class="h-stat-note">Folded or not</p>
  </div>
  <div class="h-callout h-callout-flat">
    <span class="h-callout-label">Clang</span>
    <p class="h-stat">+9<small>%</small></p>
    <p class="h-stat-note">Even as a builtin</p>
  </div>
</div>
```

Use the flat callout for one figure of a row at most. In the text column, three figures
stand in one line. On a phone, they stand below each other.

To change the size, for example on a slide, set `font-size` on the row. The numbers, the
notes, and the spaces follow it. The label keeps its size. A single callout with an
`h-stat` needs no row. Its font size is then the one of the text around it.

### Steps

```html
<ol class="h-steps">
  <li>
    <h3>Build without the call</h3>
    <p>Replace it with a cast, and change nothing else.</p>
  </li>
  <li aria-current="step">
    <h3>Run both builds ten times</h3>
    <p>Keep the lowest time of each one.</p>
  </li>
</ol>
```

The page marks the current step with `aria-current="step"`. This step has the fill, and the
numbers before it are gray. With no current step, all numbers look the same. The numbers
come from the list, so the attribute `start` works.

When the page moves the mark to another step, the script `steps.js` moves the fill there:

```html
<script src="node_modules/hipony-style/dist/steps.js"></script>
```

In a project with a bundler, write `import "hipony-style/steps.js"`. The script sets no
`aria-current`. It also finds a list that enters the page later. Without the script, and
for a reader who asked for less motion, the fill is at the new step at once.

### State of work

```html
<ol class="h-tasks">
  <li class="h-task-done">Write the benchmark <span class="h-task-text">28 Dec</span></li>
  <li aria-current="step">Read the traces <span class="h-task-text">now</span></li>
  <li>Draw the chart</li>
</ol>

<span class="h-progress" aria-hidden="true"><i class="h-task-done"></i><i></i><i></i></span> 1 of 3
```

A filled square is done, a square in a square is now, and an empty square is next. The page
sets the states. Put the two parts of a line into a `<span>` each when the name contains
other elements, for example code.

A screen reader does not read the squares. So write a word or a date on each line that is
done, as in the example, or a hidden text. Write the count beside `h-progress`, and give
`h-progress` the attribute `aria-hidden="true"`.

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

The target of the toggle is 44 px wide and high, or the whole toggle when your page
makes it larger. To change the size of the square, set this property on the toggle
or on an ancestor:

| Property | Default | Meaning |
|---|---|---|
| `--h-theme-square-size` | `20px` | the width and the height of the square |

With the class `h-header-pinned` on the header, the toggle stays at its place in the
window while the page scrolls, and the rest of the header scrolls away. Use it only
for a header at the top of the page that is as wide as the window. On a phone, the
toggle can cover a corner of the content. To change the size of the square there,
set the property on the header or on an ancestor.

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

In a narrower window, the list does not show. With the class `h-contents-box`, it
shows there in the text flow, in a frame. The list with this class does not print
either. In your page, set its width and the space around it. Set them only for a
window that is too narrow for the rail:

```css
@media not (min-width: calc(87rem + 20px)) {
  .h-contents {
    width: min(var(--h-measure), 100% - 32px);
    margin: 1rem auto;
  }
}
```

Your page must set `aria-current="location"` on the current entry. When the
reader scrolls, your page must move the attribute to the new current entry.

```html
<nav class="h-contents h-contents-box" aria-label="Contents">
  <p class="h-contents-label" aria-hidden="true">Contents</p>
  <ol>
    <li><a href="#install" aria-current="location">Install</a></li>
    <li class="h-contents-sub"><a href="#npm">With npm</a></li>
    <li><a href="#test">Test</a></li>
  </ol>
</nav>
```

Set this property on the list or on an ancestor:

| Property | Default | Meaning |
|---|---|---|
| `--h-halo` | `none` | the `text-shadow` of an entry, which keeps it readable in front of a scene |

### Sigil and glow

Both figures are decorations, so hide them from screen readers. Each one fills
the width of its container. The sigil is a square, and the glow has the ratio 3
to 2. Set the place and the width in your page.

```html
<div class="h-sigil" aria-hidden="true">
  <i class="h-sigil-frame"></i>
  <div class="h-sigil-heart"><i class="h-sigil-diamond"></i><i class="h-sigil-hand"></i><i class="h-sigil-core"></i></div>
</div>
<div class="h-glow" aria-hidden="true"></div>
```

The sigil can show progress. Set `--h-sigil-turn` on the sigil or on an
ancestor, to a number from 0 to 1. At 1, the hand has turned 90 degrees, and the
core has turned 90 degrees the other way.

You can add your own motion to the parts of the sigil. While the opening runs,
some of these properties belong to the library, see [Opening](#opening).

- The loops and the turn of the hand and the core use the property `rotate`
  alone. The properties `transform`, `scale`, and `opacity` of the frame, the
  heart, the diamond, the hand, and the core are free for your page.
- The diamond, the hand, and the core have no loop, so you can set `animation`
  on them.
- The frame, the heart, and the glow have a loop. An `animation` of your page on
  one of them replaces the loop, whatever property it animates. Animate a
  wrapper instead, or replace the loop with keyframes of your own.
- The loop of the glow uses `opacity` alone.

### Opening

`h-opening` unfolds the sigil and the glow. Set the class on an ancestor of the
two figures when your content shows. The longest motion takes 2.2 s. After that
time, you can remove the class, or it can stay.

```html
<div class="my-scene h-opening" aria-hidden="true">
  <div class="my-sigil"><div class="h-sigil">...</div></div>
  <div class="my-glow"><div class="h-glow"></div></div>
</div>
```

The browser shows the figures at their full size until you set the class. So
hide them until you set the class, for example with `visibility: hidden`.

The sigil can unfold from a spinner in the same center. The first pose has the
size of the spinner when the width of the spinner is about 17 % of the width of
the sigil.

While the opening runs, these properties belong to the library:

- `scale` and `opacity` of `h-sigil`
- `transform` of the hand and the diamond
- `transform` and `opacity` of the frame
- `scale` of the glow

At the end of the opening, each part has its own style. If your page sets a
style on a part, the part ends at that style. An `animation` of your page on one
of these parts also removes the opening of the part. `--h-clock` does not shift
the opening. With reduced motion, the class changes nothing.

### Spinner

The spinner is 300 px wide. To change its size, set the `width` with a class of
your own. The parts keep their share of the width.

```html
<div class="h-spinner" role="status" aria-label="Loading"><span></span></div>
```

### Scene

The grain, the squares, and the veil make the background of a page. Put them into
a positioned layer of your own behind the content. The library sets no
`z-index`, so a later element covers an earlier one.

```html
<div class="my-scene" aria-hidden="true">
  <div class="h-grain"></div>
  <div class="my-place"><div class="h-square"></div></div>
  <div class="h-veil"></div>
</div>
```

```css
.my-scene {
  position: fixed;
  inset: 0;
  z-index: -1;
  overflow: hidden;
}

.my-place {
  position: absolute;
  top: 26%;
  left: 86%;
  width: 132px;
  rotate: -26deg;
}
```

The grain and the veil fill the nearest positioned ancestor. A square fills the
width of its container. It drifts there and back. Its drift uses the property
`transform` alone.

The squares and the veil read input properties. Write a zero length, time, or
angle with its unit, for example `0px` or `0s`. A zero with no unit can remove the
veil or stop the drift. The same rule applies to `--h-clock`.

Set these properties on the square or on an ancestor:

| Property | Default | Meaning |
|---|---|---|
| `--h-square-line` | `1.5px` | the width of the line |
| `--h-square-opacity` | `0.3` | the opacity |
| `--h-square-x`, `--h-square-y` | about `-16.7%` and `13.6%` | the reach of the drift; a percentage is a share of the square |
| `--h-square-turn` | `-24deg` | the turn at the end of the drift |
| `--h-square-time` | `130s` | the time of the drift in one direction |
| `--h-square-delay` | `0s` | the start delay; the library adds `--h-clock` |

Set these properties on the veil or on an ancestor:

| Property | Default | Meaning |
|---|---|---|
| `--h-veil-start`, `--h-veil-end` | centers a band of `--h-measure` plus 160 px | the distance from the left edge and from the right edge |
| `--h-veil-fade-start`, `--h-veil-fade-end` | `80px` | the width of the soft edge on the left side and on the right side |
| `--h-veil-top` | `0px` | the distance from the top edge |

For a distance from the left or right edge and for a soft edge, a percentage is a
share of the container width. The two distances and the two soft edges together
must fit into that width. If they do not, the veil can show a hard edge.

Below a window width of 700 px, the veil covers the full width and has no soft
edge. Only `--h-veil-top` applies there.

### Footnotes

```html
<p>The first computer<sup class="h-note-ref"><a id="ref-1" href="#note-1">1</a></sup> was a person.</p>
<aside class="h-note" id="note-1"><a class="h-note-number" href="#ref-1">1</a> The word is older than the machine.</aside>
```

Write the note directly after the block that holds its mark, as a child of `h-prose`. For a
mark in a list, write the note after the list.

In a window of at least 1412 px, the note stands in the right margin, past the code
width. It starts beside the last line of its block. When two notes are close together, the
second one starts below the first one. In a narrower window and in print, the note
stands below its block. No script is necessary.

The place in the margin needs a centered text column with the default widths. On a page
with a panel at the right, a note can cover the panel. Such a page needs its own rule
for `h-note`: `float: none`, `width: auto`, and its own margins.

### Image

```html
<figure class="h-figure">
  <img src="engine.png" alt="A drawing of the machine" width="1200" height="800">
  <figcaption>The machine in <em>Sketch of the Analytical Engine</em>.</figcaption>
</figure>
```

The image stands in the center. It keeps its own size, and it shrinks when it is wider
than the figure. A caption of one line is centered, and a longer one aligns at the left.
The caption is in italics, so `em`, `i`, and `cite` in it are upright. The caption of a
chart has the same look.

With `h-wide`, the figure has the code width, and the caption keeps the width of the
text column.

### Chart

The library sets the colors, the strokes, and the fonts of a chart. It does not
draw a chart, so your page or your build step computes the geometry. One SVG unit is
one pixel: give each `<svg>` a `width` and a `height`, and no `viewBox`.

```html
<figure class="h-chart h-wide">
  <div class="h-chart-frame">
    <div class="h-chart-legend" aria-hidden="true">
      <div class="h-chart-legend-row">
        <svg class="h-chart-legend-key" width="16" height="16"><rect class="h-chart-mark h-cs-1" x="3" y="3" width="10" height="10"></rect></svg>
        <span class="h-chart-legend-name">Pages</span>
      </div>
    </div>
    <div class="h-chart-strip">
      <svg class="h-chart-axis" aria-hidden="true" width="32" height="300">
        <text x="28" y="8.5" dy="0.32em" text-anchor="end">40</text>
        <text x="28" y="276.5" dy="0.32em" text-anchor="end">0</text>
      </svg>
      <svg class="h-chart-plot" role="img" aria-labelledby="pages-caption" width="640" height="300">
        <line class="h-chart-grid" x1="0" y1="8.5" x2="640" y2="8.5"></line>
        <rect class="h-chart-mark h-cs-1" x="208" y="115.2" width="224" height="160.8"></rect>
        <line class="h-chart-base" x1="0" y1="276.5" x2="640" y2="276.5"></line>
        <text x="320" y="288" dy="0.32em" text-anchor="middle">Spring</text>
      </svg>
    </div>
  </div>
  <figcaption id="pages-caption">The 24 pages of the spring.</figcaption>
</figure>
```

A later shape covers an earlier one, so write the plot in this order: the grid,
the marks, the base line, the reference line with its gap, the labels. In a line chart, write
each line before the first marker.

The series n takes the class `h-cs-<n>`, on each of its marks and in the legend.
A chart has at most six series. In a line chart, each series also has a marker
shape of its own. The shape lets a reader tell the series apart without the
color. A marker is 7 px wide and high. These are the shapes for a point at 100,
50:

| Series | Shape | Markup |
|---|---|---|
| 1 | circle | `<circle class="h-chart-mark h-chart-pt h-cs-1" cx="100" cy="50" r="3.5"></circle>` |
| 2 | square | `<rect class="h-chart-mark h-chart-pt h-cs-2" x="96.5" y="46.5" width="7" height="7"></rect>` |
| 3 | triangle | `<path class="h-chart-mark h-chart-pt h-cs-3" d="M100 46.5L103.5 53.5H96.5Z"></path>` |
| 4 | diamond | `<path class="h-chart-mark h-chart-pt h-cs-4" d="M100 46.5L103.5 50L100 53.5L96.5 50Z"></path>` |
| 5 | cross | `<path class="h-chart-mark h-chart-pt h-chart-pt-cross h-cs-5" d="M96.5 46.5L103.5 53.5M103.5 46.5L96.5 53.5"></path>` |
| 6 | ring | `<circle class="h-chart-mark h-chart-pt h-chart-pt-ring h-cs-6" cx="100" cy="50" r="3.5"></circle>` |

In the legend of a line chart, the key holds the line and the marker of the
series:

```html
<svg class="h-chart-legend-key" width="16" height="16">
  <path class="h-chart-line h-cs-1" d="M1 8H15"></path>
  <circle class="h-chart-mark h-chart-pt h-cs-1" cx="8" cy="8" r="3.5"></circle>
</svg>
```

A reference line has the text color. Write the gap before it, so the line stands out
on each bar:

```html
<line class="h-chart-ref-gap" x1="0" y1="50.5" x2="360" y2="50.5"></line>
<line class="h-chart-ref" x1="0" y1="50.5" x2="360" y2="50.5"></line>
<text class="h-chart-ref-label" x="4" y="40.5" dy="0.32em">Goal</text>
```

Set these properties on the chart or on an ancestor, for example on a slide:

| Property | Default | Meaning |
|---|---|---|
| `--h-chart-text` | `12px` | the text size of the axis and of the plot; the text of the legend is 1 px larger |
| `--h-chart-ref-width` | `3px` | the width of a reference line; its gap is 2 px wider |

The caption keeps its size. Your page computes the geometry, so reserve the space
for larger labels: a wider axis, and more height below the base line.

To make a mark paler, for example each mark that the reader does not point at, set
this property on the mark, on the line, or on an ancestor:

| Property | Default | Meaning |
|---|---|---|
| `--h-chart-strength` | `100%` | the share of the series color in the color of a mark; the rest is the color of the frame. The value needs its `%` |

With a number that has no unit, the mark loses its series color. A pale mark stays
opaque, so no line shows through it. Print removes the fill of the frame, so set the
property to `100%` there.

- A chart that is a direct child of `h-prose` has the width of the text column.
  With `h-wide`, it has the width `--h-code-width`, under the same conditions as
  a wide code pane. Outside `h-prose`, it fills its container. In a list item or
  a quote, it keeps the side margins of the browser.
- From a figure width of `42rem` plus 258 px (930 px at the default font size),
  the legend stands at the right of the strip. Below that width, it stands above
  the strip. With the class `h-chart-beside`, it stands at the right at every
  width. Use this class on a page with little height, and not in a narrow figure:
  the legend and the frame take 258 px of the width. With an axis of 32 px, a
  figure must be wider than 290 px to show a part of the plot. A name does not
  wrap. At the right of the strip, a name has a space of 176 px. Always write a
  legend, because the frame keeps the space for it.
- A plot that is wider than the strip scrolls, and the value axis stays at the
  left edge. `h-chart-axis` is optional: you can draw the axis and the plot in
  one `h-chart-plot`, and then the values scroll with the plot.
- Print cuts a plot that is wider than the paper.
- Without the markup of the next section, a screen reader gets only the caption.
  State the numbers in the caption or in a table near the chart.

#### Highlight of a column

With the class `h-chart-interactive` and the script `chart.js`, the reader selects
a column of the chart with the pointer, a tap, or a key. The chart then shows a
band behind the column, makes the marks of the other columns paler, and writes the
values of the column into the legend. Load the script once:

```html
<script src="chart.js"></script>
```

With a bundler, write `import "hipony-style/chart.js"`. The script also serves a
chart that enters the page later. It changes only these parts, which your page
writes:

```html
<figure class="h-chart h-chart-interactive" tabindex="0" role="group"
  aria-labelledby="pages-caption" aria-describedby="pages-data">
  ...
      <div class="h-chart-legend-title">Summer</div>
      <div class="h-chart-legend-row">
        ...
        <span class="h-chart-legend-name">Pages</span>
        <span class="h-chart-legend-value">31</span>
      </div>
  ...
      <svg class="h-chart-plot" role="img" aria-labelledby="pages-caption" width="640" height="300">
        <rect class="h-chart-band" width="320" height="276"></rect>
        ...
        <rect class="h-chart-mark h-cs-1" data-i="0" x="48" y="115.2" width="224" height="160.8"></rect>
        <rect class="h-chart-mark h-cs-1" data-i="1" x="368" y="68.3" width="224" height="207.7"></rect>
        ...
        <text data-i="0" x="160" y="288" dy="0.32em" text-anchor="middle">Spring</text>
        <text data-i="1" x="480" y="288" dy="0.32em" text-anchor="middle">Summer</text>
      </svg>
  ...
  <table class="h-chart-data" id="pages-data">
    <thead><tr><th scope="col">Season</th><th scope="col">Pages</th></tr></thead>
    <tbody>
      <tr><th scope="row">Spring</th><td>24</td></tr>
      <tr><th scope="row">Summer</th><td>31</td></tr>
    </tbody>
  </table>
  <p class="h-chart-live" aria-live="polite"></p>
</figure>
```

- All columns have the same width. The table has one row for each column, in the
  order of the plot. The cells after the name of the column have the order of the
  rows in the legend.
- `data-i` is the number of the column, from 0. Write it on each mark and on each
  label of a column. A line across the columns has no `data-i` and keeps its color.
- `h-chart-band` has the width of one column.
- At rest, the legend shows the last column. Write its name and its values into the
  legend.
- The left and right arrow keys move by one column. Home and End select the first
  and the last column. A key also writes the values to `h-chart-live`.
- Without the table, the script changes nothing. Without another part, only that
  part does not show.
- To turn off the highlight of a chart, remove the class `h-chart-interactive`.

The script sets `--h-chart-band-x`, the position of the band. The class
`h-chart-dim` sets `--h-chart-shade` to `0.52`. The library multiplies
`--h-chart-strength` by this number, so a strength of your page stays in effect.

### Section label

```html
<h2 class="h-section-label">Waiting <b>2</b></h2>
<p class="h-section-label h-section-label-center">Part two</p>
```

The `<b>` holds the count of the entries, and it is optional. Use a heading when
the name belongs to the outline of the page, and a `<p>` when it does not.

Use the form at the left for a group that starts at a left edge, and the form in
the center for a break between two parts of a text. On slides, use the form at the
left only, so that the label has the same place on each slide.

To change the size, set `font-size`. The spaces follow it.

### Tag chip

A chip has one of the six tag colors, the text color, or a color of your own in
`--h-tag`. Your page chooses the color of each tag name.

```html
<span class="h-tag-chip h-tag-rose">css</span>
<span class="h-tag-chip" style="--h-tag: var(--h-hl-type)">css</span>
<button class="h-tag-chip" type="button" aria-pressed="false">css</button>
```

A chip on a `<button>` has these states. A chip on another element does not react.

| State | Look |
|---|---|
| at rest | as on a `<span>`, with a pointer |
| under the pointer | a stronger fill, and a larger diamond that turns |
| `aria-pressed="true"` | a solid fill in the color of the chip, and the text in `--h-background` |

Your page sets `aria-pressed`. For a button that is not a switch, leave the
attribute out. With a color of your own in `--h-tag`, check its contrast to
`--h-background`.

The chip draws its fill with `::before` and its diamond with `::after`. To change
one of them, for example the fill on hover, write a rule for the pseudo-element of
a class of your own.

Each tag color has a contrast of at least 4.5 to 1 on its chip, over
`--h-background` and over `--h-paper`. At the dark edge of the paper wash of
`h-page` (`--h-paper-edge`), the light theme goes down to 4.09 to 1.

### Button

```html
<button class="h-button h-button-primary" type="button">Save</button>
<a class="h-button" href="/">All articles</a>
<button class="h-button h-button-small" type="button">Close <kbd>Esc</kbd></button>
```

Use one primary button for the main action of a page. The attribute `disabled`
makes a `<button>` faint. A link has no disabled state.

A group joins the buttons for one choice of a few:

```html
<div class="h-button-group" role="group" aria-label="Period">
  <button type="button" aria-pressed="false">Day</button>
  <button type="button" aria-pressed="true">Week</button>
  <button type="button" aria-pressed="false">Month</button>
</div>
```

The buttons need no class. The button with `aria-pressed="true"` has the fill. The page
sets this attribute, and the library adds no script for it. The `aria-label` names the
choice for a screen reader.

### Field

```html
<div class="h-field">
  <label for="search">Search</label>
  <div class="h-input">
    <input id="search" type="search" aria-keyshortcuts="/">
    <kbd aria-hidden="true">/</kbd>
  </div>
</div>

<div class="h-field">
  <label for="date">Date</label>
  <div class="h-input"><input id="date" aria-invalid="true" aria-describedby="date-error"></div>
  <p class="h-field-error" id="date-error">Use a month from 01 to 12.</p>
</div>
```

The frame has the height of `h-button`, so the two stand in one row. The field has no
space around it. Set the space between fields on the form, for example with a grid
and `gap`.

- `type="search"` adds the diamond, and a `<select>` gets its arrow.
- A `<kbd>` shows the key that sets the focus. The library adds no script for the key.
  The attribute `aria-hidden` keeps the key out of the name of the field, and
  `aria-keyshortcuts` gives it to a screen reader.
- `aria-invalid="true"` changes the color of the frame. Write an `h-field-error` too,
  because not all readers see the color.
- `disabled` makes the field faint.

### Checkbox and radio

```html
<label class="h-check"><input type="checkbox" checked> Show the drafts</label>

<div role="radiogroup" aria-label="Order of the articles">
  <label class="h-check"><input type="radio" name="order" checked> Newest first</label>
  <label class="h-check"><input type="radio" name="order"> Oldest first</label>
</div>
```

The `<input>` stands before its text. A checkbox with a partial choice shows a line. HTML
has no attribute for it, so a script sets the property `indeterminate` of the `<input>`.

Each label takes a line of its own, and it has no space around it. Set the space on the
element around the labels.

### Quiet link and pager

```html
<a class="h-quiet-link" href="/articles/">All articles</a>
<a class="h-quiet-link h-quiet-link-back" href="/">Back to the index</a>

<nav class="h-pager" aria-label="Articles">
  <a rel="prev" href="/tuple/"><span class="h-pager-label">Older</span> Reading the assembly of a tuple</a>
  <a rel="next" href="/build/"><span class="h-pager-label">Newer</span> Notes on a slow build</a>
</nav>
```

A quiet link has no underline, so use it outside a sentence only. In the pager, `rel`
selects the side: `prev` stands at the left and `next` at the right, also when one of them
is alone. On a phone, the two links stand below each other.

### Loops

The loops of the figures run on a screen only, and only without the setting for
reduced motion. In print and with reduced motion, each figure stands still.

- To shift the loops, set `--h-clock` on an ancestor, for example on `<html>`.
  Each loop adds this time to its delay. A negative time starts the loops in the
  middle, so a script can keep their phase across a page change. Do not set
  `animation-delay`.
- To stop a loop, set `animation: none`. Do not set `animation-play-state`.

The names of the keyframes are private and can change in each release.

### Sizes

| Token | Value | Value at 640 px and narrower |
|---|---|---|
| `--h-measure`: the width of the text column | `42rem` | the same |
| `--h-code-width`: the width of a wide code pane and of a wide chart | `min(60rem, 100vw - 32px)` | the same |
| `--h-header-bar`: the height of the header bar | `64px` | `56px` |
| `--h-block`: the space below a block of text | `1.3125rem` | `1.6875rem` |

Five components use a fixed width, because a media query or a container query
cannot read a token. The table box, `h-wide`, the contents rail, and the veil
(700 px) use fixed window widths, and the frame of a chart uses a fixed figure
width (`42rem` plus 258 px). These widths fit the default `--h-measure` and
`--h-code-width`. If you override one of these two, check the five components at
each window width. With a larger `--h-code-width`, the rail can start outside
the window.

## T3 Code theme

`dist/t3code/magnolia.json` gives T3 Code the colors and the prose details of
the library, in a light and a dark variant. Ask a T3 Code agent to apply the
file with `t3_theme_set` as the theme id `magnolia`. To follow the operating
system, set the appearance in T3 Code to *system*.

## Versions

Each release has a tag. Your project names the tag that it uses. These changes
need a new major version:

- a rename or a removal of a custom property, a class, or a file of `dist/`
- a change of the markup of a component
- a change of the schema of `tokens.json`
- a value of `--h-window`, `--h-window-border`, or `--h-background` in
  `tokens.css` that is not `#rrggbb`, because a script may parse these colors

## Change a color

`src/colors.json` maps each token to a color for the light and the dark theme.
Change a mapping there. A value has one of these forms:

- `"text"`: a color name of the Magnolia palette
- `"--text"`: the value of another token
- `"text 6%"` or `"--text 6%"`: one of these two with an alpha
- `"transparent"`

`src/t3code/colors.json` maps each color role of T3 Code in the same way. There,
`"--text"` is the value of the token in `src/colors.json`, not of another role.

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
disk. The header, the contents list, and the scene depend on the width of the
window, so each has a page of its own in `specimen/frames/`. The browser tests
compare all these pages with the screenshots in `tests/browser/shots/`.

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
