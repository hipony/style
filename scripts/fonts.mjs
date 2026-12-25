// The font layer: the faces of the @fontsource packages that the type roles
// use, and the subscript faces of src/fonts/.
import { readdir, readFile } from "node:fs/promises";

// The stylesheets of each package that hold the faces.
const PACKAGES = {
  "@fontsource/gilda-display": ["400"],
  "@fontsource/arapey": ["400", "400-italic"],
  "@fontsource/crimson-pro": ["400", "400-italic", "600"],
  "@fontsource/ibm-plex-sans-condensed": ["400", "500"],
  "@fontsource/spectral-sc": ["400", "500"],
  "@fontsource/jetbrains-mono": ["400"],
  "@fontsource-variable/bodoni-moda": ["opsz"],
};

const SUBSCRIPTS = new URL("../src/fonts/", import.meta.url);

// A face of @fontsource names its woff2 file first. A `.woff` fallback can
// follow. buildFonts removes the fallback, because each browser that reads
// color-mix() reads woff2.
const SOURCE = /src: url\(\.\/files\/([\w-]+\.woff2)\) format\('([\w-]+)'\)(?:, url\([^)]*\.woff\) format\('woff'\))?;/g;

/**
 * The faces as CSS, and the source URL of each file that belongs into
 * dist/fonts/, by its name there. The font URLs in the CSS are relative to
 * dist/.
 */
export async function buildFonts() {
  const files = new Map();
  const sheets = [];
  for (const [name, stylesheets] of Object.entries(PACKAGES)) {
    for (const stylesheet of stylesheets) {
      const url = import.meta.resolve(`${name}/${stylesheet}.css`);
      const css = (await readFile(new URL(url), "utf8")).replace(SOURCE, (_, file, format) => {
        files.set(file, new URL(`files/${file}`, url));
        return `src: url("fonts/${file}") format("${format}");`;
      });
      if (css.includes("./files/")) throw new Error(`${name}/${stylesheet}.css: a face has an unknown src form`);
      sheets.push(`${css.replaceAll("'", '"').trim()}\n`);
    }
    files.set(`OFL-${name.split("/")[1]}.txt`, new URL(import.meta.resolve(`${name}/LICENSE`)));
  }
  for (const file of (await readdir(SUBSCRIPTS)).filter((file) => file.endsWith(".woff"))) {
    files.set(file, new URL(file, SUBSCRIPTS));
  }
  sheets.push(await readFile(new URL("../src/subscripts.css", import.meta.url), "utf8"));
  return { css: sheets.join("\n"), files };
}
