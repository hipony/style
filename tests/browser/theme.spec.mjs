import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { open } from "./pages.mjs";

const TOGGLE = '<button class="h-theme-toggle" type="button"><span class="h-theme-square"></span></button>';
const CLASSIC = '<script src="/dist/theme.js"></script>';
const MODULE = '<script type="module">import "/dist/theme.js";</script>';

/** Opens a page of a host that only this test answers, because a page needs an origin to store a choice. */
async function openHosted(page, { head = CLASSIC, body = TOGGLE } = {}) {
  await page.route("http://specimen.test/**", async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname !== "/dist/theme.js") {
      return route.fulfill({ contentType: "text/html", body: `<!doctype html><html><head>${head}</head><body>${body}</body></html>` });
    }
    const script = await readFile(new URL(`../..${pathname}`, import.meta.url), "utf8").catch(() => undefined);
    return route.fulfill(script === undefined ? { status: 404 } : { contentType: "text/javascript", body: script });
  });
  await page.goto("http://specimen.test/");
}

/** The value of `data-theme`, or null without the attribute. */
const themeOf = (page) => page.evaluate(() => document.documentElement.getAttribute("data-theme"));
// Returns the toggle of the page header, which is the first toggle in the page.
const toggleOf = (page) => page.locator(".h-theme-toggle").first();

for (const [system, other] of [["light", "dark"], ["dark", "light"]]) {
  test.describe(`${system} system`, () => {
    test.use({ colorScheme: system });

    test("the first click switches to the other theme, and the next click switches back", async ({ page }) => {
      await openHosted(page);
      expect(await themeOf(page)).toBe(null);
      await toggleOf(page).click();
      expect(await themeOf(page)).toBe(other);
      await toggleOf(page).click();
      expect(await themeOf(page)).toBe(system);
    });
  });
}

test("a stored choice is there before the body of the next page", async ({ page }) => {
  const record = "<script>document.body.dataset.seen = document.documentElement.dataset.theme;</script>";
  await openHosted(page, { body: record + TOGGLE });
  await toggleOf(page).click();
  await page.reload();
  expect(await page.evaluate(() => document.body.dataset.seen)).toBe("dark");
  expect(await page.evaluate(() => localStorage.getItem("theme"))).toBe("dark");
});

test("a page that the browser restores shows the choice of another page", async ({ page }) => {
  // The browser restores a page without a new run of its scripts and fires
  // pageshow. The test sends the same event.
  await openHosted(page);
  await page.evaluate(() => localStorage.setItem("theme", "dark"));
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  expect(await themeOf(page)).toBe("dark");
});

test("an import of the script applies the stored choice and switches the theme", async ({ page }) => {
  await openHosted(page, { head: MODULE });
  await toggleOf(page).click();
  await page.reload();
  expect(await themeOf(page)).toBe("dark");
  await toggleOf(page).click();
  expect(await themeOf(page)).toBe("light");
});

test("the script leaves no name in the global scope", async ({ page }) => {
  // A name that the script declares in the global scope makes its second run
  // fail.
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    globalThis.namesBefore = Object.getOwnPropertyNames(globalThis);
  });
  await openHosted(page, { head: CLASSIC + CLASSIC });
  const added = await page.evaluate(() =>
    Object.getOwnPropertyNames(globalThis).filter((name) => name !== "namesBefore" && !globalThis.namesBefore.includes(name)),
  );
  expect(errors).toEqual([]);
  expect(added).toEqual([]);
  expect(await page.locator("script").count()).toBe(2);
});

test("a toggle that enters the page later switches the theme", async ({ page }) => {
  await openHosted(page, { body: "" });
  await page.evaluate((html) => document.body.insertAdjacentHTML("beforeend", html), TOGGLE);
  await toggleOf(page).click();
  expect(await themeOf(page)).toBe("dark");
});

test("the toggle works when the storage throws", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, "localStorage", {
      get() {
        throw new DOMException("The storage is blocked.", "SecurityError");
      },
    });
  });
  await openHosted(page);
  expect(await themeOf(page)).toBe(null);
  await toggleOf(page).click();
  expect(await themeOf(page)).toBe("dark");
  await toggleOf(page).click();
  expect(await themeOf(page)).toBe("light");
});

test("a stored value that names no theme is ignored", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("theme", "sepia"));
  await openHosted(page);
  expect(await themeOf(page)).toBe(null);
  await toggleOf(page).click();
  expect(await themeOf(page)).toBe("dark");
});

test("a click at two opposite corners of the 44 px target switches the theme of the specimen", async ({ page }) => {
  await open(page);
  const box = await toggleOf(page).boundingBox();
  // The toggle is 28px wide and high, so the target extends 8px past it.
  await page.mouse.click(box.x - 7.5, box.y - 7.5);
  expect(await themeOf(page)).toBe("dark");
  await page.mouse.click(box.x + box.width + 7.5, box.y + box.height + 7.5);
  expect(await themeOf(page)).toBe("light");
});

/** Opens a hosted page with the script and the stylesheet, and with the style `style` on its body. */
async function openStyled(page, style) {
  await openHosted(page);
  await page.addStyleTag({ path: fileURLToPath(new URL("../../dist/header.css", import.meta.url)) });
  await page.evaluate((style) => (document.body.style.cssText = `padding: 40px; ${style}`), style);
}

/** Clicks `past` px outside the two opposite corners of `box`, and returns the theme after each click. */
async function themesAfterClicks(page, box, past) {
  await page.mouse.click(box.x - past, box.y - past);
  const first = await themeOf(page);
  await page.mouse.click(box.x + box.width + past, box.y + box.height + past);
  return [first, await themeOf(page)];
}

for (const [place, onToggle, onAncestor] of [
  ["the toggle", "--h-theme-square-size: 10px", ""],
  ["an ancestor", "", "--h-theme-square-size: 10px"],
]) {
  test(`a size on ${place} makes the square small and keeps the 44 px target`, async ({ page }) => {
    await openStyled(page, onAncestor);
    await toggleOf(page).evaluate((toggle, style) => (toggle.style.cssText = style), onToggle);
    const square = await page.locator(".h-theme-square").boundingBox();
    expect([square.width, square.height]).toEqual([10, 10]);
    const box = await toggleOf(page).boundingBox();
    expect([box.width, box.height]).toEqual([18, 18]);
    const themes = await themesAfterClicks(page, box, 12.5);
    expect(themes).toEqual(["dark", "light"]);
  });
}

test("a toggle that a page makes larger than 44 px is its own target", async ({ page }) => {
  await openStyled(page, "--h-theme-square-size: 10px");
  await toggleOf(page).evaluate((toggle) => (toggle.style.padding = "20px"));
  const box = await toggleOf(page).boundingBox();
  expect([box.width, box.height]).toEqual([50, 50]);
  const outside = await themesAfterClicks(page, box, 1);
  const inside = await themesAfterClicks(page, box, -1);
  expect(outside).toEqual([null, null]);
  expect(inside).toEqual(["dark", "light"]);
});

test("keyboard focus shows the outline on the toggle", async ({ page }) => {
  await open(page);
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(toggleOf(page)).toBeFocused();
  const outline = await toggleOf(page).evaluate((toggle) => {
    const { outlineStyle, outlineWidth, outlineColor, outlineOffset } = getComputedStyle(toggle);
    const isTextColor = outlineColor === getComputedStyle(toggle.firstElementChild).backgroundColor;
    return { outlineStyle, outlineWidth, outlineOffset, isTextColor };
  });
  expect(outline).toEqual({ outlineStyle: "solid", outlineWidth: "1px", outlineOffset: "3px", isTextColor: true });
});
