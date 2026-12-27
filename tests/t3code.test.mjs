import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import magnolia from "magnolia-theme/palette/palette.json" with { type: "json" };
import theme from "../dist/t3code/magnolia.json" with { type: "json" };
import tokens from "../dist/tokens.json" with { type: "json" };
import { t3codeTheme } from "../scripts/t3code.mjs";
import { composite, contrast } from "./color.mjs";

const ROLES = `
  canvas chrome toolbar toolbarForeground toolbarBorder
  toolbarControl toolbarControlForeground toolbarControlHover
  surface surfaceRaised surfaceOverlay text textMuted border input focus
  accent accentForeground secondary secondaryForeground muted mutedForeground
  placeholder secondaryLabel iconMuted
  error errorForeground errorSurface warning warningForeground warningSurface
  update updateForeground updateSurface accentSurface accentSurfaceForeground
  messageSurface messageForeground messageAction messageActionForeground messageActionHover
  codeBackground codeForeground
  searchMatchBackground searchMatchForeground searchMatchActiveBackground searchMatchActiveForeground
  sidebar sidebarForeground sidebarMutedForeground sidebarControlSurface
  sidebarRowHover sidebarRowActive sidebarRowSelected sidebarBorder
  terminalBackground terminalForeground terminalCursor
  terminalSelection terminalScrollbar terminalScrollbarHover
`.trim().split(/\s+/).sort();

const COLORS = { light: theme.variants?.light ?? {}, dark: theme.colors ?? {} };
const PALETTE = { light: magnolia.light, dark: magnolia.colors };

// The `css` of the theme file has one block of properties per appearance, then the rules.
const [, lightBlock, darkBlock, rules] =
  /^:root:not\(\.dark\) \{([^}]*)\}\n\.dark \{([^}]*)\}\n([\s\S]*)$/.exec(theme.css) ?? [];
const BLOCKS = { light: lightBlock ?? "", dark: darkBlock ?? "" };

