import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { before, test } from "node:test";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const DIST = join(ROOT, "dist");
const NPM_BUILD_SCRIPTS = ["build", "prepare", "prepack", "install", "preinstall", "postinstall"];

// tests/dist.test.mjs checks that the committed dist/ equals a fresh build.
const css = {};
let fontFiles;

before(async () => {
  for (const name of ["fonts.css", "tokens.css", "hipony.css"]) css[name] = await readFile(join(DIST, name), "utf8");
  fontFiles = (await readdir(join(DIST, "fonts"))).sort();
});

/** The family and the font URLs of each @font-face rule of `text`. */
function faces(text) {
  return [...text.matchAll(/@font-face \{([^}]*)\}/g)].map(([, body]) => ({
    family: /font-family: "([^"]+)"/.exec(body)?.[1],
    urls: [...body.matchAll(/url\(([^)]*)\)/g)].map((match) => match[1]),
  }));
}

test("the faces and the font files match one to one", () => {
  const expected = fontFiles.filter((name) => !name.endsWith(".txt")).map((name) => `"fonts/${name}"`);
  assert.equal(expected.length, 45);
  const urlsOf = (name) => faces(css[name]).flatMap(({ urls }) => urls).sort();
  assert.deepEqual(urlsOf("fonts.css"), expected);
  assert.deepEqual(urlsOf("hipony.css"), expected);
});

test("the first family of each type role has a face", () => {
  const families = new Set(faces(css["fonts.css"]).map(({ family }) => family));
  const roles = [...css["tokens.css"].matchAll(/--h-font-([\w-]+): "([^"]+)"/g)];
  assert.equal(roles.length, 7);
  for (const [, role, family] of roles) assert.ok(families.has(family), `--h-font-${role}: no face for "${family}"`);
});

test("each font file has the license text of its family beside it", async () => {
  const licenses = fontFiles.filter((name) => name.endsWith(".txt"));
  assert.equal(licenses.length, 7);
  for (const name of licenses) {
    const text = await readFile(join(DIST, "fonts", name), "utf8");
    assert.match(text, /SIL OPEN FONT LICENSE Version 1\.1/, name);
  }
  const families = licenses.map((name) => /^OFL-(.+)\.txt$/.exec(name)[1]);
  for (const name of fontFiles.filter((name) => !name.endsWith(".txt"))) {
    assert.ok(families.some((family) => name.startsWith(`${family}-`)), `${name} has no license text`);
  }
});

test("the npm package holds all of dist/ and brings no dependency and no build", async () => {
  const { stdout } = await promisify(execFile)("npm", ["pack", "--dry-run", "--json"], { cwd: ROOT });
  const [{ files }] = Object.values(JSON.parse(stdout));
  const packed = files.map(({ path }) => path).filter((path) => path.startsWith("dist/"));
  const built = await readdir(DIST, { recursive: true, withFileTypes: true });
  const expected = built.filter((entry) => entry.isFile()).map((entry) => join(entry.parentPath, entry.name).slice(ROOT.length));
  assert.deepEqual(packed.sort(), expected.sort());

  const manifest = JSON.parse(await readFile(join(ROOT, "package.json"), "utf8"));
  assert.equal(manifest.dependencies, undefined);
  assert.equal(manifest.peerDependencies, undefined);
  assert.equal(manifest.optionalDependencies, undefined);
  assert.deepEqual(NPM_BUILD_SCRIPTS.filter((name) => name in manifest.scripts), []);
});
