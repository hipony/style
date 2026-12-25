import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cp, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";
import magnolia from "magnolia-theme/palette/palette.json" with { type: "json" };
import { LAYERS, writeDist } from "../scripts/dist.mjs";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SRC = join(ROOT, "src");
const COMMITTED = join(ROOT, "dist");

let fresh;
let tokens;

before(async () => {
  fresh = await mkdtemp(join(tmpdir(), "hipony-style-"));
  await writeDist(fresh);
  tokens = JSON.parse(await readFile(join(fresh, "tokens.json"), "utf8"));
});

after(() => rm(fresh, { recursive: true, force: true }));

/** The paths of the files under `directory`, relative to it, sorted. */
async function files(directory) {
  const entries = await readdir(directory, { recursive: true, withFileTypes: true });
  return entries
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(directory.length + 1))
    .sort();
}

test("the committed dist/ equals a fresh build", async () => {
  const names = await files(fresh);
  const committedNames = await files(COMMITTED);
  assert.deepEqual(committedNames, names, "the file lists differ: run `npm run dist`");
  for (const name of names) {
    const [committed, built] = await Promise.all([readFile(join(COMMITTED, name)), readFile(join(fresh, name))]);
    assert.ok(committed.equals(built), `dist/${name} is stale: run \`npm run dist\``);
  }
});

test("hipony.css holds every layer and no @import", async () => {
  const css = await readFile(join(fresh, "hipony.css"), "utf8");
  const written = (await files(fresh)).filter((name) => name.endsWith(".css") && name !== "hipony.css");
  assert.deepEqual([...LAYERS].sort(), written);
  for (const layer of LAYERS) {
    const text = await readFile(join(fresh, layer), "utf8");
    assert.ok(css.includes(text), `hipony.css does not hold ${layer}`);
  }
  assert.doesNotMatch(css, /@import/);
});

test("a failed `npm run dist` keeps the old dist/", async (t) => {
  // set up: a copy of the package whose mapping names an unknown color
  const copy = await mkdtemp(join(tmpdir(), "hipony-style-"));
  t.after(() => rm(copy, { recursive: true, force: true }));
  for (const name of ["package.json", "scripts", "src", "dist"]) await cp(join(ROOT, name), join(copy, name), { recursive: true });
  await symlink(join(ROOT, "node_modules"), join(copy, "node_modules"));
  await writeFile(join(copy, "src/colors.json"), '{ "text": { "light": "no-such-color", "dark": "text" } }');
  const oldFiles = await files(copy);

  // act and check: the build fails with its own error, and no file is added or removed
  const { status, stderr } = spawnSync(process.execPath, ["scripts/dist.mjs"], { cwd: copy, encoding: "utf8" });
  assert.equal(status, 1);
  assert.match(stderr, /no color "no-such-color" in the light palette/);
  const left = await files(copy);
  assert.deepEqual(left, oldFiles);
});

const COLOR_LITERAL = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/i;

// The named colors of CSS Color 4, without `transparent` and the system colors.
const COLOR_NAMES = `
  aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood
  cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray
  darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen
  darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue
  firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew
  hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
  lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray
  lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue
  mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred
  midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid
  palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple
  rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue
  slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow
  yellowgreen
`.trim().split(/\s+/);
const COLOR_NAME = new RegExp(`(?<![\\w-])(?:${COLOR_NAMES.join("|")})(?![\\w(-])`, "i");

/** The declaration values of `css`, without comments and strings. */
function declarationValues(css) {
  const bare = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/"[^"]*"|'[^']*'/g, '""');
  return [...bare.matchAll(/:([^:;{}]*)(?=[;}])/g)].map((match) => match[1]);
}

/** The first color literal in the text of the source file `name`, or undefined. */
function colorLiteral(name, text) {
  const literal = COLOR_LITERAL.exec(text)?.[0];
  if (literal || !name.endsWith(".css")) return literal;
  return COLOR_NAME.exec(declarationValues(text).join(";"))?.[0];
}

test("the search for color literals finds each form", () => {
  assert.equal(colorLiteral("a.css", "a { color: #fff; }"), "#fff");
  assert.equal(colorLiteral("a.css", "a { color: oklab(0.5 0 0); }"), "oklab(");
  assert.equal(colorLiteral("a.css", "a { border: 1px solid White }"), "White");
  assert.equal(colorLiteral("a.css", '/* red */ a:hover { font-family: "Crimson"; color: var(--h-tag-gold); }'), undefined);
  assert.equal(colorLiteral("a.css", "a { width: tan(45deg); color: transparent; }"), undefined);
  assert.equal(colorLiteral("a.json", '{ "dark": "green" }'), undefined);
});

test("no file under src/ holds a color literal", async () => {
  const names = await files(SRC);
  const sources = names.filter((name) => /\.(css|json|m?js)$/.test(name));
  for (const name of sources) {
    const text = await readFile(join(SRC, name), "utf8");
    assert.equal(colorLiteral(name, text), undefined, `src/${name} holds a color literal`);
  }
});

test("every color in tokens.json is a palette value of its theme, with or without an alpha", () => {
  const maps = { light: magnolia.light, dark: magnolia.colors };
  for (const [theme, map] of Object.entries(maps)) {
    const allowed = new Set(Object.values(map).map(({ hex }) => hex.toLowerCase()));
    for (const [token, value] of Object.entries(tokens.themes[theme])) {
      assert.match(value, /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/, `${token} (${theme} theme)`);
      if (value === "#00000000") continue; // transparent
      assert.ok(allowed.has(value.slice(0, 7)), `${token} (${theme} theme): ${value} is not in the palette`);
    }
  }
});

test("each token class of the code has its color in both themes", () => {
  const classes = [...tokens.classes.token].sort();
  for (const [theme, values] of Object.entries(tokens.themes)) {
    const colored = Object.keys(values).filter((token) => token.startsWith("--h-hl-"));
    assert.deepEqual(colored.map((token) => token.slice("--h-".length)).sort(), classes, `${theme} theme`);
  }
});
