import { resolveColors, resolveRoles } from "./tokens.mjs";

const COLOR_TOKEN = /var\(\s*(--h-[\w-]+)/g;

/** The rule that declares the properties `names` for `selector`, with their values from `tokens`. */
function propertyRule(selector, names, tokens) {
  const declarations = names.map((name) => {
    if (!Object.hasOwn(tokens, name)) throw new Error(`the T3 Code stylesheet reads ${name}: no color token "${name}"`);
    return `  ${name}: ${tokens[name]};\n`;
  });
  return `${selector} {\n${declarations.join("")}}\n`;
}

/**
 * The content of the theme file. `roles` maps each color role of T3 Code to a
 * value per theme, in the grammar of `colors`. `css` is the stylesheet. The
 * theme declares each color token that `css` reads.
 */
export function t3codeTheme({ roles, colors, palette, css }) {
  const { light, dark } = resolveRoles(roles, colors, palette);
  const tokens = resolveColors(colors, palette);
  const names = [...new Set([...css.matchAll(COLOR_TOKEN)].map((match) => match[1]))];
  return {
    name: "Magnolia",
    appearance: "dark",
    canvas: dark.canvas,
    accent: dark.accent,
    colors: dark,
    variants: { light },
    css: [propertyRule(":root:not(.dark)", names, tokens.light), propertyRule(".dark", names, tokens.dark), "\n", css].join(""),
  };
}
