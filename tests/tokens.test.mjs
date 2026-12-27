import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import { colorsCss, resolveColors } from "../scripts/tokens.mjs";

// A small palette with made-up colors, so that these tests do not change with Magnolia.
const palette = {
  light: { ink: "#102030", sheet: "#F0F0F0" },
  dark: { ink: "#E0E0E0", sheet: "#000010" },
};

test("a color name takes its value from the palette map of its theme", () => {
  assert.deepEqual(resolveColors({ text: { light: "ink", dark: "sheet" } }, palette), {
    light: { "--h-text": "#102030" },
    dark: { "--h-text": "#000010" },
  });
});

test("an alpha resolves to #rrggbbaa, and through a token reference", () => {
  const colors = {
    text: { light: "ink", dark: "ink 50%" },
    band: { light: "--text 6%", dark: "--text 50%" },
    glow: { light: "transparent", dark: "--text" },
  };
  assert.deepEqual(resolveColors(colors, palette), {
    light: { "--h-text": "#102030", "--h-band": "#1020300f", "--h-glow": "#00000000" },
    dark: { "--h-text": "#e0e0e080", "--h-band": "#e0e0e040", "--h-glow": "#e0e0e080" },
  });
});

test("an unknown name stops with the token, the theme, and the color", () => {
  const onlyLight = { light: { ink: "#102030" }, dark: {} };
  assert.throws(() => resolveColors({ text: { light: "ink", dark: "ink" } }, onlyLight), /--h-text.*dark.*"ink"/);
  assert.throws(() => resolveColors({ band: { light: "--txt 6%", dark: "ink" } }, palette), /--h-band.*light.*"--txt"/);
});

test("a value outside the grammar stops with the token, the theme, and the value", () => {
  assert.throws(() => resolveColors({ text: { light: "#102030", dark: "ink" } }, palette), /--h-text.*light.*"#102030"/);
  assert.throws(() => resolveColors({ text: { light: "ink", dark: "ink 6" } }, palette), /--h-text.*dark.*"ink 6"/);
  assert.throws(() => resolveColors({ text: { light: "ink", dark: "ink 600%" } }, palette), /--h-text.*dark.*"ink 600%"/);
});

const colors = {
  text: { light: "ink", dark: "ink" },
  "accent-mark": { light: "ink", dark: "sheet" },
  "link-mark": { light: "sheet", dark: "--accent-mark" },
  glow: { light: "transparent", dark: "ink 12%" },
  "code-fill": { light: "--text 75%", dark: "--text 75%" },
  "quote-fill": { light: "--text 4.5%", dark: "--text 9%" },
  "spinner-color2": { light: "sheet", dark: "sheet" },
};

/** The declarations of each `selector { ... }` rule of `css`, in source order. */
function rules(css, selector) {
  return css
    .split("}")
    .map((part) => part.split("{"))
    .filter((parts) => parts.at(-2)?.trim().split("\n").at(-1).trim() === selector)
    .map((parts) => {
      const declarations = parts.at(-1).split(";").map((text) => text.trim());
      return Object.fromEntries(declarations.filter(Boolean).map((text) => text.split(/:\s*/)));
    });
}

const LIGHT_VALUES = {
  "--h-text": "#102030",
  "--h-accent-mark": "#102030",
  "--h-link-mark": "#f0f0f0",
  "--h-glow": "transparent",
  "--h-code-fill": "color-mix(in srgb, var(--h-text) 75%, transparent)",
  "--h-quote-fill": "color-mix(in srgb, var(--h-text) 4.5%, transparent)",
  "--h-spinner-color2": "#f0f0f0",
};

const DARK_VALUES = {
  "--h-text": "#e0e0e0",
  "--h-accent-mark": "#000010",
  "--h-link-mark": "var(--h-accent-mark)",
  "--h-glow": "color-mix(in srgb, #e0e0e0 12%, transparent)",
  "--h-quote-fill": "color-mix(in srgb, var(--h-text) 9%, transparent)",
  "--h-spinner-color2": "#000010",
};

test("a page without a choice takes the light values, and the dark values in a dark system", () => {
  const css = colorsCss(colors, palette);
  assert.deepEqual(rules(css, ":where(:root)"), [{ "color-scheme": "light dark", ...LIGHT_VALUES }]);
  // The rule leaves out code-fill, which has the same value in both themes.
  assert.deepEqual(rules(css, ':where(:root:not([data-theme="light"]))'), [DARK_VALUES]);
  assert.match(css, /@media \(prefers-color-scheme: dark\) \{\s*:where\(:root:not\(\[data-theme="light"\]\)\) \{/);
});

test("a stored choice sets the values and the color-scheme of its theme", () => {
  const css = colorsCss(colors, palette);
  assert.deepEqual(rules(css, ':where(:root[data-theme="dark"])'), [{ "color-scheme": "dark", ...DARK_VALUES }]);
  assert.deepEqual(rules(css, ':where(:root[data-theme="light"])'), [{ "color-scheme": "light" }]);
});

// Guards: a mapping with an alpha or a token reference, which a script that parses the color as hex cannot read.
test("tokens.css writes the window, its border, and the page background as #rrggbb in each theme", async () => {
  const css = await readFile(new URL("../dist/tokens.css", import.meta.url), "utf8");
  for (const name of ["--h-window", "--h-window-border", "--h-background"]) {
    const values = [...css.matchAll(new RegExp(`${name}: ([^;]+);`, "g"))].map((match) => match[1]);
    // The light theme, the dark system, and the chosen dark theme.
    assert.equal(values.length, 3, name);
    for (const value of values) assert.match(value, /^#[0-9a-f]{6}$/, name);
  }
});
