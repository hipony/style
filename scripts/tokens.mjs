const VALUE = /^(?<reference>--)?(?<name>[a-z][\w.-]*)(?: (?<percent>\d+(?:\.\d+)?)%)?$/;

function parseValue(colors, palette, theme, token) {
  const value = colors[token][theme];
  const fail = (problem) => {
    throw new Error(`--h-${token} (${theme} theme): ${problem}`);
  };
  if (value === "transparent") return { hex: "#000000", percent: 0 };
  const match = VALUE.exec(value ?? "");
  if (!match || Number(match.groups.percent ?? 100) > 100) {
    fail(`"${value}" is not a color name, a --token, or one of these with a percentage up to 100`);
  }
  const { reference, name, percent = "100" } = match.groups;
  if (reference) {
    if (!Object.hasOwn(colors, name)) fail(`no token "--${name}"`);
    return { reference: name, percent: Number(percent) };
  }
  if (!Object.hasOwn(palette[theme], name)) fail(`no color "${name}" in the ${theme} palette`);
  return { hex: palette[theme][name].toLowerCase(), percent: Number(percent) };
}

function resolve(colors, palette, theme, token) {
  const { reference, hex, percent } = parseValue(colors, palette, theme, token);
  const base = reference ? resolve(colors, palette, theme, reference) : { hex, alpha: 1 };
  return { hex: base.hex, alpha: (base.alpha * percent) / 100 };
}

function toHex({ hex, alpha }) {
  if (alpha === 1) return hex;
  return hex + Math.round(alpha * 255).toString(16).padStart(2, "0");
}

/** The hex value of each `--h-` color token, per theme. */
export function resolveColors(colors, palette) {
  const theme = (name) =>
    Object.fromEntries(Object.keys(colors).map((token) => [`--h-${token}`, toHex(resolve(colors, palette, name, token))]));
  return { light: theme("light"), dark: theme("dark") };
}

function toCss({ reference, hex, percent }) {
  if (percent === 0) return "transparent";
  const color = reference ? `var(--h-${reference})` : hex;
  return percent === 100 ? color : `color-mix(in srgb, ${color} ${percent}%, transparent)`;
}

// :where() takes the specificity away, so a plain `:root` rule of a consumer
// overrides a token in both themes.
const rule = (selector, declarations) =>
  `:where(${selector}) {\n${declarations.map((declaration) => `  ${declaration};\n`).join("")}}\n`;

const indent = (css) => css.replace(/^(?=.)/gm, "  ");

/** The CSS rules that declare each `--h-` color token for the system theme and for a stored choice. */
export function colorsCss(colors, palette) {
  const declarations = (theme) =>
    Object.keys(colors).map((token) => `--h-${token}: ${toCss(parseValue(colors, palette, theme, token))}`);
  const light = declarations("light");
  // colorsCss writes a value that is equal in both themes only in the light rule.
  const dark = declarations("dark").filter((declaration) => !light.includes(declaration));
  return [
    rule(":root", ["color-scheme: light dark", ...light]),
    `@media (prefers-color-scheme: dark) {\n${indent(rule(':root:not([data-theme="light"])', dark))}}\n`,
    rule(':root[data-theme="light"]', ["color-scheme: light"]),
    rule(':root[data-theme="dark"]', ["color-scheme: dark", ...dark]),
  ].join("\n");
}
