import { fileURLToPath } from "node:url";

export const SPECIMEN = new URL("../../specimen/index.html", import.meta.url);
/** The page of a component whose look depends on the window. */
export const framePage = (name) => new URL(`../../specimen/frames/${name}.html`, import.meta.url);
const STYLESHEET = fileURLToPath(new URL("../../dist/hipony.css", import.meta.url));

/** Opens a page from the disk and waits for its fonts. */
export async function open(page, url = SPECIMEN) {
  await page.goto(url.href);
  await page.evaluate(() => document.fonts.ready);
}

/** Opens a page that holds `html` and the library, with no other style. */
export async function openMarkup(page, html) {
  await page.setContent(`<!doctype html><html><body>${html}</body></html>`);
  await page.addStyleTag({ path: STYLESHEET });
}