/** The declarations in the body of a CSS rule, by property. */
function declarations(body) {
  return Object.fromEntries([...body.matchAll(/([\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]));
}

test("the theme has the keys that T3 Code reads", () => {
  assert.deepEqual(Object.keys(theme), ["name", "appearance", "canvas", "accent", "colors", "variants", "css"]);
  assert.equal(theme.name, "Magnolia");
  assert.equal(theme.appearance, "dark");
  assert.deepEqual(Object.keys(theme.variants), ["light"]);
});

test("both appearances hold each role, and the top level repeats the dark canvas and accent", () => {
  assert.equal(ROLES.length, 61);
  assert.deepEqual(Object.keys(COLORS.light).sort(), ROLES);
  assert.deepEqual(Object.keys(COLORS.dark).sort(), ROLES);
  assert.equal(theme.canvas, COLORS.dark.canvas);
  assert.equal(theme.accent, COLORS.dark.accent);
});

for (const appearance of ["light", "dark"]) {
  const colors = COLORS[appearance];

  test(`${appearance}: each color is a palette value of the appearance, with or without an alpha`, () => {
    const allowed = new Set(Object.values(PALETTE[appearance]).map(({ hex }) => hex.toLowerCase()));
    const used = { ...colors, ...declarations(BLOCKS[appearance]) };
    assert.equal(Object.keys(used).length, 64); // 61 roles and 3 properties
    for (const [name, value] of Object.entries(used)) {
      assert.match(value, /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/, name);
      assert.ok(allowed.has(value.slice(0, 7)), `${name}: ${value} is not in the ${appearance} palette`);
    }
  });

  test(`${appearance}: the css declares each property that its rules read, with the value of the token`, () => {
    const read = new Set([...rules.matchAll(/var\(\s*(--[\w-]+)/g)].map((match) => match[1]));
    const expected = Object.fromEntries([...read].map((name) => [name, tokens.themes[appearance][name]]));
    assert.deepEqual([...read].sort(), ["--h-link-mark", "--h-mark-band", "--h-text"]);
    assert.deepEqual(declarations(BLOCKS[appearance]), expected);
  });

  test(`${appearance}: the status text is readable on the canvas, on a raised surface, and on its status surface`, () => {
    const low = ["error", "warning", "update"].flatMap((status) =>
      ["canvas", "surfaceRaised", `${status}Surface`].flatMap((role) => {
        const color = colors[role];
        const background = color.length === 9 ? composite(color, colors.canvas) : color;
        const ratio = contrast(colors[`${status}Foreground`], background);
        return ratio < 4.5 ? [`${status}Foreground on ${role} is ${ratio.toFixed(2)} to 1, under 4.5 to 1`] : [];
      }),
    );
    assert.deepEqual(low, []);
  });
}

// Made-up colors, so that these tests do not change with Magnolia.
const small = {
  roles: {
    canvas: { light: "--sheet", dark: "--sheet" },
    accent: { light: "ink", dark: "ink" },
    text: { light: "--text", dark: "--text 50%" },
  },
  colors: { sheet: { light: "sheet", dark: "sheet" }, text: { light: "ink", dark: "ink" } },
  palette: { light: { ink: "#102030", sheet: "#F0F0F0" }, dark: { ink: "#E0E0E0", sheet: "#000010" } },
};

test("a role takes the value of the token that it names, also when both have the same name", () => {
  const { colors, variants } = t3codeTheme({ ...small, css: "" });
  assert.deepEqual(variants.light, { canvas: "#f0f0f0", accent: "#102030", text: "#102030" });
  assert.deepEqual(colors, { canvas: "#000010", accent: "#e0e0e0", text: "#e0e0e080" });
});

test("a stylesheet that reads an unknown token stops the build with the name of the property", () => {
  assert.throws(() => t3codeTheme({ ...small, css: "a { color: var(--h-txt); }" }), /no color token "--h-txt"/);
});

const prose = await readFile(new URL("../dist/prose.css", import.meta.url), "utf8");

/** The declarations of the one rule of `css` that has `selector` and stands in no at-rule. */
function rule(css, selector) {
  const start = `\n${selector} {`;
  const parts = css.split(start);
  assert.equal(parts.length, 2, `${parts.length - 1} rules with the selector ${selector}`);
  return declarations(parts[1].slice(0, parts[1].indexOf("}")).replaceAll(" !important", ""));
}

// The next tests compare whole rules with prose.css, so that a new, changed, or
// removed declaration in one of the two files fails a test. Each test names the
// differences that are intended. rule() removes `!important`, so that flag has
// its own test.

test("the declarations that must outweigh the style of T3 Code are important", () => {
  const important = [...rules.matchAll(/([\w-]+): [^;{}]+ !important;/g)].map((match) => match[1]);
  assert.deepEqual(important, ["list-style", "text-decoration", "text-decoration-thickness", "border-radius", "outline"]);
});

test("the list diamond has the declarations of the prose, apart from three", () => {
  const { rotate, ...ours } = rule(rules, ".chat-markdown ul > li::before");
  const { transform, "box-sizing": sizing, "print-color-adjust": print, ...theirs } = rule(prose, ".h-prose :where(ul > li)::before");
  assert.deepEqual(ours, theirs);
  assert.equal(`rotate(${rotate})`, transform);
  // The full diamond has no border, so its size is the same without this one.
  assert.equal(sizing, "border-box");
  // T3 Code sets no style for print.
  assert.equal(print, "exact");
});

test("a list hides the marker of the browser and positions the diamond, as in the prose", () => {
  const list = rule(rules, ".chat-markdown ul");
  const item = rule(rules, ".chat-markdown ul > li");
  const theirs = rule(prose, ".h-prose :where(ul > li)");
  assert.deepEqual(list, { "list-style": "none" });
  assert.deepEqual(item, { position: "relative" });
  assert.deepEqual(theirs, { position: "relative", "list-style-type": "none" });
});

test("the nested diamond has the declarations of the prose", () => {
  const { "box-sizing": sizing, ...ours } = rule(rules, ".chat-markdown li ul > li::before");
  const theirs = rule(prose, ".h-prose :where(.h-prose li ul > li)::before");
  assert.deepEqual(ours, theirs);
  // The prose sets this for each diamond, so its nested rule does not repeat it.
  assert.equal(sizing, "border-box");
});

test("the link underline has the declarations of the prose, apart from the text color", () => {
  const ours = rule(rules, ".chat-markdown a");
  const theirs = rule(prose, ".h-prose :where(a)");
  assert.deepEqual(ours, { "text-decoration": "underline 1px var(--h-link-mark)", "text-underline-offset": "0.2em" });
  assert.deepEqual(theirs, {
    color: "var(--h-text)",
    "text-decoration-line": "underline",
    "text-decoration-color": "var(--h-link-mark)",
    "text-decoration-thickness": "1px",
    "text-underline-offset": "0.2em",
  });

  const oursActive = rule(rules, ".chat-markdown a:is(:hover, :focus-visible)");
  const theirsActive = rule(prose, ".h-prose :where(a:hover, a:focus-visible)");
  assert.deepEqual(oursActive, theirsActive);
});

test("bold text has the declarations of the prose, apart from the weight and the option for the band", () => {
  const { background: oursBand, ...ours } = rule(rules, ".chat-markdown :is(strong, b)");
  const { background: theirsBand, "font-weight": weight, ...theirs } = rule(prose, ".h-prose :where(strong, b)");
  assert.deepEqual(ours, theirs);
  // No page sets --h-band in T3 Code, so its rule names the default.
  assert.equal(theirsBand, "linear-gradient(transparent 55%, var(--h-band, var(--h-mark-band)) 55%)");
  assert.equal(oursBand, theirsBand.replace("var(--h-band, var(--h-mark-band))", "var(--h-mark-band)"));
  assert.equal(weight, "600");
});

test("bold text in a heading has no band, as in the prose, and T3 Code keeps its own weight", () => {
  const ours = rule(rules, ".chat-markdown :is(h1, h2, h3, h4, h5, h6) :is(strong, b)");
  const theirs = rule(
    prose,
    ".h-prose :where(:is(h1, h2, h3, h4, h5, h6):not(.h-prose :is(li, blockquote, .h-callout) *) :is(strong, b))",
  );
  assert.deepEqual(ours, { background: "none" });
  assert.deepEqual(theirs, { "font-weight": "inherit", background: "none" });
});

test("the focus outline has the declarations of the prose", () => {
  const ours = rule(rules, ":focus-visible:not([contenteditable], textarea)");
  const theirs = rule(prose, ".h-prose :where(a:focus-visible)");
  assert.deepEqual(ours, theirs);
});
