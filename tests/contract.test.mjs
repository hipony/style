// The names that a consumer writes into its own code. A changed or removed
// line here breaks a consumer, so it needs a major version.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";

/** The text of a file of dist/, read through the package name as a consumer does. */
const read = (name) => readFile(new URL(import.meta.resolve(`hipony-style/${name}`)), "utf8");

const COLORS = `
  text text-second text-soft text-faint
  background window window-border paper paper-edge
  accent-soft accent-mark link-mark glow
  code-fill code-border quote-fill row-tint mark-band
  diff-add diff-del chart-band spinner-color2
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

test("tokens.css declares the color tokens and the type roles", async () => {
  const css = await read("tokens.css");
  const declared = new Set([...css.matchAll(/^ *(--[\w-]+):/gm)].map((match) => match[1]));
  assert.deepEqual([...declared].sort(), [...COLORS, ...FONTS].sort());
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
