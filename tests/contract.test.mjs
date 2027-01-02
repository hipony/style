// The names that a consumer writes into its own code. A changed or removed
// line here breaks a consumer, so it needs a major version.
import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";
import { LAYERS } from "../scripts/dist.mjs";

/** The text of a file of dist/, read through the package name as a consumer does. */
const read = (name) => readFile(new URL(import.meta.resolve(`hipony-style/${name}`)), "utf8");

const COLORS = `
  text text-second text-soft text-faint
  background window window-border paper paper-edge
  accent-soft accent-mark link-mark glow
  code-fill code-border quote-fill row-tint mark-band
  diff-add diff-del chart-band spinner-color2 sigil-ink sigil-hand
  hl-comment hl-keyword hl-control hl-operator hl-string hl-escape hl-constant
  hl-function hl-type hl-parameter hl-preprocessor hl-tag hl-attribute hl-punctuation
  cs-1 cs-2 cs-3 cs-4 cs-5 cs-6
  tag-rose tag-gold tag-jade tag-sky tag-lilac tag-ember
`.trim().split(/\s+/).map((name) => `--h-${name}`).sort();

const FONTS = [
  "--h-font-title",
  "--h-font-display",
  "--h-font-body",
  "--h-font-initial",
  "--h-font-label",
  "--h-font-caps",
  "--h-font-mono",
];

const SIZES = ["--h-block", "--h-code-width", "--h-header-bar", "--h-measure"];

// A color class declares one of these properties. The class h-cs-<n> declares
// --h-cs for a mark of a chart. The class h-tag-<name> declares --h-tag for a chip.
// The class h-chart-dim declares --h-chart-shade for a mark of a chart.
const COMPONENT_PROPERTIES = ["--h-chart-shade", "--h-cs", "--h-tag"];

// A consumer sets these properties in its markup, and the stylesheet only reads
// them.
const INPUTS = [
  "--h-band",
  "--h-block-above",
  "--h-callout-line",
  "--h-cell-strength",
  "--h-chart-band-x",
  "--h-chart-ref-width",
  "--h-chart-strength",
  "--h-chart-text",
  "--h-clock",
  "--h-halo",
  "--h-sigil-turn",
  "--h-square-delay",
  "--h-square-line",
  "--h-square-opacity",
  "--h-square-time",
  "--h-square-turn",
  "--h-square-x",
  "--h-square-y",
  "--h-steps-height",
  "--h-steps-width",
  "--h-steps-x",
  "--h-steps-y",
  "--h-swatch",
  "--h-theme-square-size",
  "--h-veil-end",
  "--h-veil-fade-end",
  "--h-veil-fade-start",
  "--h-veil-start",
  "--h-veil-top",
];

const CLASSES = [
  "h-anchor",
  "h-button",
  "h-button-group",
  "h-button-primary",
  "h-button-small",
  "h-callout",
  "h-callout-flat",
  "h-callout-label",
  "h-cell-center",
  "h-cell-mark",
  "h-cell-right",
  "h-chart",
  "h-chart-axis",
  "h-chart-band",
  "h-chart-base",
  "h-chart-beside",
  "h-chart-data",
  "h-chart-dim",
  "h-chart-focus",
  "h-chart-frame",
  "h-chart-grid",
  "h-chart-interactive",
  "h-chart-legend",
  "h-chart-legend-key",
  "h-chart-legend-name",
  "h-chart-legend-row",
  "h-chart-legend-title",
  "h-chart-legend-value",
  "h-chart-line",
  "h-chart-live",
  "h-chart-mark",
  "h-chart-plot",
  "h-chart-pt",
  "h-chart-pt-cross",
  "h-chart-pt-ring",
  "h-chart-ref",
  "h-chart-ref-gap",
  "h-chart-ref-label",
  "h-chart-strip",
  "h-check",
  "h-code",
  "h-code-copy",
  "h-code-header",
  "h-code-language",
  "h-code-live",
  "h-code-name",
  "h-contents",
  "h-contents-box",
  "h-contents-label",
  "h-contents-sub",
  "h-cs-1",
  "h-cs-2",
  "h-cs-3",
  "h-cs-4",
  "h-cs-5",
  "h-cs-6",
  "h-field",
  "h-field-error",
  "h-figure",
  "h-glow",
  "h-grain",
  "h-header",
  "h-header-pinned",
  "h-header-title",
  "h-input",
  "h-letters",
  "h-note",
  "h-note-number",
  "h-note-ref",
  "h-opening",
  "h-page",
  "h-pager",
  "h-pager-label",
  "h-progress",
  "h-prose",
  "h-quiet-link",
  "h-quiet-link-back",
  "h-rule",
  "h-section-label",
  "h-section-label-center",
  "h-sigil",
  "h-sigil-core",
  "h-sigil-diamond",
  "h-sigil-frame",
  "h-sigil-hand",
  "h-sigil-heart",
  "h-spinner",
  "h-square",
  "h-square-solid",
  "h-stat",
  "h-stat-note",
  "h-stat-row",
  "h-steps",
  "h-steps-across",
  "h-swatch",
  "h-table-box",
  "h-table-dense",
  "h-tag-chip",
  "h-tag-ember",
  "h-tag-gold",
  "h-tag-jade",
  "h-tag-lilac",
  "h-tag-rose",
  "h-tag-sky",
  "h-task-done",
  "h-task-text",
  "h-tasks",
  "h-theme-square",
  "h-theme-toggle",
  "h-title",
  "h-veil",
  "h-wide",
  "hl-add",
  "hl-attribute",
  "hl-comment",
  "hl-constant",
  "hl-control",
  "hl-del",
  "hl-escape",
  "hl-function",
  "hl-keyword",
  "hl-line",
  "hl-marker",
  "hl-meta",
  "hl-operator",
  "hl-parameter",
  "hl-preprocessor",
  "hl-punctuation",
  "hl-string",
  "hl-tag",
  "hl-type",
];

