// The copy button of a code pane by copy.js. The tests replace the clipboard of the
// browser, because its access needs a secure page.
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { openMarkup } from "./pages.mjs";

const SCRIPT = fileURLToPath(new URL("../../dist/copy.js", import.meta.url));
const CODE = "if (a &lt; b) {\n  <b>go</b>();\n}";
const BUTTON = '<button class="h-button h-button-small h-code-copy" type="button">Copy</button>';
const FIGURE = `<figure class="h-code"><figcaption class="h-code-header"><span class="h-code-name">go.js</span>${BUTTON}<span class="h-code-live" role="status"></span></figcaption><pre><code>${CODE}</code></pre></figure>`;

/** Opens `html` with the script, a clock, and a clipboard of `kind`. Returns the script errors. */
async function openWithScript(page, html, kind = "open") {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.clock.install();
  await openMarkup(page, html);
  await page.evaluate((clipboard) => {
    window.copies = [];
    const access = {
      open: { writeText: async (text) => void window.copies.push(text) },
      blocked: { writeText: () => Promise.reject(new DOMException("blocked", "NotAllowedError")) },
      missing: undefined,
    };
    Object.defineProperty(navigator, "clipboard", { value: access[clipboard], configurable: true });
  }, kind);
  await page.addScriptTag({ path: SCRIPT });
  return errors;
}

const copies = (page) => page.evaluate(() => window.copies);

// Guards: a copy of the header or of the markup, and a button that keeps its result.
test("a click copies the code, and the button shows the result for 1.5 seconds", async ({ page }) => {
  const errors = await openWithScript(page, FIGURE);
  const button = page.locator(".h-code-copy");
  await button.click();
  await expect(button).toHaveText("Copied");
  await expect(page.locator(".h-code-live")).toHaveText("Copied");
  expect(await copies(page)).toEqual(["if (a < b) {\n  go();\n}"]);
  await page.clock.runFor(1400);
  await expect(button).toHaveText("Copied");
  await page.clock.runFor(200);
  await expect(button).toHaveText("Copy");
  expect(await button.getAttribute("style")).toBe("");
  expect(errors).toEqual([]);
});

// Guards: a second click that stores "Copied" as the first text, and a timer of
// the first click that ends the second result.
test("a second click starts the time again and returns to the first content", async ({ page }) => {
  await openWithScript(page, FIGURE.replace(">Copy<", ">Copy <kbd>C</kbd><"));
  const button = page.locator(".h-code-copy");
  await button.click();
  await expect(button).toHaveText("Copied");
  await page.clock.runFor(1000);
  await button.click();
  await expect.poll(async () => (await copies(page)).length).toBe(2);
  await page.clock.runFor(1000);
  await expect(button).toHaveText("Copied");
  await page.clock.runFor(600);
  await expect(button).toHaveText("Copy C");
  await expect(button.locator("kbd")).toHaveCount(1);
});

for (const kind of ["blocked", "missing"]) {
  // Guards: a failure that the reader does not see.
  test(`with a ${kind} clipboard, the button says that nothing was copied`, async ({ page }) => {
    const errors = await openWithScript(page, FIGURE, kind);
    await page.locator(".h-code-copy").click();
    await expect(page.locator(".h-code-copy")).toHaveText("Not copied");
    await expect(page.locator(".h-code-live")).toHaveText("Not copied");
    expect(errors).toEqual([]);
  });
}

// Guards: an exception in the listener when a part of the markup is missing.
test("a button without its code does nothing, and one without the live line copies", async ({ page }) => {
  const noCode = `<figure class="h-code">${BUTTON}</figure>`;
  const noLive = FIGURE.replace(/<span class="h-code-live".*?<\/span>/, "");
  const errors = await openWithScript(page, `${BUTTON}${noCode}${noLive}`);
  const buttons = page.locator(".h-code-copy");
  await buttons.nth(0).click();
  await buttons.nth(1).click();
  await buttons.nth(2).click();
  await expect(buttons).toHaveText(["Copy", "Copy", "Copied"]);
  expect(errors).toEqual([]);
});

// Guards: a listener on the buttons of the first load only.
test("a code pane that enters the page later works", async ({ page }) => {
  await openWithScript(page, "");
  await page.evaluate((html) => document.body.insertAdjacentHTML("beforeend", html), FIGURE);
  await page.locator(".h-code-copy").click();
  await expect(page.locator(".h-code-copy")).toHaveText("Copied");
});