const FILES = [
  "button.css",
  "callout.css",
  "chart.css",
  "chart.js",
  "code.css",
  "contents.css",
  "copy.js",
  "field.css",
  "figure.css",
  "fonts.css",
  "grain.webp",
  "header.css",
  "hipony.css",
  "label.css",
  "link.css",
  "note.css",
  "page.css",
  "prose.css",
  "scene.css",
  "sigil.css",
  "spinner.css",
  "stat.css",
  "steps.css",
  "steps.js",
  "table.css",
  "tag.css",
  "task.css",
  "theme.js",
  "tokens.css",
  "tokens.json",
];

// The files of dist/ that hold no component.
const BASE_LAYERS = ["fonts.css", "tokens.css"];

/** The selector list of each rule of `css`. */
function selectorLists(css) {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/"[^"]*"|'[^']*'/g, '""');
  const preludes = [...bare.matchAll(/([^{};]+)\{/g)].map((match) => match[1].trim());
  return preludes.filter((prelude) => !/^(?:@|from\b|to\b|[\d.]+%)/.test(prelude));
}

/** `selectors` without each pair of parentheses and its content. */
function withoutArguments(selectors) {
  const shorter = selectors.replace(/\([^()]*\)/g, "");
  return shorter === selectors ? selectors : withoutArguments(shorter);
}

/** The names of the custom properties that `css` declares, sorted. */
function customProperties(css) {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...new Set([...bare.matchAll(/[{;]\s*(--[\w-]+)\s*:/g)].map((match) => match[1]))].sort();
}

/** The name (family, style, weight), the source, and the range of each @font-face rule of `css`. */
function faces(css) {
  return [...css.matchAll(/@font-face \{([^}]*)\}/g)].map(([, body]) => {
    const value = (name) => new RegExp(`${name}: ([^;]+);`).exec(body)?.[1];
    return {
      name: `${value("font-family")} ${value("font-style")} ${value("font-weight")}`,
      source: value("src"),
      range: value("unicode-range"),
    };
  });
}

test("dist/ holds the pinned files next to the fonts and the T3 Code theme", async () => {
  const names = await readdir(new URL("../dist/", import.meta.url));
  assert.deepEqual(names.sort(), [...FILES, "fonts", "t3code"].sort());
  const themes = await readdir(new URL("../dist/t3code/", import.meta.url));
  assert.deepEqual(themes, ["magnolia.json"]);
});

test("tokens.json holds the color tokens and the code classes", async () => {
  const { schema, themes, classes } = JSON.parse(await read("tokens.json"));
  assert.equal(schema, 1);
  assert.deepEqual(Object.keys(themes), ["light", "dark"]);
  assert.deepEqual(Object.keys(themes.light).sort(), COLORS);
  assert.deepEqual(Object.keys(themes.dark).sort(), COLORS);
  assert.deepEqual(classes, {
    token: [
      "hl-comment",
      "hl-keyword",
      "hl-control",
      "hl-operator",
      "hl-string",
      "hl-escape",
      "hl-constant",
      "hl-function",
      "hl-type",
      "hl-parameter",
      "hl-preprocessor",
      "hl-tag",
      "hl-attribute",
      "hl-punctuation",
    ],
    line: ["hl-line", "hl-add", "hl-del", "hl-meta", "hl-marker"],
  });
});

test("tokens.css and hipony.css declare the color tokens, the type roles, and the sizes", async () => {
  const expected = [...COLORS, ...FONTS, ...SIZES].sort();
  const tokens = await read("tokens.css");
  const library = await read("hipony.css");
  assert.deepEqual(customProperties(tokens), expected);
  assert.deepEqual(customProperties(library), [...expected, ...COMPONENT_PROPERTIES].sort());
});

test("hipony.css reads the pinned properties that a consumer sets", async () => {
  const css = await read("hipony.css");
  const declared = customProperties(css);
  const used = new Set([...css.matchAll(/var\(\s*(--[\w-]+)/g)].map((match) => match[1]));
  const inputs = [...used].filter((name) => !declared.includes(name)).sort();
  assert.deepEqual(inputs, INPUTS);
});

test("hipony.css holds the pinned class names", async () => {
  const lists = selectorLists(await read("hipony.css"));
  const names = new Set(lists.flatMap((list) => [...list.matchAll(/\.([\w-]+)/g)].map((match) => match[1])));
  assert.deepEqual([...names].sort(), CLASSES);
});

test("each selector of a component layer names a class of the library", async () => {
  const layers = LAYERS.filter((name) => !BASE_LAYERS.includes(name));
  assert.equal(layers.length, 21);
  for (const layer of layers) {
    const lists = selectorLists(await read(layer));
    for (const list of lists) {
      // A class inside parentheses can be one of several alternatives, so it does not count.
      for (const selector of withoutArguments(list).split(",")) {
        assert.match(selector, /\.(?:h|hl)-/, `${layer}: ${list}`);
      }
    }
  }
});

test("no selector of tokens.css has a specificity, so a consumer can override each token", async () => {
  const css = await read("tokens.css");
  const selectors = [...css.matchAll(/^ *([^@\s].*) \{$/gm)].map((match) => match[1]);
  assert.deepEqual(selectors, [
    ":where(:root)",
    ':where(:root:not([data-theme="light"]))',
    ':where(:root[data-theme="light"])',
    ':where(:root[data-theme="dark"])',
    ":where(:root)",
    ":where(:root)",
    ":where(:root)",
  ]);
});

test("fonts.css declares each family in its styles and weights", async () => {
  const css = await read("fonts.css");
  const names = new Set(faces(css).map(({ name }) => name));
  assert.deepEqual([...names].sort(), [
    '"Arapey" italic 400',
    '"Arapey" normal 400',
    '"Bodoni Moda Variable" normal 400 900',
    '"Crimson Pro" italic 400',
    '"Crimson Pro" normal 400',
    '"Crimson Pro" normal 600',
    '"Gilda Display" normal 400',
    '"IBM Plex Sans Condensed" normal 400',
    '"IBM Plex Sans Condensed" normal 500',
    '"JetBrains Mono" normal 400',
    '"Spectral SC" normal 400',
    '"Spectral SC" normal 500',
  ]);
});

test("the subscript faces cover the subscripts of their main fonts", async () => {
  const css = await read("fonts.css");
  const subscripts = faces(css).filter(({ source }) => source.includes("subscripts"));
  assert.deepEqual(subscripts, [
    { name: '"Crimson Pro" normal 400', source: 'url("fonts/crimson-pro-subscripts-400.woff") format("woff")', range: "U+2080-209C" },
    { name: '"Crimson Pro" italic 400', source: 'url("fonts/crimson-pro-subscripts-400-italic.woff") format("woff")', range: "U+2080-209C" },
    { name: '"Crimson Pro" normal 600', source: 'url("fonts/crimson-pro-subscripts-600.woff") format("woff")', range: "U+2080-209C" },
    { name: '"JetBrains Mono" normal 400', source: 'url("fonts/jetbrains-mono-subscripts-400.woff") format("woff")', range: "U+2080-209C" },
  ]);
});

test("hipony.css and the font files can be imported through the package name", async () => {
  const css = await read("hipony.css");
  assert.match(css, /--h-text:/);
  const font = await read("fonts/arapey-latin-400-normal.woff2");
  assert.equal(font.slice(0, 4), "wOF2");
});
